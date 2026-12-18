// First-district coaching: labels pinned to the world that name each part of a stealth level.

export function tutorialCallouts(m) {
  if (m.notes) return m.notes;
  if (!m.district.tutorial) return [];
  const g = m.guards[0];
  const list = [
    { html: '<b>GUARD</b> its cone is what it sees', x: g.x, z: g.z + 0.6, y: 0, cls: 'guard below' },
    { html: '<b>COVER</b> crouch <kbd>C</kbd> behind crates', x: 3.9, z: 13.5, y: 0.7 },
    { html: '<b>REEDS</b> crouch inside to vanish', x: 21, z: 14.9, y: 0.9 },
    { html: m.player.crouched ? '<b>YOU</b> crouched in shadow: hard to see' : '<b>YOU</b> crouch <kbd>C</kbd> to stay hidden', x: m.player.x - 0.2, z: m.player.z + 1.4, y: 0.1, cls: 'shadow' },
    { html: '<b>LANTERN</b> <kbd>E</kbd> snuff it; a guard comes to relight', x: 10.5, z: 13.5, y: 1.8, cls: 'lantern' },
    { html: '<b>EXIT</b> the sampan', x: 24.5, z: 2.4, y: 0, cls: 'exit below' },
  ];
  list.push({ html: '<b>PATROL</b> a fixed loop: learn it, wait at the rings', x: 8.2, z: 5.3, y: 0, cls: 'guard below' });
  if (m.time > 8) list.push({ html: '<b>TRAIL</b> amber steps were lit', x: 8.6, z: 16.3, y: 0, cls: 'shadow below' });
  if (!m.ledger.taken) list.push({ html: '<b>LEDGER</b> take it', x: m.ledger.x, z: m.ledger.z, y: 1.2, cls: 'ledger' });
  return list;
}
