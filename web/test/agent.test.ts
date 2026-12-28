import assert from 'node:assert/strict';
import { test } from 'node:test';
import grammar from '../../crates/ui-tree/src/vocab.rs?raw';
import { type Fields, lint } from '../src/agent/lint';
import type { Agents } from '../src/agent/port';
import { correction, instructions, message, proposals, said, wordsOf } from '../src/agent/words';
import { rightsFor, sessions, turnOf } from '../src/node/sessions';
import type { Caller } from '../src/node/caller';
import { node as n, type Tree } from '../src/tree';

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

test('a shape without its first word is a shape: its fence said so', () => {
  for (const pad of ['', '  ', '    ']) assert.equal(proposals(`\`\`\`shape\n${pad}NAME Plant\n${pad}PROPERTY\n${pad}  NAME title\n\`\`\``).list[0].text, 'SHAPE\n  NAME Plant\n  PROPERTY\n    NAME title');
  assert.equal(proposals('```shape\nSHAPE\n  NAME A\n```').list[0].text, 'SHAPE\n  NAME A');
});

test('the person sees what they wrote, and not what the page put before it', () => {
  const here = { place: 'P', at: 'Plants', kinds: [], views: [] };
  const first = message('Add plants', here, []);
  assert.deepEqual(said(first), { text: 'Add plants', check: false });
  assert.ok(first.includes('EACH') && first.length < 20_000, String(first.length));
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
  assert.match(((await agents({ holds: [] }).ready()) as { why: string }).why, /sign-in page does not take that right/);
});

test('what the node keeps as a message, as a turn', () => {
  assert.deepEqual(turnOf({ id: 'a', seq: 1, role: 'assistant', content: {}, status: 'cancelled', error: 'the person stopped it' }), { id: 'a', who: 'agent', text: '', state: 'stopped', why: 'the person stopped it' });
  assert.equal(turnOf({ id: 'b', seq: 2, role: 'tool', content: { name: 'add_link', arguments: { a: 1 }, error: 'no' }, status: 'done' }).why, 'no');
});
