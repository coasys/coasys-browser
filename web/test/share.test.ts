import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Rpc } from '../src/node/rpc';
import { NodeSource } from '../src/node/source';

type Template = { address: string; possibleTemplateParams?: string[] | null };
/** What the dev node answers, in its order. */
const SERVER: Template = { address: 'server', possibleTemplateParams: ['SERVER_URL', 'UID'] };
const DIFF: Template = { address: 'diff', possibleTemplateParams: ['uid', 'name', 'description'] };

/** Shares the space `u` at a node with these templates. `info`: what it says about itself, or how it fails to. */
async function share(info: () => unknown, templates = [SERVER, DIFF], of: object = { uuid: 'u', name: 'Lantern' }) {
  const sent: [string, Record<string, unknown>][] = [];
  const answers: Record<string, () => unknown> = { 'runtime.info': info, 'runtime.linkLanguageTemplates': () => templates, 'language.applyTemplate': () => ({ address: 'made' }), 'neighbourhood.publish': () => 'neighbourhood://test', 'perspective.queryLinks': () => [] };
  const rpc = { call: async (m: string, p: Record<string, unknown> = {}) => (sent.push([m, p]), answers[m]?.()) } as unknown as Rpc;
  const source = Object.assign(Object.create(NodeSource.prototype), { rpc }) as { share(of: object): Promise<unknown> };
  const result = await source.share(of).catch((e: unknown) => e);
  const filled = sent.find(([m]) => m === 'language.applyTemplate')?.[1];
  return { sent, result, template: filled?.sourceLanguageHash, values: JSON.parse(String(filled?.templateData ?? '{}')) as Record<string, string> };
}
const at = (linkServer: unknown) => () => ({ universe: { linkServer } });

test('with a link server a space is shared over it, by its address without a slash at the end', async () => {
  for (const said of ['https://link-dev.coasys.app', 'https://link-dev.coasys.app/']) {
    const { sent, result, template, values } = await share(at(said));
    assert.equal(result, 'neighbourhood://test');
    assert.equal(template, 'server');
    assert.equal(values.SERVER_URL, 'https://link-dev.coasys.app');
    assert.match(values.UID, /^[\da-f-]{36}$/);
    assert.equal(sent.filter(([m]) => m === 'runtime.info').length, 1);
    assert.equal(sent.find(([m]) => m === 'neighbourhood.publish')![1].linkLanguage, 'made');
  }
});
test('without a link server the next template is taken, and no address is sent', async () => {
  for (const info of [at(undefined), at(null), at(''), at('/'), at('https://'), at('wss://link'), () => ({}), () => { throw { code: 403, message: 'no' }; }]) {
    const { result, template, values } = await share(info);
    assert.equal(result, 'neighbourhood://test');
    assert.equal(template, 'diff');
    assert.ok(!('SERVER_URL' in values));
    assert.ok(values.uid && values.name && values.description);
  }
});
test('when no template fits it says so, and nothing is published', async () => {
  const { sent, result } = await share(at(''), [SERVER]);
  assert.deepEqual(result, { code: 501, message: 'this node knows no language to share a space with' });
  assert.ok(!sent.some(([m]) => m === 'language.applyTemplate' || m === 'neighbourhood.publish'));
  const made = (await share(at(''), [SERVER], { made: Promise.resolve({ uuid: 'n' }), name: 'Lantern' })).result as { code: number; message: string };
  assert.equal(made.code, 501);
  assert.match(made.message, /only yours/);
});
