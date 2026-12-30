import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Went } from '../src/engine/can';
import { coded, Levels, PAGE, split } from '../src/workspace/levels';
import { MemorySpace } from '../src/workspace/memory';
import { recordOf } from '../src/kinds/record';
import { node as n, part, type Tree } from '../src/engine/tree';
import { tree } from './text';

const action = (name: string, kind: string, ...params: Tree[]) => n('ACTION', null, n('NAME', name), n('KIND', kind), n('LABEL', `Do ${name}`), n('PARAMS', null, ...params));
const param = (name: string, ...more: Tree[]) => n('PARAM', null, n('NAME', name), n('TYPE', 'string'), n('LABEL', name), ...more);
const ref = (symbol: string, id: string): Tree => [symbol, id, true, []];

/** Two spaces of an executor and one that is always here, as trees by address. */
function world() {
  const asked: string[] = [];
  const sent: unknown[][] = [];
  let answers: (how?: Went) => void = () => {};
  const looks = new Map<string, Set<() => void>>();
  const record = n('RECORD', 'x|y/1', n('OF', 'Topic'), n('title', 'The roof'), ref('owner', 'mira'), n('GROUP', null, n('NAME', 'people'), ref('REF', 'lev')), n('empty', null), ['CAN', '', true, [action('edit', 'edit', param('title'), param('notes')), action('delete', 'delete')]]);
  const trees: Record<string, Tree> = {
    'one|': n('PERSPECTIVE', 'one', n('NAME', 'Alone'), n('ADDRESS', 'ad4m://perspective/one'), n('ME', 'did:me'), n('SHAPES', null, n('VALUE', 'Item')), n('GROUP', null, n('NAME', 'Topic'), n('OF', 'Topic'), n('COUNT', 40))),
    'two|': n('NEIGHBOURHOOD', 'two', n('NAME', 'Together'), n('ADDRESS', 'neighbourhood://abcdefghijklmnopqrstuvwxyz'), n('SHAPES', null, n('VALUE', 'Item'), n('VALUE', 'Loan'))),
    'one|Topic': n('GROUP', null, n('NAME', 'Topic'), n('OF', 'Topic'), n('COUNT', 40), ['CAN', 'Topic', true, [action('create', 'create', param('title', n('REQUIRED')), param('notes'))]], record),
    'one|x|y/1': record,
    'here|': n('SPACE', 'here', n('GROUP', null, n('NAME', 'Poll'), n('OF', 'Poll'), n('COUNT', 1))),
  };
  const levels = new Levels({
    open: (source, address, ask) => (asked.push(`${source}|${address}${ask ? ` ${(part(ask, 'FROM')?.[1] as number) ?? '-'}+${part(ask, 'LIMIT')?.[1]}` : ''}`), trees[`${source}|${address}`] ?? null),
    send: (...a) => (sent.push(a), n('RECEIPT', 'new', n('TICKET', 1))),
    answerTo: () => new Promise((r) => (answers = r)),
    watch: (source, look) => { looks.set(source, (looks.get(source) ?? new Set()).add(look)); return () => looks.get(source)!.delete(look); },
  }, { start: [{ id: 'here|', name: 'Here', view: 'polls', note: 'test' }], sources: ['here'], copies: 0, forSpaces: ['lending'], fits: (w) => ({ RECORD: 'record' })[w], asks: () => ['Item', 'Loan'] });
  return { levels, asked, sent, trees, answer: async (how?: Went) => (answers(how), await new Promise((r) => setTimeout(r))), looks };
}
const children = (l: Levels, id: string) => l.links(id).map((x) => x.child);

test('an id holds any address', () => {
  for (const address of ['a|b@c~d#e/f%g', 'in:Comment.topic=work://roof', '']) {
    assert.equal(split(`s|${coded(address)}`).address, address);
    assert.deepEqual(split(`s|${coded(address)}@36`), { source: 's', address, from: 36, field: undefined, make: undefined });
    assert.equal(split(`s|${coded(address)}/.${coded('a/b')}`).field, 'a/b');
    assert.equal(split(`s|${coded(address)}/+create~2`).make, 'create');
  }
});

