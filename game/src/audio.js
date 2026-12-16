// Synthesised sound (WebAudio, no files): soft or loud footsteps per floor, guard steps panned
// and faded by distance so you can hear where they walk, the lantern hiss, pebble clack, the
// rising "?" tone, the alarm sting, pickups, and a night ambience of river and crickets.

export class Sound {
  constructor() {
    this.ctx = null;
    this.volume = 0.7;
    this.muted = false;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.muted ? 0 : this.volume;
    this.master.connect(this.ctx.destination);
    this.noiseBuf = this.ctx.createBuffer(1, this.ctx.sampleRate, this.ctx.sampleRate);
    const d = this.noiseBuf.getChannelData(0);
    let seed = 12345;
    for (let i = 0; i < d.length; i++) { seed = (seed * 16807) % 2147483647; d[i] = (seed / 2147483647) * 2 - 1; }
    this.startAmbience();
  }

  setVolume(v) {
    this.volume = v;
    if (this.master) this.master.gain.value = this.muted ? 0 : v;
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : this.volume;
  }

  out(pan = 0) {
    const p = this.ctx.createStereoPanner();
    p.pan.value = Math.max(-1, Math.min(1, pan));
    p.connect(this.master);
    return p;
  }

  noise(dur, freq, q, gain, pan = 0, type = 'bandpass') {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = freq;
    f.Q.value = q;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f).connect(g).connect(this.out(pan));
    src.start(t, Math.random() * 0.5, dur + 0.05);
  }

  tone(freq, dur, gain, type = 'sine', slide = 0, pan = 0, delay = 0) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out(pan));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  step(surface, loud) {
    const f = { stone: 900, grass: 500, plank: 260, reeds: 1500 }[surface] ?? 800;
    this.noise(0.08, f, 1.5, 0.05 + loud * 0.05);
    if (surface === 'plank') this.tone(140, 0.12, 0.05 * loud, 'triangle', -40);
  }

  guardStep(dist, pan) {
    const g = Math.max(0, 1 - dist / 9);
    if (g <= 0.02) return;
    this.noise(0.1, 320, 2, 0.18 * g * g, pan);
    this.tone(70, 0.09, 0.08 * g * g, 'sine', -20, pan);
  }

  snuff() { this.noise(0.45, 3000, 0.7, 0.12, 0, 'highpass'); }
  relight() { this.noise(0.25, 1200, 1, 0.08); this.tone(520, 0.3, 0.04, 'triangle', 200); }
  pebble(pan) { this.tone(1800, 0.05, 0.12, 'square', -600, pan); this.tone(1300, 0.05, 0.08, 'square', -400, pan, 0.07); }
  suspicious() { this.tone(440, 0.35, 0.08, 'triangle', 260); }
  alert() { this.tone(220, 0.5, 0.18, 'sawtooth', 220); this.tone(330, 0.5, 0.12, 'sawtooth', 330, 0, 0.08); this.noise(0.3, 200, 1, 0.2); }
  lost() { this.tone(330, 0.5, 0.06, 'triangle', -120); }
  nearMiss() { this.tone(180, 0.12, 0.12, 'sine'); this.tone(180, 0.12, 0.12, 'sine', 0, 0, 0.18); }
  coin() { this.tone(1320, 0.12, 0.08, 'triangle'); this.tone(1760, 0.2, 0.08, 'triangle', 0, 0, 0.07); }
  ledger() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.4, 0.07, 'triangle', 0, 0, i * 0.08)); }
  win() { [392, 523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.6, 0.08, 'triangle', 0, 0, i * 0.11)); }
  caught() { this.tone(160, 0.9, 0.15, 'sawtooth', -90); this.noise(0.6, 150, 0.8, 0.2); }
  click() { this.tone(660, 0.06, 0.05, 'triangle'); }

  startAmbience() {
    const ctx = this.ctx;
    const river = ctx.createBufferSource();
    river.buffer = this.noiseBuf;
    river.loop = true;
    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 380;
    const g = ctx.createGain();
    g.gain.value = 0.05;
    river.connect(lp).connect(g).connect(this.master);
    river.start();
    const chirp = () => {
      if (!this.ctx) return;
      const pan = Math.random() * 2 - 1;
      for (let i = 0; i < 3; i++) this.tone(4200 + Math.random() * 300, 0.04, 0.012, 'sine', 0, pan, i * 0.07);
      setTimeout(chirp, 900 + Math.random() * 2600);
    };
    setTimeout(chirp, 1200);
  }
}
