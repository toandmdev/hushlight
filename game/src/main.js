// HUSHLIGHT boot and game loop: loads districts, runs the mission, turns mission events into
// effects, sound and HUD, and moves between title, briefing, play, pause and results.
import { createRenderer, Stage } from './stage.js';
import { Mission } from './mission.js';
import { DISTRICTS } from './levels.js';
import { PlayerView, GuardView } from './actors.js';
import { Effects } from './fx.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { Progress } from './progress.js';
import { Hud } from './hud.js';
import { Screens } from './screens.js';
import { tutorialCallouts } from './tutorial.js';
import { makeRng } from './rng.js';
import { NOISE } from './config.js';
import { runShot } from './shots.js';
import { PatrolTrails } from './routes.js';

const IDLE = { moveX: 0, moveZ: 0, run: false, crouchToggled: false, interact: false, throwAt: null };

export class Game {
  constructor() {
    this.canvas = document.getElementById('view');
    this.renderer = createRenderer(this.canvas);
    this.input = new Input(this.canvas);
    this.sound = new Sound();
    this.progress = new Progress();
    this.sound.setVolume(this.progress.data.settings.volume);
    this.sound.setMuted(!!this.progress.data.settings.muted);
    this.hud = new Hud();
    this.screens = new Screens((a, arg) => this.action(a, arg));
    this.mode = 'title';
    this.lastNoise = 0;
    this.resize();
    window.addEventListener('resize', () => this.resize());
    window.addEventListener('pointerdown', () => this.sound.unlock());
    window.addEventListener('keydown', () => this.sound.unlock());
  }

  resize() {
    const w = window.innerWidth, h = window.innerHeight;
    this.width = w;
    this.height = h;
    this.renderer.setSize(w, h, false);
    this.canvas.style.width = `${w}px`;
    this.canvas.style.height = `${h}px`;
    if (this.stage) this.stage.resize(w, h);
  }

  load(index, { attract = false, seed = 7 } = {}) {
    if (this.stage) this.stage.dispose();
    this.mission = new Mission(DISTRICTS[index], index, seed);
    this.mission.player.hidden = attract;
    this.stage = new Stage(this.renderer, this.mission);
    this.stage.resize(this.width, this.height);
    this.playerView = new PlayerView(this.stage.scene);
    this.playerView.group.visible = !attract;
    this.guardViews = this.mission.guards.map((g) => new GuardView(this.stage.scene, g));
    this.patrolTrails = new PatrolTrails(this.stage.scene, this.mission.grid, this.mission.guards);
    this.patrolTrails.group.visible = !attract;
    this.effects = new Effects(this.stage.scene, makeRng(seed + 99));
    this.hud.setDistrict(this.mission);
    this.endTimer = 0;
  }

  action(a, arg) {
    this.sound.click();
    switch (a) {
      case 'play': {
        let i = 0;
        while (i + 1 < DISTRICTS.length && this.progress.unlocked(i + 1)) i++;
        this.toBrief(i);
        break;
      }
      case 'districts': this.mode = 'menu'; this.hud.show(false); this.screens.districts(this.progress); break;
      case 'title': this.toTitle(); break;
      case 'help': this.screens.help(this.mode === 'paused' ? 'resume-pause' : 'title'); break;
      case 'resume-pause': this.screens.pause(); break;
      case 'feats': this.screens.feats(this.progress); break;
      case 'brief': this.toBrief(Number(arg)); break;
      case 'start': this.startMission(Number(arg)); break;
      case 'retry': this.startMission(this.mission.index); break;
      case 'next': this.toBrief(this.mission.index + 1); break;
      case 'resume': this.mode = 'play'; this.screens.hide(); break;
      case 'mute':
        this.progress.data.settings.muted = !this.progress.data.settings.muted;
        this.sound.setMuted(this.progress.data.settings.muted);
        this.progress.save();
        break;
    }
  }

  toTitle() {
    this.mode = 'title';
    this.load(3, { attract: true });
    this.hud.show(false);
    this.screens.title(this.progress);
  }

  toBrief(i) {
    this.mode = 'menu';
    this.load(i, { attract: true });
    this.hud.show(false);
    this.screens.brief(i);
  }

  startMission(i) {
    this.load(i);
    this.mode = 'play';
    this.screens.hide();
    this.hud.show(true);
    this.hud.toast(DISTRICTS[i].name, 'big');
  }

  project = (x, y, z) => this.stage.project(x, y, z, this.width, this.height);

