import { test } from 'node:test';
import assert from 'node:assert/strict';
import { READS, DEEDS, type Own } from '../src/node/own';
import { NOUNS } from '../src/node/description';
import type { Rpc } from '../src/node/rpc';

function fixture() {
  const calls: { method: string; params: Record<string, unknown> }[] = [];
  const changed: string[] = [];
  const answers: Record<string, unknown> = {
    'ai.models': [{ id: 'm', name: 'Test model', modelType: 'LLM', endpointId: 'e', remoteModel: 'test-model', status: { state: 'ready' } }],
    'ai.endpoints': [{ id: 'e', name: 'Test server', baseUrl: 'http://127.0.0.1:9/v1', kind: 'OPEN_AI_COMPATIBLE', apiKey: 'secret-fixture-not-a-key', hasApiKey: true }],
    'ai.tasks': [], 'ai.getDefaultModel': null, 'ai.addModel': 'new-model',
    'ai.localStatus': { installed: false, installing: false, runtimes: [], models: [] },
    'ai.localHardware': { cpu: { brand: 'Test CPU' }, ramBytes: 8589934592, gpus: [], backends: ['cpu'], notes: [], memoryBudgetBytes: 4294967296 },
    'ai.localPlan': { models: [], runtimes: [], unavailable: [], reasons: [], fits: true, downloadBytes: 0 },
  };
  const rpc = { call: async (method: string, params: Record<string, unknown> = {}) => {
    calls.push({ method, params });
    if (method === 'ai.addModel' || method === 'ai.updateModel') {
      const { endpointId } = params.model as { endpointId: string };
      if (!(answers['ai.endpoints'] as { id: string }[]).some(e => e.id === endpointId)) {
        throw new Error('No AI endpoint has id ' + endpointId);
      }
    }
    return answers[method];
  } } as unknown as Rpc;
  const own: Own = { rpc, kept: new Map(), allows: () => true, again: name => changed.push(name) };
  return { own, calls, answers, changed };
}

test('AI snapshot reads models, four defaults, endpoints, tasks and local status through the node port', async () => {
  const f = fixture();
  const snapshot = (await READS.aiSetup(f.own) as { settings: Record<string, unknown> }).settings;
  assert.equal(snapshot.canManageAi, true);
  assert.equal((snapshot.aiModels as { name: string }[])[0].name, 'Test model');
  assert.equal(f.calls.filter(c => c.method === 'ai.getDefaultModel').length, 4);
  assert.equal((snapshot.localAi as { device: string }).device, 'Test CPU · 8.6 GB memory');
  assert.doesNotMatch(JSON.stringify(snapshot), /secret-fixture|apiKey/);
  assert.deepEqual(snapshot.aiSetupOptions, ['local', 'server', 'skip']);
});

test('read-only AI snapshot never asks for operator-only data or offers install', async () => {
  const f = fixture(); f.own.allows = method => ['ai.models', 'ai.getDefaultModel', 'ai.tasks'].includes(method);
  const snapshot = (await READS.aiSetup(f.own) as { settings: Record<string, unknown> }).settings;
  assert.equal(snapshot.canConfigureLocalAi, false);
  assert.equal(snapshot.canConfigureAi, false);
  assert.ok(!f.calls.some(c => ['ai.endpoints', 'ai.localStatus', 'ai.localHardware', 'ai.localPlan'].includes(c.method)));
});

for (const deed of ['addAiModel', 'updateAiModel']) {
  test(deed + ' resolves a picker address to an existing endpoint ID before sending', async () => {
    const f = fixture();
    const id = 'ec3a9ac4-a262-4827-ac35-e380b1fe058a';
    f.answers['ai.endpoints'] = [{ id }];
    const model = { name: 'Chat', modelType: 'LLM', endpointId: 'Endpoint/' + id, remoteModel: 'org/model' };
    await DEEDS[deed](f.own, { model }, { id: 'm' });
    assert.deepEqual(f.calls[0].params.model, { ...model, endpointId: id });
    assert.equal(model.endpointId, 'Endpoint/' + id);
    await assert.rejects(DEEDS[deed](f.own, { model: { ...model, endpointId: 'Endpoint/missing' } }, { id: 'm' }), /No AI endpoint has id missing/);
  });
}

