import assert from 'node:assert/strict';
import { test } from 'node:test';
import grammar from '../../crates/ui-tree/src/vocab.rs?raw';
import { type Fields, lint } from '../src/agent/lint';
import type { Agents } from '../src/agent/port';
import { bits, correction, type Here, instructions, message, now, proposals, said } from '../src/agent/words';
import { wordsOf } from '../src/agent/form';
import { gone, only, type Plan } from '../src/agent/pieces';
import { draftIn } from '../src/agent/sketch';
import { rightsFor, sessions, turnOf } from '../src/node/sessions';
import type { Caller } from '../src/node/caller';
import { node as n, type Tree } from '../src/engine/tree';

const hole = (path: string): Tree => ['VALUE', path, true, []];
const kinds: Fields = new Map([['Plant', new Set(['name', 'photo', 'waterNext'])]]);
const ask = n('ASK', null, n('NAME', 'plants'), n('OF', null, n('VALUE', 'Plant')), n('ORDER', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'waterNext'), n('VALUE', 'asc')))));
const each = (...kids: Tree[]) => n('EACH', null, ['ITEMS', 'local/plants', true, []], n('AS', 'plant'), ...kids);
const view = (...kids: Tree[]) => n('VIEW', null, n('FOR', 'Plant'), n('BODY', null, n('we:Column', null, ask, ...kids)));

