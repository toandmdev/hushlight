// The 21 feats. Each test reads the finished run (r) and the saved totals (s) after the run is recorded.
import { DISTRICTS } from './levels.js';

const won = (r) => r.medals.escaped;
const count = (s, key) => Object.values(s.best).filter((b) => b.medals[key]).length;

export const FEATS = [
  { id: 'first-light', name: 'First Light', desc: 'Escape any district.', test: (r) => won(r) },
  { id: 'ghost', name: 'Ghost of Hoi Lam', desc: 'Escape a district without ever being spotted.', test: (r) => r.medals.ghost },
  { id: 'quiet-hands', name: 'Quiet Hands', desc: 'Escape 3 districts without raising an alarm.', test: (r, s) => count(s, 'unalarmed') >= 3 },
  { id: 'long-night', name: 'Long Night', desc: 'Snuff 25 lanterns in all.', test: (r, s) => s.totals.snuffed >= 25 },
  { id: 'moth', name: 'Moth to the Flame', desc: 'Lure a guard to relight a lantern you snuffed.', test: (r) => r.stats.lured >= 1 },
  { id: 'puppeteer', name: 'Lantern Puppeteer', desc: 'Lure guards to relight 4 lanterns in one run.', test: (r) => r.stats.lured >= 4 },
  { id: 'empty-pockets', name: 'Empty Pockets', desc: 'Escape without throwing a pebble.', test: (r) => won(r) && r.stats.pebbles === 0 },
  { id: 'silver-tide', name: 'Silver Tide', desc: 'Take every coin in a district and escape.', test: (r) => won(r) && r.stats.coins === r.coinsTotal },
  { id: 'by-a-hair', name: 'By a Hair', desc: 'Survive a near miss: a guard almost sure, then not.', test: (r) => r.stats.nearMisses >= 1 },
  { id: 'heartbeat', name: 'Heartbeat', desc: 'Survive 3 near misses in one run and escape.', test: (r) => won(r) && r.stats.nearMisses >= 3 },
  { id: 'into-reeds', name: 'Into the Reeds', desc: 'Raise an alarm, lose the hunt, and still escape.', test: (r) => won(r) && r.stats.alerts >= 1 },
  { id: 'swift', name: 'Swift Current', desc: "Escape under a district's par time.", test: (r) => won(r) && r.time <= r.par },
  { id: 'respect', name: 'Respect the Flame', desc: 'Escape without snuffing a single lantern.', test: (r) => won(r) && r.stats.snuffed === 0 },
  { id: 'loud-lucky', name: 'Loud and Lucky', desc: 'Escape after running for 20 seconds in one run.', test: (r) => won(r) && r.stats.runTime >= 20 },
  { id: 'never-lit', name: 'Never Lit', desc: 'Escape with no guard ever seeing you, not even a glimpse.', test: (r) => won(r) && r.stats.seenTime === 0 },
  { id: 'good-dog', name: 'Good Dog', desc: 'Ghost the Rice Granary past its hound.', test: (r) => r.id === 'granary' && r.medals.ghost },
  { id: 'under-arrow', name: 'Under the Arrow', desc: 'Escape the Lantern Bridge with no alarm.', test: (r) => r.id === 'bridge' && r.medals.unalarmed },
  { id: 'captains-shadow', name: "Captain's Shadow", desc: 'Escape the Customs House with no alarm.', test: (r) => r.id === 'customs' && r.medals.unalarmed },
  { id: 'sleeps-free', name: 'Hoi Lam Sleeps Free', desc: "Escape the Captain's Pagoda with the last page.", test: (r) => r.id === 'pagoda' && won(r) },
  { id: 'twelve-marks', name: 'Twelve Marks', desc: 'Earn 12 marks across the districts.', test: (r, s) => ['escaped', 'unalarmed', 'ghost'].reduce((n, k) => n + count(s, k), 0) >= 12 },
  { id: 'legend', name: 'Legend of the Hush', desc: 'Ghost all eight districts.', test: (r, s) => count(s, 'ghost') >= DISTRICTS.length },
];
