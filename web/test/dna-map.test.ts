import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtIn } from '../src/builtin';
import { describe, type Open } from '../src/describe';
import { bareOf, boardOf, factsOf, fitsOf, groupsOf, type DnaFacts } from '../src/dna-map';
import { MemorySpace } from '../src/memory';
import { data, tree } from './text';

const opens = (s: MemorySpace): Open => (a, ask) => s.open(a, ask);
const space = (text: string) => new MemorySpace(tree(text));

test('a kind is built in by its address, and by nothing else', () => {
  assert.equal(builtIn('ad4m://self'), true);
  assert.equal(builtIn('ad4m://has_child'), true);
  assert.equal(builtIn('we://ModelRun'), true);
  assert.equal(builtIn('we://Template'), true);
  assert.equal(builtIn('we://Theme'), true);
  assert.equal(builtIn('we://Topic'), false);
  assert.equal(builtIn('coasys://kind/garden/Plant'), false);
  assert.equal(builtIn('#Task'), false);
  assert.equal(builtIn(''), false);
});

test('what a view is for is read from its text, and the view is not installed', () => {
  assert.deepEqual(fitsOf('VIEW\n  FORMAT 1\n  NAME "Cards"\n  FOR Plant\n  FOR "Bed"\n  BODY\n    we:text\n      TEXT "FOR Garden"\n'), ['Plant', 'Bed']);
  assert.deepEqual(fitsOf('no for here'), []);
});

test('the place comes first, and a built-in kind waits in one closed card', () => {
  const s = space(`PERSPECTIVE garden
  NAME "Garden"
  WHAT_FOR "A bed of kinds"
  DNA
    MAY ( VALUE create, VALUE dna )
    SHAPE
      NAME Plant
      LABEL "plant"
      WHAT_FOR "Something that grows"
      ICON plant
      PROPERTY ( NAME name, TYPE string, REQUIRED )
      RELATION ( NAME look, SHAPE Theme )
    SHAPE
      NAME Theme
      LABEL "theme"
      ADDRESS "we://Theme"
      WHAT_FOR "How it is drawn"
      PROPERTY ( NAME name, TYPE string )
    SHAPE
      NAME Run
      LABEL "run"
      ADDRESS "ad4m://agent/run"
      PROPERTY ( NAME name, TYPE string )
    FLOW
      NAME Grow
      FOR Plant
      WHAT_FOR "From seed to flower"
      STATE ( NAME seed )
      TRANSITION ( NAME sprout, FROM seed, TO leaf )
`);
  const facts = factsOf(opens(s))!;
  assert.equal(facts.title, 'Garden');
  assert.equal(facts.addKind, true);
  assert.deepEqual(facts.kinds.map((k) => k.cls), ['#Plant', 'we://Theme', 'ad4m://agent/run']);
  const shut = boardOf(facts, false);
  assert.deepEqual(shut.kinds.map((k) => k.label), ['Plant', 'Built in: 2']);
  assert.equal(shut.kinds[1].pile, true);
  assert.equal(shut.flows[0].label, 'Grow');
  assert.deepEqual(shut.joins.filter((j) => j.how === 'moves').map((j) => [j.from, j.to]), [['flow:Grow', 'kind:Plant']]);
  assert.deepEqual(shut.joins.filter((j) => j.how === 'links').map((j) => j.to), ['kind:built-in']);
  const wide = boardOf(facts, true);
  assert.deepEqual(wide.kinds.map((k) => k.id), ['kind:Plant', 'kind:Theme', 'kind:Run']);
  assert.ok(wide.kinds.slice(1).every((k) => k.faint));
  assert.deepEqual(wide.joins.filter((j) => j.how === 'links').map((j) => j.to), ['kind:Theme']);
});

