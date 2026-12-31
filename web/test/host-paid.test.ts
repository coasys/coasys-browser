/**
 * Paid hosting, the part that does not move HoloFuel.
 * Free or paid is one executor call. Sign-up and the email check talk only to the development index.
 * Send, saving a price, credits and Join HoloFuel stay held.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { afterEach, test } from 'node:test';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

import { actOn, openHostPort } from '../src/node/hostAct.ts';
import { buildHostPicture } from '../src/node/hostPicture.ts';
import { HELD } from '../src/node/hostMode.ts';
import { resetHostingDraft } from '../src/node/hostIndex.ts';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
const leaf = (symbol: string, value: Tree[1] = null): Tree => [symbol, value, false, []];

function emit(name: string, values: Record<string, string | boolean> = {}): Tree {
  const entries = Object.entries(values).map((pair): Tree => ['ENTRY', null, false, [leaf('NAME', pair[0]), leaf('VALUE', pair[1])]]);
  return ['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', 'HostScreen/-'), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]];
}

function nodeTree(): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const path = join(dir, 'trees/host/node.tree');
    if (existsSync(path)) return readFileSync(path, 'utf8');
    dir = dirname(dir);
  }
  throw new Error('missing trees/host/node.tree');
}
const wait = () => new Promise((done) => setTimeout(done, 30));

function pictureCall(extra: Record<string, unknown> = {}) {
  return async (type: string) => {
    if (type === 'user.currentSession') return { role: 'operator', ...(extra.session as object | undefined) };
    if (type === 'user.multiUserEnabled') return true;
    if (type === 'runtime.freeHostingEnabled') return extra.free === true;
    if (type === 'runtime.unytStatus') return { joined: extra.joined === true, ledger: { currency: 'HoloFuel', unit: 'HF' } };
    if (type === 'runtime.hostRates') return [];
    if (type === 'host.policy') return { signup: 'no_one' };
    return null;
  };
}

afterEach(() => {
  resetHostingDraft();
});

test('before a choice, the setup step is Free or Paid', async () => {
  const row = await buildHostPicture(pictureCall());
  assert.equal(row.step, 'mode');
});

test('Free or Paid calls runtime.setFreeHostingEnabled and then opens the next step', async () => {
  const sent: { type: string; params: Record<string, unknown> }[] = [];
  const call = async (type: string, params: Record<string, unknown> = {}) => {
    sent.push({ type, params });
    if (type === 'runtime.setFreeHostingEnabled') return params.enabled;
    return null;
  };
  const answer = actOn(call, emit('freeMode', { enabled: 'false' }));
  assert.equal(answer[0], 'RECEIPT');
  await wait();
  assert.deepEqual(sent.filter((row) => row.type === 'runtime.setFreeHostingEnabled').map((row) => row.params), [{ enabled: false }]);
  for (const kept of ['runtime.unytSendHot', 'runtime.unytJoin', 'runtime.setHostRates', 'user.credits']) {
    assert.equal(sent.some((row) => row.type === kept), false, kept);
  }
  const row = await buildHostPicture(pictureCall());
  assert.equal(row.step, 'account');
  const tree = nodeTree();
  const mode = tree.slice(tree.indexOf('How would you like to host?'), tree.indexOf("thing.fields.step == 'account'"));
  assert.match(mode, /ARG "freeMode"/);
  assert.equal(mode.includes('aria-disabled'), false);
});

test('sign-up and the email check call only the development index, and the password and the token stay out of the log', async () => {
  const seen: { url: string; method: string; body: string; auth: string }[] = [];
  const password = 'not-a-real-password';
  const token = 'test-token-not-real';
  const previous = globalThis.fetch;
  globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const headers = new Headers(init?.headers);
    seen.push({ url, method: init?.method ?? 'GET', body: typeof init?.body === 'string' ? init.body : '', auth: headers.get('authorization') ?? '' });
    const path = new URL(url).pathname;
    if (path === '/terms') return new Response(JSON.stringify({ version: 'beta-v1', text: 'Beta terms' }), { status: 200 });
    if (path === '/hosts/register' || path === '/hosts/login') return new Response(JSON.stringify({ hostId: 'host-1', authToken: token }), { status: 201 });
    if (path === '/hosts/me') return new Response(JSON.stringify({ emailVerified: false }), { status: 200 });
    if (path === '/hosts/verify-email') return new Response(JSON.stringify({ message: 'Email verified successfully' }), { status: 200 });
    if (path === '/hosts/resend-verification') return new Response(JSON.stringify({ message: 'Verification email resent' }), { status: 200 });
    return new Response('no', { status: 500 });
  }) as typeof fetch;
  try {
    const port = openHostPort(async () => null);
    const signup = port.act(emit('signup', { email: 'ada@example.com', password, accepted: 'true' }));
    assert.equal(signup[0], 'REFUSAL');
    port.act(emit('terms'));
    await wait();
    const again = port.act(emit('signup', { email: 'ada@example.com', password, accepted: 'true' }));
    assert.equal(again[0], 'RECEIPT');
    await wait();
    port.act(emit('verify', { code: '123456' }));
    await wait();
    const origins = new Set(seen.map((row) => new URL(row.url).origin));
    assert.deepEqual([...origins], ['https://hosting-dev.coasys.app']);
    assert.equal(seen.some((row) => row.method === 'POST' && row.url.endsWith('/hosts/register') && row.body.includes(password)), true);
    assert.equal(seen.some((row) => row.method === 'POST' && row.url.endsWith('/hosts/verify-email') && row.auth === `Bearer ${token}`), true);
    const logged = JSON.stringify(port.changes(0));
    assert.equal(logged.includes(password), false);
    assert.equal(logged.includes(token), false);
    const row = await buildHostPicture(pictureCall());
    assert.equal(row.step, 'verify');
    assert.equal(JSON.stringify(row).includes(password), false);
    assert.equal(JSON.stringify(row).includes(token), false);
  } finally {
    globalThis.fetch = previous;
  }
});

test('send, saving a price, credits and Join HoloFuel stay held', () => {
  const sent: string[] = [];
  const call = async (type: string) => {
    sent.push(type);
    return null;
  };
  for (const name of ['send', 'prices', 'credits', 'join']) {
    const answer = actOn(call, emit(name, { amount: '1' }));
    assert.equal(answer[0], 'REFUSAL', name);
    const what = answer[3].find((child) => child[0] === 'WHAT');
    assert.equal(what?.[1], HELD, name);
  }
  assert.deepEqual(sent, []);
  const tree = nodeTree();
  const join = tree.slice(tree.indexOf('Join HoloFuel'), tree.indexOf('Set your prices'));
  assert.match(join, /This browser shows it and does not send it/);
});
