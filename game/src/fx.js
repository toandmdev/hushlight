// Visible sound and juice: expanding rings for every footstep, pebble and hiss (their size is
// the radius guards hear), lantern smoke, relight sparks, and the pebble in flight.
import * as THREE from 'three';
import { glowTexture } from './stage.js';

const RING_KIND = {
  step: { color: 0x7ff5e0, opacity: 0.55, life: 0.7 },
  guardStep: { color: 0xff7a5c, opacity: 0.45, life: 0.6 },
  pebble: { color: 0xffe07a, opacity: 0.8, life: 1.0 },
  snuff: { color: 0xc8c8d8, opacity: 0.6, life: 0.8 },
  alarm: { color: 0xff3b30, opacity: 0.8, life: 1.2 },
};

export class Effects {
  constructor(scene, rng) {
    this.scene = scene;
    this.rng = rng;
    this.rings = [];
    this.puffs = [];
    const geo = new THREE.RingGeometry(0.9, 1, 48);
    geo.rotateX(-Math.PI / 2);
    this.ringGeo = geo;
    for (let i = 0; i < 48; i++) {
      const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0xffffff }));
      mesh.visible = false;
      mesh.renderOrder = 4;
      scene.add(mesh);
      this.rings.push({ mesh, t: 0, life: 1, radius: 1, opacity: 1, alive: false });
    }
    const tex = glowTexture();
    for (let i = 0; i < 60; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, color: 0xaaaaaa }));
      s.visible = false;
      scene.add(s);
      this.puffs.push({ sprite: s, t: 0, life: 1, alive: false, vx: 0, vy: 0, vz: 0, size: 1 });
    }
    this.pebbles = [];
    this.pebbleGeo = new THREE.SphereGeometry(0.07, 8, 6);
    this.pebbleMat = new THREE.MeshLambertMaterial({ color: 0xd8d2c0, emissive: 0x333022 });
  }

  ring(kind, x, z, radius) {
    if (radius <= 0.05) return;
    const spec = RING_KIND[kind] ?? RING_KIND.step;
    const r = this.rings.find((q) => !q.alive) ?? this.rings[0];
    Object.assign(r, { t: 0, life: spec.life, radius, opacity: spec.opacity, alive: true });
    r.mesh.material.color.setHex(spec.color);
    r.mesh.position.set(x, 0.06, z);
    r.mesh.visible = true;
  }

  puff(x, y, z, color, count, spread = 0.2, rise = 0.6, size = 0.5) {
    for (let i = 0; i < count; i++) {
      const p = this.puffs.find((q) => !q.alive);
      if (!p) return;
      p.alive = true;
      p.t = 0;
      p.life = 1 + this.rng.next() * 0.8;
      p.vx = (this.rng.next() - 0.5) * spread;
      p.vz = (this.rng.next() - 0.5) * spread;
      p.vy = rise * (0.6 + this.rng.next() * 0.6);
      p.size = size * (0.7 + this.rng.next() * 0.6);
      p.sprite.material.color.setHex(color);
      p.sprite.position.set(x, y, z);
      p.sprite.visible = true;
    }
  }

  throwPebble(from, to, dur) {
    const mesh = new THREE.Mesh(this.pebbleGeo, this.pebbleMat);
    this.scene.add(mesh);
    this.pebbles.push({ mesh, from, to, t: 0, dur });
  }

  update(dt) {
    for (const r of this.rings) {
      if (!r.alive) continue;
      r.t += dt;
      const k = r.t / r.life;
      if (k >= 1) { r.alive = false; r.mesh.visible = false; continue; }
      const s = r.radius * (0.15 + 0.85 * (1 - (1 - k) * (1 - k)));
      r.mesh.scale.set(s, 1, s);
      r.mesh.material.opacity = r.opacity * (1 - k);
    }
    for (const p of this.puffs) {
      if (!p.alive) continue;
      p.t += dt;
      const k = p.t / p.life;
      if (k >= 1) { p.alive = false; p.sprite.visible = false; continue; }
      p.sprite.position.x += p.vx * dt;
      p.sprite.position.y += p.vy * dt;
      p.sprite.position.z += p.vz * dt;
      const s = p.size * (0.6 + k);
      p.sprite.scale.set(s, s, 1);
      p.sprite.material.opacity = 0.55 * (1 - k);
    }
    for (const pb of this.pebbles) {
      pb.t += dt;
      const k = Math.min(1, pb.t / pb.dur);
      pb.mesh.position.set(pb.from.x + (pb.to.x - pb.from.x) * k, 0.5 + Math.sin(k * Math.PI) * 1.6, pb.from.z + (pb.to.z - pb.from.z) * k);
      if (k >= 1) { this.scene.remove(pb.mesh); pb.done = true; }
    }
    this.pebbles = this.pebbles.filter((pb) => !pb.done);
  }
}
