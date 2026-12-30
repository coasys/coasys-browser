import './ice-dom.ts';
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { Connection, keepServers, noWay, ownServers, serverOf, withOwn } from '../src/calls/ice';
import { homeOf, PAGES, Sheet, type SheetHost } from '../src/panels/sheet';

let kept: Record<string, string> = {};
Object.assign(globalThis, { localStorage: { getItem: (k: string) => kept[k] ?? null, setItem: (k: string, v: string) => void (kept[k] = v), removeItem: (k: string) => void delete kept[k] } });
beforeEach(() => void (kept = {}));
const turn = { address: 'turn:turn.example.org:3478', name: 'ann', password: 'hunter2' };
const both = ['turn:turn.example.org:3478?transport=udp', 'turn:turn.example.org:3478?transport=tcp'];
/** A password that is not part of any address, so a hit can only be a leak. */
const SECRET = 's3cret-turn-9';

test('an address, or several of them, in the form the browser takes', () => {
  assert.deepEqual(serverOf(turn), { urls: both, username: 'ann', credential: 'hunter2' });
  assert.deepEqual(serverOf({ address: 'STUN:Stun.example.org', name: 'x', password: 'y' }), { urls: ['stun:stun.example.org:3478'] });
  assert.deepEqual(serverOf({ ...turn, address: 'stun:a.example.org:1, turns:b.example.org\nturn:c.example.org:9?transport=udp' }).urls, ['stun:a.example.org:1', 'turns:b.example.org:5349?transport=tcp', 'turn:c.example.org:9?transport=udp']);
});
test('what is not right is refused with a sentence that repeats nothing of it, and what was kept stays', () => {
  keepServers([turn]);
  for (const address of ['', 'https://a.b', 'turn:ann:hunter2@turn.example.org', 'stun:a.b:99999', 'stun:a.b?x=1', 'stun:', 'turn:a.b:0', 'turn:ok.example.org http://hunter2']) assert.throws(() => keepServers([{ ...turn, address }]), (e: Error) => /address/.test(e.message) && !/hunter2/.test(e.message), address);
  for (const less of [{ name: '' }, { password: ' ' }]) assert.throws(() => keepServers([{ ...turn, ...less }]), /asks for a name and a password/);
  assert.throws(() => keepServers(Array.from({ length: 11 }, () => turn)), /more addresses/);
  assert.deepEqual(ownServers(), [turn]);
});
test('one key keeps them, and it is gone with the last one', () => {
  keepServers([{ address: ' turn:turn.example.org:3478 ', name: ' ann', password: 'hunter2 ' }]);
  assert.equal(Object.keys(kept).length, 1);
  assert.deepEqual(ownServers(), [turn]);
  keepServers([]);
  assert.deepEqual(kept, {});
});
test('something broken in the storage stops no call', () => {
  keepServers([turn]);
  const [key] = Object.keys(kept);
  for (const text of ['{', '3', 'null', '[null]']) { kept[key] = text; assert.deepEqual(ownServers(), [], text); }
  kept[key] = JSON.stringify([{ address: 'http://x' }, turn]);
  assert.deepEqual(ownServers(), [turn]);
});
test('a call takes them beside those of the node, and without them all is as it was', () => {
  const node = { mode: 'mesh' as const, fallback: 'mesh' as const, maxMeshParticipants: 4, iceServers: [{ urls: ['stun:node.example.org'] }] };
  assert.equal(withOwn(node), node);
  assert.equal(withOwn(undefined), undefined);
  keepServers([turn]);
  assert.deepEqual(withOwn(node), { ...node, iceServers: [serverOf(turn), ...node.iceServers] });
  assert.deepEqual(withOwn({ ...node, iceServers: [] })!.iceServers.flatMap((s) => s.urls).map((u) => u.split(':')[0]), ['turn', 'turn', 'stun', 'stun'], 'the public STUN stays beside a TURN');
  assert.equal(withOwn(undefined)!.iceServers.length, 2);
  keepServers([{ address: 'stun:own.example.org', name: '', password: '' }]);
  assert.deepEqual(withOwn(undefined)!.iceServers, [{ urls: ['stun:own.example.org:3478'] }], 'a STUN of one’s own takes the place of the public one');
});
test('the sentence that says there is no way leads to them', () => {
  assert.match(noWay('Yuki', 'mesh', false), /your host has no relay.*A relay at one of you is enough.*“STUN and TURN servers”/);
  assert.match(noWay('Yuki', 'mesh', true), /the relay of your host did not help.*“STUN and TURN servers”/);
  keepServers([turn]);
  assert.match(noWay('Yuki', 'mesh', true), /your own TURN server did not help. .*Try it under “STUN and TURN servers”/);
  assert.doesNotMatch(noWay('Yuki', 'relay', false), /Connection|\bnodes?\b/);
});
test('the closed line names the servers', () => {
  const c = new Connection();
  assert.equal(c.el.querySelector('summary')?.textContent, 'STUN and TURN servers');
  assert.match(c.el.textContent ?? '', /beside those of your host/);
  assert.match(c.el.textContent ?? '', /on this device only/);
  assert.doesNotMatch(c.el.textContent ?? '', /\bnodes?\b/);
  keepServers([turn]);
  c.show();
  assert.equal(c.el.querySelector('summary')?.textContent, 'STUN and TURN servers · 1 server of your own');
  (c as { stop?: () => void }).stop?.();
});
test('this app has a row that opens the same form', () => {
  const page = PAGES.find((p) => p.place === 'app' && p.label === 'Calls: STUN and TURN servers');
  assert.ok(page);
  const words = `${page.label} ${page.sum} ${(page as { words?: string }).words ?? ''}`;
  assert.match(words, /STUN/);
  assert.match(words, /TURN/);
  assert.match(words, /ICE/);
  assert.deepEqual(homeOf('servers'), { place: 'app', page: 'servers' });
  const sheet = settings();
  try {
    sheet.go('');
    const row = sheet.el.querySelector('[data-go=servers]');
    assert.ok(row);
    assert.match(row.textContent ?? '', /Calls: STUN and TURN servers/);
    assert.match(`${row.textContent ?? ''} ${row.getAttribute('data-find') ?? ''}`, /ICE/);
    keepServers([turn]);
    sheet.go('servers');
    assert.ok(sheet.el.querySelector('.ice [data-ice=try]'), 'the row opens the same form');
  } finally { sheet.dispose(); }
});
test('try works before a call, in the call, and under this app', async () => {
  keepServers([{ address: 'turn:turn.example.org:3478', name: 'ann', password: SECRET }]);
  const handed: string[] = [];
  const was = globalThis.RTCPeerConnection;
  globalThis.RTCPeerConnection = fakeRelay(handed) as unknown as typeof RTCPeerConnection;
  const sheet = settings();
  try {
    await pressed(form(), 'before a call');
    await pressed(form(), 'in the call');
    sheet.go('servers');
    await pressed(sheet.el, 'under this app');
    assert.equal(handed.includes(SECRET), true);
  } finally {
    globalThis.RTCPeerConnection = was;
    sheet.dispose();
  }
});
test('the password is not in a log or in the tree', () => {
  const lines: string[] = [];
  const methods = ['log', 'info', 'warn', 'error', 'debug'] as const;
  const prior = Object.fromEntries(methods.map((m) => [m, console[m]]));
  for (const m of methods) console[m] = (...a: unknown[]) => void lines.push(a.map(String).join(' '));
  const c = new Connection();
  try {
    c.el.querySelector<HTMLInputElement>('[data-ice=address]')!.value = 'turn:turn.example.org:3478';
    c.el.querySelector<HTMLInputElement>('[data-ice=name]')!.value = 'ann';
    c.el.querySelector<HTMLInputElement>('[data-ice=password]')!.value = SECRET;
    c.el.querySelector('form')!.onsubmit?.({ preventDefault() {} } as Event);
    assert.equal(leaked(c.el), false);
    assert.equal(c.el.querySelector<HTMLInputElement>('[data-ice=password]')!.value, '');
    c.el.querySelector<HTMLInputElement>('[data-ice=address]')!.value = `turn:bad.example.org/${SECRET}`;
    c.el.querySelector<HTMLInputElement>('[data-ice=name]')!.value = 'ann';
    c.el.querySelector<HTMLInputElement>('[data-ice=password]')!.value = SECRET;
    c.el.querySelector('form')!.onsubmit?.({ preventDefault() {} } as Event);
    assert.equal((c.el.querySelector('.note')?.textContent ?? '').includes(SECRET), false);
    assert.equal(attrsOf(c.el).includes(SECRET), false);
    assert.equal(lines.some((l) => l.includes(SECRET)), false);
  } finally {
    for (const m of methods) console[m] = prior[m]!;
    (c as { stop?: () => void }).stop?.();
  }
});