test('a reply is words and proposals, whatever the model calls its fences', () => {
  const { words, list } = proposals('<think>SHAPE?</think>Here it is.\n\n```tree\nVIEW\n  FORMAT 1\n```\n\n```shape\nSHAPE\n  NAME A\nSHAPE\n  NAME B\n```\nTell me if not.\n~~~do\nCREATE A ( x 1 )\n~~~\n```js\nalert(1)\n```');
  assert.deepEqual(list.map((p) => p.kind), ['shape', 'shape', 'view', 'do']);
  assert.match(words, /^Here it is\.\s+Tell me if not\.\s+```js/);
  // Cut off in the middle: what came is a proposal, and the check says what is wrong with it.
  assert.equal(proposals('```view\nVIEW\n  FORMAT').list.length, 1);
  assert.equal(proposals('No fences here').list.length, 0);
});

test('sets, flows and things come in the order they can be done', () => {
  const { list } = proposals('Yes.\n\n```do\nCREATE Task ( title "a" )\n```\n```flow\nFLOW\n  NAME Doing\nFLOW\n  NAME Lending\n```\n```set\nSET tasks\nSET affairs\n```\n```set\ntalk\n```');
  assert.deepEqual(list.map((p) => p.kind), ['set', 'set', 'flow', 'flow', 'do']);
  assert.equal(list[0].text, 'SET tasks\nSET affairs');
});

test('the things an answer names are pieces of it, and its other words stay as they are', () => {
  assert.deepEqual(bits('Two are left: [Order the tiles](work://t1) and [the hall](<ad4m://obj/a(1)>). **Now.** [x] (y) 2*3*4'), [
    { text: 'Two are left: ' }, { text: 'Order the tiles', to: 'work://t1' }, { text: ' and ' }, { text: 'the hall', to: 'ad4m://obj/a(1)' }, { text: '. ' }, { text: 'Now.', strong: true }, { text: ' [x] (y) 2*3*4' },
  ]);
  assert.deepEqual(bits(''), []);
});

test('it is told what is chosen, what is here and which sets are ready, and not without end', () => {
  const things = Array.from({ length: 500 }, (_, i) => ({ id: `work://t${i}`, name: `Tile ${i} ${'x'.repeat(200)}`, kind: 'task', state: 'open', ...(i ? { up: 'work://t0' } : {}) }));
  const here: Here = { place: 'P', at: 'P', kinds: [], views: [], as: 'a list', things, many: 500, chosen: { id: 'work://t3', name: 'Tile 3', kind: 'task', fields: 'title: "Tile 3"' }, sets: [{ key: 'tasks', name: 'Tasks', whatFor: 'What has to be done', kinds: ['task'] }] };
  const text = now(here);
  assert.match(text, /sees a list\. Chosen is, and “this” means: "Tile 3" \(work:\/\/t3\): task\. title: "Tile 3"/);
  assert.match(text, /- tasks: Tasks\. What has to be done\. Kinds: task/);
  assert.match(text, /, \d+ of 500, the others are found with your tools/);
  assert.ok(text.length < 12_000, String(text.length));
  assert.match(now({ ...here, things: [], many: 0, chosen: undefined }), /no things in it yet/);
});

test('who wants only some of it gets that, and nothing that can not be without the rest', () => {
  const act = (kind: string, below?: number) => ({ address: kind, name: 'create', values: {}, raw: n('EMIT'), kind, ...(below === undefined ? {} : { below }) });
  const it: Plan = { sets: [], shapes: [n('SHAPE')], flows: [], views: [], errors: [], acts: [act('Task'), act('Task', 0), act('Herb'), act('Task'), act('Task', 3)], pieces: [
    { of: 'shape', at: 0, say: 'herb' }, { of: 'do', at: 0, say: 'a' }, { of: 'do', at: 1, say: 'b', needs: ['do:0'] }, { of: 'do', at: 2, say: 'c', needs: ['shape:0'] }, { of: 'do', at: 3, say: 'd' }, { of: 'do', at: 4, say: 'e', needs: ['do:3'] },
  ] };
  assert.deepEqual([...gone(it, new Set(['do:0', 'shape:0']))].sort(), ['do:0', 'do:1', 'do:2', 'shape:0']);
  const some = only(it, new Set(['do:0', 'shape:0']));
  assert.deepEqual([some.shapes.length, some.acts.length, some.acts[1]!.below], [0, 2, 0]);
  assert.equal(only(it, new Set()).acts[4]!.below, 3);
});

test('a proposed kind is the beginning of the form for it', () => {
  const shape = n('SHAPE', null, n('NAME', 'RoofWork'), n('COLOUR', 40), n('PROPERTY', null, n('NAME', 'title')), n('RELATION', null, n('NAME', 'who'), n('SHAPE', 'Person')));
  assert.deepEqual(draftIn(shape), { kind: 'roof work', whatFor: '', icon: '', colour: 40, fields: [{ name: 'title', type: 'string', why: '' }, { name: 'who', type: '>Person', why: '' }] });
  assert.equal(draftIn(n('SHAPE', null, n('NAME', 'x'))), undefined);
});

test('a shape without its first word is a shape: its fence said so', () => {
  for (const pad of ['', '  ', '    ']) assert.equal(proposals(`\`\`\`shape\n${pad}NAME Plant\n${pad}PROPERTY\n${pad}  NAME title\n\`\`\``).list[0].text, 'SHAPE\n  NAME Plant\n  PROPERTY\n    NAME title');
  assert.equal(proposals('```shape\nSHAPE\n  NAME A\n```').list[0].text, 'SHAPE\n  NAME A');
});

test('the person sees what they wrote, and not what the page put before it', () => {
  const here = { place: 'P', at: 'Plants', kinds: [], views: [] };
  const first = message('Add plants', here, []);
  assert.deepEqual(said(first), { text: 'Add plants', check: false });
  // The parts of the libraries are nearly half of it.
  assert.ok(first.includes('EACH') && first.length < 25_000, String(first.length));
  const turn = (who: 'person' | 'agent', text: string) => ({ id: '', who, text, state: 'done' as const });
  assert.ok(message('smaller', here, [turn('person', first), turn('agent', 'ok')]).length < 400);
  // The node lets the beginning of a long history go: before that it is said again.
  assert.ok(message('smaller', here, [turn('person', first), turn('agent', 'x'.repeat(70_000))]).includes('Component'));
  assert.equal(said(correction(['no'])).check, true);
});

test('the words come from the engine’s own list', () => {
  const words = wordsOf(grammar);
  for (const w of ['VIEW', 'EACH', 'SEND', 'ASK', 'KEY']) assert.match(words, new RegExp(`\\b${w}\\b`));
  assert.ok(!words.includes('pub const') && !words.includes('REFUSAL'));
  assert.ok(instructions({ place: '', at: '', kinds: [], views: [] }).includes(words));
});

test('a field the kind has not is found wherever a view reads it', () => {
  assert.deepEqual(lint(view(each(n('we:text', null, ['TEXT', 'plant/name', true, []]))), kinds), []);
  const bad: [Tree, RegExp][] = [
    [view(each(['TEXT', 'plant/nam', true, []])), /no field “nam”.*name, photo, waterNext/],
    [view(each(n('TEXT', null, n('EXPR', "plant.watered ? 'yes' : 'no'")))), /“watered”/],
    [view(n('TEXT', null, n('EXPR', 'count(local.plants.filter(p, p.dry))'))), /“dry”/],
    [view(each(n('we:button', null, n('ON', null, n('EVENT', 'click'), n('DO', null, n('SEND', null, n('OP', 'record.update'), n('ARGS', null, n('ARG', 'Plant'), ['ARG', 'plant/id', true, []], n('ARG', null, n('OBJECT', null, n('ENTRY', null, n('NAME', 'lastWatered'), n('VALUE', 1))))))))))), /“lastWatered”/],
    [n('VIEW', null, n('FOR', 'Plants')), /no kind Plants here. The kinds are Plant/],
    [view(n('SEND', null, n('OP', 'record.water'))), /and not record.water/],
  ];
  for (const [t, why] of bad) assert.match(lint(t, kinds).join(), why);
  // Not a field: a method, a text, an item of something else.
  assert.deepEqual(lint(view(each(n('TEXT', null, n('EXPR', "plant.name.startsWith('a.b') ? 'plant.x' : ''"))), n('EACH', null, n('ITEMS', null, n('EXPR', 'local.plants.map(p, { big: p.name })')), n('AS', 'plant'), ['TEXT', 'plant/big', true, []])), kinds), []);
  assert.equal(hole('x')[2], true);
});

test('a session may read one space, and nothing else', async () => {
  assert.deepEqual(rightsFor('u'), [{ with: { domain: 'perspective', pointers: ['u'] }, can: ['READ'] }]);
  const sent: [string, Record<string, unknown>][] = [];
  const rows = [{ id: '1', title: 'Coasys Browser: a', defaultPerspective: 'u', updatedAt: '1' }, { id: '2', title: 'Coasys Browser: b', defaultPerspective: 'v', updatedAt: '3' }, { id: '3', title: 'Mine', defaultPerspective: 'u', updatedAt: '2' }];
  const rpc = { on: () => {}, onBack: () => {}, call: async (name: string, params: Record<string, unknown>) => (sent.push([name, params]), name === 'ai.sessionList' ? rows : name === 'ai.getDefaultModel' ? null : rows[0]) };
  const cap = (action: string) => ({ params: '', result: '', guard: { kind: 'Cap', cap: { domain: 'artificial intelligence', action } } });
  const methods = Object.fromEntries([['ai.sessionCreate', 'CREATE'], ['ai.sessionMessages', 'READ']].map(([k, a]) => [k, cap(a)]));
  const agents = (caller: Partial<Caller>): Agents => sessions(rpc as never, { role: 'app', did: null, operatorSource: null, local: true, ...caller } as Caller, methods);
  const mine = agents({ holds: [{ domain: 'artificial intelligence', pointers: ['*'], can: ['READ', 'CREATE'] }] });
  assert.deepEqual((await mine.list('u')).map((t) => [t.id, t.title]), [['1', 'a']]);
  await mine.start('u', 'plants');
  assert.deepEqual(sent.at(-1)![1].capabilities, rightsFor('u'));
  assert.match(((await mine.ready()) as { why: string }).why, /has none yet/);
  // One that has not the right is told how to get it, and never that it can not be from the web.
  const bare = agents({ holds: [] });
  assert.deepEqual([bare.allowed!(), mine.allowed!()], [false, true]);
  const no = (await bare.ready()) as { why: string; rights?: true };
  assert.match(no.why, /may not use the AI of the host\. Connect again to allow it/);
  assert.equal(no.rights, true);
});

test('without a default the first model for words answers, and a guest is not sent to set one up', async () => {
  const cap = (action: string, kind = 'Cap') => ({ params: '', result: '', read: true, guard: { kind, cap: { domain: 'artificial intelligence', action } } });
  const methods = { 'ai.sessionCreate': cap('CREATE'), 'ai.sessionMessages': cap('READ'), 'ai.models': cap('READ'), 'ai.addModel': cap('CREATE', 'Executor'), 'ai.localStatus': cap('READ', 'Executor') };
  let list: object[] = [{ id: 's', name: 'ears', modelType: 'TRANSCRIPTION' }, { id: 'm', name: 'small', modelType: 'LLM' }];
  const sent: [string, Record<string, unknown>][] = [];
  const rpc = { on: () => {}, onBack: () => {}, call: async (name: string, params: Record<string, unknown>) => (sent.push([name, params]), name === 'ai.models' ? list : name === 'ai.sessionCreate' ? { id: '1', title: '', updatedAt: '' } : null) };
  const holds = [{ domain: 'artificial intelligence', pointers: ['*'], can: ['READ', 'CREATE'] }];
  const as = (role: string) => sessions(rpc as never, { role, did: null, operatorSource: null, local: true, holds } as Caller, methods as never);
  assert.deepEqual(await as('tenant').ready(), { open: true, model: 'small' });
  await as('tenant').start('u', 'x');
  assert.equal(sent.at(-1)![1].model, 'm');
  list = [];
  const guest = (await as('tenant').ready()) as { why: string; at?: string };
  assert.match(guest.why, /Whoever runs it can set one up/);
  assert.equal(guest.at, undefined);
  assert.equal(((await as('app').ready()) as { at?: string }).at, 'LocalAi');
});

test('what the node keeps as a message, as a turn', () => {
  assert.deepEqual(turnOf({ id: 'a', seq: 1, role: 'assistant', content: {}, status: 'cancelled', error: 'the person stopped it' }), { id: 'a', who: 'agent', text: '', state: 'stopped', why: 'the person stopped it' });
  assert.equal(turnOf({ id: 'b', seq: 2, role: 'tool', content: { name: 'add_link', arguments: { a: 1 }, error: 'no' }, status: 'done' }).why, 'no');
});
