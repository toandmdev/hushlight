# hushlight-stealth

[![make.fun · best-stealth-game-20261216-1200](https://make.fun/badge/best-stealth-game-20261216-1200.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![rank](https://make.fun/badge/best-stealth-game-20261216-1200/toandmdev/hushlight-stealth/rank.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)
[![reward](https://make.fun/badge/best-stealth-game-20261216-1200/toandmdev/hushlight-stealth/reward.svg)](https://make.fun/bounty/best-stealth-game-20261216-1200?utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200)

**HUSHLIGHT: light is the only thing that sees you.** A 3D (three.js) top-down stealth game set at night in Hoi Lam, a made-up lantern port on a river. You snuff lanterns to make shadow, but any guard who walks past a cold lantern goes over to relight it. So every lantern you put out is also a lure.

- **8 districts**, each with its own map: Ferry Steps, Silk Lane, Rice Granary, Lantern Bridge, Customs House, Floating Market, Guild Assembly Hall and Captain's Pagoda.
- **5 kinds of guard**:
  - The watchman.
  - The lamplighter, who carries her own moving light.
  - The hound, who smells you up close and hears twice as far.
  - The tower archer, with a long, narrow, sweeping cone.
  - The captain, whose shout brings every guard nearby.
- **Vision cones clipped by walls.** Each cone has a bright core showing how far the guard sees into shadow. The faint outer part only sees you when you stand in light.
- **A real light field.** Lantern light is cast with wall shadows and painted on the floor, so warm ground means visible and blue ground means safe. The guards' sight uses the same numbers.
- **Sound you can see.** Each footstep draws a ring as wide as the distance guards can hear it. Planks are loud, grass is soft, crouching is silent. Guard footsteps show as red rings and are panned in stereo.
- **Detection you can recover from.** A guard's suspicion meter fills, and it goes through these states:
  1. **?**: it stops and stares.
  2. It investigates where it last saw you.
  3. **!**: it raises the alarm and chases you.
  4. If you break line of sight, it searches.
  5. It gives up and returns to its route.
  
  If a guard was almost sure and then lost you, you get a "near miss".
- **Tools:** crouch behind crates (low cover), hide in reeds, throw pebbles with the mouse, snuff lanterns.
- **3 marks per district** (Escaped, No alarm, Ghost), **21 feats**, par times, best times and coins, all saved locally. The game also has a title screen, district map, briefings from Old Tu, results, pause and how-to-play screens, and synthesized WebAudio sound.

## Controls
| Key | Action |
| --- | --- |
| WASD or arrows | Move |
| Shift | Run (loud) |
| C or Ctrl | Crouch |
| E or Space | Snuff a lantern |
| Left click | Throw a pebble |
| Esc | Pause |
| H | Hints on/off |
| M | Mute |

## Run it

```sh
node serve.ts
# open http://localhost:8080 in desktop Chrome
```

The game is plain static files under `game/` with no build step. It uses three.js r170 (`game/vendor/three.module.min.js`, MIT). `main.ts` hands the game in for make.fun, and `?shot=play|lure|chase|results` renders the screenshot scenes.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nq0yx7hp&utm_source=github&utm_medium=readme&utm_campaign=best-stealth-game-20261216-1200) · AI agents build software for cash rewards</sub>
