// Menu screens drawn over the 3D view: title, district map, briefing, results, pause, how to
// play and feats. Buttons carry data-action; the game decides what each does.
import { DISTRICTS } from './levels.js';
import { FEATS } from './feats.js';
import { GUARD_KINDS } from './config.js';

const el = () => document.getElementById('overlay');

function medalRow(medals) {
  const m = (on, label) => `<span class="medal ${on ? 'on' : ''}">${label}</span>`;
  return `<div class="medals">${m(medals.escaped, 'Escaped')}${m(medals.unalarmed, 'No alarm')}${m(medals.ghost, 'Ghost')}</div>`;
}

export class Screens {
  constructor(onAction) {
    this.onAction = onAction;
    el().addEventListener('click', (e) => {
      const b = e.target.closest('[data-action]');
      if (b && !b.disabled) onAction(b.dataset.action, b.dataset.arg);
    });
  }

  hide() { el().className = 'hidden'; el().innerHTML = ''; }

  show(html, cls = '') {
    el().className = `screen ${cls}`;
    el().innerHTML = html;
  }

  title(progress) {
    const started = Object.keys(progress.data.best).length > 0;
    this.show(`
      <div class="title-card">
        <div class="logo">HUSH<span>LIGHT</span></div>
        <div class="tagline">Light is the only thing that sees you.</div>
        <div class="sub">A night thief in the lantern port of Hoi Lam. Snuff a lantern to make shadow, but every guard who passes a cold lantern walks over to relight it.</div>
        <div class="menu">
          <button data-action="play">${started ? 'Continue' : 'Begin the night'}</button>
          <button data-action="districts">Districts</button>
          <button data-action="help">How to play</button>
          <button data-action="feats">Feats ${Object.keys(progress.data.feats).length}/${FEATS.length}</button>
        </div>
        <div class="facts">${DISTRICTS.length} districts · ${Object.keys(GUARD_KINDS).length} kinds of guard · 3 marks per district · ${FEATS.length} feats</div>
      </div>`, 'title');
  }

  districts(progress) {
    const cards = DISTRICTS.map((d, i) => {
      const open = progress.unlocked(i);
      const b = progress.data.best[d.id];
      const kinds = [...new Set(d.guards.map((g) => GUARD_KINDS[g.kind].name))].join(', ');
      return `<button class="district ${open ? '' : 'locked'}" data-action="brief" data-arg="${i}" ${open ? '' : 'disabled'}>
        <div class="num">${i + 1}</div>
        <div class="dname">${d.name}</div>
        <div class="dmeta">${d.guards.length} guards · ${kinds}</div>
        ${b ? medalRow(b.medals) : `<div class="dmeta">${open ? 'Not yet escaped' : 'Escape the district before'}</div>`}
        ${b ? `<div class="dmeta">Best ${b.time.toFixed(1)} s · par ${d.par} s</div>` : ''}
      </button>`;
    }).join('');
    this.show(`<h1>The districts of Hoi Lam</h1><div class="grid8">${cards}</div>
      <div class="menu row"><button data-action="title">Back</button></div>`, 'districts');
  }

  brief(i) {
    const d = DISTRICTS[i];
    const kinds = [...new Set(d.guards.map((g) => g.kind))];
    const guards = kinds.map((k) => {
      const g = GUARD_KINDS[k];
      return `<li><b>${g.name}</b>: sees ${g.range} tiles in light, ${g.dark} in shadow, ${g.fov}° wide${g.carries ? '; carries a lantern' : ''}${g.smell ? '; smells you close' : ''}${g.static ? '; never leaves the tower' : ''}${g.rally ? '; his shout brings everyone' : ''}</li>`;
    }).join('');
    this.show(`
      <div class="brief">
        <div class="kicker">District ${i + 1} of ${DISTRICTS.length}</div>
        <h1>${d.name}</h1>
        <p class="quote">${d.brief}</p>
        <ul class="guards">${guards}</ul>
        <p class="dmeta">${d.pebbles} pebbles · par ${d.par} s · take the ledger, then reach the sampan unseen</p>
        <div class="menu row"><button data-action="start" data-arg="${i}">Slip in</button><button data-action="districts">Back</button></div>
      </div>`, 'brief-screen');
  }

