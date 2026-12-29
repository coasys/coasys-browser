/** Invented people, computers and places for the mock-up. Nothing here is real, and nothing is asked of a node. */
import affairs from '../../../trees/bundles/affairs.tree?raw';

/** A face, drawn: a head, hair and shoulders in a few flat colours. */
export function face(skin: string, hair: string, coat: string, back: string, long = false): string {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><rect width='100' height='100' fill='${back}'/>${long ? `<path d='M24 78V44a26 26 0 0 1 52 0v34Z' fill='${hair}'/>` : ''}<path d='M12 102c2-22 18-30 38-30s36 8 38 30Z' fill='${coat}'/><path d='M42 60h16v14a8 8 0 0 1-16 0Z' fill='${skin}'/><path d='M42 64c5 5 11 5 16 0v5c-5 4-11 4-16 0Z' fill='#000' opacity='.16'/><ellipse cx='50' cy='47' rx='17.5' ry='20.500' fill='${skin}'/><path d='M31 48c-3-20 8-29 20-29 13 0 21 10 18 29-2-9-6-13-11-15-8 3-18 2-22 1-3 3-4 8-5 14Z' fill='${hair}'/><circle cx='43' cy='48' r='1.700' fill='#1b1b2a'/><circle cx='57' cy='48' r='1.700' fill='#1b1b2a'/><path d='M44 57c4 3.500 8 3.500 12 0' stroke='#1b1b2a' stroke-width='1.600' fill='none' stroke-linecap='round'/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg).replace(/'/g, '%27').replace(/\(/g, '%28').replace(/\)/g, '%29')}`;
}
export const ME = { name: 'Mira Okafor', did: 'did:coasys:mock-mira', hue: 285, picture: face('#8d5a3c', '#241a26', '#7be0b0', '#3b3a78', true) };
const PEOPLE: [string, string?][] = [['Mira Okafor', ME.picture], ['Tomas', face('#e8b48c', '#6b3f22', '#c96f3b', '#2f5d57')], ['Yuki'], ['Lev', face('#f0c9a8', '#9a9aa8', '#5b79c9', '#4a3a66')], ['Noor', face('#b97b52', '#2b2230', '#d58fb0', '#3f6a4c', true)]];

export const faceOf = (name: string): string => PEOPLE.find((p) => p[0] === name)?.[1] ?? '';

export type At = 'host' | 'laptop';
export interface Place { id: string; name: string; at: At[]; people: number; hue: number; what: string; rows: string[] }
/** Which place is on which node. Only shared ones can be on both: a place only I am in is on the node it was made on. */
export const PLACES: Place[] = [
  { id: 'letters', name: 'Letters to answer', at: ['host'], people: 0, hue: 340, what: 'Who wrote, and what I still want to say.', rows: ['Answer the school', 'A card for Lev', 'Ask about the boat'] },
  { id: 'recipes', name: 'Recipes', at: ['host'], people: 0, hue: 140, what: 'What we cook, and how it went.', rows: ['Lentils with lemon', 'Bread, second try', 'Soup for ten'] },
  { id: 'workshop', name: 'Workshop', at: ['host'], people: 0, hue: 210, what: 'What stands on the bench.', rows: ['The chair', 'A lamp from the old pipe'] },
  { id: 'garden', name: 'Garden plan', at: ['host', 'laptop'], people: 5, hue: 140, what: 'The garden is ready for spring.', rows: [] },
  { id: 'ground', name: 'New ground', at: ['host'], people: 2, hue: 25, what: 'The plot behind the station.', rows: ['Who owns it?', 'Take a look on Sunday'] },
  { id: 'river', name: 'Riverside garden', at: ['host'], people: 5, hue: 45, what: 'We keep the bank green.', rows: ['Reeds by the bridge', 'Plan for the flood'] },
  { id: 'street', name: 'Street questions', at: ['host'], people: 2, hue: 340, what: 'What we ask each other on the street.', rows: ['A bench under the lime tree?', 'Leave the lamp on at night?'] },
  { id: 'tools', name: 'Tool shed', at: ['host', 'laptop'], people: 3, hue: 25, what: 'Who has which tool.', rows: ['The long ladder', 'Two spades', 'The good drill'] },
];
/** What is only on the laptop: shown where two nodes are looked at. */
export const LAPTOP: Place[] = [
  { id: 'drafts', name: 'Drafts', at: ['laptop'], people: 0, hue: 45, what: 'Half thoughts.', rows: ['A talk on small groups'] },
  { id: 'choir', name: 'Choir', at: ['laptop'], people: 4, hue: 285, what: 'Songs for the summer.', rows: ['The round in four voices'] },
];
const MORE = ['Seed library', 'Book circle', 'School run', 'Repair café', 'Flat 4', 'Bike kitchen', 'Food co-op', 'Night sky', 'Street party', 'Swim club', 'Makers market', 'Allotment 12', 'Board game night', 'Parents council', 'Solar roof', 'Language tandem', 'Open library', 'Town notices', 'Bus times', 'Harbour choir', 'Hall roof', 'River watch', 'Elm Road', 'Trip to Porto', 'Journal', 'Money', 'Ideas', 'Reading list', 'Notebook', 'Winter coats', 'Old photos', 'Dance floor'];
export const many = (n: number): Place[] => MORE.slice(0, n).map((name, i): Place => ({ id: `more${i}`, name, at: i % 5 === 0 ? ['host', 'laptop'] : ['host'], people: i >= 23 && i < 30 ? 0 : 2 + (i % 4), hue: (i * 67 + 20) % 360, what: i >= 23 && i < 30 ? 'What I keep for myself.' : 'We plan things together.', rows: ['First thing'] }));

