// The light field: how brightly lanterns (fixed and carried) light each half-tile, with walls
// casting real shadow. The same numbers drive guard sight and the glow painted on the floor.
import { LIGHT } from './config.js';

export class LightField {
  constructor(grid) {
    this.grid = grid;
    this.res = 2; // samples per tile
    this.w = grid.w * this.res;
    this.h = grid.h * this.res;
    this.values = new Float32Array(this.w * this.h);
    this.texels = new Uint8Array(this.w * this.h * 4);
    this.version = 0;
  }

  /** sources: [{x, z, radius, power}] */
  rebuild(sources) {
    const { grid, res, w, h, values } = this;
    values.fill(0);
    for (const s of sources) {
      const r = s.radius;
      const x0 = Math.max(0, Math.floor((s.x - r) * res)), x1 = Math.min(w - 1, Math.ceil((s.x + r) * res));
      const z0 = Math.max(0, Math.floor((s.z - r) * res)), z1 = Math.min(h - 1, Math.ceil((s.z + r) * res));
      for (let j = z0; j <= z1; j++) {
        for (let i = x0; i <= x1; i++) {
          const px = (i + 0.5) / res, pz = (j + 0.5) / res;
          const d = Math.hypot(px - s.x, pz - s.z);
          if (d >= r) continue;
          if (d > 0.7 && grid.blocksSight(grid.at(px, pz))) continue;
          if (d > 0.7 && grid.traceSight(s.x, s.z, px, pz) === 2) continue;
          const f = 1 - d / r;
          values[j * w + i] += s.power * f * (0.35 + 0.65 * f);
        }
      }
    }
    for (let k = 0; k < values.length; k++) {
      const v = Math.min(1, values[k]);
      this.texels[k * 4] = Math.round(v * 255);
      this.texels[k * 4 + 1] = 0;
      this.texels[k * 4 + 2] = 0;
      this.texels[k * 4 + 3] = 255;
    }
    this.version++;
  }

  at(x, z) {
    const i = Math.floor(x * this.res), j = Math.floor(z * this.res);
    if (i < 0 || j < 0 || i >= this.w || j >= this.h) return 0;
    return Math.min(1, this.values[j * this.w + i]);
  }

  /** 0 in full shadow, 1 when lit enough for a guard to see to full range. */
  exposure(x, z) {
    return Math.min(1, this.at(x, z) / LIGHT.litThreshold);
  }
}
