import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { SHACLFlow } from '@coasys/ad4m';
import { bundleDna } from '../src/ad4m/dna';
import { bringing, factsIn, moreOf, ofBundle } from '../src/dna/dna';
import { offered } from '../src/engine/can';
import { MemorySpace } from '../src/workspace/memory';
import { type Below, byPerson, lacks, placed, readsOf, standingIn, wayTo } from '../src/kinds/stages';
import type { Flow, Run } from '../src/kinds/shapes';
import { node as n, part, textOf, type Tree } from '../src/engine/tree';
import { act } from './executor';
import { tree } from './text';

const set = tree(readFileSync(`${process.cwd()}/trees/bundles/affairs.tree`, 'utf8'));
const flowOf = (t: Tree): Flow => ({ name: textOf(t, 'NAME')!, of: [textOf(t, 'FOR')!], ...factsIn(t), states: t[3].filter((s) => s[0] === 'STATE').map((s) => ({ name: textOf(s, 'NAME')! })), steps: t[3].filter((s) => s[0] === 'TRANSITION').map((s) => ({ name: textOf(s, 'NAME')!, from: textOf(s, 'FROM')!, to: textOf(s, 'TO')!, needs: 1 })) });
const [down, build] = ofBundle(set, 'FLOW').map(flowOf) as [Flow, Flow];
const at = (f: Flow, value: string, has: string[] = [], run?: Partial<Run>) => placed(f, { value, has: (x) => has.includes(x) }, run && { flow: f.name, ...run });

test('where a thing stands is read from its colour, its parts and who carries it', () => {
  assert.deepEqual([at(down, 'red'), at(down, ''), at(down, 'yellow'), at(down, 'leaf'), at(down, 'green'), at(down, 'purple')], ['unclear', 'unclear', 'broken down', undefined, undefined, undefined]);
  assert.deepEqual([at(build, 'leaf'), at(build, 'leaf', ['assignee']), at(build, 'green', ['assignee']), at(build, 'red'), at(build, 'yellow'), at(build, 'purple')], ['ready', 'being built', 'true', undefined, undefined, undefined]);
  assert.equal(at(down, 'red', ['requires']), 'unclear', 'parts that nobody proposed are no proposal');
});

test('what only the run knows counts as long as the colour fits it and is older', () => {
  assert.equal(at(build, 'leaf', ['assignee'], { state: 'to check' }), 'to check');
  assert.equal(at(build, 'green', ['assignee'], { state: 'to check' }), 'true', 'a colour that somebody writes wins');
  assert.equal(at(build, 'red', [], { state: 'to check' }), undefined);
  assert.equal(at(build, 'leaf', ['assignee'], { state: 'to check', at: '2026-12-01T10:00:00Z', since: '2026-12-01T11:00:00Z' }), 'being built', 'a colour written later is newer than the word');
  assert.equal(at(build, 'leaf', ['assignee'], { state: 'to check', at: '2026-12-01T12:00:00Z', since: '2026-12-01T11:00:00Z' }), 'to check');
  assert.equal(at(build, 'leaf', ['assignee'], { state: 'true', at: '2026-12-01T12:00:00Z', since: '2026-12-01T11:00:00Z' }), 'to check', 'a run that says it is true makes nothing green');
  assert.equal(at(down, 'red', [], { state: 'parts proposed' }), 'unclear', 'parts are proposed only where there are some');
  assert.equal(at(down, 'red', ['requires'], { state: 'parts proposed' }), 'parts proposed');
  assert.equal(at(down, 'yellow', ['requires'], { state: 'parts proposed' }), 'broken down');
});

test('a run that is behind is led to where the thing is, by the shortest way', () => {
  assert.deepEqual(wayTo(build, 'ready', 'being built'), ['being built']);
  assert.deepEqual(wayTo(build, 'to check', 'being built'), ['being built']);
  assert.deepEqual(wayTo(build, 'true', 'being built'), ['ready', 'being built']);
  assert.deepEqual(wayTo(build, 'ready', 'ready'), []);
  assert.equal(wayTo({ steps: [] }, 'a', 'b'), undefined);
});

test('a flow that follows nothing is as before, and one somebody wrote badly follows nothing', () => {
  const plain: Flow = { name: 'Doing', of: ['Task'], states: [{ name: 'open' }, { name: 'done' }], steps: [] };
  assert.deepEqual(standingIn([plain], 'Task', n('RECORD', 'a'), []), [{ flow: 'Doing', state: 'open' }]);
  assert.deepEqual(standingIn([plain], 'Task', n('RECORD', 'a'), [], false), []);
  for (const bad of ['', '{', '[]', '{"by":1}', '{"by":"x","states":{"a":{"at":"red"}}}', '{"by":"x","states":{"a":{"at":[]}},"steps":{"a":{"sets":[1]}}}']) assert.equal(readsOf(bad), undefined, bad);
  assert.deepEqual(readsOf(JSON.stringify(build.reads)), build.reads);
  assert.deepEqual(byPerson([down, build]), ['green']);
});

// ---- the parts, down to the ends ----

