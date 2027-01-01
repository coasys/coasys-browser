/** Which question says that the node can pass a call on: by who is in it at a host that can be asked, and by all members at one that can not. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { NOUNS } from '../src/node/description';
import { NodeSource } from '../src/node/source';

/** A host. `old`: it does not know the question by agents. Of the agents it serves `did:me` and `did:guest`; one of the members is elsewhere. */
const host = { old: false, /** It has too much to do, and answers this many of the questions about agents with a mistake. */ fails: 0, signals: true, shut: false, asked: [] as string[] };
class Line {
  static readonly OPEN = 1;
  readyState = 0;
  onopen?: () => void; onclose?: () => void; onerror?: () => void; onmessage?: (m: { data: string }) => void;
  constructor(readonly url: string) {
    setTimeout(() => ((this.readyState = 1), this.onopen?.()));
  }
  send(data: string): void {
    const { id, type, ...params } = JSON.parse(data) as { id: string; type: string; params?: { dids?: string[] }; dids?: string[] };
    const answer = (more: object) => setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify({ id, ...more }) }));
    host.asked.push(type);
    if (type === NOUNS.Session.read) return void answer({ result: { role: 'operator', did: 'did:me', operatorSource: null } });
    if (type === 'neighbourhood.hasTelepresence') return void answer({ result: host.signals });
    if (type === 'sfu.servesAllMembers') return void answer({ result: false });
    if (type === 'sfu.servesAgents') {
      if (host.fails > 0) return host.fails--, void answer({ error: { code: 503, message: 'SFU service not yet available' } });
      const dids = (params.params ?? params).dids ?? [];
      return void answer(host.old ? { error: { code: 400, message: `Unknown type: ${type}` } } : { result: dids.length > 0 && dids.every((d) => ['did:me', 'did:guest'].includes(d)) });
    }
    if (type === 'sfu.status') return void answer({ result: host.shut ? { bindAddress: '127.0.0.1:50000' } : {} });
    answer({ result: [] });
  }
  close(): void {
    this.readyState = 3;
    setTimeout(() => this.onclose?.());
  }
}

async function at(old: boolean, signals: boolean, does: (source: NodeSource) => Promise<void>, shut = false, fails = 0): Promise<void> {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  Object.assign(host, { old, signals, shut, fails, asked: [] });
  const source = await NodeSource.open(shut ? 'https://host.example' : 'http://127.0.0.1:1', 'a', () => {}, { all: false, closed: false });
  try { await does(source); } finally { source.rpc.close(); globalThis.WebSocket = was; }
}

test('a host that can be asked by agents carries for me, and says for each call who it serves', () =>
  at(false, true, async (source) => {
    assert.deepEqual(await source.records.carries('u'), ['signals', 'relay']);
    assert.equal(await source.records.serves('u', ['did:guest', 'did:me']), true);
    assert.equal(await source.records.serves('u', ['did:me', 'did:elsewhere']), false);
    assert.ok(!host.asked.includes('sfu.servesAllMembers'));
  }));
test('an older host goes by all members, as before, and has nothing to say of one call', () =>
  at(true, true, async (source) => {
    assert.deepEqual(await source.records.carries('u'), ['signals']);
    assert.equal(await source.records.serves('u', ['did:me', 'did:elsewhere']), true);
  }));
test('without signals nobody is heard of, and all members count', () =>
  at(false, false, async (source) => {
    assert.deepEqual(await source.records.carries('u'), []);
    assert.ok(!host.asked.includes('sfu.servesAgents'));
  }));
test('a host whose address for calls can not be reached from here never carries, whoever is in the call', () =>
  at(false, true, async (source) => {
    assert.deepEqual(await source.records.carries('u'), ['signals', 'shut']);
  }, true));

test('a host that fails at the question once still carries, and no answer is not a no', () =>
  at(false, true, async (source) => {
    assert.deepEqual(await source.records.carries('u'), ['signals', 'relay']);
    await assert.rejects(source.records.serves('u', ['did:me']));
    assert.equal(await source.records.serves('u', ['did:me']), true);
  }, false, 2));
