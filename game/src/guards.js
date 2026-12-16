// Guard behaviour: a learnable patrol route, a suspicion meter that fills when it sees you and
// drains when it does not, and states that give you a chance to recover:
// patrol -> suspicious -> investigate -> alert (chase) -> search -> return, plus relighting
// any cold lantern it notices.
import { DETECT, GUARD_KINDS } from './config.js';
import { angleDiff, perceive, seesSpot } from './vision.js';
import { SIGHT } from './grid.js';

const DEG = Math.PI / 180;
const CALM = new Set(['patrol', 'return', 'relight']);

export class Guard {
  constructor(def, grid, id) {
    const k = GUARD_KINDS[def.kind];
    this.id = id;
    this.kindId = def.kind;
    this.kind = k;
    this.name = def.name;
    this.range = k.range;
    this.dark = k.dark;
    this.fov = k.fov;
    this.smell = k.smell ?? 0;
    this.route = def.route.map(([x, z, wait = 0, look]) => ({ x: x + 0.5, z: z + 0.5, wait, look: look == null ? null : look * DEG }));
    this.x = this.route[0].x;
    this.z = this.route[0].z;
    const next = this.route[1] ?? this.route[0];
    this.facing = this.route.length > 1 ? Math.atan2(next.z - this.z, next.x - this.x) : (this.route[0].look ?? 0);
    this.sweep = def.sweep ? def.sweep.map((a) => a * DEG) : null;
    this.sweepSpeed = (def.sweepSpeed ?? 20) * DEG;
    if (this.sweep) this.facing = this.sweep[0];
    this.sweepDir = 1;
    this.state = 'patrol';
    this.sus = 0;
    this.peakSus = 0;
    this.wp = 0;
    this.waitT = this.route[0].wait;
    this.path = [];
    this.lastSeen = null;
    this.sinceSeen = 99;
    this.timer = 0;
    this.repath = 0;
    this.stepAcc = 0;
    this.lantern = null;
    this.wary = 0;
    this.moving = false;
    this.bark = null;
    this.barkT = 0;
    this.grid = grid;
  }

  say(text, m) {
    this.bark = text;
    this.barkT = 2.2;
    m.emit('bark', { guard: this, text });
  }

  setPath(x, z) {
    this.path = this.grid.path(this.x, this.z, x, z);
  }

  /** Moves along the path; returns true once it is empty. */
  walk(speed, dt) {
    let budget = speed * dt;
    const startX = this.x, startZ = this.z;
    while (budget > 0 && this.path.length) {
      const p = this.path[0];
      const dx = p.x - this.x, dz = p.z - this.z;
      const d = Math.hypot(dx, dz);
      if (d <= budget) {
        this.x = p.x; this.z = p.z; budget -= d; this.path.shift();
      } else {
        this.x += (dx / d) * budget; this.z += (dz / d) * budget; budget = 0;
      }
    }
    const mx = this.x - startX, mz = this.z - startZ;
    const moved = Math.hypot(mx, mz);
    this.moving = moved > 1e-4;
    if (this.moving) {
      this.turnTo(Math.atan2(mz, mx), 6, dt);
      this.stepAcc += moved;
    }
    return this.path.length === 0;
  }

  turnTo(a, rate, dt) {
    const d = angleDiff(a, this.facing);
    const s = Math.min(Math.abs(d), rate * dt);
    this.facing += Math.sign(d) * s;
  }

  investigate(x, z, m, why) {
    if (this.kind.static) {
      this.state = 'suspicious';
      this.lastSeen = { x, z };
      this.timer = 0;
      return;
    }
    const wasCalm = CALM.has(this.state);
    this.releaseLantern();
    this.state = 'investigate';
    this.target = { x, z };
    this.setPath(x, z);
    this.timer = 0;
    if (wasCalm) this.say(why === 'noise' ? 'What was that?' : 'Hm?', m);
  }

  alert(m) {
    if (this.state === 'alert') return;
    this.releaseLantern();
    this.state = 'alert';
    this.sus = 1;
    this.repath = 0;
    this.say('There! Intruder!', m);
    m.emit('alert', { guard: this });
    const radius = this.kind.rally ?? DETECT.rallyRadius;
    for (const o of m.guards) {
      if (o === this || o.state === 'alert') continue;
      if (Math.hypot(o.x - this.x, o.z - this.z) < radius) {
        o.sus = Math.max(o.sus, 0.6);
        o.investigate(this.lastSeen.x, this.lastSeen.z, m, 'call');
      }
    }
  }

