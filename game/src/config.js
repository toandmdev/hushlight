// Tunables for HUSHLIGHT: speeds, senses, noise radii and colours, in tiles and seconds.

export const PLAYER = {
  radius: 0.28,
  walk: 3.0,
  crouch: 1.7,
  run: 5.0,
  stepEvery: 0.8, // tiles walked between footsteps
  stanceNoise: { crouch: 0.25, walk: 1, run: 2.2 },
  stanceSeen: { crouch: 0.6, walk: 1, run: 1.4 },
  pebbleRange: 8,
  snuffReach: 1.45,
};

// How loud each floor is under a footstep (noise radius in tiles at a walk).
export const SURFACE_NOISE = { stone: 2.0, grass: 1.0, plank: 3.2, reeds: 1.4 };

export const NOISE = { pebble: 4.6, snuff: 1.3, relight: 0 };

export const LIGHT = {
  lanternRadius: 4.3,
  carriedRadius: 2.7,
  litThreshold: 0.45, // light at which a guard sees to its full range
};

// Guard kinds. range: sight in light; dark: sight in shadow; fov in degrees;
// notice: how fast the suspicion meter fills per second at point blank.
export const GUARD_KINDS = {
  watch: { name: 'Watchman', walk: 1.5, run: 3.5, range: 6.5, dark: 2.1, fov: 70, notice: 1.0, hearing: 1, relights: true, color: 0xb3262e, trim: 0xe8c46a },
  lamp: { name: 'Lamplighter', walk: 1.35, run: 3.2, range: 5.6, dark: 2.0, fov: 76, notice: 0.9, hearing: 1, relights: true, carries: true, color: 0xd9772b, trim: 0xffe0a0 },
  hound: { name: 'Hound', walk: 2.0, run: 4.6, range: 3.6, dark: 1.8, fov: 120, notice: 1.3, hearing: 1.8, smell: 1.6, relights: false, color: 0x7a5236, trim: 0x3a2618 },
  tower: { name: 'Tower archer', walk: 0, run: 0, range: 9.0, dark: 2.6, fov: 34, notice: 0.8, hearing: 0.6, relights: false, static: true, color: 0x3d6b4a, trim: 0xd8d0a0 },
  captain: { name: 'Captain', walk: 1.7, run: 4.0, range: 7.4, dark: 2.4, fov: 84, notice: 1.15, hearing: 1.2, relights: true, rally: 12, color: 0x40284f, trim: 0xf2c94c },
};

export const DETECT = {
  suspectAt: 0.3, // meter level at which a guard stops and stares
  decay: 0.16, // per second, once out of sight a while
  graceAfterSeen: 1.1,
  loseAfter: 3.6, // seconds of no sight before an alert guard starts searching
  searchTime: 7,
  lookAroundTime: 2.6,
  catchDist: 0.72,
  rallyRadius: 9,
};

export const COLORS = {
  coneCalm: 0xd8ecff,
  coneSuspicious: 0xffc233,
  coneAlert: 0xff3b30,
  coneSearch: 0xff8a3d,
  player: 0x47e0c8,
  wallSide: 0xd9a441,
  wallTop: 0x9b3d26,
  water: 0x0b2a3a,
  exit: 0x5dff9a,
  ledger: 0xffd45e,
};