test('a space is asked for its name alone until somebody is in it, and again when all have left', () => {
  const { levels, asked, looks } = world();
  levels.connect(['one', 'two'], [], '');
  assert.deepEqual(children(levels, 'home').sort(), ['here|', 'one|', 'two|']);
  assert.deepEqual(levels.label('two|'), { name: 'Together', kind: 'Neighbourhood · abcdefghi…stuvwxyz', hue: levels.label('two|').hue, look: 'ring', form: 'disc', line: 'Shared' });
  assert.deepEqual(children(levels, 'one|'), []);
  assert.equal(levels.at('one|'), undefined);
  assert.ok(asked.every((a) => / -\+0$/.test(a)), asked.join());
  levels.arrived(['home', 'one|']);
  assert.deepEqual(children(levels, 'one|'), ['one|Topic']);
  assert.equal(levels.at('one|')?.me, 'did:me');
  assert.ok(asked.includes('one|'), 'now it is asked for what is in it');
  assert.equal(looks.get('one')!.size, 1);
  levels.leave(['home'], 0);
  levels.leave(['home'], 0);
  assert.deepEqual(children(levels, 'one|'), []);
  assert.equal(looks.get('one')!.size, 0);
  levels.connect();
  assert.equal(levels.has('one|'), false);
  assert.deepEqual(children(levels, 'home'), ['here|']);
});

test('a group: something new, its records, and the next page', () => {
  const { levels, asked } = world();
  levels.connect(['one', 'two']);
  levels.arrived(['one|']);
  assert.deepEqual(children(levels, 'one|Topic').sort(), ['one|Topic/+create', `one|Topic@${PAGE}`, 'one|x%7Cy%2F1'].sort());
  assert.ok(asked.includes('one|Topic 0+18'));
  assert.equal(levels.label('one|Topic@36').name, '37 to 40');
  assert.deepEqual(levels.ask(['home', 'one|Topic', 'one|Topic/+create'])?.params.map((p) => p.name), ['title'], 'what is needed is asked for');
});

test('a record: its fields, what can be written, and what it names', () => {
  const { levels } = world();
  levels.connect(['one']);
  levels.arrived(['one|']);
  const id = 'one|x%7Cy%2F1';
  assert.deepEqual(children(levels, id).sort(), [`${id}/.title`, `${id}/.notes`, 'one|mira', 'one|lev'].sort());
  assert.equal(levels.label(`${id}/.title`).tone, 'written');
  assert.equal(levels.label(`${id}/.notes`).tone, 'empty');
  assert.equal(levels.label('one|mira').kind, 'not a record here');
  assert.deepEqual(levels.rim(id)?.acts.map((a) => a.title), ['Do delete']);
});

test('which view fits: where the shapes are that it asks for', () => {
  const { levels } = world();
  levels.connect(['one', 'two']);
  levels.arrived(['one|', 'two|']);
  assert.deepEqual([levels.viewOf('one|'), levels.viewOf('two|'), levels.viewOf('one|x%7Cy%2F1'), levels.viewOf('here|')], [undefined, 'lending', 'record', 'polls']);
});

test('what was sent is noted at its circle until the answer is there', async () => {
  const { levels, sent, answer } = world();
  levels.connect(['one']);
  levels.arrived(['one|']);
  const id = 'one|x%7Cy%2F1';
  const back: unknown[] = [];
  levels.onRefused = (...a) => back.push(a.slice(0, 2));
  levels.onGone = (i) => back.push(i);
  const write = () => levels.ask([`${id}/.title`])!.send({ title: 'New' });
  assert.equal(write(), undefined);
  assert.deepEqual(sent[0], ['one', 'x|y/1', 'edit', { title: 'New' }]);
  assert.equal(levels.label(`${id}/.title`).tone, 'sending');
  await answer({ label: '', state: 'unknown', text: 'not known' });
  assert.deepEqual([levels.label(`${id}/.title`).kind, back], ['not known', [[`${id}/.title`, { title: 'New' }]]]);
  write();
  await answer({ label: '', state: 'done', text: '' });
  assert.equal(levels.label(`${id}/.title`).tone, 'written');
  levels.rim(id)!.acts[0].send({});
  await answer({ label: '', state: 'done', text: '' });
  assert.equal(back.at(-1), id, 'who is in what was deleted is told');
});

