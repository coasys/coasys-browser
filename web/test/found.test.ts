import assert from 'node:assert/strict';
import { test } from 'node:test';
import { alike, copied, Found, lineOf, NO_GOOD, NOTHING, ownKind, type Mark, saidOf, scopeOf, SKIPPED, SLOW, type Triple, watchOf } from '../src/ad4m/found';
import { talkForm } from '../src/ad4m/we';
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
  const at = { now: 1_000_000, links: [] as Triple[], marks: [] as Mark[], lines: [line('l1', 'did:a', 'order the plants'), line('l2', 'did:b', 'yes')], judged: [] as unknown[], recognised: [] as string[], titles: new Map<string, string>(), others: [{ id: 'old', title: 'order the plants', at: '' }] as { id: string; title: string; at?: string }[] };
  const node = `ad4m://autoprocessor/${watchOf(CALL)}`;
  const f = new Found({ me: 'did:a', now: () => at.now, changed: () => {}, lines: async () => at.lines, form: () => ({ we: true, call: 'c', line: 'l', type: ['t', 'l'], text: { name: 'text', path: 'we://text' }, to: { name: 'children', path: 'ad4m://has_child', held: true }, source: 'we://text_source' }), others: async () => at.others, tells: async (c, bad) => void (at.links = [...at.links.filter((l) => l.predicate !== NOTHING), { source: c, predicate: NOTHING, target: bad ? 'yes' : 'no' }]), titles: async (ids) => new Map(ids.map((i) => [i, at.titles.get(i) ?? ''])), skipped: async (c, t) => void at.links.push({ source: c, predicate: SKIPPED, target: t }), keysOnly: async (ids) => ids.filter((i) => i.endsWith('person')), recognise: async (_, b) => void at.recognised.push(b),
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
  f.step({ processor: watchOf(CALL), step: 'processed', by: 'did:a', bases: [`we://interpreted/${encodeURIComponent(CALL)}/person`], detail: '' });
  await settle();
  assert.deepEqual(at.judged.splice(0), [[`we://interpreted/${encodeURIComponent(CALL)}/person`, false]], 'a speaker is no new thing');
  at.marks = [{ base: 'n', kind: 'create', values: [] }]; at.links.push({ source: CALL, predicate: 'we://extracted', target: 'n' });
  f.heard([], true); f.at(CALL); await settle();
  assert.deepEqual(f.at(CALL).open, ['n']);
  await f.judge('n', false);
  assert.deepEqual([at.judged, f.at(CALL).items], [[['n', false]], ['old']]);
  f.stop();
});
test('news of one call have only that call read again', async () => {
  const read: string[] = [];
  const nodeFor = (c: string) => `ad4m://autoprocessor/${watchOf(c)}`;
  const links: Triple[] = [{ source: 'call:1', predicate: 'we://extracted', target: 'thing' }];
  let now = 1_000_000;
  const f = new Found({ me: 'did:a', now: () => now, changed: () => {}, lines: async (c: string) => (read.push(c), [line(`${c}/l`, 'did:a', 'yes')]), form: () => ({}), others: async () => [], titles: async () => new Map(), keysOnly: async () => [], links: async (q: Partial<Triple>) => links.filter((l) => (!q.source || l.source === q.source) && (!q.predicate || l.predicate === q.predicate) && (!q.target || l.target === q.target)), finder: { overlays: async () => [], lacks: async () => '' } } as never);
  const look = async () => { for (const c of ['call:1', 'call:2', 'call:3']) f.at(c); await settle(); return read.splice(0); };
  assert.equal((await look()).length, 3);
  const after = async (...l: Triple[]) => (now += 60_000, f.heard(l), look());
  assert.deepEqual(await after({ source: 'thing', predicate: 'ad4m://interp/kind', target: 'create' }), ['call:1'], 'a mark at what was found in it');
  assert.deepEqual(await after({ source: 'run:9', predicate: 'ad4m://interp/processor', target: nodeFor('call:2') }), ['call:2'], 'it is read');
  assert.deepEqual(await after({ source: 'call:3', predicate: 'ad4m://has_child', target: 'x' }), ['call:3'], 'a line of it');
  assert.deepEqual(await after({ source: 'other', predicate: 'ad4m://interp/kind', target: 'create' }), [], 'what is in none of them');
  f.heard([{ source: 'call:3', predicate: 'ad4m://has_child', target: 'y' }]);
  await look();
  f.heard([{ source: 'y', predicate: 'we://text_source', target: 'literal:string:spoken' }]);
  assert.deepEqual(await look(), ['call:3'], 'and that it was spoken, told a moment later');
  assert.deepEqual(await (async () => (f.heard([], true), look()))(), ['call:1', 'call:2', 'call:3'], 'after a gap all of them');
  f.stop();
});
test('a space with shapes of its own says what a call is and what a line of it, and We’s question stays word for word', () => {
  const T = 'https://coasys.org/sdna/talk#';
  const own = [{ name: 'Gathering', cls: 'h://G', parents: [`${T}CallShape`], abstract: false, properties: [] }, { name: 'Word', cls: 'h://W', parents: [`${T}MessageShape`], abstract: false, properties: [{ path: 'h://type', name: 'type', has_value: 'h://W' }, { path: `${T}Message.text`, name: 'text', datatype: 'x#string' }, { path: 'h://W.on', name: 'on', node_kind: 'IRI', relation_kind: 'hasOne' }] }];
  const f = talkForm(own)!;
  assert.deepEqual([f.we, f.call, f.line, f.to], [false, 'h://G', 'h://W', { name: 'on', path: 'h://W.on', held: false }]);
  assert.match(scopeOf('c://1', f), /\?m <h:\/\/W\.on> <c:\/\/1> \.\n {2}\?m <h:\/\/type> <h:\/\/W> \.\n {2}\?m <https:\/\/coasys\.org\/sdna\/talk#Message\.text> \?text/);
  assert.equal(talkForm(own.slice(0, 1)), undefined);
  const we = ['we://CollectionBlock', 'we://TextBlock'].map((cls) => ({ name: cls, cls, parents: [], abstract: false, properties: [] }));
  const q = scopeOf('c://1', talkForm(we)!);
  assert.match(q, /\{ <c:\/\/1> <ad4m:\/\/has_child> \?m \. \}\n {2}UNION/);
  assert.match(q, /FILTER\(\?source IN \("spoken", "typed", "corrected"\)\)/);
});
test('We’s two kinds that came for what is said at a thing leave a space its own calls; in a space of We they are We’s talk', () => {
  const T = 'https://coasys.org/sdna/talk#';
  const own = [{ name: 'Gathering', cls: 'h://G', parents: [`${T}CallShape`], abstract: false, properties: [] }, { name: 'Word', cls: 'h://W', parents: [`${T}MessageShape`], abstract: false, properties: [{ path: 'h://type', name: 'type', has_value: 'h://W' }, { path: `${T}Message.text`, name: 'text', datatype: 'x#string' }, { path: 'h://W.on', name: 'on', node_kind: 'IRI', relation_kind: 'hasOne' }] }];
  const two = ['we://CollectionBlock', 'we://TextBlock'].map((cls) => ({ name: cls, cls, parents: [], abstract: false, properties: [] }));
  assert.equal(talkForm([...own, ...two])!.call, 'h://G');
  const space = { name: 'Space', cls: 'we://Space', parents: [], abstract: false, properties: [] };
  assert.equal(talkForm([...own, ...two, space])!.we, true);
  assert.equal(talkForm(two)!.we, true);
});
test('a suggestion is of the kind it will be, and not of the kind that says that it is one', () => {
  const [mark, task] = [{ name: 'InterpretationOverlay', cls: 'ad4m://InterpretationOverlay' }, { name: 'TaskBlock', cls: 'we://TaskBlock' }];
  for (const known of [[mark, task], [task, mark]]) assert.equal(ownKind(known, ['TaskBlock', 'InterpretationOverlay']), task);
  assert.equal(ownKind([mark, task], undefined), undefined);
});

test('kinds that come during a call are looked for in it too, and nothing is switched when they are the same', async () => {
  const { f } = world();
  f.at(CALL); await settle();
  const told: string[][] = [];
  const flip = async (call: string, classes: string[]) => { told.push(classes); await f.flip(call, true, call, classes); f.at(call); await settle(); };
  await f.follow(() => ['a'], flip);
  assert.deepEqual(told, [], 'nobody reads it, so nothing is begun');
  await flip(CALL, ['a']);
  await f.follow(() => ['a'], flip);
  await f.follow(() => ['a', 'b'], flip);
  await f.follow(() => ['b', 'a'], flip);
  assert.deepEqual(told, [['a'], ['a', 'b']]);
  f.stop();
});

test('who most likely said a sentence is who said most of its words, also over two lines, and later before earlier', () => {
  const at = (id: string, by: string, text: string, when: string) => ({ id, by, text, at: when });
  const lines = [at('1', 'a', 'For the beta we need a feedback section.', '10:00'), at('2', 'b', 'Yes, feedback.', '10:01'), at('3', 'b', 'Every page has', '10:02'), at('4', 'b', 'a button for help.', '10:03'), at('5', 'a', 'Lunch?', '10:04')];
  assert.equal(lineOf('There is a feedback section in the app', lines)?.id, '1');
  assert.equal(lineOf('Every page has a help button', lines)?.id, '3', 'one sentence in two lines begins with the first');
  assert.equal(lineOf('The servers are backed up at night', lines), undefined, 'nobody is named for what nobody said');
  assert.equal(lineOf('A feedback section', [...lines, at('6', 'b', 'So a feedback section it is.', '10:05')])?.by, 'b');
});
test('the same sentence in other words is the same, and one more word that matters makes another one', () => {
  assert.ok(alike('There is a feedback section in the app', 'The app has a feedback section'));
  assert.ok(!alike('The map can be read', 'The map can be read on a phone'));
  assert.ok(alike('Gate', 'gate') && !alike('Gate', 'Garden gate'));
});
test('what a model only copied from the talk is no name of a thing: that is one sentence', () => {
  assert.ok(copied('Thursday is good. Say hello at home.') && copied('Yes! With carrots.'));
  assert.ok(!copied('The gate has a light') && !copied('The gate has a light.') && !copied('Version 2.0 is out') && !copied('Who has a ladder?'));
});
test('what somebody skipped does not come again in that call, and what is there already is no suggestion', async () => {
  const { at, f } = world();
  const id = (n: string) => `we://interpreted/${encodeURIComponent(CALL)}/${n}`;
  const found = (n: string, title: string) => { at.titles.set(id(n), title); at.links.push({ source: CALL, predicate: 'we://extracted', target: id(n) }); at.marks.push({ base: id(n), kind: 'create', values: [] }); };
  await f.flip(CALL, true, CALL, ['x']);
  found('one', 'There is a feedback section');
  f.at(CALL); await settle();
  await f.judge(id('one'), false, 'There is a feedback section');
  assert.deepEqual(at.links.filter((l) => l.predicate === SKIPPED).map((l) => l.target), ['There is a feedback section'], 'said at the call, for everybody');
  at.judged.length = 0;
  found('two', 'A feedback section is there'); found('three', 'Order the plants'); found('four', 'The gate is painted');
  f.step({ processor: watchOf(CALL), step: 'processed', by: 'did:a', bases: ['two', 'three', 'four'].map(id), detail: '' });
  await settle();
  assert.deepEqual(at.judged, [[id('two'), false], [id('three'), false]]);
  f.at(CALL); await settle();
  assert.equal(f.said(id('two'), 'A feedback section is there')?.no, true, 'where it is still seen it is known for what it is');
  f.stop();
});
test('where nobody has the page open whose node read it, the others hide what nobody is to be asked about', async () => {
  const { at, f } = world();
  at.others = [{ id: 'old', title: 'The gate is painted', at: '09:00' }, { id: 'a', title: 'The painted gate', at: '10:00' }, { id: 'b', title: 'The shed has a lamp', at: '10:00' }, { id: 'c', title: 'A lamp in the shed', at: '10:00' }, { id: 'd', title: 'Terrible. Good night', at: '10:00' }];
  for (const id of ['a', 'b', 'c', 'd']) at.links.push({ source: CALL, predicate: 'we://extracted', target: id }), at.marks.push({ base: id, kind: 'create', values: [] });
  f.at(CALL); await settle(); f.mark('a'); await settle(); f.at(CALL); await settle();
  assert.deepEqual(['a', 'b', 'c', 'd'].map((id) => f.said(id, at.others.find((o) => o.id === id)!.title)?.no), [true, false, true, true]);
  f.stop();
});
test('an answer nothing comes of is said, by my node and by another one', async () => {
  const { at, f } = world();
  await f.flip(CALL, true, CALL, ['x']); f.at(CALL); await settle();
  const step = (s: string, by = 'did:a') => f.step({ processor: watchOf(CALL), step: s, by, bases: [], detail: '' });
  step('claimed'); step('llmRequestSent'); step('llmResponseReceived');
  assert.equal(f.at(CALL).state, 'working');
  step('batchReady');
  assert.deepEqual([f.at(CALL).state, /could not be read/.test(f.at(CALL).detail)], ['failed', true]);
  assert.equal(at.links.find((l) => l.predicate === NOTHING)?.target, 'yes', 'and everybody can read it at the call');
  step('claimed'); step('llmRequestSent');
  assert.equal(f.at(CALL).state, 'failed', 'as long as none was good');
  step('processed');
  assert.equal(f.at(CALL).state, 'nothing');
  assert.equal(at.links.find((l) => l.predicate === NOTHING)?.target, 'no');
  f.at(CALL); await settle();
  step('claimed', 'did:b'); at.now += NO_GOOD + 1; step('claimed', 'did:b');
  assert.equal(f.at(CALL).state, 'failed', 'the other node begins once more');
  step('processedThere', 'did:b');
  assert.notEqual(f.at(CALL).state, 'failed');
  f.stop();
});
test('a model that can not be reached is said too: the node begins with the same lines anew', async () => {
  const { at, f } = world();
  await f.flip(CALL, true, CALL, ['x']); f.at(CALL); await settle();
  const step = (s: string, items: string[]) => f.step({ processor: watchOf(CALL), step: s, by: 'did:a', bases: [], detail: '', items });
  step('claimed', ['1', '2']); step('llmRequestSent', ['1', '2']);
  step('batchReady', ['3']);
  assert.equal(f.at(CALL).state, 'working', 'other lines wait meanwhile');
  step('batchReady', ['1', '2', '3']);
  assert.deepEqual([f.at(CALL).state, f.at(CALL).detail], ['failed', 'the language model did not answer']);
  assert.equal(at.links.find((l) => l.predicate === NOTHING)?.target, 'yes');
  f.stop();
});
test('what is only said again is told with the time of the last line about it', async () => {
  const { at, f } = world();
  at.lines = [{ id: 'l1', by: 'did:a', text: 'order the plants', at: '10:00' }]; at.others = [{ id: 'old', title: 'Order the plants', at: '09:00' }, { id: 'new', title: 'Order the plants', at: '11:00' }];
  await f.flip(CALL, true, CALL, ['x']); f.at(CALL); await settle();
  assert.deepEqual(f.at(CALL).again, [['old', '10:00']], 'what was made after the line was not spoken of');
  f.stop();
});
