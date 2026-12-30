import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Agents, Turn } from '../src/agent/port';
import { draftOf, sketch } from '../src/agent/sketch';
import type { Draft } from '../src/dna/dna-form';
import type { Shape } from '../src/kinds/shapes';
import { tree } from './text';

const kind = (name: string): [string, Shape] => [name, { name, cls: name, parents: [], abstract: false, properties: [] }];
const good = 'Here.\n```shape\nSHAPE\n  NAME RoofWork\n  LABEL "roof work"\n  ICON hammer\n  COLOUR 45\n  WHAT_FOR "Something the roof needs"\n  PROPERTY ( NAME material, TYPE string, REQUIRED, WHAT_FOR "what it is made of" )\n  PROPERTY ( NAME cost, TYPE number )\n  RELATION ( NAME who, SHAPE Person )\n  RELATION ( NAME shop, SHAPE Shop )\n```';

test('an answer becomes the beginning of a form; a link to what is not here is left out', () => {
  const d = draftOf(good, tree, new Map([kind('Person')])) as Draft;
  assert.deepEqual([d.kind, d.icon, d.colour, d.whatFor], ['roof work', 'hammer', 45, 'Something the roof needs']);
  assert.deepEqual(d.fields.map((f) => [f.name, f.type]), [['material', 'string'], ['cost', 'number'], ['who', '>Person']]);
  assert.match(String(draftOf('I would add a kind.', tree, new Map())), /no SHAPE/);
  assert.match(String(draftOf('```shape\nSHAPE\n  NAME roof\n  PROPERTY ( NAME a )\n```', tree, new Map())), /big letter/);
  // One of the same name is here: the person is told in the form, and can call it something else.
  assert.equal(typeof draftOf(good, tree, new Map([kind('RoofWork')])), 'object');
});

/** A node whose model says one thing after the other. */
function node(...answers: (string | Partial<Turn>)[]) {
  const turns: Turn[] = [];
  const at = { sent: [] as string[], gone: 0 };
  const port = {
    start: async () => ({ id: 't', title: '', at: '' }), turns: async () => [...turns], stop: async () => {}, remove: async () => void at.gone++,
    send: async (_: string, text: string) => { at.sent.push(text); const a = answers.shift(); turns.push({ id: String(turns.length), who: 'agent', text: '', state: 'done', ...(typeof a === 'string' ? { text: a } : a) }); },
  } as unknown as Agents;
  return { at, port, ask: (stop = new AbortController().signal) => sketch(port, 's', 'something for the roof', tree, new Map(), stop, 5) };
}
test('what can not be read is sent back, and the session is taken away however it ends', async () => {
  const a = node('No idea.', good);
  assert.equal((await a.ask() as Draft).kind, 'roof work');
  assert.match(a.at.sent[1], /can not be read/);
  assert.equal(a.at.gone, 1);
  const b = node('No.', 'No.', 'No.');
  assert.match(String(await b.ask()), /by hand/);
  const c = node({ state: 'failed', why: 'out of memory' });
  assert.match(String(await c.ask()), /out of memory/);
  const d = node({ state: 'running' });
  const stop = new AbortController();
  setTimeout(() => stop.abort(), 30);
  assert.equal(await d.ask(stop.signal), 'Stopped');
  assert.deepEqual([b.at.gone, c.at.gone, d.at.gone], [1, 1, 1]);
});
