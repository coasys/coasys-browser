/**
 * Review of host mode (PR 11). Each test names the behaviour Data asked for.
 * The first one fails until "Add public address" keeps this computer's own addresses.
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

function repoFile(name: string): string {
  let dir = dirname(fileURLToPath(import.meta.url));
  for (let i = 0; i < 8; i++) {
    const path = join(dir, name);
    if (existsSync(path)) return readFileSync(path, 'utf8');
    dir = dirname(dir);
  }
  throw new Error(`missing ${name}`);
}

import { installDom } from '../../scripts/mini-dom.mjs';
import { actOn, openHostPort } from '../src/node/hostAct.ts';
import { buildHostPicture } from '../src/node/hostPicture.ts';
import { hostingRequested } from '../src/node/hostMode.ts';
import { closeHosting, mountHosting } from '../src/node/hostSurface.ts';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
const leaf = (symbol: string, value: Tree[1] = null): Tree => [symbol, value, false, []];

function emit(name: string, values: Record<string, string | boolean> = {}): Tree {
  const entries = Object.entries(values).map((pair): Tree => ['ENTRY', null, false, [leaf('NAME', pair[0]), leaf('VALUE', pair[1])]]);
  return ['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', 'HostScreen/-'), leaf('ARG', name), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]];
}

test('add public address keeps this computer’s own addresses and refuses an empty field', async () => {
  const sent: { type: string; params: { set?: { public_origins?: string[] }; unset?: string[] } }[] = [];
  const call = async (type: string, params: Record<string, unknown> = {}) => {
    sent.push({ type, params: params as { set?: { public_origins?: string[] }; unset?: string[] } });
    if (type === 'runtime.config') return { values: { public_origins: ['http://127.0.0.1:12000'] } };
    if (type === 'runtime.setConfig') return { refused: [] };
    return null;
  };
  actOn(call, emit('setAddress', { address: 'https://host.example:12001' }), undefined, { url: 'http://127.0.0.1:12000' });
  await new Promise((done) => setTimeout(done, 40));
  const write = sent.find((row) => row.type === 'runtime.setConfig');
  const origins = write?.params.set?.public_origins ?? [];
  assert.deepEqual(origins, ['https://host.example:12001', 'http://127.0.0.1:12000', 'http://localhost:12000', 'http://[::1]:12000']);
  const before = sent.filter((row) => row.type === 'runtime.setConfig').length;
  const said: unknown[] = [];
  const empty = actOn(call, emit('setAddress', { address: '  ' }), undefined, { onRow: (row: { error?: string }) => said.push(row.error) });
  assert.equal(empty[0], 'REFUSAL');
  await new Promise((done) => setTimeout(done, 40));
  assert.equal(said.includes('Name an address first'), true);
  assert.equal(sent.filter((row) => row.type === 'runtime.setConfig').length, before);
});

test('a real Unyt balance of 1020 HF is shown, and history follows tx_type and the sign', async () => {
  const row = await buildHostPicture(async (type) => {
    if (type === 'runtime.unytWalletBalance') return { balance: { '0': 1020 } };
    if (type === 'runtime.unytWalletHistory') return [
      { id: 'a', tx_type: 'Accept', amount: { '0': 1000 }, counterparty: 'ada@example.com', timestamp: Date.parse('2026-12-14T18:05:00Z') * 1000, history: [{ id: 'p', tx_type: 'Proposal', amount: { '0': 1000 } }] },
      { id: 'b', tx_type: 'Accept', amount: { '0': '-0.5' }, counterparty: 'did:pay', timestamp: Date.parse('2026-12-13T10:15:00Z') * 1000, history: [{ id: 'q', tx_type: 'Proposal', amount: { '0': '-0.5' } }] },
      { id: 'q', tx_type: 'Proposal', amount: { '0': '-0.5' }, counterparty: 'did:pay', timestamp: Date.parse('2026-12-13T10:14:00Z') * 1000, history: [] },
      { id: 'c', tx_type: 'Proposal', amount: { '0': 20 }, counterparty: 'did:other', timestamp: Date.parse('2026-12-14T17:40:00Z') * 1000, history: [] },
    ];
    if (type === 'runtime.unytStatus') return { joined: true, ledger: { currency: 'HoloFuel', unit: 'HF' } };
    if (type === 'user.currentSession') return { role: 'operator' };
    if (type === 'user.multiUserEnabled') return true;
    if (type === 'host.policy') return { signup: 'no_one' };
    if (type === 'user.list') return [{ did: 'did:ada', email: 'ada@example.com', remainingCredits: '0.004', freeAccess: false, perspectiveCount: 1, lastSeen: null }];
    return null;
  });
  assert.match(String(row.balance), /1,020\.00 HF/);
  assert.match(String(row.inSummary), /1,000\.00 HF \(1\)/);
  assert.match(String(row.outSummary), /0\.50 HF \(1\)/);
  assert.equal(String(row.inSummary).includes('20'), false);
  assert.equal((row.users as { credits: string; paid: string }[])[0]?.credits, '0.004');
  assert.match(String((row.users as { paid: string }[])[0]?.paid), /1,000\.00 HF/);
  assert.equal(row.who, 'Nobody new may join');
});

test('a failed stop is said and does not close the layer', async () => {
  const seen: unknown[] = [];
  const call = async (type: string) => {
    if (type === 'user.setMultiUserEnabled') throw { message: 'The node refused' };
    if (type === 'runtime.config') return { values: {} };
    return null;
  };
  actOn(call, emit('stop'), () => seen.push('closed'), { onRow: (row: { error?: string }) => seen.push(row.error) });
  await new Promise((done) => setTimeout(done, 40));
  assert.equal(seen.includes('closed'), false);
  assert.equal(seen.includes('The node refused'), true);
});

test('free access sends the switch value and the page reads the node again', async () => {
  let enabled = false;
  const rows: { freeAccess?: boolean }[][] = [];
  const call = async (type: string, params: Record<string, unknown> = {}) => {
    if (type === 'user.freeAccess') { enabled = params.enabled === true; return null; }
    if (type === 'user.list') return [{ did: 'did:ada', email: 'ada@example.com', freeAccess: enabled, remainingCredits: '1', perspectiveCount: 0, lastSeen: null }];
    if (type === 'user.currentSession') return { role: 'operator' };
    if (type === 'user.multiUserEnabled') return true;
    if (type === 'runtime.config') return { values: {} };
    if (type === 'host.policy') return { signup: 'no_one' };
    return null;
  };
  actOn(call, emit('freeAccess', { did: 'did:ada', enabled: true }), undefined, { onRow: (row: { users?: { freeAccess?: boolean }[] }) => rows.push(row.users ?? []) });
  await new Promise((done) => setTimeout(done, 40));
  assert.equal(enabled, true);
  assert.equal(rows.at(-1)?.[0]?.freeAccess, true);
});

test('the host layer sends no events.watch, and a config change reads again', async () => {
  const sent: string[] = [];
  let hear: ((type: string) => void) | undefined;
  const call = async (type: string) => {
    sent.push(type);
    if (type === 'runtime.config') return { values: { public_origins: ['https://host.example:12001'] } };
    if (type === 'user.currentSession') return { role: 'operator' };
    if (type === 'user.multiUserEnabled') return true;
    if (type === 'host.policy') return { signup: 'no_one' };
    return null;
  };
  const seen: string[] = [];
  const port = openHostPort(call, {
    on(fn) { hear = fn; },
    onRow(row) { seen.push(String((row as { address?: string }).address ?? '')); },
  });
  port.listen();
  await new Promise((done) => setTimeout(done, 20));
  assert.equal(sent.includes('events.watch'), false);
  hear!('config-changed');
  await new Promise((done) => setTimeout(done, 40));
  assert.equal(seen.at(-1), 'https://host.example:12001');
});

test('Verify now is not offered on a card that only shows with no address', () => {
  const tree = repoFile('trees/host/node.tree');
  assert.equal(tree.includes('Verify now'), false);
  assert.equal(tree.includes('checkAddress'), false);
});

test('user.list answering {} is an empty list', async () => {
  const row = await buildHostPicture(async (type) => {
    if (type === 'user.list') return {};
    if (type === 'user.currentSession') return { role: 'operator' };
    if (type === 'user.multiUserEnabled') return true;
    if (type === 'runtime.config') return { values: {} };
    if (type === 'host.policy') return { signup: 'no_one' };
    return null;
  });
  assert.deepEqual(row.users, []);
  assert.equal(row.usersRead, 'ok');
  assert.equal(row.userCount, '0');
});

test('a wallet that cannot be read does not show 0.00 HF', async () => {
  const row = await buildHostPicture(async (type) => {
    if (type === 'runtime.unytWalletHistory' || type === 'runtime.unytWalletBalance') throw new Error('Holochain is not running');
    if (type === 'runtime.unytStatus') return { joined: true, ledger: { currency: 'HoloFuel', unit: 'HF' } };
    if (type === 'user.currentSession') return { role: 'operator' };
    if (type === 'user.multiUserEnabled') return true;
    return null;
  });
  assert.equal(String(row.inSummary).includes('0.00'), false);
  assert.equal(String(row.outSummary).includes('0.00'), false);
  assert.equal(String(row.earnedTotal).includes('0.00'), false);
  assert.equal(row.inSummary, '—');
  assert.equal(row.outSummary, '—');
  assert.equal(row.balance, '');
});

const paint = async () => ({ update() {}, close() {} });

test('hosting off asks the role and whether it is open before any other read', async () => {
  installDom();
  closeHosting();
  const started: string[] = [];
  const rpc = {
    async call(type: string) {
      started.push(type);
      if (type === 'user.currentSession') return { role: 'operator' };
      if (type === 'user.multiUserEnabled') return false;
      return null;
    },
  };
  const handle = await mountHosting(document.body, rpc, { carried: true, search: '', paint, trees: [] });
  assert.equal(handle.mounted, false);
  assert.deepEqual(started, ['user.currentSession', 'user.multiUserEnabled']);
});

test('somebody who is not the operator is asked for their role and nothing more', async () => {
  installDom();
  closeHosting();
  const started: string[] = [];
  const rpc = {
    async call(type: string) {
      started.push(type);
      return type === 'user.currentSession' ? { role: 'user' } : true;
    },
  };
  const handle = await mountHosting(document.body, rpc, { carried: true, search: '', paint, trees: [] });
  assert.equal(handle.mounted, false);
  assert.deepEqual(started, ['user.currentSession']);
});

test('a slow wallet does not block the page, and the role is asked first', async () => {
  installDom();
  closeHosting();
  let release: (value: unknown) => void = () => {};
  const hung = new Promise((ok) => { release = ok; });
  const started: string[] = [];
  const rpc = {
    url: 'http://127.0.0.1:12000',
    async call(type: string) {
      started.push(type);
      if (type === 'user.currentSession') return { role: 'operator' };
      if (type === 'user.multiUserEnabled') return true;
      if (type === 'runtime.unytWalletBalance' || type === 'runtime.unytWalletHistory') return hung;
      if (type === 'runtime.config') return { values: {} };
      if (type === 'user.list') return [];
      if (type === 'host.policy') return { signup: 'no_one' };
      return null;
    },
  };
  const pending = mountHosting(document.body, rpc, { carried: true, search: '', paint, trees: [] });
  try {
    const handle = await Promise.race([pending, new Promise((ok) => setTimeout(() => ok('blocked'), 250))]);
    assert.notEqual(handle, 'blocked');
    assert.equal((handle as { mounted: boolean }).mounted, true);
    const lastGate = Math.max(started.lastIndexOf('user.currentSession'), started.lastIndexOf('user.multiUserEnabled'));
    for (const type of ['user.list', 'runtime.unytWalletBalance', 'runtime.config', 'host.policy']) {
      assert.ok(started.indexOf(type) > lastGate, type);
    }
    assert.equal(String((handle as { picture(): { inSummary?: string } | null }).picture()?.inSummary).includes('0.00'), false);
  } finally {
    release(null);
    closeHosting();
    await new Promise((done) => setTimeout(done, 30));
  }
});

test('Settings can come back to the host pages', () => {
  const tree = repoFile('trees/node/host.tree');
  assert.match(tree, /TEXT "Host pages"/);
  const sheet = repoFile('web/src/main.tsx');
  assert.match(sheet, /host-pages/);
  const door = repoFile('web/src/ad4m/door.ts');
  assert.match(door, /onHostBack/);
});

test('hosting scripts do not name another machine', () => {
  const shot = repoFile('scripts/shot-hosting.mjs');
  const check = repoFile('scripts/check-hosting.mjs');
  assert.equal(shot.includes('/home/'), false);
  assert.equal(shot.includes('/mnt/'), false);
  assert.equal(check.includes('/home/'), false);
  assert.equal(check.includes('/mnt/'), false);
  assert.match(shot, /HOST_SHOTS/);
  assert.match(shot, /CHROME_PATH/);
});

test('?hosting=1 is only the checks build', () => {
  assert.equal(hostingRequested('?hosting=1'), false);
  assert.equal(hostingRequested('?hosting=1', true), true);
  assert.equal(hostingRequested('', true), false);
});

test('wallet entries that can not be read show no sum of nothing', async () => {
  const row = await buildHostPicture(async (type) => (type === 'runtime.unytWalletHistory' ? { items: [{ id: 'z' }] } : null));
  assert.equal(row.inSummary, '—');
  assert.equal(row.outSummary, '—');
  assert.equal(row.earnedTotal, '—');
});

test('a debt of a thousand or more is still out of credits', async () => {
  const row = await buildHostPicture(async (type) => (type === 'user.list' ? [{ did: 'did:key:debt', remainingCredits: '-1234.5' }] : type === 'runtime.freeHostingEnabled' ? false : null));
  assert.ok((row.attention as { kind: string }[]).some((a) => a.kind === 'credits'));
});