const below = down.reads!.states['broken down']!.below as Below;
/** `a: yellow > b c`, one a line. */
const wood = (text: string) => {
  const rows = text.trim().split('\n').map((l) => /^\s*(\w+): ?(\w*)(?: > (.*))?$/.exec(l)!);
  const names = rows.map((r) => r[1]!);
  const out = lacks(rows.length, (i) => rows[i]![2]!, (i) => (rows[i]![3] ?? '').split(' ').filter(Boolean).map((x) => names.indexOf(x)), below, ['yellow']);
  return Object.fromEntries(out.flatMap((l, i) => (l ? [[names[i], l.is === 'part' ? names[l.part] : l.is]] : [])));
};
test('four levels: yellow holds when every branch ends in leaves', () => {
  const tree4 = (end: string) => `top: yellow > a b\na: yellow > c d\nb: leaf\nc: yellow > e f\nd: green\ne: leaf\nf: ${end}`;
  assert.deepEqual(wood(tree4('leaf')), {});
  assert.deepEqual(wood(tree4('red')), { top: 'a', a: 'c', c: 'f' }, 'one that turns red is said at all that are above it');
  assert.deepEqual(wood(tree4('')), { top: 'a', a: 'c', c: 'f' }, 'and one without a colour counts as red');
  assert.deepEqual(wood(tree4('yellow')), { top: 'a', a: 'c', c: 'f', f: 'alone' }, 'yellow with nothing below is not broken down');
});
test('a loop has no end, one part is no breaking down, and what goes on takes no part', () => {
  assert.deepEqual(wood('a: yellow > b x\nb: yellow > a x\nx: leaf'), { a: 'b', b: 'a' });
  assert.deepEqual(wood('a: yellow > a x\nx: leaf'), { a: 'few' }, 'itself is no part');
  assert.deepEqual(wood('t: yellow > a x\na: yellow > b x\nb: yellow > c x\nc: yellow > a x\nx: leaf'), { t: 'a', a: 'b', b: 'c', c: 'a' });
  assert.deepEqual(wood('a: yellow > x p\nx: leaf\np: purple'), { a: 'few' });
  assert.deepEqual(wood('a: yellow > x y p\nx: leaf\ny: green\np: purple'), {});
  assert.deepEqual(wood('a: yellow > x x\nx: leaf'), { a: 'few' }, 'the same part twice is one');
});
test('a thing with two above it is looked at from both', () => {
  assert.deepEqual(wood('a: yellow > s x\nb: yellow > s x\ns: yellow > u v\nx: leaf\nu: leaf\nv: green'), {});
  assert.deepEqual(wood('a: yellow > s x\nb: yellow > s x\ns: yellow > u v\nx: leaf\nu: red\nv: green'), { a: 's', b: 's', s: 'u' });
});
test('a chain of thousands is gone through', () => {
  const rows = Array.from({ length: 20_000 }, (_, i) => i);
  const out = lacks(20_001, (i) => (i === 20_000 ? 'leaf' : 'yellow'), (i) => (i === 20_000 ? [] : [i + 1, 20_000]), below, ['yellow']);
  assert.equal(rows.filter((i) => out[i]).length, 20_000, 'the last yellow one has one part only');
});

// ---- what is written, and a place in the page ----

test('AD4M gets the names of the kinds, a guard that sees one step down, and what we say beside it', () => {
  const { links } = bundleDna(ofBundle(set, 'SHAPE'), ofBundle(set, 'FLOW'), () => undefined);
  const l = links as { source: string; predicate: string; target: string }[];
  const f = SHACLFlow.fromLinks(l as never, 'coasys://dna/affairs/BreakDownFlow');
  assert.deepEqual(f.inputTypes, ['StateOfAffair']);
  const cls = 'we://bundle/project-management/StateOfAffair';
  assert.deepEqual(f.states.map((s) => [s.name, s.requires]), [['unclear', undefined], ['parts proposed', undefined], ['broken down', [
    { className: cls, linkedTo: { via: 'soa://rel_requires', to: 'base' }, where: { status: { in: ['leaf', 'yellow', 'green'] } }, count: { min: 2 } },
    { className: cls, linkedTo: { via: 'soa://rel_requires', to: 'base' }, where: { status: { in: ['red'] } }, count: { max: 0 } },
  ]]]);
  assert.ok(f.interpretationHint!.includes('leaves') && f.states.every((s) => (s.interpretationHint?.length ?? 0) > 40));
  assert.equal(l.filter((x) => x.predicate === 'coasys://browser/flow_reads').length, 2);
  // A flow that can end is one more thing to hash for a bot, and could stop for good where two say two things at once.
  for (const x of [down, build]) for (const s of x.states) assert.ok(x.steps.some((t) => t.from === s.name), `${x.name}: ${s.name}`);
});

