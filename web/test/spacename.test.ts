import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Literal } from '@coasys/ad4m';
import { makeSpace } from '../src/ad4m/dna';
import { nameIn } from '../src/ad4m/reader';
import type { Rpc } from '../src/node/rpc';
import { textOf } from '../src/tree';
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
