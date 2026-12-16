// Saved progress in localStorage: best marks per district, feats earned, lifetime totals and settings.
import { DISTRICTS } from './levels.js';
import { FEATS } from './feats.js';

const KEY = 'hushlight-save-v1';

function fresh() {
  return { best: {}, feats: {}, totals: { snuffed: 0, lured: 0, pebbles: 0, escapes: 0, nearMisses: 0, caught: 0 }, settings: { volume: 0.7, hints: true, muted: false } };
}

export class Progress {
  constructor(storage = safeStorage()) {
    this.storage = storage;
    this.data = fresh();
    try {
      const raw = storage && storage.getItem(KEY);
      if (raw) this.data = { ...fresh(), ...JSON.parse(raw) };
    } catch { this.data = fresh(); }
  }

  save() {
    try { this.storage && this.storage.setItem(KEY, JSON.stringify(this.data)); } catch { /* private mode */ }
  }

  unlocked(i) {
    if (i === 0) return true;
    const prev = this.data.best[DISTRICTS[i - 1].id];
    return !!(prev && prev.medals.escaped);
  }

  marks(id) {
    const b = this.data.best[id];
    if (!b) return 0;
    return ['escaped', 'unalarmed', 'ghost'].filter((k) => b.medals[k]).length;
  }

  totalMarks() {
    return DISTRICTS.reduce((n, d) => n + this.marks(d.id), 0);
  }

  /** Records a finished run and returns the feats it newly earned. */
  record(mission) {
    const d = mission.district;
    const medals = mission.medals();
    const st = mission.stats;
    const t = this.data.totals;
    t.snuffed += st.snuffed;
    t.lured += st.lured;
    t.pebbles += st.pebbles;
    t.nearMisses += st.nearMisses;
    if (medals.escaped) t.escapes++;
    if (mission.status === 'caught') t.caught++;
    const prev = this.data.best[d.id];
    if (medals.escaped) {
      const merged = { escaped: true, unalarmed: medals.unalarmed || !!prev?.medals.unalarmed, ghost: medals.ghost || !!prev?.medals.ghost };
      this.data.best[d.id] = {
        medals: merged,
        time: Math.min(prev?.time ?? Infinity, mission.time),
        coins: Math.max(prev?.coins ?? 0, st.coins),
      };
    }
    const run = { id: d.id, medals, stats: st, time: mission.time, par: d.par, coinsTotal: mission.coins.length };
    const earned = [];
    for (const f of FEATS) {
      if (this.data.feats[f.id]) continue;
      if (f.test(run, this.data)) { this.data.feats[f.id] = Date.now(); earned.push(f); }
    }
    this.save();
    return earned;
  }
}

function safeStorage() {
  try { return window.localStorage; } catch { return null; }
}