test('a place that took the set before gets a leaf, the flows and the new words, and keeps its own', () => {
  const kind = ofBundle(set, 'SHAPE')[0]!;
  const old = [['green', 'green, it is true'], ['yellow', 'yellow, about a day of work'], ['red', 'red, we worry'], ['purple', 'purple, it goes on']].map(([value, label]) => ({ value: value!, label: label! }));
  const more = moreOf(kind, (f) => (f === 'status' ? old : undefined))!;
  assert.deepEqual(more.fields[0]!.words.map((w) => w.label), ['green, it is true', 'leaf, about a day of work', 'yellow, broken down', 'red, we worry', 'purple, it goes on']);
  assert.deepEqual(more.fields[0]!.add.map((w) => w.value), ['leaf']);
  assert.equal(moreOf(kind, (f) => (f === 'status' ? more.fields[0]!.words : undefined)), undefined, 'the second time there is nothing');
  assert.equal(moreOf(kind, () => [{ value: 'gut', label: 'gut' }]), undefined);
  const it = bringing(set, { kinds: [{ name: 'StateOfAffair', cls: textOf(kind, 'ADDRESS')!, choices: (f) => (f === 'status' ? old : undefined) }], flows: [], means: [] });
  assert.deepEqual([it.add.length, it.flows.length, it.more.length, Boolean(it.tree)], [0, 2, 1, true]);
});

test('where only the flows are missing they come all the same, and the kind stays', () => {
  const s = new MemorySpace(n('PERSPECTIVE', 'p', n('NAME', 'P'), n('DNA', null, n('MAY', null, ...['create', 'edit', 'dna'].map((m) => n('VALUE', m))), ...ofBundle(set, 'SHAPE'))));
  const it = bringing(set, { kinds: [{ name: 'StateOfAffair', cls: textOf(ofBundle(set, 'SHAPE')[0]!, 'ADDRESS')! }], flows: [], means: [] });
  assert.deepEqual([it.add.length, it.more.length, it.flows.length], [0, 0, 2]);
  assert.equal(s.act(n('EMIT', null, n('OP', 'act', n('ARG', ''), n('ARG', 'bring'), n('ARG', null, it.tree!))))[0], 'RECEIPT');
  assert.equal(part(s.open('StateOfAffair', n('DESCRIBE'))!, 'EACH')![3].filter((c) => c[0] === 'FLOW').length, 2);
});

test('one goes through both flows in a place on the page, and a colour by hand is where it says', () => {
  const s = new MemorySpace(n('PERSPECTIVE', 'p', n('NAME', 'P'), n('ME', 'did:x:me'), n('DNA', null, n('MAY', null, ...['create', 'edit', 'delete'].map((m) => n('VALUE', m))), ...ofBundle(set, 'SHAPE'), ...ofBundle(set, 'FLOW'))));
  const make = (title: string, status?: string) => String(s.act(act('StateOfAffair', 'create', { title, ...(status ? { status } : {}) }))[1]);
  const run = (id: string) => s.open(id)![3].filter((r) => r[0] === 'RUN').map((r) => `${textOf(r, 'FLOW')} ${textOf(r, 'STATE')}`).join();
  const does = (id: string, name: string, v: Record<string, unknown> = {}) => assert.equal(s.act(act(id, name, v))[0], 'RECEIPT', name);
  const steps = (id: string) => offered(s.open(id)!).filter((a) => a.kind === 'step').map((a) => a.name);
  const one = make('The gate closes', 'red');
  assert.equal(run(one), 'BreakDown unclear');
  assert.deepEqual(steps(one), ['BreakDown.propose the parts', 'BreakDown.it is a leaf']);
  does(one, 'BreakDown.it is a leaf');
  assert.equal(run(one), 'Build ready');
  does(one, 'Build.take it', { assignee: 'Mira' });
  assert.deepEqual([run(one), textOf(s.open(one)!, 'assignee')], ['Build being built', 'Mira']);
  assert.equal(s.act(act(one, 'Build.ready to check', {}))[0], 'REFUSAL', 'it is shown');
  does(one, 'Build.ready to check', { says: 'https://example.org/1' });
  const r = part(s.open(one)!, 'RUN')!;
  assert.deepEqual([run(one), textOf(r, 'BY'), textOf(r, 'SAYS'), textOf(s.open(one)!, 'status')], ['Build to check', 'did:x:me', 'https://example.org/1', 'leaf']);
  does(one, 'edit', { status: 'yellow' });
  assert.equal(run(one), 'BreakDown broken down');
  does(one, 'edit', { status: 'leaf' });
  assert.equal(run(one), 'Build being built', 'what was said before the colour was written is over');
  does(one, 'Build.ready to check', { says: 'again' });
  does(one, 'Build.it is true');
  assert.deepEqual([run(one), textOf(s.open(one)!, 'status')], ['Build true', 'green']);
  const [big, a, b] = [make('Spring', 'red'), make('A', 'leaf'), make('B', 'leaf')];
  does(big, 'requires.put', { requires: a });
  does(big, 'requires.put', { requires: b });
  does(big, 'BreakDown.propose the parts');
  assert.equal(run(big), 'BreakDown parts proposed');
  does(big, 'BreakDown.agree to the parts');
  assert.deepEqual([run(big), textOf(s.open(big)!, 'status')], ['BreakDown broken down', 'yellow']);
  const on = make('It goes on', 'purple');
  assert.deepEqual([run(on), steps(on)], ['', []]);
});
