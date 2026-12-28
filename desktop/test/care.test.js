import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { compare, opened, room } from '../electron/care.js';
import { bring, save } from '../electron/copy.js';
import { ownFolder } from '../electron/folder.js';

const home = () => mkdtempSync(path.join(tmpdir(), 'coasys-own-'));
test('versions are put in order, the ones before a release too', () => {
  const list = ['0.9.0', '0.13.1-staging.4', '0.13.1-staging.31', '0.13.1', '1.0.0'];
  for (let i = 0; i < list.length; i++) for (let j = 0; j < list.length; j++) assert.equal(compare(list[i], list[j]), Math.sign(i - j), `${list[i]} ${list[j]}`);
});
test('a full disk is said before anything is written', () => {
  assert.throws(() => room('/', 1e6), /The disk is full: 1 MB are free/);
  room('/', 1e12);
});
test('newer data is refused and not touched, older is opened with its keys put aside', () => {
  const h = home();
  const f = ownFolder('local', h);
  mkdirSync(path.join(f.data, 'ad4m'), { recursive: true });
  writeFileSync(path.join(f.data, 'ad4m', 'agent.json'), 'mine');
  writeFileSync(path.join(f.data, 'last-seen-version'), '0.12.0\n');
  assert.match(opened(f, '0.13.1'), /0\.12\.0 opened with 0\.13\.1/);
  assert.equal(readFileSync(path.join(f.root, 'before-0.13.1', 'agent.json'), 'utf8'), 'mine');
  assert.throws(() => opened(ownFolder('local', h), '0.12.0'), /newer version/);
  assert.equal(opened(ownFolder('local', h), '0.13.1'), '');
});
test('a copy is sealed whole, opens with its password only, and keeps what was there', async () => {
  const f = ownFolder('local', home());
  mkdirSync(f.data);
  writeFileSync(path.join(f.data, 'note'), 'the boat needs a new rope');
  writeFileSync(f.key, JSON.stringify({ how: 'keyring', value: 'sealed for another computer' }));
  mkdirSync(f.logs);
  const file = path.join(home(), 'all.copy');
  await save(f.root, file, 'a long password', 'the passphrase');
  assert.ok(!readFileSync(file).includes('rope'));
  const there = ownFolder('local', home());
  await assert.rejects(bring(there.root, file, 'another password'), /password is another one/);
  assert.deepEqual(readdirSync(there.root), ['coasys-browser.json']);
  const old = await bring(there.root, file, 'a long password');
  assert.equal(readFileSync(path.join(there.data, 'note'), 'utf8'), 'the boat needs a new rope');
  assert.equal(JSON.parse(readFileSync(there.key, 'utf8')).value, 'the passphrase');
  assert.ok(!existsSync(there.logs) && existsSync(old));
  const half = path.join(home(), 'half.copy');
  writeFileSync(half, readFileSync(file).subarray(0, -20));
  await assert.rejects(bring(there.root, half, 'a long password'), /damaged/);
  assert.ok(existsSync(path.join(there.data, 'note')));
});
