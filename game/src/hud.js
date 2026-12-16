// The in-mission HUD: district and objective bar, the light and noise gauges, guard speech
// bubbles, tutorial callouts pinned to the world, toasts, and the red edge when a guard is close
// to sure.
import { DISTRICTS } from './levels.js';

const $ = (id) => document.getElementById(id);

export class Hud {
  constructor() {
    this.root = $('hud');
    this.barks = $('barks');
    this.callouts = $('callouts');
    this.toasts = $('toasts');
    this.vignette = $('vignette');
    this.bubbles = new Map();
    this.toastList = [];
  }

  show(on) { this.root.classList.toggle('hidden', !on); this.barks.classList.toggle('hidden', !on); this.callouts.classList.toggle('hidden', !on); }

  setDistrict(m) {
    $('hud-district').textContent = `District ${m.index + 1} of ${DISTRICTS.length}`;
    $('hud-name').textContent = m.district.name;
    this.bubbles.forEach((b) => b.remove());
    this.bubbles.clear();
    this.callouts.innerHTML = '';
    this.toasts.innerHTML = '';
  }

  update(m, exposure, noiseRadius) {
    const p = m.player;
    $('hud-ledger').className = m.ledger.taken ? 'chip done' : 'chip';
    $('hud-ledger').textContent = m.ledger.taken ? 'Ledger taken - reach the sampan' : 'Take the ledger';
    $('hud-coins').textContent = `${m.stats.coins}/${m.coins.length}`;
    $('hud-pebbles').textContent = m.pebbles;
    $('hud-lanterns').textContent = `${m.lanterns.filter((l) => !l.lit).length}/${m.lanterns.length}`;
    const t = Math.floor(m.time);
    $('hud-time').textContent = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
    $('hud-alerts').textContent = m.stats.alerts;
    const lit = exposure > 0.5;
    const gauge = $('hud-light');
    gauge.style.setProperty('--fill', `${Math.round(Math.min(1, exposure) * 100)}%`);
    gauge.className = lit ? 'gauge lit' : 'gauge';
    $('hud-light-label').textContent = lit ? 'LIT - guards see you far' : exposure > 0.15 ? 'DIM' : 'IN SHADOW';
    $('hud-stance').textContent = p.stance === 'crouch' ? 'CROUCHED - silent' : p.stance === 'run' ? 'RUNNING - loud' : 'WALKING';
    $('hud-noise').style.setProperty('--fill', `${Math.round(Math.min(1, noiseRadius / 6) * 100)}%`);
    const sus = m.maxSuspicion();
    const alert = m.anyAlert();
    this.vignette.style.opacity = alert ? 0.85 : Math.max(0, (sus - 0.2) * 1.1).toFixed(2);
    this.vignette.classList.toggle('alert', alert);
    $('hud-detect').style.setProperty('--fill', `${Math.round(sus * 100)}%`);
    $('hud-detect').className = alert ? 'gauge alert' : sus > 0.3 ? 'gauge warn' : 'gauge';
    $('hud-detect-label').textContent = alert ? 'ALARM - break line of sight' : sus > 0.3 ? 'SUSPICIOUS' : 'UNSEEN';
  }

  /** Positions guard speech bubbles above their heads. */
  updateBarks(m, project) {
    for (const g of m.guards) {
      let el = this.bubbles.get(g);
      if (g.barkT > 0 && g.bark && g.bark.length > 2) {
        if (!el) { el = document.createElement('div'); el.className = 'bark'; this.barks.appendChild(el); this.bubbles.set(g, el); }
        el.textContent = g.bark;
        el.classList.toggle('alert', g.state === 'alert');
        const s = project(g.x, g.kindId === 'tower' ? 3.2 : 2.1, g.z);
        el.style.transform = `translate(${s.x}px, ${s.y}px) translate(-50%, -100%)`;
        el.style.opacity = Math.min(1, g.barkT * 2).toFixed(2);
      } else if (el) {
        el.remove();
        this.bubbles.delete(g);
      }
    }
  }

  /** Tutorial callouts: [{text, x, z, y}] pinned to world points. */
  setCallouts(list, project) {
    this.callouts.innerHTML = '';
    for (const c of list) {
      const el = document.createElement('div');
      el.className = `callout ${c.cls ?? ''}`;
      el.innerHTML = c.html;
      const s = project(c.x, c.y ?? 0.2, c.z);
      el.style.left = `${s.x}px`;
      el.style.top = `${s.y}px`;
      this.callouts.appendChild(el);
    }
  }

  toast(text, cls = '') {
    const el = document.createElement('div');
    el.className = `toast ${cls}`;
    el.textContent = text;
    this.toasts.appendChild(el);
    setTimeout(() => el.classList.add('fade'), 1800);
    setTimeout(() => el.remove(), 2600);
  }
}
