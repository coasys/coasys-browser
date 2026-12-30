import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rpc } from '../src/node/rpc';

/** A token that would show in an address, and that is not a URL piece by itself. */
const TOKEN = 'a+b&=secret';

class Line {
  static all: Line[] = [];
  static readonly OPEN = 1;
  readyState = 0;
  sent: string[] = [];
  onopen?: () => void;
  onclose?: (e: { code: number; reason: string }) => void;
  onerror?: () => void;
  onmessage?: (m: { data: string }) => void;
  url: string;
  protocols?: string[];
  constructor(url: string, protocols?: string[]) {
    this.url = url;
    this.protocols = protocols;
    Line.all.push(this);
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
    }, 0);
  }
  send(data: string): void {
    this.sent.push(data);
  }
  close(): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    this.onclose?.({ code: 1000, reason: '' });
  }
}

const wait = () => new Promise((r) => setTimeout(r, 30));

test('the line in use puts the token in the address', async () => {
  const was = globalThis.WebSocket;
  Line.all = [];
  globalThis.WebSocket = Line as never;
  const rpc = new Rpc('http://127.0.0.1:1', TOKEN);
  try {
    await wait();
    assert.equal(Line.all.length, 1);
    assert.match(Line.all[0].url, /\?token=/);
    assert.ok(Line.all[0].url.includes(encodeURIComponent(TOKEN)));
    assert.equal(Line.all[0].protocols, undefined);
    assert.deepEqual(Line.all[0].sent, []);
  } finally {
    rpc.close();
    globalThis.WebSocket = was;
  }
});

test('once the host takes the first message, no address has the token and that message is first', async () => {
  const was = globalThis.WebSocket;
  Line.all = [];
  globalThis.WebSocket = Line as never;
  const rpc = new Rpc('http://127.0.0.1:1', TOKEN, 'first');
  const pending = rpc.call('agent.status', {}).catch(() => {});
  try {
    await wait();
    assert.ok(Line.all.length >= 1);
    assert.ok(
      Line.all.every((s) => !s.url.includes('token=') && !s.url.includes(TOKEN)),
      Line.all.map((s) => s.url).join(' '),
    );
    assert.deepEqual(Line.all[0].protocols, ['ad4m.auth']);
    const frames = Line.all[0].sent.map((s) => JSON.parse(s) as { type?: string; token?: string });
    assert.equal(frames[0]?.type, 'auth');
    assert.equal(frames[0]?.token, TOKEN);
    assert.equal(frames[1]?.type, 'agent.status');
  } finally {
    rpc.close();
    await pending;
    globalThis.WebSocket = was;
  }
});
