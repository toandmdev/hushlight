// Patrol trails painted on the floor: each guard's fixed loop as dashes with a ring wherever it
// stops to look. They glow brighter while the thief crouches still (studying the watch) and fade
// for a guard who has left the loop to hunt, so the route you learn is the route it walks.
import * as THREE from 'three';

const DASH = 0.26;
const GAP = 0.22;
const CALM = new Set(['patrol', 'return', 'relight']);

function loopPoints(grid, route) {
  if (route.length < 2) return [];
  const pts = [{ x: route[0].x, z: route[0].z }];
  for (let i = 0; i < route.length; i++) {
    const a = route[i], b = route[(i + 1) % route.length];
    if (route.length === 2 && i === 1) break; // there and back: one line is enough
    pts.push(...grid.path(a.x, a.z, b.x, b.z));
  }
  return pts;
}

export class PatrolTrails {
  constructor(scene, grid, guards) {
    this.group = new THREE.Group();
    this.trails = [];
    const dashGeo = new THREE.PlaneGeometry(DASH, 0.1);
    dashGeo.rotateX(-Math.PI / 2);
    for (const g of guards) {
      if (g.kind.static || g.route.length < 2) continue;
      const mat = new THREE.MeshBasicMaterial({ color: 0xff8f7a, transparent: true, opacity: 0.5, depthWrite: false });
      const pts = loopPoints(grid, g.route);
      const dashes = [];
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        const len = Math.hypot(b.x - a.x, b.z - a.z);
        const ang = Math.atan2(b.z - a.z, b.x - a.x);
        for (let d = GAP / 2; d + DASH <= len + 0.05; d += DASH + GAP) {
          const t = (d + DASH / 2) / len;
          const m = new THREE.Mesh(dashGeo, mat);
          m.position.set(a.x + (b.x - a.x) * t, 0.03, a.z + (b.z - a.z) * t);
          m.rotation.y = -ang;
          m.renderOrder = 1;
          dashes.push(m);
        }
      }
      const stopMat = new THREE.MeshBasicMaterial({ color: 0xff8f7a, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide });
      const stops = g.route.filter((p) => p.wait >= 1).map((p) => {
        const ring = new THREE.Mesh(new THREE.RingGeometry(0.26, 0.34, 24), stopMat);
        ring.rotation.x = -Math.PI / 2;
        ring.position.set(p.x, 0.032, p.z);
        ring.renderOrder = 1;
        return ring;
      });
      this.group.add(...dashes, ...stops);
      this.trails.push({ guard: g, mat, stopMat });
    }
    scene.add(this.group);
  }

  update(player, time) {
    const studying = player.crouched && !player.moving;
    for (const t of this.trails) {
      const calm = CALM.has(t.guard.state);
      const base = calm ? (studying ? 0.72 : 0.4) : 0.1;
      t.mat.opacity = base + (calm ? 0.06 * Math.sin(time * 2.2) : 0);
      t.stopMat.opacity = base + 0.1;
    }
  }
}
