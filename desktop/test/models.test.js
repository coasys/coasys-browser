import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { fetchFile, Models } from '../electron/models.js';

const bytes = Buffer.from('a model of some size');
const file = { url: 'https://example.org/m.gguf', size: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex') };
const to = () => path.join(mkdtempSync(path.join(tmpdir(), 'cb-')), 'models', 'm.gguf');
const signal = new AbortController().signal;
test('a download goes on where it broke off, and has its name only when it is whole', async () => {
  const at = to();
  await assert.rejects(fetchFile(file, at, { get: async () => new Response(bytes.subarray(0, 7)), signal, told() {} }), /reset: 7 of/);
  assert.ok(!existsSync(at));
  let range;
  await fetchFile(file, at, { get: async (_, o) => { range = o.headers.Range; return new Response(bytes.subarray(7), { status: 206 }); }, signal, told() {} });
  assert.equal(range, 'bytes=7-');
  assert.deepEqual(readFileSync(at), bytes);
  assert.equal(readFileSync(`${at}.sha256`, 'utf8'), file.sha256);
});
test('a file that is another one is thrown away', async () => {
  const at = to();
  await assert.rejects(fetchFile(file, at, { get: async () => new Response(Buffer.alloc(bytes.length)), signal, told() {} }), /another one/);
  assert.ok(!existsSync(at) && !existsSync(`${at}.part`));
});
test('each model has room for what the agent of a node is told', () => {
  for (const m of JSON.parse(readFileSync(new URL('../models.json', import.meta.url), 'utf8')).models) assert.ok(Number(m.flags[m.flags.indexOf('-c') + 1]) >= 32768, m.id);
});
test('the list of the package: smallest first, each with address, sum, size and memory', () => {
  const list = JSON.parse(readFileSync(new URL('../models.json', import.meta.url), 'utf8')).models;
  const all = new Models({ list, node: { folder: { data: '/nowhere' } } }).choices('');
  assert.ok(list.every((m) => /^https:/.test(m.url) && /^[0-9a-f]{64}$/.test(m.sha256) && m.size > 1e8 && m.memory >= m.size));
  assert.deepEqual(all.map((m) => m.size), all.map((m) => m.size).sort((a, b) => a - b));
  assert.ok(all.every((m) => !m.here && !m.on));
});
