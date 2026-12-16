// The tile grid of a district: parsing the authored map, what blocks feet, sight and light,
// line-of-sight traces and shortest paths for guards.

export const T = { FLOOR: 0, WALL: 1, CRATE: 2, STACK: 3, REEDS: 4, WATER: 5, LANTERN: 6, PLANK: 7, EXIT: 8, GRASS: 9 };

const CHAR_TILE = {
  '#': T.WALL, '.': T.FLOOR, ',': T.GRASS, '=': T.PLANK, c: T.CRATE, b: T.STACK,
  '"': T.REEDS, '~': T.WATER, L: T.LANTERN, P: T.FLOOR, K: T.FLOOR, $: T.FLOOR, E: T.EXIT,
};

export const SIGHT = { CLEAR: 0, LOW: 1, BLOCKED: 2 };

export class Grid {
  constructor(rows) {
    this.h = rows.length;
    this.w = rows[0].length;
    this.tiles = new Uint8Array(this.w * this.h);
    this.start = null;
    this.ledger = null;
    this.coins = [];
    this.lanterns = [];
    this.exits = [];
    rows.forEach((row, z) => {
      if (row.length !== this.w) console.warn(`map row ${z} is ${row.length} wide, not ${this.w}`);
      for (let x = 0; x < this.w; x++) {
        const ch = row[x] ?? '#';
        const t = CHAR_TILE[ch] ?? T.FLOOR;
        this.tiles[z * this.w + x] = t;
        const c = { x: x + 0.5, z: z + 0.5 };
        if (ch === 'P') this.start = c;
        else if (ch === 'K') this.ledger = c;
        else if (ch === '$') this.coins.push(c);
        else if (ch === 'L') this.lanterns.push(c);
        else if (ch === 'E') this.exits.push(c);
      }
    });
  }

  at(x, z) {
    const ix = Math.floor(x), iz = Math.floor(z);
    if (ix < 0 || iz < 0 || ix >= this.w || iz >= this.h) return T.WALL;
    return this.tiles[iz * this.w + ix];
  }

  walkable(x, z) {
    const t = this.at(x, z);
    return t === T.FLOOR || t === T.GRASS || t === T.PLANK || t === T.REEDS || t === T.EXIT;
  }

  blocksSight(t) {
    return t === T.WALL || t === T.STACK;
  }

  surfaceAt(x, z) {
    const t = this.at(x, z);
    if (t === T.PLANK || t === T.EXIT) return 'plank';
    if (t === T.GRASS) return 'grass';
    if (t === T.REEDS) return 'reeds';
    return 'stone';
  }

  /** Walks the segment a->b; BLOCKED by walls and stacks, LOW when it crosses a crate. */
  traceSight(ax, az, bx, bz) {
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    const steps = Math.max(1, Math.ceil(len / 0.12));
    let low = false;
    const sx = Math.floor(ax), sz = Math.floor(az), ex = Math.floor(bx), ez = Math.floor(bz);
    for (let i = 1; i < steps; i++) {
      const x = ax + (dx * i) / steps, z = az + (dz * i) / steps;
      const ix = Math.floor(x), iz = Math.floor(z);
      if ((ix === sx && iz === sz) || (ix === ex && iz === ez)) continue;
      const t = this.at(x, z);
      if (this.blocksSight(t)) return SIGHT.BLOCKED;
      if (t === T.CRATE) low = true;
    }
    return low ? SIGHT.LOW : SIGHT.CLEAR;
  }

  /** Distance a ray travels from (x,z) at angle a before a wall or stack stops it. */
  castRay(x, z, a, maxDist) {
    const cx = Math.cos(a), cz = Math.sin(a);
    const step = 0.1;
    for (let d = step; d <= maxDist; d += step) {
      if (this.blocksSight(this.at(x + cx * d, z + cz * d))) return Math.max(0, d - step * 0.5);
    }
    return maxDist;
  }

  /** Breadth-first shortest path on walkable tiles, 8 directions, no corner cutting. */
  path(fromX, fromZ, toX, toZ) {
    const w = this.w;
    const sx = Math.floor(fromX), sz = Math.floor(fromZ);
    let tx = Math.floor(toX), tz = Math.floor(toZ);
    if (!this.walkable(tx + 0.5, tz + 0.5)) {
      const near = this.nearestWalkable(tx, tz);
      if (!near) return [];
      [tx, tz] = near;
    }
    const start = sz * w + sx, goal = tz * w + tx;
    const prev = new Int32Array(w * this.h).fill(-1);
    prev[start] = start;
    const queue = [start];
    const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];
    for (let qi = 0; qi < queue.length; qi++) {
      const cur = queue[qi];
      if (cur === goal) break;
      const cx = cur % w, cz = (cur - cx) / w;
      for (const [dx, dz] of dirs) {
        const nx = cx + dx, nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= w || nz >= this.h) continue;
        const ni = nz * w + nx;
        if (prev[ni] !== -1 || !this.walkable(nx + 0.5, nz + 0.5)) continue;
        if (dx && dz && (!this.walkable(cx + dx + 0.5, cz + 0.5) || !this.walkable(cx + 0.5, cz + dz + 0.5))) continue;
        prev[ni] = cur;
        queue.push(ni);
      }
    }
    if (prev[goal] === -1) return [];
    const out = [];
    for (let c = goal; c !== start; c = prev[c]) out.push({ x: (c % w) + 0.5, z: Math.floor(c / w) + 0.5 });
    out.reverse();
    if (out.length) out[out.length - 1] = this.walkable(toX, toZ) ? { x: toX, z: toZ } : out[out.length - 1];
    return out;
  }

  nearestWalkable(tx, tz) {
    for (let r = 1; r < 4; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (this.walkable(tx + dx + 0.5, tz + dz + 0.5)) return [tx + dx, tz + dz];
        }
      }
    }
    return null;
  }
}
