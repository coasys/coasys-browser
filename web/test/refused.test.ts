import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Rpc } from '../src/node/rpc';

/** A host whose token runs out: the line opens, and is closed with 1008. */
class Line {
  static made: string[] = [];
  static over = new Set<string>();
  static readonly OPEN = 1;
  readyState = 0;
  onopen?: () => void;
  onclose?: (e: { code: number; reason: string }) => void;
  constructor(url: string) {
    const token = new URL(url).searchParams.get('token')!;
    Line.made.push(token);
    setTimeout(() => {
      this.readyState = 1;
      this.onopen?.();
      setTimeout(() => { if (Line.over.has(token)) this.close(1008, 'the token has expired'); }, 100);
    }, 5);
  }
  send(): void {}
  close(code = 1000, reason = ''): void {
    this.readyState = 3;
    this.onclose?.({ code, reason });
  }
}
const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

test('a line closed for the token is not opened again till there is another token', async () => {
  const was = globalThis.WebSocket;
  Line.made = [];
  Line.over = new Set();
  globalThis.WebSocket = Line as never;
  try {
    const rpc = new Rpc('http://127.0.0.1:9', 'first');
    const said: string[] = [];
    let back = 0;
    rpc.onRefused((why) => said.push(why));
    rpc.onBack(() => back++);
    await wait(30);
    Line.over.add('first');
    await wait(1500);
    assert.deepEqual(Line.made, ['first'], 'no second socket');
    assert.deepEqual(said, ['the token has expired']);
    let late = '';
    rpc.onRefused((why) => (late = why));
    assert.equal(late, 'the token has expired', 'who asks later is told too');
    rpc.renew('first');
    assert.equal(Line.made.length, 1, 'the same token opens nothing');
    rpc.renew('second');
    await wait(30);
    assert.deepEqual(Line.made, ['first', 'second']);
    assert.equal(back, 1, 'what was watched is asked for again');
    rpc.close();
  } finally {
    globalThis.WebSocket = was;
  }
});

test('a line of an older token that is closed for it opens again with the new one', async () => {
  const was = globalThis.WebSocket;
  Line.made = [];
  Line.over = new Set(['old']);
  globalThis.WebSocket = Line as never;
  try {
    const rpc = new Rpc('http://127.0.0.1:9', 'old');
    let refused = 0;
    rpc.onRefused(() => refused++);
    await wait(30);
    rpc.renew('new');
    await wait(900);
    assert.deepEqual(Line.made, ['old', 'new']);
    assert.equal(refused, 0);
    rpc.close();
  } finally {
    globalThis.WebSocket = was;
  }
});
