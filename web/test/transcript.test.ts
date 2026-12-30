import assert from 'node:assert/strict';
import { test } from 'node:test';
import { later, readSwitch, Transcript } from '../src/calls/transcript';

test('the latest word about the transcript counts, for everybody the same one', () => {
  const a = { on: true, by: 'did:a', n: 5 };
  const b = { on: false, by: 'did:b', n: 5 };
  assert.equal(later(a, b), b);
  assert.equal(later(b, a), b);
  assert.equal(later(a, { ...a, n: 6, on: false })!.on, false);
  assert.equal(later(undefined, a), a);
});
test('what is no word about it is not listened to', () => {
  for (const x of [undefined, '', '{}', '{"on":1,"by":"x","n":1}', '{"on":true,"by":"x","n":"1"}', 'null']) assert.equal(readSwitch(x), undefined);
  assert.deepEqual(readSwitch('{"on":true,"by":"did:a","n":3,"more":1}'), { on: true, by: 'did:a', n: 3 });
});

test('when my sound stops arriving it is woken, then listened to anew, and said when that does not help; muted it is left alone', async () => {
  const made: { resumed: number; port: { onmessage?: (e: unknown) => void } }[] = [];
  class Context { state = 'running'; destination = {}; audioWorklet = { addModule: async () => {} }; one = { resumed: -1, port: {} }; constructor() { made.push(this.one); } async resume() { this.one.resumed++; } async close() {} createMediaStreamSource() { return { connect() {}, disconnect() {} }; } }
  class Worklet { port: { postMessage(): void; onmessage?: (e: unknown) => void }; constructor(c: Context) { this.port = Object.assign(c.one.port, { postMessage() {} }); } connect() {} disconnect() {} }
  const had = Object.entries({ AudioContext: Context, AudioWorkletNode: Worklet, MediaStream: class {}, document: { baseURI: 'http://x/' } }).map(([k, v]) => { const was = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); return [k, was] as const; });
  const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const t = new Transcript({ hears: async () => ({ model: 'm' }), transcribe: async () => ({ feed: async () => {}, close: async () => {} }) }, async () => true, () => {}, 40);
  try {
    const track = { readyState: 'live', enabled: true } as MediaStreamTrack;
    t.sound(track);
    t.flip(true, 'me');
    const level = setInterval(() => made.at(-1)!.port.onmessage?.({ data: { kind: 'level', rms: 0 } }), 8);
    await wait(250);
    assert.deepEqual([made.length, t.own, t.why], [1, 'listening', ''], 'silence is no fault');
    clearInterval(level);
    for (let i = 0; i < 60 && made[0].resumed < 1; i++) await wait(5);
    assert.deepEqual([made[0].resumed, made.length], [1, 1], 'woken first');
    await wait(90);
    assert.ok(made.length >= 2 && t.own === 'listening', 'then made anew');
    await wait(400);
    assert.match(t.why, /does not reach the transcript/);
    t.sound(undefined);
    const now = made.length;
    await wait(250);
    assert.equal(made.length, now, 'muted there is nothing to wait for');
  } finally {
    t.end();
    for (const [k, was] of had) was ? Object.defineProperty(globalThis, k, was) : delete (globalThis as Record<string, unknown>)[k];
  }
});

test('a feed the node no longer has is sent again on a new stream, and the old one is closed', async () => {
  const audio = new Float32Array([0.1, 0.2, 0.3]);
  const streams: { fed: Float32Array[]; closed: number }[] = [];
  const port: { onmessage?: (e: { data: { kind: string; audio?: Float32Array } }) => void; postMessage(): void } = { postMessage() {} };
  class Context { destination = {}; audioWorklet = { addModule: async () => {} }; async resume() {} async close() {} createMediaStreamSource() { return { connect() {}, disconnect() {} }; } }
  class Worklet { port = port; connect() {} disconnect() {} }
  const had = Object.entries({ AudioContext: Context, AudioWorkletNode: Worklet, MediaStream: class {}, document: { baseURI: 'http://x/' } }).map(([k, v]) => { const was = Object.getOwnPropertyDescriptor(globalThis, k); Object.defineProperty(globalThis, k, { value: v, configurable: true, writable: true }); return [k, was] as const; });
  const t = new Transcript({
    hears: async () => ({ model: 'm' }),
    transcribe: async () => {
      const s = { fed: [] as Float32Array[], closed: 0, async feed(a: Float32Array) { s.fed.push(a); if (streams.length === 1) throw { code: 404, message: 'Transcription stream not found' }; }, async close() { s.closed++; } };
      streams.push(s);
      return s;
    },
  }, async () => true, () => {});
  const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
  try {
    t.flip(true, 'me');
    for (let i = 0; i < 50 && !port.onmessage; i++) await pause(10);
    assert.equal(typeof port.onmessage, 'function');
    port.onmessage!({ data: { kind: 'utterance', audio } });
    for (let i = 0; i < 50 && (streams.length < 2 || streams[1].fed.length < 1); i++) await pause(10);
    assert.equal(streams[1].fed[0], audio, 'the new stream got the sound');
    assert.equal(streams[0].closed, 1, 'the old stream is closed');
  } finally {
    t.end();
    for (const [k, was] of had) was ? Object.defineProperty(globalThis, k, was) : delete (globalThis as Record<string, unknown>)[k];
  }
});
