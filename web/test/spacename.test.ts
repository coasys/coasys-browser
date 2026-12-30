import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Literal } from '@coasys/ad4m';
import { makeSpace, sayName } from '../src/ad4m/dna';
import { lookIn, nameIn } from '../src/ad4m/reader';
import type { Rpc } from '../src/node/rpc';
import { textOf } from '../src/engine/tree';
import { Executor, LOOK, settle } from './executor';

const URL = 'neighbourhood://test';
const titleOf = (x: Executor) => textOf(x.space.open('')!, 'NAME');
type L = { data: { source: string; predicate: string; target: string }; timestamp: string };
const l = (source: string, predicate: string, target: string, timestamp = '2026-01-01'): L => ({ data: { source, predicate, target }, timestamp });
const word = (s: string) => Literal.from(s).toUrl();
const TYPE = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type';

test('a joined space is called what its own record says, which can come later, and never by its address', async () => {
  // The node of who joins calls it by its address.
  const x = new Executor({ shared: true, name: URL });
  assert.equal(titleOf(x), 'A space from a link');
  await settle();
  assert.equal(titleOf(x), 'A space from a link', 'nothing came yet');
  const told = x.told;
  x.named = 'Lantern';
  x.link({ source: 's', predicate: 'we://name', target: word('Lantern') });
  await settle(LOOK);
  assert.equal(titleOf(x), 'Lantern');
  assert.ok(x.told > told, 'and whoever shows it is told');
  assert.equal(x.renamed, 1, 'and the list of the spaces: nobody listens to one that nobody went into');
  x.named = 'Lantern Commons';
  x.link({ source: 's', predicate: 'we://name', target: word('Lantern Commons') });
  await settle(LOOK);
  assert.equal(titleOf(x), 'Lantern Commons');
  x.space.dispose();
  assert.equal(x.watched(), 0);
});
test('once its own record is known, only a name or an address of that record makes it ask again', async () => {
  const x = new Executor({ shared: true, name: URL });
  x.named = 'Lantern';
  x.record = 'own';
  titleOf(x);
  await settle(LOOK);
  assert.equal(titleOf(x), 'Lantern');
  const asks = x.nameAsks;
  x.link({ source: 'a note', predicate: 'we://name', target: word('Not a space') });
  x.link({ source: 'other', predicate: 'we://url', target: word('elsewhere') });
  x.link({ source: 'other', predicate: TYPE, target: 'we://Space' });
  await settle(LOOK);
  assert.equal(x.nameAsks, asks, 'what other records say is not asked about');
  x.named = 'Lantern Commons';
  x.link({ source: 'own', predicate: 'we://name', target: word('Lantern Commons') });
  await settle(LOOK);
  assert.equal(x.nameAsks, asks + 1);
  assert.equal(titleOf(x), 'Lantern Commons');
  x.space.dispose();
});
test('while its own record is not known, a record that says it is a space makes it ask', async () => {
  const x = new Executor({ shared: true, name: URL });
  titleOf(x);
  await settle(LOOK);
  const asks = x.nameAsks;
  x.named = 'Lantern';
  x.record = 'own';
  x.link({ source: 'own', predicate: TYPE, target: 'we://Space' });
  await settle(LOOK);
  assert.equal(x.nameAsks, asks + 1);
  assert.equal(titleOf(x), 'Lantern');
  x.space.dispose();
});
test('a name one gave it oneself stays, and nobody asks for another', async () => {
  const x = new Executor({ shared: true, name: 'My own word' });
  x.named = 'Lantern';
  titleOf(x);
  await settle(LOOK);
  assert.equal(titleOf(x), 'My own word');
  assert.equal(x.nameAsks, 0);
});
test('the record of the space itself is the one with its address, and its newest name counts', () => {
  const links = [
    l('other', TYPE, 'we://Space'), l('other', 'we://url', word('elsewhere')), l('other', 'we://name', word('Another space')),
    l('own', TYPE, 'we://Space'), l('own', 'we://url', word('test')), l('own', 'we://name', word('Old'), '2026-01-01'), l('own', 'we://name', word(' New\n name '), '2026-01-03'),
    l('late', 'we://url', word('test'), '2026-02-01'), l('late', 'we://name', word('Taken over'), '2026-02-01'),
  ];
  assert.equal(nameIn(links, URL), 'New name');
  assert.equal(nameIn(links.slice(0, 3), URL), undefined);
  assert.equal(nameIn([l('own', 'we://url', word('test')), l('own', 'we://name', 'literal:string:%zz')], URL), undefined);
  assert.equal(nameIn([l('own', 'we://url', word('test')), l('own', 'we://name', word(URL))], URL), undefined, 'an address is no name');
});
test('sharing a new space puts that record into it, as We does', async () => {
  const sent: [string, Record<string, unknown>][] = [];
  const answers: Record<string, unknown> = { 'perspective.create': { uuid: 'u' }, 'runtime.linkLanguageTemplates': [{ address: 't', possibleTemplateParams: ['uid'] }], 'language.applyTemplate': { address: 'a' }, 'neighbourhood.publish': URL };
  const rpc = { call: async (m: string, p: Record<string, unknown> = {}) => (sent.push([m, p]), answers[m]) } as unknown as Rpc;
  await makeSpace(rpc, { shapes: [], links: [] }, 'Lantern', true);
  assert.equal(sent.at(-2)![0], 'neighbourhood.publish');
  const [method, { uuid, links }] = sent.at(-1)! as [string, { uuid: string; links: { source: string; predicate: string; target: string }[] }];
  assert.deepEqual([method, uuid], ['perspective.addLinks', 'u']);
  assert.ok(links.some((k) => k.predicate === TYPE && k.target === 'we://Space'));
  assert.equal(nameIn(links.map((data) => ({ data, timestamp: '1' })), URL), 'Lantern');
  sent.length = 0;
  await makeSpace(rpc, { shapes: [], links: [] }, 'Mine', false);
  assert.ok(!sent.some(([m]) => m === 'perspective.addLinks'), 'one that is mine alone has its name on this node');
});

