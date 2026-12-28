import assert from 'node:assert/strict';
import test from 'node:test';

import { broke, DEEDS, heard, type Own, READS } from '../src/node/own';

const own = (answers: Record<string, unknown>) => {
  const sent: [string, Record<string, unknown>][] = [];
  const call = async (type: string, params: Record<string, unknown> = {}) => { sent.push([type, params]); const a = answers[type]; if (a instanceof Error) throw { code: 500, message: a.message }; return typeof a === 'function' ? a(params) : a; };
  const o = { rpc: { call, begin: (type: string, params: Record<string, unknown>) => ({ id: 'n1', answer: call(type, params) }) }, kept: new Map(), again: () => {} } as unknown as Own;
  return { o, sent };
};
test('what is set up already is told again with what is added: the executor drops what it is not told', async () => {
  const { o, sent } = own({ 'ai.localStatus': { models: [{ service: 'llm' }] }, 'ai.localInstall': {} });
  await DEEDS.install(o, { services: ['embeddings'] });
  assert.deepEqual(sent.at(-1), ['ai.localInstall', { services: ['llm', 'embeddings'] }]);
});
test('a download that is refused at once is refused where it was asked', async () => {
  const { o } = own({ 'ai.localStatus': { models: [] }, 'ai.localInstall': new Error('The plan does not fit this device') });
  await assert.rejects(DEEDS.install(o, {}), (e: { message: string }) => /does not fit/.test(e.message));
});
test('why a download broke is said in words', () => {
  assert.match(broke('GET https://huggingface.co/a/b.gguf: error sending request for url (https://…)'), /^The download broke off: huggingface\.co could not be reached\. What is here already is kept/);
  assert.match(broke('write: No space left on device (os error 28)'), /^The disk is full/);
});
test('the prompt of a try is taken away, also when the model fails', async () => {
  const { o, sent } = own({ 'ai.addTask': { taskId: 't' }, 'ai.prompt': new Error('gone'), 'ai.removeTask': true });
  await assert.rejects(DEEDS.tryModel(o, { sentence: 'hello' }, { id: 'm', modelType: 'LLM' }), (e: { message: string }) => e.message === 'gone');
  assert.deepEqual(sent.at(-1), ['ai.removeTask', { id: 't' }]);
});
test('an app that asks is a thing of the node until it is answered', async () => {
  const { o } = own({ 'agent.permitCapability': '123456' });
  const event = { type: 'exception-occurred', exception: { type: 'CAPABILITY_REQUESTED', addon: JSON.stringify({ requestId: 'r', auth: { appName: 'Calendar', capabilities: [{ with: { domain: 'perspective', pointers: ['*'] }, can: ['READ'] }] } }) } };
  assert.equal(heard(o, 'exception-occurred', event), 'Asking');
  heard(o, 'exception-occurred', event);
  const [row, more] = (await READS.asking(o)) as Record<string, unknown>[];
  assert.ok(!more && row.name === 'Calendar');
  assert.deepEqual(row.wants, ['read in perspective']);
  assert.match(String(await DEEDS.permit(o, {}, row)), /Give this code to Calendar: 123456/);
  await DEEDS.refuse(o, {}, row);
  assert.deepEqual(await READS.asking(o), []);
});
test('a name that is changed replaces the old one, and the picture stays', async () => {
  const link = (predicate: string, target: string) => ({ author: 'd', timestamp: 't', proof: { key: 'k', signature: 's', valid: true }, data: { source: 'we://profile', predicate, target } });
  const { o, sent } = own({ 'agent.get': { did: 'did:key:z', perspective: { links: [link('we://first_name', 'literal:string:Old'), link('we://profile_image', 'file-storage://x')] } }, 'perspective.create': { uuid: 'u' }, 'perspective.addLinks': (p: { links: { source: string; predicate: string; target: string }[] }) => p.links.map((l) => ({ ...link(l.predicate, l.target) })), 'perspective.remove': true, 'agent.updateProfile': {} });
  await DEEDS.saveProfile(o, { name: 'New' });
  const links = (sent.at(-1)![1] as { publicPerspective: { links: { data: { predicate: string; target: string } }[] } }).publicPerspective.links.map((l) => [l.data.predicate, l.data.target]);
  assert.deepEqual(links, [['we://profile_image', 'file-storage://x'], ['we://first_name', 'literal:string:New']]);
  assert.ok(sent.some(([t]) => t === 'perspective.remove'));
});
test('a joined space stands in the list of the node by its name, never by its address', async () => {
  const link = (uuid: string) => [['we://url', uuid], ['we://name', 'Lantern']].map(([predicate, s]) => ({ data: { source: 'own', predicate, target: `literal:string:${s}` }, timestamp: '1' }));
  const rows = [{ uuid: 'a', name: 'Mine' }, { uuid: 'b', name: 'neighbourhood://b', sharedUrl: 'neighbourhood://b' }, { uuid: 'c', name: 'neighbourhood://c', sharedUrl: 'neighbourhood://c' }];
  const { o, sent } = own({ 'perspective.all': rows });
  const plain = o.rpc.call;
  o.rpc.call = (async (type: string, params: { uuid: string; query: { predicate: string } }) => (type === 'perspective.queryLinks' ? (params.uuid === 'b' ? link('b').filter((l) => l.data.predicate === params.query.predicate) : []) : plain(type, params as never))) as never;
  assert.deepEqual(((await READS.spaces(o)) as { name: string }[]).map((r) => r.name), ['Mine', 'Lantern', 'A space from a link']);
  assert.equal(sent.length, 1);
});
