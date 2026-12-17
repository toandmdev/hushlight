// 3D figures for the thief and the guards, the vision cones painted on the floor (clipped by
// walls, with a brighter core showing how far a guard sees into shadow), and the ?/! state
// badge with its suspicion ring over each guard's head.
import * as THREE from 'three';
import { COLORS } from './config.js';
import { CONE_RAYS, coneRays } from './vision.js';
import { groundRing } from './stage.js';

const TRAIL_PRINTS = 40;
const TRAIL_STRIDE = 0.42;
const TRAIL_LIFE = 6;

const STATE_COLOR = {
  patrol: COLORS.coneCalm, return: COLORS.coneCalm, relight: COLORS.coneCalm,
  suspicious: COLORS.coneSuspicious, investigate: COLORS.coneSuspicious,
  alert: COLORS.coneAlert, search: COLORS.coneSearch,
};

export class PlayerView {
  constructor(scene) {
    const g = new THREE.Group();
    const cloak = new THREE.Mesh(new THREE.ConeGeometry(0.3, 0.8, 10), new THREE.MeshLambertMaterial({ color: 0x1f2b52 }));
    cloak.position.y = 0.4;
    const sash = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.07, 10), new THREE.MeshLambertMaterial({ color: 0x2fbfa8, emissive: 0x0b3a33 }));
    sash.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshLambertMaterial({ color: 0xd9a77e }));
    head.position.y = 0.86;
    const hat = new THREE.Mesh(new THREE.ConeGeometry(0.36, 0.22, 20), new THREE.MeshLambertMaterial({ color: 0x2fbfa8, emissive: 0x0d4a40 }));
    hat.position.y = 1.0;
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.06, 0.08), new THREE.MeshLambertMaterial({ color: 0x2fbfa8 }));
    nose.position.set(0.3, 0.42, 0);
    this.body = new THREE.Group();
    this.body.add(cloak, sash, head, hat, nose);
    this.ring = groundRing(0.56, 0.74, COLORS.player, 0.95);
    this.body.scale.set(1.7, 1.3, 1.7);
    g.add(this.body, this.ring);
    scene.add(g);
    this.group = g;
    this.makeTrail(scene);
  }

  // Footprints the thief leaves for a few seconds: teal where the ground was dark, amber where
  // a lantern lit them up, so the player can read back which stretch of the route was exposed.
  makeTrail(scene) {
    const geo = new THREE.CircleGeometry(0.11, 10);
    geo.rotateX(-Math.PI / 2);
    geo.scale(1, 1, 1.6);
    this.prints = [];
    for (let i = 0; i < TRAIL_PRINTS; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: COLORS.player, transparent: true, opacity: 0, depthWrite: false }));
      mesh.renderOrder = 1;
      mesh.visible = false;
      scene.add(mesh);
      this.prints.push({ mesh, age: TRAIL_LIFE });
    }
    this.nextPrint = 0;
    this.lastPrint = null;
    this.leftFoot = false;
    this.lastTime = null;
  }

  stamp(x, z, heading, lit, age = 0) {
    const pr = this.prints[this.nextPrint];
    this.nextPrint = (this.nextPrint + 1) % this.prints.length;
    this.leftFoot = !this.leftFoot;
    const side = this.leftFoot ? 0.11 : -0.11;
    pr.mesh.position.set(x - Math.sin(heading) * side, 0.03, z + Math.cos(heading) * side);
    pr.mesh.rotation.y = -heading + Math.PI / 2;
    pr.mesh.material.color.setHex(lit ? 0xffb347 : COLORS.player);
    pr.mesh.visible = true;
    pr.age = age;
    this.lastPrint = { x, z };
  }

  /** Lay down an already-walked route (used when a scene starts mid-run). */
  seedTrail(points, isLit) {
    const steps = [];
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1], [bx, bz] = points[i];
      const len = Math.hypot(bx - ax, bz - az);
      const heading = Math.atan2(bz - az, bx - ax);
      for (let d = 0; d < len; d += TRAIL_STRIDE) steps.push([ax + ((bx - ax) * d) / len, az + ((bz - az) * d) / len, heading]);
    }
    const shown = steps.slice(-TRAIL_PRINTS);
    shown.forEach(([x, z, h], i) => this.stamp(x, z, h, isLit(x, z), (shown.length - 1 - i) * 0.12));
  }

  updateTrail(p, exposure, dt) {
    if (p.moving && !p.hidden) {
      const lp = this.lastPrint;
      if (!lp || Math.hypot(p.x - lp.x, p.z - lp.z) >= TRAIL_STRIDE) this.stamp(p.x, p.z, p.facing, exposure > 0.5);
    }
    for (const pr of this.prints) {
      if (!pr.mesh.visible) continue;
      pr.age += dt;
      const k = pr.age / TRAIL_LIFE;
      if (k >= 1) { pr.mesh.visible = false; continue; }
      pr.mesh.material.opacity = 0.75 * (1 - k * k);
    }
  }

  update(p, exposure, time) {
    const dt = this.lastTime === null ? 0 : Math.min(0.1, time - this.lastTime);
    this.lastTime = time;
    this.updateTrail(p, exposure, dt);
    this.group.position.set(p.x, 0, p.z);
    this.body.rotation.y = -p.facing;
    const target = p.stance === 'crouch' ? 0.8 : 1.3;
    this.body.scale.y += (target - this.body.scale.y) * 0.25;
    const bob = p.moving ? Math.abs(Math.sin(time * (p.stance === 'run' ? 16 : 10))) * 0.05 : 0;
    this.body.position.y = bob;
    this.ring.material.color.setHex(exposure > 0.5 ? 0xffb347 : COLORS.player);
    this.ring.material.opacity = 0.55 + 0.35 * Math.sin(time * 4) ** 2;
  }
}