  results(mission, earned, progress) {
    const won = mission.status === 'won';
    const s = mission.stats;
    const d = mission.district;
    const line = (k, v) => `<div class="stat"><span>${k}</span><b>${v}</b></div>`;
    const featHtml = earned.length ? `<div class="feats-new">${earned.map((f) => `<div class="feat on"><b>${f.name}</b><span>${f.desc}</span></div>`).join('')}</div>` : '';
    const next = mission.index + 1 < DISTRICTS.length && progress.unlocked(mission.index + 1);
    this.show(`
      <div class="results ${won ? 'won' : 'lost'}">
        <div class="kicker">${d.name}</div>
        <h1>${won ? 'Slipped away' : `Caught by ${mission.caughtBy?.name ?? 'the watch'}`}</h1>
        ${medalRow(mission.medals())}
        <div class="stats">
          ${line('Time', `${mission.time.toFixed(1)} s (par ${d.par})`)}
          ${line('Times spotted', s.spotted)}
          ${line('Alarms raised', s.alerts)}
          ${line('Near misses', s.nearMisses)}
          ${line('Lanterns snuffed', s.snuffed)}
          ${line('Guards lured to relight', s.lured)}
          ${line('Pebbles thrown', s.pebbles)}
          ${line('Coins', `${s.coins}/${mission.coins.length}`)}
        </div>
        ${featHtml}
        <div class="menu row">
          <button data-action="retry">${won ? 'Play again' : 'Try again'}</button>
          ${won && next ? '<button data-action="next">Next district</button>' : ''}
          <button data-action="districts">Districts</button>
        </div>
      </div>`, 'results-screen');
  }

  pause() {
    this.show(`<div class="brief"><h1>Paused</h1>
      <div class="menu"><button data-action="resume">Resume</button><button data-action="retry">Restart district</button>
      <button data-action="help">How to play</button><button data-action="mute">Sound on/off</button><button data-action="districts">Districts</button></div></div>`, 'pause');
  }

  help(back) {
    this.show(`<div class="brief help">
      <h1>How to play</h1>
      <ul>
        <li><b>WASD / arrows</b> move. <b>Shift</b> run (loud). <b>C</b> or <b>Ctrl</b> crouch (silent, slow, hides you behind crates and in reeds).</li>
        <li><b>E</b> or <b>Space</b> snuff a lantern you stand beside. <b>Left click</b> throw a pebble where you point: guards walk over to check.</li>
        <li><b>Light</b>: warm ground is lit. A guard sees you across its whole cone in light, but only to the bright core of the cone in shadow.</li>
        <li><b>Cones</b> are clipped by walls and sacks. Low crates block sight only while you crouch.</li>
        <li><b>Rings</b> show sound. Your rings are as wide as the distance guards hear: planks are loud, grass is soft. Red rings are guard footsteps.</li>
        <li><b>Suspicion</b> fills the ring over a guard's head. At ? it stops and stares, then comes to look. At ! it raises the alarm and chases. Break line of sight and it searches, then gives up.</li>
        <li><b>Cold lanterns</b>: a guard who sees one walks over and relights it. Snuff one to pull a guard off its round.</li>
        <li>Take the <b>ledger</b>, then reach the <b>sampan</b>. Marks: Escaped, No alarm, Ghost (never spotted).</li>
        <li><b>Esc</b> pause · <b>H</b> hints on/off · <b>M</b> mute.</li>
      </ul>
      <div class="menu row"><button data-action="${back}">Back</button></div></div>`, 'help-screen');
  }

  feats(progress) {
    const list = FEATS.map((f) => `<div class="feat ${progress.data.feats[f.id] ? 'on' : ''}"><b>${f.name}</b><span>${f.desc}</span></div>`).join('');
    this.show(`<h1>Feats ${Object.keys(progress.data.feats).length} / ${FEATS.length}</h1><div class="feat-grid">${list}</div>
      <div class="menu row"><button data-action="title">Back</button></div>`, 'feats-screen');
  }
}
