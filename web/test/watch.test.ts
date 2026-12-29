import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rpc } from '../src/node/rpc';
import { NodeSource } from '../src/node/source';

/** The executor's side of the line. It keeps every `events.watch` it was sent: each one replaces the last. */
class Line {
  static readonly OPEN = 1;
  static watches: Record<string, null>[] = [];
  readyState = 0;
  onopen?: () => void; onclose?: () => void; onerror?: () => void; onmessage?: (m: { data: string }) => void;
  constructor(readonly url: string) { setTimeout(() => ((this.readyState = 1), this.onopen?.())); }
  send(data: string): void {
    const { id, type, params } = JSON.parse(data) as { id: string; type: string; params?: Record<string, null> };
    if (type === 'events.watch') Line.watches.push(params ?? {});
    const result = type === 'user.currentSession' ? { role: 'operator', did: 'did:me', operatorSource: 'credential' } : true;
    setTimeout(() => this.readyState === 1 && this.onmessage?.({ data: JSON.stringify({ id, result }) }));
  }
  close(): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    setTimeout(() => this.onclose?.());
  }
}
const last = (): Record<string, null> => Line.watches.at(-1) ?? {};
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function source(): Promise<NodeSource> {
  Line.watches = [];
  return NodeSource.open('http://127.0.0.1:1', 'tok', () => {}, { all: false, closed: false });
}

test('the agent tab watched after the source: the last events.watch still has transcription-text and ai-session-changed', async () => {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  const node = await source();
  try {
    node.agents.watch(() => {});
    await wait(40);
    assert.deepEqual([last()['transcription-text'], last()['ai-session-changed']], [null, null], JSON.stringify(last()));
  } finally {
    node.close();
    globalThis.WebSocket = was;
  }
});

test('after a reconnect the union is sent again', async () => {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  const node = await source();
  try {
    node.agents.watch(() => {});
    await wait(40);
    const n = Line.watches.length;
    node.rpc.cut();
    for (let i = 0; i < 50 && Line.watches.length === n; i++) await wait(40);
    assert.ok(Line.watches.length > n, 'no events.watch after the line came back');
    assert.deepEqual([last()['transcription-text'], last()['ai-session-changed']], [null, null], JSON.stringify(last()));
  } finally {
    node.close();
    globalThis.WebSocket = was;
  }
});

test('when the sessions part ends, ai-session-changed leaves and transcription-text stays', async () => {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  const node = await source();
  try {
    const end = node.agents.watch(() => {});
    await wait(40);
    end();
    await wait(40);
    assert.equal(last()['transcription-text'], null, JSON.stringify(last()));
    assert.equal('ai-session-changed' in last(), false, JSON.stringify(last()));
  } finally {
    node.close();
    globalThis.WebSocket = was;
  }
});

test('a type wanted by two owners stays when one ends', async () => {
  const was = globalThis.WebSocket;
  globalThis.WebSocket = Line as never;
  Line.watches = [];
  const rpc = new Rpc('http://127.0.0.1:1', undefined);
  try {
    const endA = rpc.watch('a', ['transcription-text', 'signal']);
    rpc.watch('b', ['transcription-text']);
    await wait(40);
    endA();
    await wait(40);
    assert.equal(last()['transcription-text'], null, JSON.stringify(last()));
    assert.equal('signal' in last(), false, JSON.stringify(last()));
  } finally {
    rpc.close();
    globalThis.WebSocket = was;
  }
});
