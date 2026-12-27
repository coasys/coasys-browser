import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Found, type Mark, saidOf, SLOW, type Triple, watchOf } from '../src/ad4m/found';
import { settle } from './executor';

const line = (id: string, by: string, text: string) => ({ id, by, text, at: '' });
test('a line speaks of a thing when it has half of the words of its name', () => {
  const lines = [line('1', 'a', 'We need to order the hedge plants before Friday.'), line('2', 'b', 'The plants are nice.'), line('3', 'b', 'I ordered hedge plants.'), line('4', 'b', 'The garden gate is broken.')];
  assert.deepEqual(saidOf('Order the hedge plants', lines).map((l) => l.id), ['1', '3']);
  assert.deepEqual(saidOf('Gate', lines).map((l) => l.id), ['4']);
  assert.deepEqual(saidOf('The', lines), []);
});
const CALL = 'ad4m://obj/abc';
function world() {
  const at = { now: 1_000_000, links: [] as Triple[], marks: [] as Mark[], lines: [line('l1', 'did:a', 'order the plants'), line('l2', 'did:b', 'yes')], judged: [] as unknown[], recognised: [] as string[] };
  const node = `ad4m://autoprocessor/${watchOf(CALL)}`;
  const f = new Found({ me: 'did:a', now: () => at.now, changed: () => {}, lines: async () => at.lines, others: async () => [{ id: 'old', title: 'Plants to order' }, { id: 'not', title: 'Plants' }], recognise: async (_, b) => void at.recognised.push(b),
    links: async (q) => at.links.filter((l) => (!q.source || l.source === q.source) && (!q.predicate || l.predicate === q.predicate) && (!q.target || l.target === q.target)),
    finder: { overlays: async () => at.marks, judge: async (b, k) => void at.judged.push([b, k]), lacks: async () => '', stop: async () => void (at.links = at.links.filter((l) => l.source !== node)),
      start: async (c) => void at.links.push(...(c as { interpretationClasses: string[] }).interpretationClasses.map((target) => ({ source: node, predicate: 'ad4m://interpretation_class', target }))) } });
  return { at, f, node };
}
test('it says what goes on, how far behind it is, and when nothing answers', async () => {
  const { at, f, node } = world();
  f.at(CALL); await settle();
  assert.equal(f.at(CALL).state, 'off');
  await f.flip(CALL, true, CALL, ['we://TaskBlock']); f.at(CALL); await settle();
  assert.deepEqual([f.at(CALL).state, f.at(CALL).behind], ['waiting', 2]);
  assert.deepEqual(f.at(CALL).items, ['old'], 'what was there and is spoken of comes too');
  const step = (s: string, bases: string[] = []) => f.step({ processor: watchOf(CALL), step: s, by: 'did:a', bases, detail: '' });
  step('runningInterpretation');
  assert.equal(f.at(CALL).state, 'working');
  at.now += SLOW + 1;
  assert.equal(f.at(CALL).state, 'slow');
  at.links.push({ source: 'run:1', predicate: 'ad4m://interp/processor', target: node }, { source: 'run:1', predicate: 'ad4m://interp/sources', target: 'l1' });
  step('processed'); f.at(CALL); await settle(); f.at(CALL); await settle();
  assert.deepEqual([f.at(CALL).state, f.at(CALL).behind], ['nothing', 1]);
  step('failed');
  assert.equal(f.at(CALL).state, 'failed');
  step('backedOff');
  assert.equal(f.at(CALL).state, 'failed', 'another one that waits says nothing of it');
  f.stop();
});
test('a record that was there before and was meant comes to the call, and what is judged is no suggestion any more', async () => {
  const { at, f } = world();
  await f.flip(CALL, true, CALL, ['x']); f.at(CALL); await settle();
  f.step({ processor: watchOf(CALL), step: 'processed', by: 'did:a', bases: ['old://1', `we://interpreted/${encodeURIComponent(CALL)}/x`], detail: '' });
  assert.deepEqual(at.recognised, ['old://1']);
  at.marks = [{ base: 'n', kind: 'create', values: [] }]; at.links.push({ source: CALL, predicate: 'we://extracted', target: 'n' });
  f.heard([], true); f.at(CALL); await settle();
  assert.deepEqual(f.at(CALL).open, ['n']);
  await f.judge('n', false);
  assert.deepEqual([at.judged, f.at(CALL).items], [[['n', false]], ['old']]);
  f.stop();
});
