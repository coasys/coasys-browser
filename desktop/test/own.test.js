import assert from 'node:assert/strict';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, statSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { ownFolder } from '../electron/folder.js';

const NAME = '.coasys-browser-dev';
import { bring, save } from '../electron/copy.js';
import { keyringOnBus, passphrase } from '../electron/key.js';
import { cleanEnv } from '../electron/node.js';

const home = () => mkdtempSync(path.join(tmpdir(), 'coasys-own-'));
const ring = (backend, on = true) => ({ isEncryptionAvailable: () => on, getSelectedStorageBackend: () => backend, encryptString: (s) => Buffer.from(`sealed ${s}`), decryptString: (b) => { const s = b.toString(); if (!s.startsWith('sealed ')) throw new Error('no'); return s.slice(7); } });

test('its folder is made once, for nobody else to read, and found again', () => {
  const h = home();
  const a = ownFolder('development', h);
  assert.equal(statSync(a.root).mode & 0o77, 0);
  assert.deepEqual(ownFolder('development', h), a);
});
test('a folder it did not make is refused, and nothing is written there', () => {
  const h = home();
  mkdirSync(path.join(h, NAME));
  writeFileSync(path.join(h, NAME, 'x'), '');
  assert.throws(() => ownFolder('development', h), /made by something else/);
  assert.ok(!existsSync(path.join(h, NAME, 'coasys-browser.json')));
});
test('so is a link to another folder', () => {
  const h = home();
  mkdirSync(path.join(h, '.ad4m'));
  symlinkSync(path.join(h, '.ad4m'), path.join(h, NAME));
  assert.throws(() => ownFolder('development', h), /is not a folder/);
});
test('and its own, for another universe', () => {
  const h = home();
  ownFolder('local', h);
  assert.throws(() => ownFolder('development', h), /for the universe "local"/);
});
test('the passphrase is made once and sealed where there is a keyring', () => {
  const f = path.join(home(), 'key.json');
  const a = passphrase(f, ring('gnome_libsecret'));
  assert.equal(a.how, 'keyring');
  assert.ok(a.passphrase.length >= 43 && !readFileSync(f, 'utf8').includes(a.passphrase));
  assert.equal(passphrase(f, ring('gnome_libsecret')).passphrase, a.passphrase);
  // It is never made anew: the agent would be lost.
  assert.throws(() => passphrase(f, ring('gnome_libsecret', false)), /keyring does not answer/);
  assert.throws(() => passphrase(f, { ...ring('gnome_libsecret'), decryptString: () => { throw new Error(); } }), /can not be opened/);
});
test('what Chromium calls encryption without a keyring is not taken for one', { skip: process.platform !== 'linux' }, () => {
  const f = path.join(home(), 'key.json');
  assert.equal(passphrase(f, ring('basic_text')).how, 'file');
  assert.equal(statSync(f).mode & 0o77, 0);
});
test('the bus is asked for a keyring', () => {
  assert.ok(keyringOnBus(() => ({ stdout: 'string "org.freedesktop.secrets"' })));
  assert.ok(!keyringOnBus(() => ({ stdout: undefined })));
});
test('nothing meant for another executor reaches this one', () => {
  const env = cleanEnv({ HOME: '/h', PATH: '/tmp/.mount_x/usr/bin:/usr/bin', LD_LIBRARY_PATH: '/tmp/.mount_x/usr/lib', APPDIR: '/tmp/.mount_x', AD4M_PORT: '12000', AD4M_APP_DATA_PATH: '/h/.ad4m', RUST_LOG: 'trace' });
  assert.deepEqual(env, { HOME: '/h', PATH: '/usr/bin' });
});
test('a copy has the key that opens it, and not what can be made again', async () => {
  const root = path.join(home(), NAME);
  for (const d of ['logs', 'node', 'window/Cache']) mkdirSync(path.join(root, d), { recursive: true });
  for (const f of ['coasys-browser.json', 'key.json', 'node/key.json', 'node/executor.lock', 'logs/a', 'window/Cache/a', 'window/Preferences']) writeFileSync(path.join(root, f), 'as it was');
  await save(root, `${root}.copy`, 'a long password', 'the secret');
  writeFileSync(path.join(root, 'node/key.json'), 'changed');
  await assert.rejects(bring(root, `${root}.copy`, 'another password'), /password is another one/);
  await bring(root, `${root}.copy`, 'a long password');
  assert.deepEqual(JSON.parse(readFileSync(path.join(root, 'key.json'), 'utf8')), { how: 'file', value: 'the secret' });
  assert.equal(readFileSync(path.join(root, 'node/key.json'), 'utf8'), 'as it was');
  assert.ok(existsSync(path.join(root, 'window/Preferences')) && !['logs', 'window/Cache', 'node/executor.lock'].some((f) => existsSync(path.join(root, f))));
});
