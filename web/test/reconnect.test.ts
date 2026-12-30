import assert from 'node:assert/strict';
import { test } from 'node:test';
import { connect } from '../src/ad4m/reader';
import { Executor, settle } from './executor';

const EPOCH = new Date(0).toISOString();
const AT = '2026-12-30T11:00:00.000Z';

test('after a reconnect the links are read from the last one, not from the start', async () => {
  const x = new Executor();
  x.judged = [{ source: 'a', predicate: 't://title', target: 'Roof', author: 'did:other', at: AT, verdict: { kind: 'valid' } }];
  x.space.open('');
  await settle();
  assert.equal(x.sinceFrom[0], EPOCH, 'the first read has no cursor yet');
  const n = x.sinceFrom.length;
  x.gap();
  assert.ok(x.sinceFrom.length > n, 'a reconnect reads again');
  assert.equal(x.sinceFrom.at(-1), AT, `read from ${x.sinceFrom.at(-1)}`);
});

/** The host's side of the read line. It records every socket and every queryLinks. */
class Line extends EventTarget {
  static made: Line[] = [];
  readyState = 0;
  sent: string[] = [];
  onmessage?: (e: { data: string }) => void;
  onopen?: () => void;
  onclose?: (e: CloseEvent) => void;
  onerror?: (e: Event) => void;
  constructor(readonly url: string) {
    super();
    Line.made.push(this);
    queueMicrotask(() => {
      this.readyState = 1;
      this.onopen?.();
      this.dispatchEvent(new Event('open'));
    });
  }
  override dispatchEvent(e: Event): boolean {
    const ok = super.dispatchEvent(e);
    if (e.type === 'message') this.onmessage?.(e as MessageEvent);
    return ok;
  }
  send(data: string): void {
    this.sent.push(data);
    const msg = JSON.parse(data) as { id?: string; type?: string };
    if (!msg.id) return;
    const result = msg.type === 'agent.get' ? { did: 'did:me' }
      : msg.type === 'runtime.info' ? {}
      : msg.type === 'events.watch' ? true
      : msg.type === 'perspective.queryLinks' ? [{ author: 'did:other', timestamp: AT, data: { source: 'a', predicate: 'p', target: 't' }, verdict: { kind: 'valid' } }]
      : [];
    queueMicrotask(() => this.onmessage?.({ data: JSON.stringify({ id: msg.id, result }) }));
  }
  close(): void {
    if (this.readyState === 3) return;
    this.readyState = 3;
    // Node 22 has no CloseEvent global (CI runs 22): a plain Event with the code is all the page reads.
    const ev = Object.assign(new Event('close'), { code: 1006 }) as unknown as CloseEvent;
    this.onclose?.(ev);
    this.dispatchEvent(ev);
  }
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
const queries = (): { fromDate?: string }[] => Line.made.flatMap((s) => s.sent).map((s) => JSON.parse(s) as { type?: string; params?: { fromDate?: string } }).filter((m) => m.type === 'perspective.queryLinks').map((m) => m.params ?? {});

test('a recorded reconnect reads queryLinks from the last link, and an open line is not opened again', async () => {
  const was = globalThis.WebSocket;
  Line.made = [];
  globalThis.WebSocket = Line as never;
  try {
    const reader = await connect('http://127.0.0.1:9', 'tok');
    let gaps = 0;
    reader.onGap(() => gaps++);
    await reader.since('u', EPOCH);
    assert.equal(queries()[0]?.fromDate, EPOCH);
    const open = Line.made.length;
    await wait(300);
    assert.equal(Line.made.length, open, 'no second socket while this one is up');
    reader.again();
    await wait(50);
    assert.equal(gaps, 0, 'reading the list again is not a lost line');
    Line.made.at(-1)!.close();
    for (let i = 0; i < 40 && Line.made.length === open; i++) await wait(50);
    await wait(30);
    assert.equal(gaps, 1, 'a close is a cause');
    await reader.since('u', AT);
    const asked = queries();
    assert.equal(asked.at(-1)?.fromDate, AT, JSON.stringify(asked));
    reader.close();
  } finally {
    globalThis.WebSocket = was;
  }
});
