import assert from 'node:assert/strict';
import { test } from 'node:test';
import { offered } from '../src/engine/can';
import { READS } from '../src/node/own';
import type { Rpc } from '../src/node/rpc';
import { NodeSource } from '../src/node/source';
import { textOf } from '../src/engine/tree';

test('Connected apps follows live App records without AI permission or private grant fields', async () => {
  const grant = { requestId: 'notes', revoked: true, token: 'not-for-display',
    auth: { appName: 'Notes', appDesc: 'A notebook', appUrl: 'mock-app', userEmail: 'not-for-display' } };
  let grants = [grant];
  let event!: (type: string, data: object) => void;
  let reads = 0;
  const rpc = {
    call: async (method: string) => method === 'agent.getApps' ? (++reads, grants) : null,
    on: (listen: typeof event) => { event = listen; }, onBack() {}, watch() {}, close() {},
  };
  const caller = { role: 'app', local: true, holds: [{ domain: 'agent', pointers: ['*'], can: ['READ', 'UPDATE'] }] };
  // Inject the in-memory line instead of opening a WebSocket.
  const source: NodeSource = Reflect.construct(NodeSource, [rpc, caller, () => {}, { all: false, closed: false }]);
  const view = () => JSON.parse(textOf(source.open('ConnectedApps/-')!, 'settings')!);
  try {
    assert.equal(source.open('AiSetup'), null);
    source.open('App');
    assert.equal(view().loading, true);
    await new Promise(resolve => setImmediate(resolve));
    const app = view().apps[0];
    assert.deepEqual(app, { address: 'App/notes', name: 'Notes', detail: 'A notebook · mock-app', revoked: true,
      actions: [{ name: 'revoke', label: 'Take its access away' }] });
    assert.match(offered(source.open(app.address)!)[0].confirm, /Notes/);
    assert.equal(reads, 1);
    caller.holds[0].can = ['READ'];
    assert.deepEqual(view().apps[0].actions, []);
    grants = [];
    event('apps-changed', {});
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(view().apps, []);
    assert.equal(reads, 2);
    caller.holds[0].can = [];
    assert.equal(source.open('ConnectedApps/-'), null);
  } finally { source.close(); }
});

test('Local plan names each model and runtime; only default services get the fallback note', async () => {
  const models = ['llm', 'embeddings', 'stt'].map((service, i) => ({
    service, modelId: ['chat-q4', 'search-q8', 'speech-q8'][i], basis: i === 2 ? 'default' : 'measured', sizeBytes: 100, memoryBytes: 500,
  }));
  const answers: Record<string, unknown> = {
    'ai.localStatus': { installed: false, installing: false, runtimes: [], models: [] },
    'ai.localHardware': { cpu: { brand: 'Test' }, ramBytes: 8589934592, gpus: [], backends: ['cpu'], notes: [] },
    'ai.localPlan': { models, hardwareClass: 'nvidia-24gb', unavailable: [], reasons: [], fits: true, downloadBytes: 1000,
      runtimes: ['llama-server', 'nemo-speech'].map((runtimeId, i) => ({
        runtimeId, version: i ? '0.3.0' : 'b11669', services: [i ? 'stt' : 'llm'], backend: 'cpu', sizeBytes: 100,
      })) },
  };
  const rpc = { call: async (method: string) => answers[method] } as unknown as Rpc;
  const plan = async () => (await READS.aiSetup({ rpc, kept: new Map(), again() {} }) as {
    settings: { localAi: { items: { name: string }[]; planNotes: string[] } };
  }).settings.localAi;
  const { items, planNotes } = await plan();
  assert.deepEqual(items.slice(0, 3).map(item => item.name), models.map(model => model.modelId));
  assert.match(items[3].name, /^llama-server b11669/);
  assert.match(items[4].name, /^nemo-speech 0\.3\.0/);
  assert.match(planNotes.join(' '), /nvidia-24gb.*smallest model for transcription$/);
  models[2].basis = 'measured';
  assert.deepEqual((await plan()).planNotes, []);
});