test('first model becomes the default and refreshes the public snapshot; an existing default stays', async () => {
  const f = fixture();
  const model = { name: 'New', modelType: 'LLM', endpointId: 'e', remoteModel: 'test-model' };
  await DEEDS.addAiModel(f.own, { model });
  assert.deepEqual(f.calls.find(c => c.method === 'ai.addModel')?.params, { model });
  assert.deepEqual(f.calls.find(c => c.method === 'ai.setDefaultModel')?.params, { id: 'new-model', modelType: 'LLM' });
  assert.ok(f.changed.includes('AiSetup'));
  f.calls.length = 0; f.answers['ai.getDefaultModel'] = { id: 'old' };
  await DEEDS.addAiModel(f.own, { model });
  assert.ok(!f.calls.some(c => c.method === 'ai.setDefaultModel'));
});

test('endpoint keys remain typed secrets in native deeds; tree-facing snapshot has no form drafts', () => {
  assert.ok(NOUNS.Endpoint.make!.add.secret!.includes('apiKey'));
  assert.ok(NOUNS.Endpoint.item!.settingsEdit.secret!.includes('apiKey'));
  assert.equal(NOUNS.Endpoint.make!.add.guard, 'secret');
  assert.equal(NOUNS.Endpoint.item!.settingsEdit.guard, 'secret');
  assert.equal(NOUNS.Model.item!.settingsEdit.kind, 'start');
});
test('native endpoint presets use WE defaults and keep keys out of public results', async () => {
  const f = fixture();
  const result = await DEEDS.saveAiEndpoint(f.own, { service: 'openai', apiKey: 'secret-fixture-not-a-key' });
  assert.equal(result, true);
  const sent = f.calls.find(c => c.method === 'ai.addEndpoint')!.params;
  assert.equal(sent.baseUrl, 'https://api.openai.com/v1');
  assert.equal(sent.kind, 'OPEN_AI');
  assert.equal(sent.apiKey, 'secret-fixture-not-a-key');
  assert.ok(f.changed.includes('AiSetup'));
  assert.doesNotMatch(JSON.stringify(await READS.endpointSettings(f.own)), /secret-fixture-not-a-key/);
});

test('native endpoint edit preserves bound keys and operational fields, removes only on request', async () => {
  const f = fixture();
  const row = { id: 'e', name: 'Server', kind: 'OPEN_AI', baseUrl: 'https://api.openai.com/v1', hasApiKey: true, requestTimeoutSecs: 45, maxConcurrent: 2 };
  await DEEDS.saveAiEndpoint(f.own, { service: 'openai', name: 'Renamed' }, row);
  const input = f.calls.find(c => c.method === 'ai.updateEndpoint')!.params.endpoint as Record<string, unknown>;
  assert.equal(input.name, 'Renamed');
  assert.equal(input.requestTimeoutSecs, 45);
  assert.equal(input.maxConcurrent, 2);
  assert.ok(!('apiKey' in input));
  f.calls.length = 0;
  f.answers['ai.updateEndpoint'] = { id: 'e', hasApiKey: false };
  await DEEDS.saveAiEndpoint(f.own, { service: 'openai', removeKey: true }, row);
  assert.equal((f.calls.find(c => c.method === 'ai.updateEndpoint')!.params.endpoint as Record<string, unknown>).apiKey, '');
  await assert.rejects(DEEDS.saveAiEndpoint(f.own, { service: 'openai', baseUrl: 'http://127.0.0.1:9/v1' }, row));
});

test('explicit removal does not depend on the cached hasApiKey flag', async () => {
  const f = fixture();
  f.answers['ai.updateEndpoint'] = { id: 'e', hasApiKey: false };
  const row = { id: 'e', name: 'Server', kind: 'OPEN_AI_COMPATIBLE', baseUrl: 'http://127.0.0.1:9/v1', hasApiKey: false };
  await DEEDS.saveAiEndpoint(f.own, { apiKey: '', removeKey: true }, row);
  const input = f.calls.find(c => c.method === 'ai.updateEndpoint')!.params.endpoint as Record<string, unknown>;
  assert.equal(input.apiKey, '');
});

