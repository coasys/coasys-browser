import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { isEmailPage, pageOpener } from '../electron/pageOpener.js';

const page = (site, back = 'http://127.0.0.1:40123/email') => `${site}/email?${new URLSearchParams({ did: 'did:scid:coasys:1:Qm', state: 'a'.repeat(32), return: back })}`;

test('only the page of the email check is opened, with an answer that stays on this computer', () => {
  assert.equal(isEmailPage(page('https://dev.coasys.id'), 'development'), true);
  assert.equal(isEmailPage(page('http://127.0.0.1:4400'), 'local'), true);
  for (const bad of [page('http://127.0.0.1:4400'), page('http://dev.coasys.id'), page('https://dev.coasys.id', 'https://evil.example/email'), page('https://dev.coasys.id', 'http://127.0.0.1.evil.example:4000/email'), 'https://dev.coasys.id/create', 'file:///etc/passwd', '--help', '']) assert.equal(isEmailPage(bad, 'development'), false, bad);
});
test('what the keeper would open itself comes to the program, once, and is not kept', { skip: process.platform !== 'linux' }, async () => {
  const dir = path.join(mkdtempSync(path.join(tmpdir(), 'pages-')), 'pages');
  const [seen, said] = [[], []];
  const it = pageOpener({ dir, universe: 'development', open: (u) => seen.push(u), log: (l) => said.push(l) });
  const ask = async (url) => { assert.equal(spawnSync('xdg-open', [url], { env: { ...process.env, ...it.env } }).status, 0); await new Promise((r) => setTimeout(r, 200)); };
  await ask(page('https://dev.coasys.id'));
  await ask('https://example.org/');
  it.close();
  assert.deepEqual(seen, [page('https://dev.coasys.id')]);
  assert.equal(said.length, 1);
  assert.ok(!said[0].includes('example.org'));
  assert.equal(existsSync(path.join(dir, 'asked')), false);
  assert.equal(statSync(dir).mode & 0o77, 0);
});
