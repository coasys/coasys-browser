import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ASKING, Devices, type DeviceAccess } from '../src/calls/devices';

class Track extends EventTarget {
  enabled = true;
  readyState = 'live';
  constructor(readonly kind: string, readonly from: string) { super(); }
  stop() { this.readyState = 'ended'; }
  unplug() { this.readyState = 'ended'; this.dispatchEvent(new Event('ended')); }
  getSettings() { return { deviceId: this.from }; }
}
class Stream {
  constructor(public list: Track[] = []) {}
  getTracks() { return [...this.list]; }
  getAudioTracks() { return this.list.filter((t) => t.kind === 'audio'); }
  getVideoTracks() { return this.list.filter((t) => t.kind === 'video'); }
  addTrack(t: Track) { this.list.push(t); }
  removeTrack(t: Track) { this.list = this.list.filter((x) => x !== t); }
}
Object.assign(globalThis, { MediaStream: Stream });

function desk(no: { audio?: boolean; video?: boolean } = {}) {
  const made: Track[] = [];
  const sent: [string, Track | null][] = [];
  const how = { fails: false, asks: 0, slow: undefined as Promise<void> | undefined };
  const make = (kind: string, from: string) => { const t = new Track(kind, from); made.push(t); return t; };
  const access = {
    getUserMedia: async (c: { audio?: unknown; video?: unknown }) => {
      how.asks++;
      await how.slow;
      const want = (['audio', 'video'] as const).filter((k) => c[k]);
      if (want.some((k) => no[k])) throw new DOMException('none', 'NotFoundError');
      return new Stream(want.map((k) => make(k, (c[k] as { deviceId?: { exact: string } }).deviceId?.exact ?? `${k}-1`)));
    },
    getDisplayMedia: async () => new Stream([make('video', 'screen')]),
    enumerateDevices: async () => [{ kind: 'audioinput', deviceId: 'audio-1', label: 'Desk' }, { kind: 'audioinput', deviceId: 'audio-2', label: '' }, { kind: 'videoinput', deviceId: 'video-1', label: 'Front' }, { kind: 'audiooutput', deviceId: 'x', label: 'Speaker' }],
  } as unknown as DeviceAccess;
  const d = new Devices(access, () => {});
  const line = async (kind: 'audio' | 'video', t: MediaStreamTrack | null) => { if (how.fails) throw new Error('no'); sent.push([kind, t as unknown as Track | null]); };
  return { d, made, sent, how, line };
}

test('muted is only said when nothing is sent any more', async () => {
  const { d, sent, line, made } = desk();
  await d.start();
  await d.sendTo(line);
  assert.equal(d.state.mic, 'on');
  const work = d.mic(false);
  assert.equal(d.state.mic, 'muting');
  assert.equal(made[0].enabled, false, 'silent at once, before the call has stopped sending');
  await work;
  assert.equal(d.state.mic, 'muted');
  assert.deepEqual(sent.at(-1), ['audio', null]);
  await d.mic(true);
  assert.deepEqual([d.state.mic, sent.at(-1)![1], made[0].enabled], ['on', made[0], true]);
});

test('when the call can not be told to stop, it is not called muted', async () => {
  const { d, how, line } = desk();
  await d.start();
  await d.sendTo(line);
  how.fails = true;
  await d.mic(false);
  assert.equal(d.state.mic, 'unsure');
  assert.match(d.state.note, /leave the call/i);
});

test('muted before the call is there: the call never gets the microphone', async () => {
  const { d, sent, line } = desk();
  await d.start();
  await d.mic(false);
  assert.deepEqual((d.outgoing() as unknown as Stream).list.map((t) => t.kind), ['video']);
  await d.sendTo(line);
  assert.deepEqual(sent.filter(([k]) => k === 'audio'), [['audio', null]]);
  assert.equal(d.state.mic, 'muted');
});

test('the browser asks once for both', async () => {
  const { d, made, how } = desk();
  await d.start();
  assert.deepEqual([made.length, how.asks], [2, 1]);
  assert.deepEqual([d.state.mic, d.state.camera], ['on', 'on']);
});