test('native key errors are masked and endpoint detection refreshes the tree data', async () => {
  const f = fixture();
  f.own.rpc = { call: async () => { throw { code: 400, message: 'refused secret-fixture-not-a-key' }; } } as unknown as Rpc;
  try { await DEEDS.saveAiEndpoint(f.own, { service: 'openai', apiKey: 'secret-fixture-not-a-key' }); }
  catch (error) { assert.doesNotMatch(String((error as { message: string }).message), /secret-fixture-not-a-key/); }
  const d = fixture();
  d.answers['ai.detectEndpoints'] = [{ kind: 'OLLAMA', baseUrl: 'http://127.0.0.1:11434', servedModels: ['test-model'] }];
  await DEEDS.detectAiEndpoints(d.own, {});
  const result = await READS.aiSetup(d.own) as { settings: { aiDetectedEndpoints: { label: string }[] } };
  assert.match(result.settings.aiDetectedEndpoints[0].label, /Ollama at localhost:11434/);
});

async function withNode(run: (source: import('../src/node/source').NodeSource, f: ReturnType<typeof fixture>, act: (address: string, action: string, values?: Record<string, unknown>) => import('../src/engine/tree').Tree, settle: () => Promise<void>) => Promise<void>) {
  const { NodeSource } = await import('../src/node/source');
  const { node: n } = await import('../src/engine/tree');
  const f = fixture();
  const was = globalThis.WebSocket;
  class Socket {
    static readonly OPEN = 1;
    readyState = 0;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    constructor(_url: string) { setTimeout(() => { this.readyState = 1; this.onopen?.(); }); }
    send(data: string) {
      const { id, type, params } = JSON.parse(data);
      f.calls.push({ method: type, params });
      const result = type === NOUNS.Session.read ? { role: 'operator', did: null, operatorSource: 'credential' } : f.answers[type] ?? true;
      setTimeout(() => this.onmessage?.({ data: JSON.stringify({ id, result }) }));
    }
    close() { this.readyState = 3; }
  }
  globalThis.WebSocket = Socket as unknown as typeof WebSocket;
  const source = await NodeSource.open('http://127.0.0.1:9', undefined, () => {}, { all: false, closed: false });
  const settle = () => new Promise<void>(resolve => setTimeout(resolve, 40));
  const act = (address: string, action: string, values: Record<string, unknown> = {}) => source.act(n('EMIT', null, n('OP', 'act', n('ARG', address), n('ARG', action), n('ARG', null, n('OBJECT', null, ...Object.entries(values).map(([key, value]) => n('ENTRY', null, n('NAME', key), n('VALUE', value as string))))))));
  try {
    source.open('Endpoint'); source.open('Model'); await settle();
    await run(source, f, act, settle);
  } finally { source.close(); globalThis.WebSocket = was; }
}