  releaseLantern() {
    if (this.lantern && this.lantern.claimedBy === this) this.lantern.claimedBy = null;
    this.lantern = null;
  }

  backToRoute() {
    this.state = 'return';
    const p = this.route[this.wp];
    this.setPath(p.x, p.z);
  }

  hear(noise, m) {
    if (noise.by === this) return;
    const d = Math.hypot(noise.x - this.x, noise.z - this.z);
    let r = noise.radius * this.kind.hearing;
    if (this.grid.traceSight(this.x, this.z, noise.x, noise.z) === SIGHT.BLOCKED) r *= 0.55;
    if (d > r) return;
    if (this.state === 'alert') {
      if (noise.kind === 'step') { this.lastSeen = { x: noise.x, z: noise.z }; }
      return;
    }
    this.sus = Math.max(this.sus, noise.kind === 'step' ? 0.4 : 0.35);
    this.peakSus = Math.max(this.peakSus, this.sus);
    this.lastSeen = { x: noise.x, z: noise.z };
    this.investigate(noise.x, noise.z, m, 'noise');
    m.emit('heard', { guard: this, noise });
  }

  update(dt, m) {
    const k = this.kind;
    if (this.barkT > 0) this.barkT -= dt;
    if (this.wary > 0) this.wary -= dt;
    const rangeBoost = this.wary > 0 ? 1.15 : 1;
    this.range = k.range * rangeBoost;

    // senses
    const p = m.player;
    const v = m.player.hidden ? 0 : perceive(this.grid, m.light, this, p);
    this.seeing = v;
    if (v > 0) {
      const mult = this.state === 'investigate' || this.state === 'search' || this.state === 'suspicious' ? 1.4 : 1;
      this.sus = Math.min(1, this.sus + v * k.notice * mult * dt);
      this.lastSeen = { x: p.x, z: p.z };
      this.sinceSeen = 0;
      m.noteSeen(this, v);
    } else {
      this.sinceSeen += dt;
      if (this.state !== 'alert' && this.sinceSeen > DETECT.graceAfterSeen) this.sus = Math.max(0, this.sus - DETECT.decay * dt);
    }
    this.peakSus = Math.max(this.peakSus, this.sus);
    if (this.sus >= 1 && this.state !== 'alert') this.alert(m);
    if (v > 0 && CALM.has(this.state) && this.sus >= DETECT.suspectAt) {
      this.releaseLantern();
      this.state = 'suspicious';
      this.timer = 0;
      this.say('?', m);
      m.emit('suspicious', { guard: this });
    }
    if (this.state !== 'alert' && this.sus < 0.12 && this.peakSus > 0.7) {
      m.emit('nearMiss', { guard: this });
      this.peakSus = 0;
    }
    if (this.sus < 0.05 && this.peakSus < 0.7) this.peakSus = this.sus;

    this.moving = false;
    switch (this.state) {
      case 'patrol': this.patrol(dt, m); break;
      case 'return':
        if (this.kind.static || this.walk(k.walk, dt)) { this.state = 'patrol'; this.waitT = 0.6; }
        break;
      case 'suspicious':
        if (this.lastSeen) this.turnTo(Math.atan2(this.lastSeen.z - this.z, this.lastSeen.x - this.x), 3, dt);
        this.timer = v > 0 ? 0 : this.timer + dt;
        if (this.timer > 1.3) {
          if (this.sus < 0.05 || this.kind.static) { this.state = 'patrol'; this.say('Just shadows.', m); }
          else this.investigate(this.lastSeen.x, this.lastSeen.z, m, 'seen');
        }
        break;
      case 'investigate':
        if (v > 0 && this.lastSeen && Math.hypot(this.lastSeen.x - this.target.x, this.lastSeen.z - this.target.z) > 1.5) {
          this.target = { ...this.lastSeen };
          this.setPath(this.target.x, this.target.z);
        }
        if (this.path.length) this.walk(k.walk * 1.2, dt);
        else {
          this.timer += dt;
          this.facing += Math.sin(this.timer * 2.4) * 1.6 * dt;
          if (this.timer > DETECT.lookAroundTime) { this.say('Nothing.', m); this.backToRoute(); }
        }
        break;
      case 'alert': {
        this.repath -= dt;
        const tgt = v > 0 ? { x: p.x, z: p.z } : this.lastSeen;
        if (!k.static && this.repath <= 0 && tgt) { this.setPath(tgt.x, tgt.z); this.repath = 0.35; }
        if (k.static) { if (tgt) this.turnTo(Math.atan2(tgt.z - this.z, tgt.x - this.x), 2.5, dt); }
        else this.walk(k.run, dt);
        if (v > 0 && Math.hypot(p.x - this.x, p.z - this.z) < DETECT.catchDist) m.caught(this);
        if (this.sinceSeen > DETECT.loseAfter) {
          this.state = 'search';
          this.timer = DETECT.searchTime;
          this.sus = 0.75;
          this.path = [];
          this.say('Where did they go?', m);
          m.emit('lost', { guard: this });
        }
        break;
      }
      case 'search':
        this.timer -= dt;
        if (k.static) { this.facing += Math.sin(this.timer * 1.5) * 0.9 * dt; }
        else if (this.walk(k.walk * 1.3, dt)) {
          const c = this.lastSeen ?? { x: this.x, z: this.z };
          const tx = c.x + m.rng.range(-3, 3), tz = c.z + m.rng.range(-3, 3);
          if (this.grid.walkable(tx, tz)) this.setPath(tx, tz);
        }
        if (this.timer <= 0) { this.say('Back to my post.', m); this.backToRoute(); }
        break;
      case 'relight': {
        const l = this.lantern;
        if (!l || l.lit) { this.backToRoute(); break; }
        if (this.path.length) this.walk(k.walk * 1.1, dt);
        else {
          this.turnTo(Math.atan2(l.z - this.z, l.x - this.x), 5, dt);
          this.timer += dt;
          if (this.timer > 1.6) {
            m.relight(l, this);
            this.releaseLantern();
            this.backToRoute();
          }
        }
        break;
      }
    }

    if (this.stepAcc > 0.85) {
      this.stepAcc = 0;
      m.emit('guardStep', { guard: this, x: this.x, z: this.z });
    }

    if (CALM.has(this.state) && this.state !== 'relight' && k.relights) this.lookForColdLanterns(m);
  }

