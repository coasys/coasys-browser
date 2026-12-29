/** Places for the home in a page of the checks: so many, private and shared, some with a call, some not in order. They are trees and nothing else. */
const NAMES = {
  mine: ['Notebook', 'Reading list', 'Drafts', 'Journal', 'Recipes', 'Money', 'Trip to Porto', 'Ideas'],
  out: ['Garden group', 'Elm Road tools', 'River watch', 'Coasys', 'Hall roof', 'Melbourne makers', 'Seed library', 'Book circle', 'Choir', 'School run', 'Repair café', 'Flat 4', 'Family', 'Bike kitchen', 'Food co-op', 'Night sky', 'Holochain community', 'Regen network', 'Workshop team', 'October pilot', 'Street party', 'Swim club', 'Makers market', 'Allotment 12', 'Board game night', 'Parents council', 'Solar roof', 'Language tandem', 'Open library', 'Town notices', 'Bus times', 'Harbour choir'],
};
const PEOPLE = ['Mira', 'Tomas', 'Jo', 'Asha', 'Lev', 'Kofi', 'Yuki'];
/** A small picture of somebody who is made up. Not everybody has one. */
const face = (name) => { const i = PEOPLE.indexOf(name); const [a, b, c] = [['#d98a5b', '#38456b', '#f3e2c7'], ['#6b8f71', '#2b2118', '#c98f62'], ['#8f7ac0', '#6a3b22', '#e8bd96'], ['#4f8fa8', '#15131a', '#8a5a3c']][i % 4]; return i % 7 > 4 ? '' : `, PICTURE "data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><rect width="40" height="40" fill="${a}"/><path d="M6 42c0-10 6-15 14-15s14 5 14 15" fill="${b}"/><circle cx="20" cy="17" r="8.5" fill="${c}"/><path d="M11 16c0-7 4-10 9-10s9 3 9 10c-3-4-5-5-9-5s-6 1-9 5" fill="${b}"/></svg>`).toString('base64')}"`; };
export function placesFor(n) {
  if (!n) return [];
  const mine = Math.min(NAMES.mine.length, Math.max(1, Math.round(n / 4)));
  const one = (name, i, side) => {
    const id = `at${side}${i}`;
    const people = 2 + ((i * 5) % 6);
    const kids = [`  NAME "${name}"`, `  COLOUR ${(i * 67 + 20) % 360}`, `  ME did:x:me`];
    if (i % 5 !== 4) kids.push(`  WHAT_FOR "${side === 'm' ? 'Notes to myself, lists and half thoughts.' : 'We plan things together, and write down who does what.'}"`);
    if (side === 'o') {
      for (let j = 0; j < people; j++) kids.push(`  MEMBER did:x:${PEOPLE[(i + j) % 7].toLowerCase()} ( NAME "${PEOPLE[(i + j) % 7]}"${face(PEOPLE[(i + j) % 7])}${(i + j * 3) % 4 < 2 ? ', ONLINE' : ''} )`);
      if (i % 6 === 3) for (let j = 0; j < 12; j++) kids.push(`  MEMBER did:x:more${j} ( NAME "${'ABCDEFGHIJKL'[j]}ku" )`);
      // Some over a server, some over Holochain, and one over what nobody knows.
      kids.push(i % 7 === 5 ? '  WAY unknown ( NAME "Tide pool sync" )' : i % 3 === 1 ? '  WAY holochain ( NAME "perspective-diff-sync" )' : '  WAY server ( NAME "server-link-language", HOST "links.example.org" )');
      kids.push(`  SYNC ${i % 9 === 2 ? 'coming' : i % 9 === 4 ? 'broken' : 'in-order'}`);
      if (i % 11 === 0) kids.push('  CALL ( MEMBER did:x:mira ( NAME "Mira" ), MEMBER did:x:tomas ( NAME "Tomas" ), MEMBER did:x:jo ( NAME "Jo" ) )');
    }
    return { id, tree: `${side === 'm' ? 'PERSPECTIVE' : 'NEIGHBOURHOOD'} ${id}\n${kids.join('\n')}\n  DNA\n    MAY ( VALUE create, VALUE edit, VALUE place )\n    SHAPE\n      NAME Thing\n      LABEL "thing"\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n  GROUP\n    OF Thing\n    RECORD ${id}-1 ( title "First thing", BY did:x:me, AT 2026-12-20T10:00:00Z )\n    RECORD ${id}-2 ( title "Second thing", BY did:x:me, AT 2026-12-21T10:00:00Z )\n` };
  };
  return [...NAMES.mine.slice(0, mine).map((name, i) => one(name, i, 'm')), ...NAMES.out.slice(0, n - mine).map((name, i) => one(name, i, 'o'))];
}
/** A node that carries them: it can make a place, and it is where `at` says. */
export const carrier = (at) => `NODE carrier
  NAME "Test node"
  ADDRESS "${at}"
  ME did:x:me
  DNA
    MAY ( VALUE create )
    SHAPE
      NAME Place
      LABEL "place"
      PROPERTY ( NAME name, TYPE string, REQUIRED )
`;
export const put = (page, n, at = 'http://127.0.0.1:1') => page.evaluate(([list, node]) => {
  const { world } = window.browser;
  world.hold('carrier', node);
  for (const p of list) world.hold(p.id, p.tree);
  world.connect(list.map((p) => p.id), ['carrier'], 'carrier|Place');
}, [placesFor(n), carrier(at)]);