test('server wizard after a refused move: yes clears the key at the saved address, no omits it', () =>
  withNode(async (source, f, act, settle) => {
    // Run the real wizard against the socket; only its DOM and plane are stand-ins.
    const { Hands } = await import('../src/workspace/hands');
    const { offered, went } = await import('../src/engine/can');
    class Element {
      children: Element[] = [];
      textContent = '';
      value = '';
      onclick?: () => void;
      append(...nodes: Element[]) { this.children.push(...nodes); }
      replaceChildren(...nodes: Element[]) { this.children = nodes; }
      addEventListener() {} setAttribute() {} querySelector() {} focus() {} select() {} closest() {} remove() {}
    }
    const globals = ['document', 'HTMLInputElement'] as const;
    const old = globals.map(key => Object.getOwnPropertyDescriptor(globalThis, key));
    Object.assign(globalThis, { document: { createElement: () => new Element() }, HTMLInputElement: Element });
    try {
      const hands = new Hands({ listeners: { path: new Set(), states: new Set() }, over: new Element(), corner: () => null } as never, { ask: () => undefined, rim: () => undefined });
      const address = 'Endpoint/e';
      const url = 'http://127.0.0.1:9/v1';
      const edit = async (choice: 'yes' | 'no', change = false, refused = change) => {
        const { params, label, name } = offered(source.open(address)!).find(a => a.name === 'settingsEdit')!;
        const box = new Element();
        const now = Object.fromEntries(params.map(p => [p.name, p.now]));
        hands.askIn({ id: address, title: label, params, now, fresh: true, does: true, secret: true, picks: () => undefined,
          send(values) {
            assert.equal(act(address, name, values)[0], 'RECEIPT');
            if (change) hands.keep(address, values, params);
            return undefined;
          } }, box as unknown as HTMLElement, () => {});
        for (const p of params) {
          const field = box.children[1];
          if (p.name === 'baseUrl') {
            assert.equal(field.value, url);
            if (change) field.value = url.replace('/v1', '/elsewhere');
          }
          if (p.name === 'apiKey') assert.equal(field.value, '');
          const pick = p.name === 'removeKey' ? choice : p.options.find(o => o.value === p.now)?.label;
          const button = pick ? field.children.find(b => b.textContent === pick) : box.children.at(-1);
          assert.ok(button?.onclick, p.name);
          button.onclick();
        }
        await settle();
        assert.equal(went(source.open(address)!)?.state, refused ? 'refused' : 'done');
      };
      const updates = () => f.calls.filter(c => c.method === 'ai.updateEndpoint').map(c => c.params.endpoint as Record<string, unknown>);
      await edit('no', true);
      assert.equal(updates().length, 0);
      f.answers['ai.updateEndpoint'] = { id: 'e', hasApiKey: false };
      await edit('yes');
      assert.equal(updates()[0].baseUrl, url);
      assert.equal(updates()[0].apiKey, '');
      // The fixture still lists a keyed endpoint. A keep omits the field.
      f.answers['ai.updateEndpoint'] = { id: 'e', hasApiKey: true };
      await edit('no');
      assert.equal('apiKey' in updates()[1], false);
      // A nominally successful update that still reports a key is not success.
      await edit('yes', false, true);
      assert.match(went(source.open(address)!)!.text, /key/i);
      f.answers['ai.updateEndpoint'] = { id: 'e' };
      await edit('yes', false, true);
      assert.match(went(source.open(address)!)!.text, /did not confirm/i);
    } finally {
      globals.forEach((key, i) => old[i] ? Object.defineProperty(globalThis, key, old[i]!) : Reflect.deleteProperty(globalThis, key));
    }
  }));

test('native node port marks endpoint secrets and forwards AI CRUD/default deeds', () =>
  withNode(async (source, f, act, settle) => {
    const { node: n, part, textOf } = await import('../src/engine/tree');
    const group = source.open('Endpoint')!;
    const add = part(group, 'CAN')![3].find(a => textOf(a, 'NAME') === 'add')!;
    const key = part(add, 'PARAMS')![3].find(p => textOf(p, 'NAME') === 'apiKey')!;
    assert.ok(part(key, 'SECRET'));
    const description = source.open('', n('DESCRIBE'))!;
    assert.ok(!description[3].some(c => textOf(c, 'NAME') === 'AiSetup'));
    assert.equal(act('Endpoint', 'add', { service: 'openai', apiKey: 'secret-fixture-not-a-key' })[0], 'RECEIPT'); await settle();
    assert.equal(act('Endpoint/e', 'settingsEdit', { service: 'custom', name: 'Renamed' })[0], 'RECEIPT'); await settle();
    assert.equal(act('Endpoint/e', 'remove')[0], 'RECEIPT'); await settle();
    assert.equal(act('Model', 'add', { modelType: 'LLM', endpointId: 'Endpoint/e', remoteModel: 'test-model' })[0], 'RECEIPT'); await settle();
    assert.equal(act('Model/m', 'settingsEdit', { name: 'Renamed', modelType: 'LLM', endpointId: 'Endpoint/e', remoteModel: 'test-model' })[0], 'RECEIPT'); await settle();
    assert.equal(act('Model/m', 'standard')[0], 'RECEIPT'); await settle();
    assert.equal(act('Model/m', 'remove')[0], 'RECEIPT'); await settle();
    for (const method of ['ai.addModel', 'ai.updateModel']) {
      const model = f.calls.find(c => c.method === method)!.params.model as { endpointId: string };
      assert.equal(model.endpointId, 'e');
    }
    for (const method of ['ai.addEndpoint', 'ai.updateEndpoint', 'ai.removeEndpoint', 'ai.addModel', 'ai.updateModel', 'ai.setDefaultModel', 'ai.removeModel']) assert.ok(f.calls.some(c => c.method === method), method);
    assert.doesNotMatch(JSON.stringify(source.open('Endpoint')), /secret-fixture-not-a-key/);
    assert.doesNotMatch(JSON.stringify(source.changes(0)), /secret-fixture-not-a-key/);
  }));