test('a camera that is off is let go, so that its light goes out', async () => {
  const { d, made, sent, line } = desk();
  await d.start();
  await d.sendTo(line);
  await d.camera(false);
  assert.equal(made[1].readyState, 'ended');
  assert.deepEqual([d.state.camera, sent.at(-1)], ['off', ['video', null]]);
  assert.equal((d.stream as unknown as Stream).getVideoTracks().length, 0);
  await d.camera(true);
  assert.deepEqual([d.state.camera, sent.at(-1)![1]!.from], ['on', 'video-1']);
});

test('the screen takes the place of the camera, and gives it back', async () => {
  const { d, sent, line, made } = desk();
  await d.start();
  await d.sendTo(line);
  await d.screen(true);
  assert.deepEqual([d.state.screen, d.state.camera, sent.at(-1)![1]!.from], [true, 'off', 'screen']);
  // By the browser's own button.
  made.at(-1)!.unplug();
  await d.settled();
  assert.deepEqual([d.state.screen, d.state.camera, sent.at(-1)![1]!.from], [false, 'on', 'video-1']);
  await d.camera(false);
  await d.screen(true);
  await d.screen(false);
  assert.deepEqual([d.state.camera, sent.at(-1)], ['off', ['video', null]], 'one that was off stays off');
});

test('another device: the new one is there before the old one is let go, and it stays muted if it was', async () => {
  const { d, sent, line, made, how } = desk();
  await d.start();
  await d.sendTo(line);
  await d.choose('audio', 'audio-2');
  assert.deepEqual([sent.at(-1)![1]!.from, made[0].readyState, d.state.micId], ['audio-2', 'ended', 'audio-2']);
  await d.mic(false);
  const n = sent.length;
  await d.choose('audio', 'audio-1');
  assert.equal(sent.length, n, 'nothing is sent of it');
  assert.equal(made.at(-1)!.enabled, false);
  assert.equal(d.state.mic, 'muted');
  how.fails = false;
  await d.mic(true);
  assert.equal(sent.at(-1)![1]!.from, 'audio-1');
  assert.deepEqual(d.state.mics, [{ id: 'audio-1', label: 'Desk' }, { id: 'audio-2', label: 'Microphone 2' }]);
});

test('none there, one that goes, and leaving while one is still asked for', async () => {
  const a = desk({ video: true });
  await a.d.start();
  assert.deepEqual([a.d.state.mic, a.d.state.camera], ['on', 'none']);
  const b = desk();
  await b.d.start();
  await b.d.sendTo(b.line);
  b.made[0].unplug();
  await b.d.settled();
  assert.deepEqual([b.d.state.mic, b.sent.at(-1)], ['none', ['audio', null]]);
  assert.match(b.d.state.note, /microphone/i);
  const c = desk();
  let go = () => {};
  c.how.slow = new Promise((r) => (go = r));
  const start = c.d.start();
  await new Promise((r) => setTimeout(r));
  c.d.stop();
  go();
  await start;
  assert.ok(c.made.length && c.made.every((t) => t.readyState === 'ended'), 'no microphone stays open that nobody can close');
});

test('a browser that waits for an answer: that is said, and what it gives later goes into the call', async () => {
  const { d, sent, how, line } = desk();
  let allow = () => {};
  how.slow = new Promise((ok) => (allow = ok));
  const started = d.start();
  assert.equal(d.asks, true);
  assert.equal(d.state.note, '', 'not at once: mostly it is a moment');
  await new Promise((r) => setTimeout(r, 2700));
  assert.equal(d.state.note, ASKING);
  // One is in the call by now, with nothing to send.
  assert.equal(d.outgoing().getTracks().length, 0);
  const told = d.sendTo(line);
  allow();
  await Promise.all([started, told]);
  assert.equal(d.asks, false);
  assert.equal(d.state.note, '');
  assert.deepEqual(sent.map(([kind, t]) => [kind, t?.from]), [['audio', 'audio-1'], ['video', 'video-1']]);
});
