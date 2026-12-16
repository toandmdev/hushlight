// The thief: walking, crouching and running with tile collision, and the footstep noise each
// stance and floor makes.
import { PLAYER, SURFACE_NOISE } from './config.js';

export class Player {
  constructor(x, z) {
    this.x = x;
    this.z = z;
    this.facing = -Math.PI / 2;
    this.stance = 'walk';
    this.crouched = false;
    this.moving = false;
    this.stepAcc = 0;
    this.hidden = false;
  }

  speed() {
    return this.stance === 'crouch' ? PLAYER.crouch : this.stance === 'run' ? PLAYER.run : PLAYER.walk;
  }

  /** Moves by input; returns a footstep noise {x, z, radius, surface} when a step lands. */
  update(dt, input, grid) {
    if (input.crouchToggled) this.crouched = !this.crouched;
    let mx = input.moveX, mz = input.moveZ;
    const len = Math.hypot(mx, mz);
    this.moving = len > 0.01;
    this.stance = this.crouched ? 'crouch' : 'walk';
    if (input.run && this.moving) { this.stance = 'run'; this.crouched = false; }
    if (!this.moving) return null;
    mx /= len; mz /= len;
    const step = this.speed() * dt;
    this.tryMove(mx * step, 0, grid);
    this.tryMove(0, mz * step, grid);
    const target = Math.atan2(mz, mx);
    let d = target - this.facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.facing += d * Math.min(1, dt * 14);
    this.stepAcc += step;
    if (this.stepAcc < PLAYER.stepEvery) return null;
    this.stepAcc = 0;
    const surface = grid.surfaceAt(this.x, this.z);
    const radius = SURFACE_NOISE[surface] * PLAYER.stanceNoise[this.stance];
    return { x: this.x, z: this.z, radius, surface };
  }

  tryMove(dx, dz, grid) {
    const nx = this.x + dx, nz = this.z + dz;
    const r = PLAYER.radius;
    const free = grid.walkable(nx - r, nz - r) && grid.walkable(nx + r, nz - r) && grid.walkable(nx - r, nz + r) && grid.walkable(nx + r, nz + r);
    if (free) { this.x = nx; this.z = nz; }
  }
}
