// Deterministic scenes for the screenshots (?shot=<name>&seed=<n>): each stages a real moment of
// play with the game's own code, steps the visuals a fixed number of frames and stops.
import { FEATS } from './feats.js';

function stageGuard(g, x, z, facingDeg, state, sus, bark) {
  g.x = x; g.z = z;
  g.facing = (facingDeg * Math.PI) / 180;
  g.state = state;
  g.sus = sus;
  g.path = [];
  if (bark) { g.bark = bark; g.barkT = 2; }
}

function settle(game, frames) {
  for (let i = 0; i < frames; i++) game.draw(1 / 60);
}

const SHOTS = {
  // The cover: the first district mid-run, every part of a stealth level labelled.
  play(game, seed) {
    game.load(0, { seed });
    game.mode = 'shot';
    game.hud.show(true);
    const m = game.mission;
    const p = m.player;
    Object.assign(p, { x: 16.7, z: 14.4, crouched: true, stance: 'crouch', facing: -0.3, moving: false });
    const [bao, khanh] = m.guards;
    stageGuard(bao, 21.6, 12.4, 168, 'suspicious', 0.55, 'Hm? Who is there?');
    const lamp = m.lanterns.find((l) => l.x === 12.5 && l.z === 3.5);
    lamp.lit = false;
    lamp.claimedBy = khanh;
    stageGuard(khanh, 15.6, 4.6, 195, 'relight', 0.1, 'Who put this out?');
    khanh.lantern = lamp;
    m.time = 14;
    m.pebbles = 2;
    m.stats.snuffed = 1;
    m.rebuildLight();
    // the route walked so far: from the start along the south wall, past the lit lantern, into shadow
    const walked = [[2.6, 15.4], [4.6, 16.2], [8.2, 16.0], [10.3, 14.6], [12.6, 15.7], [15.4, 15.6], [p.x, p.z]];
    game.playerView.seedTrail(walked, (x, z) => m.light.exposure(x, z) > 0.5);
    game.effects.ring('step', p.x, p.z, 0.6);
    game.effects.ring('guardStep', bao.x + 0.2, bao.z, 1.1);
    game.effects.ring('guardStep', khanh.x, khanh.z, 1.1);
    game.effects.puff(lamp.x, 1.5, lamp.z, 0x9a9aa8, 8, 0.3, 0.7, 0.6);
    game.lastNoise = 0.6;
    settle(game, 22);
  },

  // A chase in the Customs House: the alarm is up and the captain's shout brought the watch.
  chase(game, seed) {
    game.load(4, { seed });
    game.mode = 'shot';
    game.hud.show(true);
    const m = game.mission;
    const p = m.player;
    Object.assign(p, { x: 16.2, z: 15.4, stance: 'run', crouched: false, facing: 0.1, moving: true });
    m.ledger.taken = true;
    const [lac, tien, minh, bon] = m.guards;
    stageGuard(tien, 12.6, 15.5, 4, 'alert', 1, 'There! Intruder!');
    stageGuard(lac, 13.5, 13.2, 40, 'alert', 1, 'Seal the gates!');
    stageGuard(minh, 10.5, 12.4, 20, 'investigate', 0.6, null);
    stageGuard(bon, 22.5, 12.5, 200, 'search', 0.7, 'Where did they go?');
    m.time = 48;
    m.stats.alerts = 1;
    m.stats.spotted = 2;
    m.rebuildLight();
    game.effects.ring('step', p.x - 0.5, p.z, 4.4);
    game.effects.ring('alarm', tien.x, tien.z, 9);
    game.effects.ring('guardStep', lac.x, lac.z, 1.1);
    game.lastNoise = 4.4;
    game.stage.shake = 0;
    settle(game, 26);
  },

  // The hook: a snuffed lantern pulls the lamplighter off her round while the thief slips past.
  lure(game, seed) {
    game.load(1, { seed });
    game.mode = 'shot';
    game.hud.show(true);
    const m = game.mission;
    const p = m.player;
    Object.assign(p, { x: 18.5, z: 5.5, crouched: true, stance: 'crouch', facing: -1.4, moving: true });
    const lamp = m.lanterns.find((l) => l.x === 15.5 && l.z === 6.5);
    lamp.lit = false;
    lamp.claimedBy = m.guards[0];
    const [hien, duc, lam] = m.guards;
    stageGuard(hien, 13.4, 7.5, -25, 'relight', 0.15, 'Who put this out?');
    hien.lantern = lamp;
    stageGuard(duc, 8.5, 13.5, 0, 'patrol', 0, null);
    stageGuard(lam, 15.5, 10.5, 200, 'patrol', 0, null);
    m.notes = [
      { html: '<b>COLD LANTERN</b> snuffed: the lamplighter leaves her round to relight it', x: lamp.x, z: lamp.z + 0.7, y: 0, cls: 'lantern below' },
      { html: '<b>YOU</b> slip past in the new shadow', x: p.x + 1.2, z: p.z + 0.9, y: 0, cls: 'below' },
    ];
    m.time = 31;
    m.stats.snuffed = 2;
    m.pebbles = 3;
    m.rebuildLight();
    game.effects.ring('step', p.x, p.z, 0.5);
    game.effects.ring('snuff', lamp.x, lamp.z, 1.3);
    game.effects.puff(lamp.x, 1.5, lamp.z, 0x9a9aa8, 8, 0.3, 0.7, 0.6);
    game.effects.ring('guardStep', hien.x, hien.z, 1.1);
    game.effects.ring('guardStep', duc.x, duc.z, 1.1);
    game.lastNoise = 0.5;
    settle(game, 24);
  },

  // The results card after a clean escape from the Lantern Bridge.
  results(game, seed) {
    game.load(3, { seed });
    const m = game.mission;
    m.player.hidden = false;
    for (let i = 0; i < 240; i++) m.update(1 / 60, { moveX: 0, moveZ: 0, run: false, crouchToggled: false, interact: false, throwAt: null });
    m.events.length = 0;
    m.status = 'won';
    m.time = 96.4;
    Object.assign(m.stats, { spotted: 1, alerts: 0, nearMisses: 1, snuffed: 3, lured: 2, pebbles: 1, coins: 1 });
    m.ledger.taken = true;
    game.mode = 'results';
    const earned = game.progress.record(m).slice(0, 4);
    game.hud.show(false);
    game.screens.results(m, earned.length ? earned : FEATS.slice(0, 3), game.progress);
    settle(game, 10);
  },

  title(game) {
    game.toTitle();
    for (let i = 0; i < 300; i++) game.mission.update(1 / 60, { moveX: 0, moveZ: 0, run: false, crouchToggled: false, interact: false, throwAt: null });
    settle(game, 10);
  },
};

export function runShot(game, name, seed) {
  (SHOTS[name] ?? SHOTS.play)(game, seed);
  window.__shotReady = true;
}