  patrol(dt, m) {
    if (this.kind.static) {
      const [a, b] = this.sweep ?? [this.facing, this.facing];
      this.facing += this.sweepDir * this.sweepSpeed * dt;
      if (this.facing > Math.max(a, b)) { this.facing = Math.max(a, b); this.sweepDir = -1; }
      if (this.facing < Math.min(a, b)) { this.facing = Math.min(a, b); this.sweepDir = 1; }
      return;
    }
    if (this.waitT > 0) {
      this.waitT -= dt;
      const here = this.route[this.wp];
      if (here.look != null) this.turnTo(here.look, 3, dt);
      if (this.waitT <= 0) {
        this.wp = (this.wp + 1) % this.route.length;
        const p = this.route[this.wp];
        this.setPath(p.x, p.z);
      }
      return;
    }
    if (!this.path.length) {
      const p = this.route[this.wp];
      if (Math.hypot(p.x - this.x, p.z - this.z) > 0.05) this.setPath(p.x, p.z);
    }
    if (this.walk(this.kind.walk, dt)) {
      const p = this.route[this.wp];
      this.waitT = Math.max(0.05, p.wait);
    }
  }

  lookForColdLanterns(m) {
    for (const l of m.lanterns) {
      if (l.lit || l.claimedBy) continue;
      if (!seesSpot(this.grid, this, l.x, l.z, 6.5)) continue;
      l.claimedBy = this;
      this.lantern = l;
      this.state = 'relight';
      this.timer = 0;
      this.wary = 10;
      this.setPath(l.x, l.z);
      this.say('Who put this out?', m);
      m.emit('coldLantern', { guard: this, lantern: l });
      return;
    }
  }
}
