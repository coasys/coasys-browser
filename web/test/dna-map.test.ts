import assert from 'node:assert/strict';
import { test } from 'node:test';
import { builtIn } from '../src/kinds/builtin';
import { describe, type Open } from '../src/kinds/describe';
import { bareOf, factsOf, fitsOf, groupsOf, setOf } from '../src/dna/dna-map';
import { MemorySpace } from '../src/workspace/memory';
import { apart, modulesOf, saysMore } from '../src/dna/modules';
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

test('the place comes first, and built-in kinds are a module of their own at the end', () => {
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
  const { modules } = modulesOf(facts, []);
  assert.deepEqual(modules.map((m) => [m.name, m.builtIn ?? false, m.kinds.map((k) => k.name)]), [['Made here', false, ['Plant']], ['Built in', true, ['Theme', 'Run']]]);
  assert.deepEqual(modules[0]!.dna.flows.map((f) => [f.name, f.of, f.steps]), [['Grow', 'Plant', [{ name: 'sprout', from: 'seed', to: 'leaf', needs: 1 }]]]);
  // A line to a kind of another module is not drawn as one to nothing: it is told where one reads about the kind.
  assert.deepEqual(modules[0]!.dna.kinds[0]!.relations, []);
  assert.deepEqual(facts.kinds[0]!.points, [{ name: 'look', label: 'look', of: 'Theme', many: false }]);
});

test('a place with no DNA offers no new kind and no built-in pile', () => {
  const facts = factsOf(opens(new MemorySpace(tree(data('field-guide')))))!;
  assert.equal(facts.addKind, false);
  assert.equal(facts.kinds.length, 0);
  assert.deepEqual(modulesOf(facts, []).modules, []);
});

test('forty kinds keep the space’s own in front and the built-in ones closed', () => {
  const plumbing = ['we://ModelRun', 'we://Template', 'we://Theme', 'we://Space', 'we://Shape', 'we://Policy', 'we://Role', 'we://Signal', 'we://Placement', 'we://Amendment', 'we://Wiring', 'we://BundleListing', 'ad4m://one', 'ad4m://two'];
  const own = Array.from({ length: 26 }, (_, i) => `Kind${i}`);
  const shape = (name: string, address = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name}"\n${address ? `      ADDRESS "${address}"\n` : ''}      PROPERTY ( NAME name, TYPE string )\n`;
  const text = `PERSPECTIVE many\n  NAME "Many"\n  DNA\n    MAY ( VALUE dna )\n${own.map((n) => shape(n)).join('')}${plumbing.map((a, i) => shape(`Built${i}`, a)).join('')}`;
  const { modules } = modulesOf(factsOf(opens(space(text)))!, []);
  assert.deepEqual(modules.map((m) => [m.name, m.kinds.length]), [['Made here', 26], ['Built in', 14]]);
});

test('a kind that points at itself has it in the drawing, and the hall says the address of its kinds', () => {
  const facts = factsOf(opens(new MemorySpace(tree(`PERSPECTIVE p\n  DNA\n    SHAPE ( NAME Task, PROPERTY ( NAME title, TYPE string ), RELATION ( NAME part_of, SHAPE Task ), RELATION ( NAME on ) )`))))!;
  assert.deepEqual(modulesOf(facts, []).modules[0]!.dna.kinds[0]!.relations, [{ name: 'part of', to: 'Task', many: false }, { name: 'on', many: false }]);
  assert.equal(describe(opens(new MemorySpace(tree(data('hall')))), 'Task')!.each!.cls, '#Task');
});

test('two waters beside each other are told apart, and a colour that is far enough stays', () => {
  assert.equal(apart(200, [140, 285]), 200);
  for (const had of [[140], [140, 160], [0, 90, 180, 270]]) { const now = apart(150, had); for (const h of had) { const d = Math.abs(now - h) % 360; assert.ok(Math.min(d, 360 - d) >= 38, `${now} is too near to ${h}`); } }
  // More than the wheel has room for: as far as can be, and no endless search.
  assert.ok(Number.isFinite(apart(10, Array.from({ length: 30 }, (_, i) => i * 12))));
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

test('the two facts of a flow: said in a tree, read on the page, and what a set says by now is offered where it is missing', () => {
  const text = (more: string) => `PERSPECTIVE p\n  DNA\n    MAY ( VALUE dna )\n    SHAPE ( NAME Job, ADDRESS "x://y/Job", PROPERTY ( NAME title, TYPE string ) )\n    FLOW ( NAME Doing, FOR Job, ${more}STATE ( NAME open ), STATE ( NAME done ), TRANSITION ( NAME end, FROM open, TO done ) )`;
  const facts = (more: string) => factsOf(opens(space(text(more))))!;
  const whole = facts('GIVES Job, MANY out, SAYS "One becomes several", ').kinds[0]!.flows[0]!.whole!;
  assert.deepEqual([whole.gives, whole.many, whole.says], [['Job'], 'out', 'One becomes several']);
  const wrong = facts('MANY sideways, ').kinds[0]!.flows[0]!.whole!;
  assert.deepEqual([wrong.gives, wrong.many, wrong.says], [undefined, undefined, undefined]);
  const set = setOf(tree(`BUNDLE y\n  NAME "Y"\n  SHAPE ( NAME Job, ADDRESS "x://y/Job", PROPERTY ( NAME title, TYPE string ) )\n  FLOW ( NAME Doing, FOR Job, MANY out, GIVES Job, SAYS "A job", STATE ( NAME open ) )`));
  const more = (m: string) => saysMore(modulesOf(facts(m), [set]).modules[0]!).map((t) => t[3].map((c) => `${c[0]} ${c[1]}`).join(', '));
  assert.deepEqual(more(''), ['NAME Doing, FOR Job, GIVES Job, MANY out, SAYS A job']);
  assert.deepEqual(more('SAYS "Our own words", '), ['NAME Doing, FOR Job, GIVES Job, MANY out'], 'what somebody said here stays');
  assert.deepEqual(more('GIVES Job, MANY in, SAYS "x", '), []);
  // It goes in, and the states are as they were.
  const s = space(text(''));
  const [t] = saysMore(modulesOf(factsOf(opens(s))!, [set]).modules[0]!);
  assert.equal(s.act(['EMIT', null, false, [['OP', 'act', false, [['ARG', '', false, []], ['ARG', 'flow', false, []], ['ARG', null, false, [t!]]]]]])[0], 'RECEIPT');
  const now = factsOf(opens(s))!.kinds[0]!.flows[0]!.whole!;
  assert.deepEqual([now.many, now.says, now.states.map((x) => x.name), now.steps.length], ['out', 'A job', ['open', 'done'], 1]);
});