test('a place with no DNA offers no new kind and no built-in pile', () => {
  const facts = factsOf(opens(new MemorySpace(tree(data('field-guide')))))!;
  assert.equal(facts.addKind, false);
  assert.equal(facts.kinds.length, 0);
  assert.equal(boardOf(facts, false).builtIn, 0);
  assert.equal(boardOf(facts, false).addKind, false);
});

test('forty kinds keep the space’s own in front and the built-in ones closed', () => {
  const plumbing = ['we://ModelRun', 'we://Template', 'we://Theme', 'we://Space', 'we://Shape', 'we://Policy', 'we://Role', 'we://Signal', 'we://Placement', 'we://Amendment', 'we://Wiring', 'we://BundleListing', 'ad4m://one', 'ad4m://two'];
  const own = Array.from({ length: 26 }, (_, i) => `Kind${i}`);
  const shape = (name: string, address = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name}"\n${address ? `      ADDRESS "${address}"\n` : ''}      PROPERTY ( NAME name, TYPE string )\n`;
  const text = `PERSPECTIVE many\n  NAME "Many"\n  DNA\n    MAY ( VALUE dna )\n${own.map((n) => shape(n)).join('')}${plumbing.map((a, i) => shape(`Built${i}`, a)).join('')}`;
  const board = boardOf(factsOf(opens(space(text)))!, false);
  assert.equal(board.builtIn, 14);
  assert.equal(board.kinds.filter((k) => !k.pile).length, 26);
  assert.equal(board.kinds.at(-1)?.label, 'Built in: 14');
  assert.equal(boardOf(factsOf(opens(space(text)))!, true).kinds.filter((k) => k.faint).length, 14);
});

test('a view draws the kind it is for, and a link to itself still stands', () => {
  const facts: DnaFacts = {
    title: 'Hall', whatFor: 'The roof', guessed: false, addKind: false,
    kinds: [
      { name: 'Task', label: 'task', whatFor: 'A job', cls: '#Task', icon: '', fields: [{ name: 'part_of', of: 'Task' }, { name: 'who', of: 'Person' }], flows: [{ name: 'Work', whatFor: 'How it moves' }] },
      { name: 'Person', label: 'person', whatFor: 'One of us', cls: '#Person', icon: '', fields: [], flows: [] },
    ],
    views: [{ key: 'cards', name: 'Cards', whatFor: 'As cards', fits: ['Task'], gone: false }, { key: 'old', name: 'Old', whatFor: '', fits: ['Task'], gone: true }],
  };
  const board = boardOf(facts, false);
  assert.deepEqual(board.views.map((v) => v.word), ['~cards']);
  assert.ok(board.joins.some((j) => j.how === 'draws' && j.from === 'view:cards' && j.to === 'kind:Task'));
  assert.ok(board.joins.some((j) => j.how === 'links' && j.from === 'kind:Task' && j.to === 'kind:Task'));
  assert.equal(describe(opens(new MemorySpace(tree(data('hall')))), 'Task')!.each!.cls, '#Task');
});

test('Text stands with what is built in', () => {
  assert.equal(builtIn('we://TextBlock'), true);
  const facts = { title: '', whatFor: '', guessed: false, views: [], addKind: false, kinds: [{ name: 'Text', label: 'Text', whatFor: '', cls: 'we://TextBlock', icon: '', fields: [], flows: [] }] };
  assert.deepEqual(groupsOf(facts, []).map((g) => [g.key, g.name]), [['built-in', 'Built in']]);
});

test('a place where only something was said still has nothing in it', () => {
  const facts = (said: boolean) => ({ title: '', whatFor: '', guessed: false, views: [], addKind: true, kinds: [{ name: 'Text', label: 'Text', whatFor: '', cls: 'we://TextBlock', icon: '', fields: [], flows: [], ...(said ? { said } : {}) }] });
  assert.deepEqual([bareOf(facts(true)), bareOf(facts(false))], [true, true]);
  assert.deepEqual(groupsOf(facts(true), []).map((g) => g.key), ['built-in']);
});