function form(): HTMLElement {
  const root = document.createElement('div');
  const c = new Connection();
  root.append(c.el);
  return root;
}
function settings(): Sheet & { el: HTMLElement } {
  const el = document.createElement('div');
  const world = { heard: new Set<() => void>(), pending: [] as unknown[], about: () => undefined, panel: () => undefined, deeds: () => [], noteOf: () => '', at: () => undefined };
  const sheet = new Sheet(world as never, {} as SheetHost, ['s'], 'app', el, () => {});
  return Object.assign(sheet, { el });
}
/** What a person could read off the tree: its text, its attributes, and what the fields hold. The address field may still show what was typed. */
function leaked(root: HTMLElement): boolean {
  if ((root.textContent ?? '').includes(SECRET)) return true;
  if (attrsOf(root).includes(SECRET)) return true;
  for (const input of root.querySelectorAll('input')) {
    if (input.getAttribute('data-ice') === 'address') continue;
    if (`${(input as HTMLInputElement).value} ${(input as HTMLInputElement).placeholder}`.includes(SECRET)) return true;
  }
  return false;
}
function attrsOf(root: HTMLElement): string {
  const bits: string[] = [];
  const walk = (n: HTMLElement) => {
    const attrs = (n as unknown as { attrs?: Record<string, string> }).attrs;
    if (attrs) for (const [k, v] of Object.entries(attrs)) bits.push(k, v);
    for (const c of n.children) if ((c as HTMLElement).nodeType === 1) walk(c as HTMLElement);
  };
  walk(root);
  return bits.join('\n');
}
async function pressed(root: HTMLElement, where: string): Promise<void> {
  const btn = root.querySelector<HTMLButtonElement>('[data-ice=try]');
  assert.ok(btn, where);
  btn.click();
  await new Promise((r) => setTimeout(r, 40));
  assert.match(root.querySelector('.note')?.textContent ?? '', /It works/, where);
  assert.equal(leaked(root), false);
}
/** Two ends that meet at once, so Try can pass without a network. Nothing of the login is written down. */
function fakeRelay(handed: string[]) {
  class End {
    static live: End[] = [];
    other: End | null = null;
    channel: { onopen: (() => void) | null } | null = null;
    onicecandidate: ((e: { candidate: { candidate: string } | null }) => void) | null = null;
    onicecandidateerror: ((e: { errorCode: number }) => void) | null = null;
    ondatachannel: ((e: { channel: { onmessage: ((e: { data: string }) => void) | null } }) => void) | null = null;
    localDescription: { type: string } | null = null;
    constructor(cfg: { iceServers?: { credential?: string }[] }) {
      const cred = cfg.iceServers?.[0]?.credential;
      if (cred) handed.push(cred);
      const peer = End.live.find((p) => !p.other);
      End.live.push(this);
      if (peer) { peer.other = this; this.other = peer; }
    }
    createDataChannel() {
      const self = this;
      const channel = {
        onopen: null as (() => void) | null,
        onmessage: null as ((e: { data: string }) => void) | null,
        send(data: string) {
          const other = self.other;
          if (!other) return;
          const incoming = { onmessage: null as ((e: { data: string }) => void) | null };
          other.ondatachannel?.({ channel: incoming });
          incoming.onmessage?.({ data });
        },
      };
      this.channel = channel;
      return channel;
    }
    createOffer() { return Promise.resolve({ type: 'offer', sdp: 'v=0' }); }
    createAnswer() { return Promise.resolve({ type: 'answer', sdp: 'v=0' }); }
    setLocalDescription(desc: { type: string }) {
      this.localDescription = desc;
      if (desc.type === 'offer') queueMicrotask(() => this.channel?.onopen?.());
      return Promise.resolve();
    }
    setRemoteDescription() { return Promise.resolve(); }
    addIceCandidate() { return Promise.resolve(); }
    close() {
      End.live = End.live.filter((p) => p !== this);
      if (this.other?.other === this) this.other.other = null;
    }
  }
  return End;
}