const GARDEN: [string, string, [string, string, [string, string][]][]] = ['The garden is ready for spring', 'red', [
  ['The hedge is thick and green', 'red', [['There are enough young plants', 'red'], ['The soil along the wall is loose', 'yellow'], ['Birds can nest in it', 'green']]],
  ['The gate opens and closes', 'yellow', [['The hinges are new', 'yellow'], ['Nobody trips over the step', 'green']]],
  ['Water reaches every bed', 'red', [['The rain barrel has no leak', 'red'], ['The hose is long enough', 'green']]],
  ['Everybody knows when to come', 'yellow', [['There is a list for the Saturdays', 'yellow'], ['New neighbours get a letter', 'red']]],
  ['The shed is tidy', 'yellow', [['Every tool has its hook', 'yellow'], ['The mower starts', 'green']]],
]];
/** A place as the page reads it from a node: the same kind of tree, written here. */
export function treeOf(p: Place): string {
  const said = (t: string): string => JSON.stringify(t);
  const out = [`${p.people ? 'NEIGHBOURHOOD' : 'PERSPECTIVE'} ${p.id}`, `  NAME ${said(p.name)}`, `  WHAT_FOR ${said(p.what)}`, `  COLOUR ${p.hue}`, `  ME ${ME.did}`, '  SYNC in-order'];
  if (p.people) for (let i = 0; i < p.people; i++) { const [n, pic] = PEOPLE[i % PEOPLE.length]; out.push(`  MEMBER ${i ? `did:mock:${n.toLowerCase()}` : ME.did} ( NAME ${said(n)}${pic ? `, PICTURE ${said(pic)}` : ''} )`); }
  out.push('  DNA', '    MAY ( VALUE create, VALUE edit, VALUE place )');
  let n = 0;
  if (p.id === 'garden') {
    out.push(...affairs.split('\n').filter((l) => !/^\s*#/.test(l)).slice(affairs.split('\n').filter((l) => !/^\s*#/.test(l)).findIndex((l) => /^ {2}SHAPE/.test(l))).filter(Boolean).map((l) => `  ${l}`), '  GROUP', '    OF StateOfAffair');
    const one = (title: string, status: string, needs: string[]): string => { const id = `g${n++}`; out.push(`    RECORD ${id} ( title ${said(title)}, status ${status}, BY ${ME.did}, AT 2026-12-20T10:00:00Z${needs.length ? `, GROUP ( NAME requires, COUNT ${needs.length}, ${needs.map((x) => `REF <${x}>`).join(', ')} )` : ''} )`); return id; };
    const [t, s, below] = GARDEN;
    one(t, s, below.map(([a, b, c]) => one(a, b, c.map(([x, y]) => one(x, y, [])))));
  } else {
    out.push('    SHAPE', '      NAME Note', '      LABEL "note"', '      ICON note', `      COLOUR ${p.hue}`, '      PROPERTY ( NAME title, TYPE string, REQUIRED )', '  GROUP', '    OF Note');
    for (const r of p.rows) out.push(`    RECORD ${p.id}-${n++} ( title ${said(r)}, BY ${ME.did}, AT 2026-12-2${n}T10:00:00Z )`);
  }
  return `${out.join('\n')}\n`;
}
/** The node itself, so that the home offers to make and to join a place. */
export const nodeTree = (at: At): string => `NODE mock-${at}
  NAME ${at === 'host' ? '"dev.ad4m.dev"' : '"Laptop"'}
  ADDRESS "${at === 'host' ? 'https://dev.ad4m.dev' : 'https://laptop.invalid'}"
  ME ${ME.did}
  DNA
    MAY ( VALUE create )
    SHAPE
      NAME Place
      LABEL "place"
      PROPERTY ( NAME name, TYPE string, REQUIRED )
`;
