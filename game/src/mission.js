// One run of a district: the rules that tie player, guards, lanterns, noise and pickups together,
// the win and lose conditions, and the stats the results screen grades.
import { Grid } from './grid.js';
import { LightField } from './lighting.js';
import { Guard } from './guards.js';
import { Player } from './player.js';
import { LIGHT, NOISE, PLAYER, DETECT } from './config.js';
import { makeRng } from './rng.js';

export class Mission {
  constructor(district, index, seed = 7) {
    this.district = district;
    this.index = index;
    this.grid = new Grid(district.map);
    this.light = new LightField(this.grid);
    this.rng = makeRng(seed);
    this.lanterns = this.grid.lanterns.map((l, i) => ({ id: i, x: l.x, z: l.z, lit: true, claimedBy: null, snuffedByPlayer: false }));
    this.guards = district.guards.map((g, i) => new Guard(g, this.grid, i));
    this.player = new Player(this.grid.start.x, this.grid.start.z);
    this.ledger = { ...this.grid.ledger, taken: false };
    this.coins = this.grid.coins.map((c) => ({ ...c, taken: false }));
    this.exits = this.grid.exits;
    this.pebbles = district.pebbles;
    this.projectiles = [];
    this.events = [];
    this.time = 0;
    this.status = 'play';
    this.stats = { alerts: 0, spotted: 0, seenTime: 0, snuffed: 0, relit: 0, lured: 0, pebbles: 0, coins: 0, nearMisses: 0, heard: 0, runTime: 0 };
    this.lightDirty = true;
    this.lightClock = 0;
    this.hintClock = 0;
    this.rebuildLight();
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data });
    if (type === 'alert') this.stats.alerts++;
    if (type === 'suspicious') this.stats.spotted++;
    if (type === 'nearMiss') this.stats.nearMisses++;
    if (type === 'heard') this.stats.heard++;
  }

  lightSources() {
    const s = [];
    for (const l of this.lanterns) if (l.lit) s.push({ x: l.x, z: l.z, radius: LIGHT.lanternRadius, power: 1 });
    for (const g of this.guards) if (g.kind.carries) s.push({ x: g.x + Math.cos(g.facing) * 0.3, z: g.z + Math.sin(g.facing) * 0.3, radius: LIGHT.carriedRadius, power: 0.85 });
    return s;
  }

  rebuildLight() {
    this.light.rebuild(this.lightSources());
    this.lightDirty = false;
  }

  noteSeen(guard, v) {
    this.seenNow = Math.max(this.seenNow, v);
  }

  caught(guard) {
    if (this.status !== 'play') return;
    this.status = 'caught';
    this.caughtBy = guard;
    this.emit('caught', { guard });
  }

  relight(lantern, guard) {
    lantern.lit = true;
    this.stats.relit++;
    if (lantern.snuffedByPlayer) this.stats.lured++;
    lantern.snuffedByPlayer = false;
    this.lightDirty = true;
    this.emit('relit', { lantern, guard });
  }

  makeNoise(x, z, radius, kind, by = null) {
    const n = { x, z, radius, kind, by };
    this.emit('noise', n);
    if (radius <= 0) return;
    for (const g of this.guards) g.hear(n, this);
  }

  nearestLantern(maxDist) {
    let best = null, bd = maxDist;
    for (const l of this.lanterns) {
      const d = Math.hypot(l.x - this.player.x, l.z - this.player.z);
      if (d < bd) { bd = d; best = l; }
    }
    return best;
  }

  /** input: {moveX, moveZ, run, crouchToggled, interact, throwAt:{x,z}|null} */
  update(dt, input) {
    if (this.status !== 'play') {
      for (const g of this.guards) g.update(dt * 0.5, { ...this, emit: () => {}, caught: () => {}, relight: () => {}, noteSeen: () => {} });
      return;
    }
    this.time += dt;
    this.seenNow = 0;
    const p = this.player;
    const step = p.update(dt, input, this.grid);
    if (p.stance === 'run' && p.moving) this.stats.runTime += dt;
    if (step) {
      this.emit('step', { x: step.x, z: step.z, radius: step.radius, surface: step.surface });
      this.makeNoise(step.x, step.z, step.radius, 'step');
    }

    if (input.interact) {
      const l = this.nearestLantern(PLAYER.snuffReach);
      if (l && l.lit) {
        l.lit = false;
        l.snuffedByPlayer = true;
        this.stats.snuffed++;
        this.lightDirty = true;
        this.emit('snuff', { lantern: l });
        this.makeNoise(l.x, l.z, NOISE.snuff, 'snuff');
      }
    }

    if (input.throwAt && this.pebbles > 0) {
      const t = input.throwAt;
      const d = Math.hypot(t.x - p.x, t.z - p.z);
      const k = d > PLAYER.pebbleRange ? PLAYER.pebbleRange / d : 1;
      const to = { x: p.x + (t.x - p.x) * k, z: p.z + (t.z - p.z) * k };
      this.pebbles--;
      this.stats.pebbles++;
      const dur = 0.35 + Math.min(d, PLAYER.pebbleRange) * 0.06;
      this.projectiles.push({ from: { x: p.x, z: p.z }, to, t: 0, dur });
      this.emit('throw', { from: { x: p.x, z: p.z }, to, dur });
    }
    for (const pr of this.projectiles) {
      pr.t += dt;
      if (pr.t >= pr.dur && !pr.done) {
        pr.done = true;
        this.emit('pebble', { x: pr.to.x, z: pr.to.z });
        this.makeNoise(pr.to.x, pr.to.z, NOISE.pebble, 'pebble');
      }
    }
    this.projectiles = this.projectiles.filter((pr) => !pr.done);

    for (const g of this.guards) g.update(dt, this);
    if (this.seenNow > 0) this.stats.seenTime += dt;

    this.lightClock -= dt;
    const carried = this.guards.some((g) => g.kind.carries);
    if (this.lightDirty || (carried && this.lightClock <= 0)) {
      this.rebuildLight();
      this.lightClock = 0.15;
    }

    // pickups
    if (!this.ledger.taken && Math.hypot(this.ledger.x - p.x, this.ledger.z - p.z) < 0.6) {
      this.ledger.taken = true;
      this.emit('ledger', {});
    }
    for (const c of this.coins) {
      if (!c.taken && Math.hypot(c.x - p.x, c.z - p.z) < 0.55) {
        c.taken = true;
        this.stats.coins++;
        this.emit('coin', { coin: c });
      }
    }
    this.hintClock -= dt;
    for (const e of this.exits) {
      if (Math.hypot(e.x - p.x, e.z - p.z) < 0.75) {
        if (this.ledger.taken) {
          this.status = 'won';
          this.emit('won', {});
        } else if (this.hintClock <= 0) {
          this.hintClock = 3;
          this.emit('hint', { text: 'The ledger first. The sampan waits.' });
        }
      }
    }
  }

  /** The three marks of a clean run. */
  medals() {
    return {
      escaped: this.status === 'won',
      unalarmed: this.status === 'won' && this.stats.alerts === 0,
      ghost: this.status === 'won' && this.stats.spotted === 0 && this.stats.alerts === 0,
    };
  }

  maxSuspicion() {
    let m = 0;
    for (const g of this.guards) m = Math.max(m, g.sus);
    return m;
  }

  anyAlert() {
    return this.guards.some((g) => g.state === 'alert');
  }

  get detect() {
    return DETECT;
  }
}
