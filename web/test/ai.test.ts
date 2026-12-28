import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAd4mModelAdmin } from '../../.we/packages/backend-system/ad4m/src/modelAdminAdapter';
import { EMPTY_ENDPOINT_FORM, EMPTY_MODEL_FORM, AI_SERVICES, withService, toEndpointDraft } from '../../.we/packages/app-shell/src/shared/stores/runtime/aiModelDraft';
import { aiSetupOptions } from '../../.we/packages/app-shell/src/shared/stores/runtime/aiSetupStep';

test('WE defaults, provider switch, and local/server choices', () => {
  assert.equal(EMPTY_ENDPOINT_FORM.service, 'ollama');
  assert.equal(EMPTY_ENDPOINT_FORM.apiKey, '');
  assert.equal(EMPTY_MODEL_FORM.kind, 'llm');
  for (const service of AI_SERVICES) {
    const form = withService({ ...EMPTY_ENDPOINT_FORM }, service.id);
    assert.equal(form.kind, service.kind);
    assert.equal(form.baseUrl, service.baseUrl);
    assert.equal(form.apiKey, '');
    assert.equal(toEndpointDraft(form).apiKey, undefined);
  }
  assert.deepEqual(aiSetupOptions({ canConfigureLocalAi: true, canConfigureAi: true, canManageAiEndpoints: true }), ['local', 'server', 'skip']);
  assert.deepEqual(aiSetupOptions({ canConfigureLocalAi: false, canConfigureAi: false, canManageAiEndpoints: false }), ['skip']);
});

test('WE adapter forwards model CRUD, defaults, and endpoint CRUD to the SDK', async () => {
  const calls: [string, unknown[]][] = [];
  const endpoint = { id: 'e', name: 'Ollama', kind: 'OLLAMA', baseUrl: 'http://127.0.0.1:11434', hasApiKey: false, health: { state: 'UNKNOWN' } };
  const ai = new Proxy({}, { get: (_, name: string) => async (...args: unknown[]) => {
    calls.push([name, args]);
    if (name === 'getModels') return [{ id: 'm', name: 'Model', modelType: 'LLM', endpointId: 'e', remoteModel: 'test-model' }];
    if (name === 'getDefaultModel') return null;
    if (name === 'addModel') return 'm';
    if (name === 'addEndpoint' || name === 'updateEndpoint') return endpoint;
    if (name === 'endpoints') return [endpoint];
    return [];
  } });
  const port = createAd4mModelAdmin({ ai });
  const draft = { name: 'Model', kind: 'llm' as const, endpointId: 'e', remoteModel: 'test-model' };
  await port.list!(); await port.add!(draft); await port.update!('m', draft); await port.remove!('m'); await port.setDefault!('m');
  await port.endpoints!();
  const server = toEndpointDraft({ ...EMPTY_ENDPOINT_FORM });
  await port.addEndpoint!(server); await port.updateEndpoint!('e', server); await port.removeEndpoint!('e');
  for (const name of ['getModels', 'getDefaultModel', 'addModel', 'updateModel', 'removeModel', 'setDefaultModel', 'endpoints', 'addEndpoint', 'updateEndpoint', 'removeEndpoint']) assert.ok(calls.some(([n]) => n === name), name);
  assert.ok(calls.some(([n, args]) => n === 'setDefaultModel' && args[0] === 'LLM' && args[1] === 'm'));
  assert.equal(createAd4mModelAdmin({ ai }, { administersNode: false, operator: false }).add, undefined);
});

test('SDK AI client borrows node RPC, forwards events and converts errors', async () => {
  const { nodeAiClient } = await import('../src/ai/client');
  const sent: { method: string; params: Record<string, unknown> }[] = [];
  let listener: ((frame: Record<string, unknown>) => void) | undefined;
  let removed = false;
  const line = {
    url: 'http://127.0.0.1:12000',
    begin(method: string, params: Record<string, unknown>) {
      sent.push({ method, params });
      return { id: 'test', answer: method === 'ai.tasks' ? Promise.reject({ code: 403, message: 'Refused' }) : Promise.resolve([]) };
    },
  };
  // Only begin/url are used by this adapter; no connection constructor is called.
  const client = nodeAiClient(line as unknown as import('../src/node/rpc').Rpc, (event, fn) => {
    assert.equal(event, 'ai-local-progress');
    listener = fn;
    return () => { removed = true; };
  });
  assert.deepEqual(await client.ai.getModels(), []);
  assert.deepEqual(sent[0], { method: 'ai.models', params: {} });
  await assert.rejects(client.ai.tasks(), /Refused/);
  let progress = '';
  const off = client.on('ai-local-progress', event => { progress = event.phase; });
  listener?.({ phase: 'test' });
  assert.equal(progress, 'test');
  off();
  assert.equal(removed, true);
});