export class GuardView {
  constructor(scene, guard) {
    this.guard = guard;
    const k = guard.kind;
    const g = new THREE.Group();
    this.body = new THREE.Group();
    if (guard.kindId === 'hound') this.buildHound(k);
    else this.buildPerson(k, guard.kindId);
    if (guard.kindId === 'tower') this.buildTower(g);
    this.ring = groundRing(0.44, 0.58, 0xff5040, 0.9);
    this.body.scale.setScalar(1.4);
    g.add(this.body, this.ring);
    g.position.set(guard.x, 0, guard.z);
    scene.add(g);
    this.group = g;

    this.rays = new Float32Array(CONE_RAYS + 1);
    this.outer = this.makeFan(0.2);
    this.inner = this.makeFan(0.3);
    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((CONE_RAYS + 3) * 3), 3));
    this.edge = new THREE.Line(lineGeo, new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.75 }));
    this.edge.renderOrder = 3;
    scene.add(this.outer, this.inner, this.edge);

    this.badgeCanvas = document.createElement('canvas');
    this.badgeCanvas.width = this.badgeCanvas.height = 96;
    this.badgeTex = new THREE.CanvasTexture(this.badgeCanvas);
    this.badge = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.badgeTex, transparent: true, depthTest: false }));
    this.badge.scale.set(0.95, 0.95, 1);
    this.badge.renderOrder = 10;
    scene.add(this.badge);
    this.badgeKey = '';
  }

  buildPerson(k, kindId) {
    const coat = new THREE.MeshLambertMaterial({ color: k.color });
    const trim = new THREE.MeshLambertMaterial({ color: k.trim });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.28, 0.72, 10), coat);
    body.position.y = 0.36;
    const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.235, 0.24, 0.07, 10), trim);
    belt.position.y = 0.42;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 8), new THREE.MeshLambertMaterial({ color: 0xc8936a }));
    head.position.y = 0.86;
    const hatColor = new THREE.Color(k.color).offsetHSL(0, 0.1, 0.12);
    const hat = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.34, 0.12, 16), new THREE.MeshLambertMaterial({ color: hatColor, emissive: hatColor.clone().multiplyScalar(0.25) }));
    hat.position.y = 0.98;
    const brim = new THREE.Mesh(new THREE.TorusGeometry(0.33, 0.025, 4, 20), trim);
    brim.rotation.x = Math.PI / 2;
    brim.position.y = 0.94;
    const crest = new THREE.Mesh(new THREE.SphereGeometry(0.07, 8, 6), new THREE.MeshLambertMaterial({ color: k.trim, emissive: k.trim, emissiveIntensity: 0.35 }));
    crest.position.y = 1.07;
    this.body.add(brim);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.22), trim);
    visor.position.set(0.22, 0.86, 0);
    this.body.add(body, belt, head, hat, crest, visor);
    if (kindId === 'lamp') {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.6, 5), new THREE.MeshLambertMaterial({ color: 0x3b2a1e }));
      pole.position.set(0.28, 0.75, 0.2);
      pole.rotation.z = -0.5;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshLambertMaterial({ color: 0xffb060, emissive: 0xff8a30, emissiveIntensity: 1.6 }));
      lamp.position.set(0.42, 0.95, 0.2);
      const pl = new THREE.PointLight(0xffa050, 4, 3.5, 1.6);
      pl.position.copy(lamp.position);
      this.body.add(pole, lamp, pl);
    } else if (kindId !== 'tower') {
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 1.5, 5), new THREE.MeshLambertMaterial({ color: 0x4a3320 }));
      spear.position.set(0.05, 0.75, 0.3);
      const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.16, 6), new THREE.MeshLambertMaterial({ color: 0xd0d6dc }));
      tip.position.set(0.05, 1.56, 0.3);
      this.body.add(spear, tip);
    } else {
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.02, 4, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x6a4a2a }));
      bow.position.set(0.25, 0.6, 0);
      bow.rotation.set(0, Math.PI / 2, Math.PI / 2);
      this.body.add(bow);
    }
    if (kindId === 'captain') {
      const cape = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.46), new THREE.MeshLambertMaterial({ color: 0xa01828 }));
      cape.position.set(-0.24, 0.5, 0);
      this.body.add(cape);
    }
  }

  buildHound(k) {
    const fur = new THREE.MeshLambertMaterial({ color: k.color });
    const dark = new THREE.MeshLambertMaterial({ color: k.trim });
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.26, 0.26), fur);
    torso.position.y = 0.36;
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.2, 0.2), fur);
    head.position.set(0.38, 0.5, 0);
    const snout = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.12), dark);
    snout.position.set(0.54, 0.46, 0);
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.05, 0.05), dark);
    tail.position.set(-0.38, 0.46, 0);
    tail.rotation.z = 0.6;
    this.body.add(torso, head, snout, tail);
    for (const [x, z] of [[0.22, 0.09], [0.22, -0.09], [-0.22, 0.09], [-0.22, -0.09]]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.26, 0.07), dark);
      leg.position.set(x, 0.13, z);
      this.body.add(leg);
    }
  }

  buildTower(group) {
    const wood = new THREE.MeshLambertMaterial({ color: 0x4a3020 });
    const deck = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.1, 0.95), wood);
    deck.position.y = 1.1;
    group.add(deck);
    for (const [x, z] of [[0.4, 0.4], [-0.4, 0.4], [0.4, -0.4], [-0.4, -0.4]]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 5), wood);
      post.position.set(x, 0.55, z);
      group.add(post);
    }
    this.body.position.y = 1.15;
  }

  makeFan(opacity) {
    const n = CONE_RAYS + 2;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const idx = [];
    for (let i = 1; i <= CONE_RAYS; i++) idx.push(0, i, i + 1);
    geo.setIndex(idx);
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide }));
    mesh.renderOrder = 2;
    mesh.frustumCulled = false;
    return mesh;
  }

  writeFan(mesh, limit, y) {
    const g = this.guard;
    const pos = mesh.geometry.attributes.position.array;
    pos[0] = g.x; pos[1] = y; pos[2] = g.z;
    const half = (g.fov * Math.PI) / 360;
    for (let i = 0; i <= CONE_RAYS; i++) {
      const a = g.facing - half + (2 * half * i) / CONE_RAYS;
      const d = Math.min(this.rays[i], limit);
      pos[(i + 1) * 3] = g.x + Math.cos(a) * d;
      pos[(i + 1) * 3 + 1] = y;
      pos[(i + 1) * 3 + 2] = g.z + Math.sin(a) * d;
    }
    mesh.geometry.attributes.position.needsUpdate = true;
    mesh.geometry.computeBoundingSphere();
  }

  update(grid, time) {
    const g = this.guard;
    const lift = g.kindId === 'tower' ? 0 : 0;
    this.group.position.set(g.x, lift, g.z);
    this.body.rotation.y = -g.facing;
    const walkBob = g.moving ? Math.abs(Math.sin(time * 9 + g.id)) * 0.04 : 0;
    this.body.position.y = (g.kindId === 'tower' ? 1.15 : 0) + walkBob;

    coneRays(grid, g, this.rays);
    this.writeFan(this.outer, g.range, 0.035);
    this.writeFan(this.inner, g.dark, 0.04);
    const ep = this.edge.geometry.attributes.position.array;
    const op = this.outer.geometry.attributes.position.array;
    for (let i = 0; i < CONE_RAYS + 2; i++) { ep[i * 3] = op[i * 3]; ep[i * 3 + 1] = 0.045; ep[i * 3 + 2] = op[i * 3 + 2]; }
    ep[(CONE_RAYS + 2) * 3] = g.x; ep[(CONE_RAYS + 2) * 3 + 1] = 0.045; ep[(CONE_RAYS + 2) * 3 + 2] = g.z;
    this.edge.geometry.attributes.position.needsUpdate = true;
    this.edge.geometry.computeBoundingSphere();

    const col = STATE_COLOR[g.state] ?? COLORS.coneCalm;
    const pulse = g.state === 'alert' ? 0.08 * Math.sin(time * 14) : g.state === 'suspicious' ? 0.05 * Math.sin(time * 8) : 0;
    const heat = g.sus;
    this.outer.material.color.setHex(col);
    this.inner.material.color.setHex(col);
    this.edge.material.color.setHex(col);
    this.outer.material.opacity = 0.2 + heat * 0.12 + pulse;
    this.inner.material.opacity = 0.34 + heat * 0.14 + pulse;
    this.ring.material.color.setHex(g.state === 'alert' ? 0xff2a20 : g.sus > 0.3 ? 0xffc233 : 0xff6a4a);

    this.badge.position.set(g.x, (g.kindId === 'tower' ? 3.0 : 2.0), g.z);
    this.drawBadge();
  }

  drawBadge() {
    const g = this.guard;
    const symbol = g.state === 'alert' ? '!' : g.state === 'search' ? '?!' : g.state === 'relight' ? '~' : g.sus > 0.05 || g.state === 'suspicious' || g.state === 'investigate' ? '?' : '';
    const fill = Math.round(g.sus * 20);
    const key = symbol + fill;
    if (key === this.badgeKey) return;
    this.badgeKey = key;
    const c = this.badgeCanvas.getContext('2d');
    c.clearRect(0, 0, 96, 96);
    this.badge.visible = symbol !== '';
    if (!symbol) { this.badgeTex.needsUpdate = true; return; }
    const color = g.state === 'alert' ? '#ff3b30' : g.state === 'search' ? '#ff8a3d' : g.state === 'relight' ? '#ffd27a' : '#ffc233';
    c.fillStyle = 'rgba(10,12,22,0.85)';
    c.beginPath(); c.arc(48, 48, 34, 0, Math.PI * 2); c.fill();
    c.strokeStyle = 'rgba(255,255,255,0.15)';
    c.lineWidth = 8;
    c.beginPath(); c.arc(48, 48, 38, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = color;
    c.beginPath(); c.arc(48, 48, 38, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (fill / 20)); c.stroke();
    c.fillStyle = color;
    c.font = 'bold 44px system-ui, sans-serif';
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(symbol, 48, 51);
    this.badgeTex.needsUpdate = true;
  }
}