test('native local removal keeps downloads by default and deletes only when selected', async () => {
  const f = fixture();
  await DEEDS.removeLocalAi(f.own, {});
  assert.deepEqual(f.calls.find(c => c.method === 'ai.localRemove')?.params, { deleteFiles: false });
  f.calls.length = 0;
  await DEEDS.removeLocalAi(f.own, { deleteFiles: true });
  assert.deepEqual(f.calls.find(c => c.method === 'ai.localRemove')?.params, { deleteFiles: true });
});

test('CREATE-only model add does not attempt an UPDATE-only default assignment', async () => {
  const f = fixture(); f.own.allows = method => method !== 'ai.setDefaultModel';
  await DEEDS.addAiModel(f.own, { model: { modelType: 'LLM', endpointId: 'e', remoteModel: 'test-model' } });
  assert.ok(f.calls.some(c => c.method === 'ai.addModel'));
  assert.ok(!f.calls.some(c => c.method === 'ai.setDefaultModel'));
});

test('native model edits use its server id as an empty display-name default', async () => {
  const f = fixture();
  await DEEDS.updateAiModel(f.own, { model: { name: '', modelType: 'LLM', endpointId: 'e', remoteModel: 'test-model', nativeTools: false } }, { id: 'm' });
  const input = f.calls.find(c => c.method === 'ai.updateModel')!.params;
  assert.equal(input.id, 'm');
  assert.equal((input.model as Record<string, unknown>).name, 'test-model');
  assert.equal((input.model as Record<string, unknown>).nativeTools, false);
});

test('model and server edits restore saved fields, not add defaults or a stored key', async () => {
  const { NodeSource } = await import('../src/node/source');
  const { offered } = await import('../src/engine/can');
  const f = fixture();
  const was = globalThis.WebSocket;
  class Socket {
    static readonly OPEN = 1;
    readyState = 0;
    onopen?: () => void;
    onmessage?: (event: { data: string }) => void;
    constructor() { queueMicrotask(() => { this.readyState = 1; this.onopen?.(); }); }
    send(data: string) {
      const { id, type } = JSON.parse(data);
      const result = type === NOUNS.Session.read ? { role: 'operator', did: null, operatorSource: 'credential' } : f.answers[type] ?? true;
      queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ id, result }) }));
    }
    close() { this.readyState = 3; }
  }
  globalThis.WebSocket = Socket as unknown as typeof WebSocket;
  let source: Awaited<ReturnType<typeof NodeSource.open>> | undefined;
  try {
    source = await NodeSource.open('http://127.0.0.1:9', undefined, () => {}, { all: false, closed: false });
    const saved = { modelType: 'EMBEDDING', remoteModel: 'test-model', name: 'Test model', nativeTools: false, endpointId: 'Endpoint/e' };
    Object.assign((f.answers['ai.models'] as object[])[0], { modelType: saved.modelType, nativeTools: false });
    source.open('Model');
    source.open('Endpoint');
    await new Promise(resolve => setTimeout(resolve, 0));
    for (const name of ['edit', 'settingsEdit']) {
      const fields = offered(source.open('Model/m')!).find(a => a.name === name)!.params;
      assert.deepEqual(Object.fromEntries(fields.map(p => [p.name, p.now])), saved);
    }
    const add = offered(source.open('Endpoint')!).find(a => a.name === 'add')!;
    assert.equal(add.params.find(p => p.name === 'service')?.now, 'ollama');
    const actions = offered(source.open('Endpoint/e')!);
    for (const name of ['settingsEdit', 'edit']) {
      const params = actions.find(a => a.name === name)!.params;
      const initial = Object.fromEntries(params.filter(p => p.now !== undefined).map(p => [p.name, p.now]));
      assert.equal(initial.service, 'custom');
      assert.equal(initial.protocol, 'openai-compatible');
      assert.equal(initial.baseUrl, 'http://127.0.0.1:9/v1');
      assert.equal(initial.apiKey, undefined);
      const [row] = await READS.endpointSettings(f.own) as Record<string, unknown>[];
      await DEEDS.saveAiEndpoint(f.own, { ...initial, apiKey: '' }, row);
      const sent = f.calls.at(-1)!.params.endpoint as Record<string, unknown>;
      assert.equal(sent.kind, 'OPEN_AI_COMPATIBLE');
      assert.equal(sent.baseUrl, initial.baseUrl);
      assert.ok(!('apiKey' in sent));
    }
  } finally { source?.close(); globalThis.WebSocket = was; }
});