test('a record as its view gets it', () => {
  const { trees } = world();
  const r = recordOf(trees['one|x|y/1'], 'x|y/1', () => ({ values: { title: 'typed' }, busy: true }), (a) => (a === 'mira' ? n('RECORD', a, n('name', 'Mira')) : null)) as { fields: { name: string; value: string }[]; actions: { busy: boolean; params: { value: string }[] }[] };
  assert.deepEqual(r.fields, [{ name: 'title', value: 'The roof' }, { name: 'owner', value: 'Mira' }, { name: 'people', value: 'lev' }]);
  assert.deepEqual([r.actions[0].busy, r.actions[0].params[0].value], [true, 'typed']);
});

test('a group is counted by the words its source has for it, and in things when it has none', () => {
  const { levels, trees } = world();
  const head = (name: string, count: number, ...more: Tree[]) => n('GROUP', null, n('NAME', name), n('OF', name), n('COUNT', count), ...more);
  const words = [n('UNIT', 'person'), n('UNITS', 'people')];
  trees['one|'] = n('PERSPECTIVE', 'one', n('NAME', 'Alone'), head('one', 1, ...words), head('five', 5, ...words), head('Topic', 40));
  trees['one|one'] = head('one', 1, ...words);
  trees['one|five'] = head('five', 5, ...words);
  levels.connect(['one'], [], '');
  levels.arrived(['one|']);
  assert.deepEqual(['one|one', 'one|five', 'one|Topic'].map((id) => levels.label(id).line), ['1 person', '5 people', '40 things']);
});

