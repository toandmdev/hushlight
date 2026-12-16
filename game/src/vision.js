// What a guard can see: the cone polygon drawn on the floor, and how strongly the guard
// perceives the player this frame (0 = not at all) from range, angle, cover, reeds and light.
import { SIGHT, T } from './grid.js';
import { PLAYER } from './config.js';

export const CONE_RAYS = 36;

export function angleDiff(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/** Fills out[] with ray lengths across the guard's field of view, stopped by walls and stacks. */
export function coneRays(grid, guard, out) {
  const half = (guard.fov * Math.PI) / 360;
  for (let i = 0; i <= CONE_RAYS; i++) {
    const a = guard.facing - half + (2 * half * i) / CONE_RAYS;
    out[i] = grid.castRay(guard.x, guard.z, a, guard.range);
  }
  return out;
}

/** How strongly guard g perceives the player right now, 0..~1.3. */
export function perceive(grid, light, g, p) {
  const dx = p.x - g.x, dz = p.z - g.z;
  const d = Math.hypot(dx, dz);
  if (g.smell && d < g.smell) return 0.9;
  if (d > g.range) return 0;
  const off = Math.abs(angleDiff(Math.atan2(dz, dx), g.facing));
  const half = (g.fov * Math.PI) / 360;
  if (off > half && !(d < 0.95 && off < Math.PI * 0.75)) return 0;
  const sight = grid.traceSight(g.x, g.z, p.x, p.z);
  if (sight === SIGHT.BLOCKED) return 0;
  if (sight === SIGHT.LOW && p.stance === 'crouch') return 0;
  if (grid.at(p.x, p.z) === T.REEDS && p.stance === 'crouch' && d > 1.4) return 0;
  const lit = light.exposure(p.x, p.z);
  const reach = g.dark + (g.range - g.dark) * lit;
  if (d > reach) return 0;
  const near = 1.25 - (0.75 * d) / reach;
  return near * PLAYER.stanceSeen[p.stance];
}

/** Can the guard see a spot (a cold lantern, a thrown pebble) within its cone? */
export function seesSpot(grid, g, x, z, maxRange) {
  const dx = x - g.x, dz = z - g.z;
  const d = Math.hypot(dx, dz);
  if (d > maxRange) return false;
  const off = Math.abs(angleDiff(Math.atan2(dz, dx), g.facing));
  if (off > (g.fov * Math.PI) / 360) return false;
  return grid.traceSight(g.x, g.z, x, z) !== SIGHT.BLOCKED;
}