import { readFileSync, readdirSync } from 'node:fs';

test('a button of the node’s pages that shows only a sign has a name', () => {
  // Built into a folder two below `web`, run by `units.mjs`.
  const dir = new URL('../../../trees/node/', import.meta.url);
  const nameless: string[] = [];
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.tree'))) {
    const lines = readFileSync(new URL(file, dir), 'utf8').split('\n');
    lines.forEach((line, at) => {
      if (line.trim() !== 'we:button') return;
      const deep = line.search(/\S/);
      const end = lines.findIndex((l, i) => i > at && l.trim() !== '' && l.search(/\S/) <= deep);
      const block = lines.slice(at + 1, end < 0 ? undefined : end).join('\n');
      if (/we:icon/.test(block) && !/\bTEXT\b|NAME (label|text)\b/.test(block)) nameless.push(`${file}:${at + 1}`);
    });
  }
  assert.deepEqual(nameless, []);
});

test('the forms of the AI page ask by the words of the page, not by the node’s', () => {
  const asked = (meta: (typeof NOUNS)[string]['item'] extends infer I ? NonNullable<I>[string] : never) => meta.params!.map((p) => meta.labels?.[p.name] ?? p.label);
  for (const meta of [NOUNS.Model.make!.add, NOUNS.Model.item!.settingsEdit]) assert.deepEqual(asked(meta), ['Used for', 'Server', 'Model', 'Name', 'Tools as definitions']);
});

test('a choice left open is not sent to the node as an empty word', async () => {
  const { own, calls } = fixture();
  const model = { modelType: 'LLM', endpointId: 'Endpoint/e', remoteModel: 'm1', name: '', nativeTools: '' };
  await DEEDS.addAiModel(own, { model });
  await DEEDS.updateAiModel(own, { model }, { id: 'm' });
  for (const call of calls.filter((c) => c.method === 'ai.addModel' || c.method === 'ai.updateModel'))
    assert.deepEqual(call.params.model, { modelType: 'LLM', endpointId: 'e', remoteModel: 'm1', name: 'm1' });
});

test('who may see the models and not change them is told why', async () => {
  const { own } = fixture();
  const why = async () => ((await READS.aiSetup(own)) as { settings: { why: string } }).settings.why;
  assert.equal(await why(), '');
  own.allows = (method) => !['ai.addModel', 'ai.endpoints', 'ai.addEndpoint', 'ai.localInstall', 'ai.localStatus'].includes(method);
  assert.match(await why(), /not change them.*who runs this host/);
  assert.match(readFileSync(new URL('../../../trees/node/ai-setup.tree', import.meta.url), 'utf8'), /thing\/values\/settings\/why/);
});

test('a model, server or prompt that came from elsewhere is read again where its actions are', async () => {
  const { own, answers, changed } = fixture();
  await READS.aiSetup(own);
  changed.length = 0;
  await READS.aiSetup(own);
  assert.deepEqual(changed, []);
  answers['ai.models'] = [...(answers['ai.models'] as object[]), { id: 'n', name: 'Another', modelType: 'LLM', endpointId: 'e', remoteModel: 'x', status: { state: 'ready' } }];
  answers['ai.tasks'] = [{ taskId: 't', name: 'A prompt' }];
  await READS.aiSetup(own);
  assert.deepEqual(changed, ['Model', 'Prompt']);
  answers['ai.endpoints'] = [{ ...(answers['ai.endpoints'] as object[])[0], health: { state: 'down' } }];
  changed.length = 0;
  await READS.aiSetup(own);
  assert.deepEqual(changed, []);
});