  handleEvents() {
    const m = this.mission;
    const p = m.player;
    const fx = this.effects;
    const live = this.mode === 'play';
    for (const e of m.events) {
      switch (e.type) {
        case 'step':
          fx.ring('step', e.x, e.z, e.radius);
          this.lastNoise = e.radius;
          if (live) this.sound.step(e.surface, e.radius / 3);
          break;
        case 'guardStep': {
          fx.ring('guardStep', e.x, e.z, 1.1);
          if (live) this.sound.guardStep(Math.hypot(e.x - p.x, e.z - p.z), (e.x - p.x) / 8);
          break;
        }
        case 'throw': fx.throwPebble(e.from, e.to, e.dur); break;
        case 'pebble': fx.ring('pebble', e.x, e.z, NOISE.pebble); if (live) this.sound.pebble((e.x - p.x) / 8); break;
        case 'snuff':
          fx.ring('snuff', e.lantern.x, e.lantern.z, NOISE.snuff);
          fx.puff(e.lantern.x, 1.5, e.lantern.z, 0x9a9aa8, 8, 0.3, 0.7, 0.6);
          if (live) this.sound.snuff();
          break;
        case 'relit':
          fx.puff(e.lantern.x, 1.4, e.lantern.z, 0xffa040, 10, 0.8, 0.9, 0.35);
          if (live) { this.sound.relight(); if (e.guard && m.stats.lured && e.lantern) this.hud.toast(`${e.guard.name} relit the lantern`); }
          break;
        case 'suspicious': if (live) this.sound.suspicious(); break;
        case 'alert':
          fx.ring('alarm', e.guard.x, e.guard.z, 9);
          if (live) { this.sound.alert(); this.stage.shake = 0.35; this.hud.toast('ALARM', 'alert'); }
          break;
        case 'lost': if (live) { this.sound.lost(); this.hud.toast('They lost you. Stay hidden.'); } break;
        case 'nearMiss': if (live) { this.sound.nearMiss(); this.hud.toast('Near miss', 'warn'); } break;
        case 'coin': fx.puff(e.coin.x, 0.5, e.coin.z, 0xffffff, 6, 0.6, 0.8, 0.25); if (live) this.sound.coin(); break;
        case 'ledger': if (live) { this.sound.ledger(); this.hud.toast('Ledger taken. Now the sampan.', 'good'); } break;
        case 'hint': if (live) this.hud.toast(e.text); break;
        case 'won': if (live) { this.sound.win(); this.endTimer = 1.2; } break;
        case 'caught': if (live) { this.sound.caught(); this.stage.shake = 0.5; this.endTimer = 1.4; } break;
      }
    }
    m.events.length = 0;
  }

  finish() {
    const earned = this.progress.record(this.mission);
    this.mode = 'results';
    this.hud.show(false);
    this.screens.results(this.mission, earned, this.progress);
  }

  step(dt) {
    const inp = this.input;
    if (this.mode === 'play') {
      if (inp.was('Escape') || inp.was('KeyP')) { this.mode = 'paused'; this.screens.pause(); }
      if (inp.was('KeyH')) { this.progress.data.settings.hints = !this.progress.data.settings.hints; this.progress.save(); }
      if (inp.was('KeyM')) this.action('mute');
    } else if (this.mode === 'paused' && inp.was('Escape')) {
      this.action('resume');
    }
    if (this.mode === 'play' || this.mode === 'title' || this.mode === 'menu' || this.mode === 'results') {
      const controls = this.mode === 'play' ? inp.read((x, y) => this.stage.pick(x, y, this.width, this.height)) : IDLE;
      if (this.mode !== 'play') inp.clicks.length = 0;
      this.mission.update(dt, controls);
      this.handleEvents();
      if (this.endTimer > 0) { this.endTimer -= dt; if (this.endTimer <= 0) this.finish(); }
    }
    inp.endFrame();
    this.lastNoise = Math.max(0, this.lastNoise - dt * 4);
    this.draw(dt);
  }

  draw(dt) {
    const m = this.mission;
    this.stage.update(dt);
    const exposure = m.light.exposure(m.player.x, m.player.z);
    this.playerView.update(m.player, exposure, this.stage.time);
    for (const v of this.guardViews) v.update(m.grid, this.stage.time);
    this.patrolTrails.update(m.player, this.stage.time);
    this.effects.update(dt);
    if (this.mode === 'play' || this.mode === 'shot') {
      this.hud.update(m, exposure, this.lastNoise);
      this.hud.updateBarks(m, this.project);
      const hints = this.progress.data.settings.hints && m.time < 45;
      this.hud.setCallouts(hints ? tutorialCallouts(m) : [], this.project);
    }
    this.stage.render();
  }

  run() {
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.step(dt);
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
}

const game = new Game();
window.hushlight = game;
const params = new URLSearchParams(location.search);
if (params.get('shot')) {
  runShot(game, params.get('shot'), Number(params.get('seed') ?? 1));
} else {
  game.toTitle();
  game.run();
}
