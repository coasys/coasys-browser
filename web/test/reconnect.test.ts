import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LONG_AWAY, Lately, SLACK } from '../src/ad4m/lately';
import { connect, type LinkSeen } from '../src/ad4m/reader';
import { Executor, settle } from './executor';

const EPOCH = new Date(0).toISOString();
const AT = '2026-12-30T11:00:00.000Z';

/** The time a read was asked from, as so long before now. */
const before = (from: string): number => Date.now() - new Date(from).getTime();

test('after a short gap only what is new is read, after a long one all of it', async () => {
  const x = new Executor();
  x.judged = [{ source: 'a', predicate: 't://title', target: 'Roof', author: 'did:other', at: AT, verdict: { kind: 'valid' } }];
  x.space.open('');
  await settle();
  assert.equal(x.sinceFrom[0], EPOCH);
  x.gap(2000);
  const short = before(x.sinceFrom.at(-1)!);
  assert.ok(short >= SLACK + 2000 && short < SLACK + 20_000, `from ${x.sinceFrom.at(-1)}`);
  await settle();
  x.gap(LONG_AWAY + 1);
  assert.equal(x.sinceFrom.at(-1), EPOCH);
});

const say = (target: string, at: string): LinkSeen => ({ source: 'a', predicate: 'p', target, author: 'did:other', at });

test('a statement taken away during a gap goes with the full read, and stays after a short one', async () => {
  const now = new Date().toISOString();
  const held = [say('one', now), say('two', now)];
  let list = held;
  const asked: string[] = [];
  let fail = false;
  const lately = new Lately({ known: () => true, linksSince: async (from: string) => { asked.push(from); if (fail) throw new Error('gone'); return list; }, ask: (_k: string, work: () => Promise<void>) => void work(), hasSpot: () => false, logged: () => {}, shapesRead: () => 0, runs: () => 0, hasProblem: () => false, problem: () => undefined, view: () => ({ shapes: [], form: undefined, messages: [], runs: new Map() }) } as never);
  const links = () => [...(lately as unknown as { lately: { links: Map<string, LinkSeen> } }).lately.links.values()].map((l) => l.target).sort();
  const from = new Date(Date.now() - 3_600_000).toISOString();
  try { lately.since(from); } catch { /* the tree is not what is looked at */ }
  await settle();
  list = [say('two', now), say('three', now)];
  assert.equal(lately.missed(1000), undefined);
  await settle();
  assert.deepEqual(links(), ['one', 'three', 'two']);
  assert.ok(asked.at(-1)! > from);
  lately.missed(LONG_AWAY + 1);
  await settle();
  assert.equal(asked.at(-1), from);
  assert.deepEqual(links(), ['three', 'two']);
  fail = true;
  lately.missed(1000);
  await settle();
  assert.equal(lately.holding(), false, 'what could not be caught up is read anew by whoever asks next');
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

test('a reconnect says how long nothing was heard, and an open line is not opened again', async () => {
  const was = globalThis.WebSocket;
  Line.made = [];
  globalThis.WebSocket = Line as never;
  try {
    const reader = await connect('http://127.0.0.1:9', 'tok');
    let gaps = 0;
    let away = -1;
    reader.onGap((ms) => (gaps++, (away = ms)));
    await reader.since('u', EPOCH);
    assert.equal(queries()[0]?.fromDate, EPOCH);
    const open = Line.made.length;
    await wait(300);
    assert.equal(Line.made.length, open, 'no second socket while this one is up');
    reader.again();
    await wait(50);
    assert.equal(gaps, 0, 'reading the list again is not a lost line');
    // What a browser marks as its own: only that is a sign of life.
    await wait(20);
    Line.made.at(-1)!.close();
    for (let i = 0; i < 40 && Line.made.length === open; i++) await wait(50);
    await wait(30);
    assert.equal(gaps, 1, 'a close is a cause');
    assert.ok(away >= 0, `away ${away}`);
    await reader.since('u', AT);
    const asked = queries();
    assert.equal(asked.at(-1)?.fromDate, AT, JSON.stringify(asked));
    reader.close();
  } finally {
    globalThis.WebSocket = was;
  }
});