/** A space on the one map: so many of each kind, and for some of them no answer but a reason. */
function mapOf(kinds: Record<string, { n?: number; no?: string; from?: number }>) {
  const group = (k: string) => n('GROUP', k, n('NAME', k), n('OF', k), n('COUNT', kinds[k]!.n ?? 0));
  const levels = new Levels({
    open: (source, address, ask) => {
      if (source !== 's') return null;
      if (!address) return n('NEIGHBOURHOOD', 's', n('NAME', 'Beds'), n('ADDRESS', 'neighbourhood://s'), ...Object.keys(kinds).map(group));
      const it = kinds[address];
      if (!it) return null;
      const from = Number((ask && part(ask, 'FROM')?.[1]) ?? 0);
      const limit = Number((ask && part(ask, 'LIMIT')?.[1]) ?? 18);
      const refused = it.no !== undefined && from >= (it.from ?? 0);
      const rows = refused ? [] : Array.from({ length: Math.max(0, Math.min(limit, (it.n ?? 0) - from)) }, (_, i) => n('RECORD', `${address}-${from + i}`, n('OF', address), n('title', `The ${from + i}`)));
      const g = group(address);
      g[3].push(...(refused ? [n('REFUSAL', null, n('KIND', 'not-allowed'), n('WHAT', it.no!))] : []), ...rows);
      return g;
    },
    send: () => n('RECEIPT', 'new'), answerTo: () => Promise.resolve(undefined), watch: () => () => {},
  }, { start: [{ id: 's|', name: 'Beds', note: 'test' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], one: true });
  levels.arrived(['home', 's|']);
  return levels.map('s|')!;
}

test('a kind that is not given is said on the map, and is not the same as one with nothing in it', () => {
  const m = mapOf({ Plant: { n: 3 }, Stone: { n: 4, no: 'You may not read these' }, Bird: { n: 0 } });
  assert.equal(m.things.filter((x) => /The/.test(x.name)).length, 3);
  assert.deepEqual(m.missing, ['No “Stone” is here: You may not read these']);
  assert.deepEqual(mapOf({ Plant: { n: 3 } }).missing, []);
  // The first pages came, and then no more.
  assert.deepEqual(mapOf({ Plant: { n: 2500, no: 'The line broke', from: 2000 } }).missing, ['Not every “Plant” is here: The line broke']);
});

test('what is too much for the map is said, with how much of it is there', () => {
  assert.deepEqual(mapOf({ Plant: { n: 20500 } }).missing, ['Only the first 20,000 of 20,500 “Plant” are here']);
  assert.deepEqual(mapOf({ Plant: { n: 20000 } }).missing, []);
});

test('of too many lines between things it is said how many are there', () => {
  const space = new MemorySpace(tree(`NEIGHBOURHOOD s
  NAME "Beds"
  ADDRESS "neighbourhood://s"
  DNA
    SHAPE
      NAME Plant
      PROPERTY ( NAME title, TYPE string )
    SHAPE
      NAME Thread
      LABEL "thread"
      CONNECTS ( FROM source, TO target, WORDS label )
      RELATION ( NAME source, REQUIRED )
      RELATION ( NAME target, REQUIRED )
      PROPERTY ( NAME label, TYPE string )
  GROUP
    OF Plant
    RECORD a ( title "Fern" )
    RECORD b ( title "Basil" )
  GROUP
    OF Thread
${Array.from({ length: 1200 }, (_, i) => `    RECORD t${i} ( source <a>, target <b>, label "by" )`).join('\n')}
`));
  const levels = new Levels({ open: (source, address, ask) => (source === 's' ? space.open(address, ask) : null), send: () => n('RECEIPT', 'new'), answerTo: () => Promise.resolve(undefined), watch: () => () => {} }, { start: [{ id: 's|', name: 'Beds', note: 'test' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], one: true });
  levels.arrived(['home', 's|']);
  const m = levels.map('s|')!;
  assert.equal(m.named.length, 1000);
  assert.deepEqual(m.missing, ['Only the first 1,000 of 1,200 lines of “thread” are here']);
});

test('what somebody drew with the words for it puts one thing below another, of whatever kind, and is no line then', () => {
  const space = new MemorySpace(tree(`NEIGHBOURHOOD s
  NAME "Beds"
  ADDRESS "neighbourhood://s"
  DNA
    SHAPE ( NAME Plant, PROPERTY ( NAME title, TYPE string ) )
    SHAPE ( NAME Job, PROPERTY ( NAME title, TYPE string ) )
    SHAPE
      NAME Thread
      CONNECTS ( FROM source, TO target, WORDS label, BELOW includes )
      RELATION ( NAME source, REQUIRED )
      RELATION ( NAME target, REQUIRED )
      PROPERTY ( NAME label, TYPE string )
  GROUP ( OF Plant, RECORD a ( title "Fern" ), RECORD b ( title "Basil" ) )
  GROUP ( OF Job, RECORD j ( title "Water it" ) )
  GROUP ( OF Thread, RECORD t1 ( source <a>, target <j>, label "Includes" ), RECORD t2 ( source <a>, target <b>, label "likes" ), RECORD t3 ( source <j>, target <a>, label "includes" ) )
`));
  const levels = new Levels({ open: (source, address, ask) => (source === 's' ? space.open(address, ask) : null), send: () => n('RECEIPT', 'new'), answerTo: () => Promise.resolve(undefined), watch: () => () => {} }, { start: [{ id: 's|', name: 'Beds', note: 'test' }], sources: ['s'], copies: 0, forSpaces: [], fits: () => undefined, asks: () => [], one: true });
  levels.arrived(['home', 's|']);
  const m = levels.map('s|')!;
  const up = (id: string) => m.things[m.by[m.at.get(`s|${id}`)!]!]?.id;
  // Two that name each other go round in a circle: one of the two is opened, and is a line.
  assert.equal([up('j') === 's|a', up('a') === 's|j'].filter(Boolean).length, 1);
  assert.equal(m.hung!.size, 1);
  assert.deepEqual(m.named.map((x) => x.word).sort().length, 2);
});