const lookOf = (x: Executor) => textOf(x.space.open('')!, 'LOOK');
test('a space looks the same at everybody: as at who made it, by the uuid in its own record', async () => {
  const mine = new Executor({});
  assert.equal(lookOf(mine), 'u', 'mine alone: by its uuid here');
  mine.space.handle = { ...mine.space.handle, sharedUrl: URL };
  assert.equal(lookOf(mine), 'u', 'the moment it is shared it stays as it was');
  await settle(LOOK);
  assert.equal(lookOf(mine), 'u', 'also before its record is there');
  mine.space.dispose();
  const joined = new Executor({ shared: true, name: URL });
  assert.equal(lookOf(joined), URL, 'its uuid here says nothing to anybody else');
  await settle(LOOK);
  const [told, renamed] = [joined.told, joined.renamed];
  joined.looks = 'at-its-maker';
  joined.link({ source: 's', predicate: 'we://uuid', target: word('at-its-maker') });
  await settle(LOOK);
  assert.equal(lookOf(joined), 'at-its-maker');
  assert.ok(joined.told > told && joined.renamed > renamed, 'and whoever shows it is told');
  joined.space.dispose();
  assert.equal(joined.watched(), 0);
  const old = new Executor({ shared: true });
  lookOf(old);
  await settle(LOOK);
  assert.equal(lookOf(old), URL, 'one shared before, without that record: by its address, at who made it too');
  old.space.dispose();
});
test('the look is the first uuid of the record with its address, and sharing writes it', async () => {
  const links = [
    l('other', 'we://url', word('elsewhere')), l('other', 'we://uuid', word('no')),
    l('own', 'we://url', word('test')), l('own', 'we://uuid', word('later'), '2026-01-03'), l('own', 'we://uuid', word('first'), '2026-01-02'),
    l('late', 'we://url', word('test'), '2026-02-01'), l('late', 'we://uuid', word('taken over'), '2025-01-01'),
  ];
  assert.equal(lookIn(links, URL), 'first');
  assert.equal(lookIn(links.slice(0, 3), URL), undefined);
  for (const [had, wants] of [[[], 1], [[{ data: { source: 'own' } }], 0]] as const) {
    const sent: { predicate: string; target: string }[] = [];
    // A record of We without the address: it has a uuid already.
    const rpc = { call: async (m: string, p: { links: typeof sent }) => (m === 'perspective.addLinks' ? void sent.push(...p.links) : had) } as unknown as Rpc;
    await sayName(rpc, 'u', URL, 'Lantern');
    assert.equal(sent.filter((k) => k.predicate === 'we://uuid').length, wants);
  }
});

test('only who shared a place renames it, also when the action does not come from the field', async () => {
  const x = new Executor({ shared: true, name: URL });
  const space = x.space as unknown as { handle: object; callBy(name: string): Promise<unknown> };
  const names = () => x.stated.filter((s) => s.predicate === 'we://name');
  const offers = () => JSON.stringify(x.space.open('')).includes('["NAME","rename"');
  for (const author of ['did:other', undefined]) {
    x.space.now({ uuid: 'u', name: URL, sharedUrl: URL, author });
    assert.ok(textOf(x.space.open('')!, 'NAME') !== undefined);
    assert.ok(x.space.open('')![3].some((c) => c[0] === 'THEIRS'), String(author));
    assert.equal(offers(), false);
    await assert.rejects(space.callBy('Taken'), { message: 'Only who made this place can rename it.' });
    assert.equal(names().length, 0);
  }
  x.space.now({ uuid: 'u', name: URL, sharedUrl: URL, author: 'did:me' });
  assert.equal(x.space.open('')![3].some((c) => c[0] === 'THEIRS'), false);
  await space.callBy('Mine');
  assert.ok(names().length > 0);
  x.space.dispose();
});
