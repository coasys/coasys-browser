import assert from 'node:assert/strict';
import { chmodSync, existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { INIT_TIMEOUT_MS, Node } from '../electron/node.js';

/** What the page shows while a first start makes the node's folder. */
const SENTENCE = 'Making a place for your node. This can take a few minutes on a slow computer.';

function place(source) {
  const root = mkdtempSync(path.join(tmpdir(), 'cb-init-'));
  mkdirSync(path.join(root, 'node'), { recursive: true });
  const bin = path.join(root, 'bin');
  writeFileSync(bin, `#!${process.execPath}\n${source}`);
  chmodSync(bin, 0o755);
  return { root, bin };
}

function nodeFor(root, bin, initTimeout) {
  const states = [];
  const node = new Node({
    folder: {
      root,
      data: path.join(root, 'node'),
      logs: path.join(root, 'logs'),
      config: path.join(root, 'node-settings.json'),
      port: path.join(root, 'port'),
      ai: path.join(root, 'ai'),
      custody: path.join(root, 'custody'),
      key: path.join(root, 'key.json'),
      mark: path.join(root, 'coasys-browser.json'),
      made: { app: 'coasys-browser', universe: 'local' },
    },
    bin,
    empty: path.join(root, 'missing-empty.sqlite'),
    keeper: path.join(root, 'missing-keeper'),
    version: '0.0.1',
    universe: 'local',
    secret: () => ({ passphrase: 'secret' }),
    tell: (s) => states.push({ phase: s.phase, words: s.words, lines: [...(s.lines ?? [])], first: s.first }),
    ...(initTimeout === undefined ? {} : { initTimeout }),
  });
  return { node, states };
}

test('a first start keeps the window answering while the folder is made', async () => {
  const mark = path.join(tmpdir(), `cb-init-mark-${process.pid}-${Date.now()}`);
  const { root, bin } = place(`
    import { writeFileSync } from 'node:fs';
    if (process.argv[2] !== 'init') process.exit(1);
    writeFileSync(${JSON.stringify(mark)}, 'start');
    const end = Date.now() + 500;
    while (Date.now() < end) {}
    writeFileSync(${JSON.stringify(mark)}, 'done');
    process.exit(0);
  `);
  const { node, states } = nodeFor(root, bin, 10_000);
  const pending = node.start().catch((e) => e);
  await new Promise((r) => setTimeout(r, 120));
  assert.equal(readFileSync(mark, 'utf8'), 'start', 'init is still running, so the event loop was not held');
  let fired = false;
  await new Promise((r) => setTimeout(() => { fired = true; r(); }, 20));
  assert.equal(fired, true);
  assert.equal(readFileSync(mark, 'utf8'), 'start');
  assert.ok(states.some((s) => s.phase === 'starting' && s.words === SENTENCE), 'the page says the folder is being made');
  const err = await pending;
  assert.ok(err instanceof Error);
});

test('a first start that takes too long is stopped, and the last lines are shown', { timeout: 8_000 }, async () => {
  const { root, bin } = place(`
    import { writeSync } from 'node:fs';
    if (process.argv[2] !== 'init') process.exit(1);
    writeSync(1, 'kept-before-hang\\n');
    writeSync(1, 'last-line-of-init\\n');
    const end = Date.now() + 5000;
    while (Date.now() < end) {}
    process.exit(0);
  `);
  const { node, states } = nodeFor(root, bin, 200);
  const err = await node.start().catch((e) => e);
  assert.ok(err instanceof Error);
  const failed = states.at(-1);
  assert.equal(failed.phase, 'failed');
  assert.match(failed.words, /too long|timed out|timeout/i);
  assert.ok(failed.lines.some((l) => l.includes('last-line-of-init')), `lines were ${JSON.stringify(failed.lines)}`);
});

test('a first start that ends on its own says so, with the last lines', async () => {
  const seen = path.join(tmpdir(), `cb-init-args-${process.pid}-${Date.now()}`);
  const { root, bin } = place(`
    import { writeFileSync, writeSync } from 'node:fs';
    if (process.argv[2] !== 'init') process.exit(1);
    writeFileSync(${JSON.stringify(seen)}, JSON.stringify(process.argv.slice(2)));
    writeSync(1, 'kept-line\\n');
    writeSync(2, 'err-line\\n');
    process.exit(1);
  `);
  const { node, states } = nodeFor(root, bin, 5_000);
  const err = await node.start().catch((e) => e);
  assert.ok(err instanceof Error);
  const failed = states.at(-1);
  assert.equal(failed.phase, 'failed');
  assert.match(failed.words, /ended with 1/);
  assert.ok(failed.lines.some((l) => l.includes('kept-line')));
  assert.ok(failed.lines.some((l) => l.includes('err-line')));
  assert.deepEqual(JSON.parse(readFileSync(seen, 'utf8')), ['init', '--data-path', path.join(root, 'node'), '--universe', 'local']);
});

test('the first start may take ten minutes, the same order as the wait for the node', () => {
  assert.equal(INIT_TIMEOUT_MS, 600_000);
});

test('stop kills an init that is still making the folder, and the processes it started', { timeout: 12_000 }, async () => {
  const mark = path.join(tmpdir(), `cb-init-stop-${process.pid}-${Date.now()}`);
  const { root, bin } = place(`
    import { spawn } from 'node:child_process';
    import { writeFileSync } from 'node:fs';
    if (process.argv[2] !== 'init') process.exit(1);
    const child = spawn(process.execPath, ['-e', 'setInterval(() => {}, 1000)'], { stdio: 'ignore' });
    writeFileSync(${JSON.stringify(mark)}, JSON.stringify({ pid: process.pid, child: child.pid }));
    setInterval(() => {}, 1000);
  `);
  const { node, states } = nodeFor(root, bin, 8_000);
  const pending = node.start().catch((e) => e);
  const ids = JSON.parse(await untilText(mark, (t) => { const j = JSON.parse(t); return j.pid && j.child ? t : ''; }, 3_000));
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
  assert.equal(alive(ids.pid), true);
  assert.equal(alive(ids.child), true);
  const t0 = Date.now();
  await node.stop();
  const waited = Date.now() - t0;
  assert.ok(waited < 2_000, `stop waited ${waited} ms for the init to end`);
  await untilText(mark, () => (alive(ids.pid) || alive(ids.child) ? '' : 'dead'), 2_000);
  const err = await pending;
  assert.ok(err instanceof Error);
  assert.equal(states.at(-1).phase, 'off');
});

test('an init killed after it wrote the seed is run again', { timeout: 8_000 }, async () => {
  const runs = path.join(tmpdir(), `cb-init-runs-${process.pid}-${Date.now()}`);
  const { root, bin } = place(`
    import { existsSync, readFileSync, writeFileSync } from 'node:fs';
    import path from 'node:path';
    if (process.argv[2] !== 'init') process.exit(1);
    const n = (existsSync(${JSON.stringify(runs)}) ? Number(readFileSync(${JSON.stringify(runs)}, 'utf8')) : 0) + 1;
    writeFileSync(${JSON.stringify(runs)}, String(n));
    const data = process.argv[process.argv.indexOf('--data-path') + 1];
    writeFileSync(path.join(data, 'mainnet_seed.seed'), 'seed');
    if (n === 1) setInterval(() => {}, 1000);
    else process.exit(0);
  `);
  const { node } = nodeFor(root, bin, 400);
  const seed = path.join(root, 'node', 'mainnet_seed.seed');
  const err = await node.start().catch((e) => e);
  assert.ok(err instanceof Error);
  assert.equal(existsSync(seed), false, 'the seed of a killed init is removed');
  await node.start().catch((e) => e);
  assert.equal(readFileSync(runs, 'utf8'), '2', 'the next start makes the folder again');
});

/** The text of `file` once `ready` returns a non-empty string, or a throw when `ms` has passed. */
async function untilText(file, ready, ms) {
  const end = Date.now() + ms;
  for (;;) {
    let text = '';
    try { text = readFileSync(file, 'utf8'); } catch (e) { if (e?.code !== 'ENOENT') throw e; }
    const got = text ? ready(text) : '';
    if (got) return got;
    if (Date.now() >= end) throw new Error(`not ready within ${ms} ms: ${file}`);
    await new Promise((r) => setTimeout(r, 10));
  }
}
