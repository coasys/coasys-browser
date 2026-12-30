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
  const said = (source: string, predicate: string, target: string) => ({ data: { source, predicate, target }, timestamp: '1' });
  const space = [
    said('own', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'we://Space'), said('own', 'we://url', 'literal:string:b'), said('own', 'we://name', 'literal:string:Lantern'),
    said('other', 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', 'we://Space'), said('other', 'we://url', 'literal:string:elsewhere'), said('other', 'we://name', 'literal:string:Another'),
    said('note', 'we://name', 'literal:string:Not a space'), said('note', 'we://body', 'literal:string:a long text'),
  ];
  const rows = [{ uuid: 'a', name: 'Mine' }, { uuid: 'b', name: 'neighbourhood://b', sharedUrl: 'neighbourhood://b' }, { uuid: 'c', name: 'neighbourhood://c', sharedUrl: 'neighbourhood://c' }];
  const { o, sent } = own({ 'perspective.all': rows });
  const plain = o.rpc.call;
  const asked: Record<string, unknown>[] = [];
  // As the executor reads: by its own flat parameters, and anything else it does not know is not looked at.
  o.rpc.call = (async (type: string, p: Record<string, string>) => (type === 'perspective.queryLinks' ? (asked.push(p), p.uuid === 'b' ? space.filter(({ data }) => (['source', 'predicate', 'target'] as const).every((k) => !p[k] || data[k] === p[k])) : []) : plain(type, p as never))) as never;
  assert.deepEqual(((await READS.spaces(o)) as { name: string }[]).map((r) => r.name), ['Mine', 'Lantern', 'A space from a link']);
  assert.equal(sent.length, 1);
  assert.ok(asked.every((p) => !('query' in p) && (p.source || (p.predicate && p.target))), 'no read of a whole space');
  assert.deepEqual(asked.filter((p) => p.uuid === 'b' && p.source).map((p) => p.source).sort(), ['other', 'own'], 'its records are read by their source');
});
const chooser = (more = {}) => { const used: unknown[] = []; return { used, chooser: { choices: async () => [{ id: 'small-q4', size: 0.8e9, memory: 2e9, licence: 'Apache-2.0', here: false, on: false }, { id: 'huge-q4', size: 16.6e9, memory: 20e9, licence: 'Apache-2.0', here: false, on: false }], use: async (...a: unknown[]) => void used.push(a), stop: () => {}, now: () => undefined, was: () => undefined, changed: () => {}, ...more } }; };
test('the model for writing is chosen by the person: each with its size, and one that is too large can not be', async () => {
  const c = chooser();
  const { o } = own({ 'ai.localStatus': { installing: false, models: [], runtimes: [] }, 'ai.localPlan': { runtimes: [{ provider: 'llama-server', sizeBytes: 767e6, installed: false, services: ['llm', 'embeddings'] }, { provider: 'nemo', sizeBytes: 704e6, installed: false, services: ['stt'] }], models: [{ service: 'stt', modelId: 'p', sizeBytes: 714e6, memoryBytes: 1e9, license: 'x', installed: false, basis: 'default' }], unavailable: [], reasons: [], downloadBytes: 16.6e9, memoryBytes: 0, fits: true }, 'ai.localHardware': { memoryBudgetBytes: 8e9, gpus: [], cpu: { brand: 'x' }, ramBytes: 16e9 } });
  o.chooser = c.chooser as unknown as Own['chooser'];
  const all = await READS.ai(o).catch((e) => e);
  const row = (Array.isArray(all) ? all[0] : all) as Record<string, unknown>;
  const options = row._choices as { value: string; label: string }[];
  assert.deepEqual(options.map((x) => x.value), ['small-q4'], JSON.stringify(row));
  assert.match(options[0].label, /to download, .* of memory/);
  assert.match(String(row._runs), /767 MB/);
  assert.match((row._extras as { label: string }[])[0].label, /1\.4 GB to download/, 'with what runs it');
  assert.match(JSON.stringify(row.choices), /too large for this computer/);
  await DEEDS.useModel(o, { model: 'small-q4', more: ['stt'] });
  assert.deepEqual(c.used, [['small-q4', ['stt']]]);
});
test('a profile that joining emptied is written again, once and only for the same identity', async () => {
  const was = { did: 'did:scid:a', links: [{ source: 'we://profile', predicate: 'we://first_name', target: 'literal:string:Ada' }] };
  for (const [did, times] of [['did:scid:a', 1], ['did:scid:b', 0]] as const) {
    const { o, sent } = own({ 'agent.get': { did: 'did:key:z', perspective: { links: [] } }, 'identity.status': { did }, 'perspective.create': { uuid: 'u' }, 'perspective.addLinks': (p: { links: object[] }) => p.links.map((data) => ({ author: 'd', timestamp: 't', proof: { key: 'k', signature: 's' }, data })), 'perspective.remove': true, 'agent.updateProfile': {} });
    o.chooser = chooser({ was: () => was }).chooser as unknown as Own['chooser'];
    await READS.profile(o);
    await READS.profile(o);
    assert.equal(sent.filter(([t]) => t === 'agent.updateProfile').length, times);
  }
});
