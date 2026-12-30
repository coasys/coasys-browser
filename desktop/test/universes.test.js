import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import test from 'node:test';

import { ownFolder } from '../electron/folder.js';
import { fileName, RELEASES, releaseUniverse, runningUniverse, universe, UNIVERSES } from '../electron/universes.js';

test('the table is the one the brief gives', () => {
  const row = (n) => { const u = UNIVERSES[n]; return [u.product, u.appId, u.folder, u.connect, u.page]; };
  assert.deepEqual(row('development'), ['Coasys Dev', 'org.coasys.app.dev', '.coasys-browser-dev', 'dev.coasys.id', 'https://dev.coasys.app']);
  assert.deepEqual(row('staging'), ['Coasys Staging', 'org.coasys.app.staging', '.coasys-browser-staging', 'staging.coasys.id', 'https://staging.coasys.app']);
  assert.deepEqual(row('production'), ['Coasys', 'org.coasys.app', '.coasys-browser', 'coasys.id', 'https://coasys.app']);
  assert.deepEqual(RELEASES, ['development', 'staging', 'production']);
});

test('no two release universes share an app id, a folder, a sign-in site or a page', () => {
  for (const key of ['appId', 'folder', 'connect', 'page', 'product']) {
    const all = RELEASES.map((n) => UNIVERSES[n][key]);
    assert.equal(new Set(all).size, all.length, key);
  }
});

test('the app ids are the Coasys app ids, and the data folders are not the We app folders', () => {
  for (const n of RELEASES) {
    const u = UNIVERSES[n];
    assert.match(u.appId, /^org\.coasys\.app(\.staging|\.dev)?$/);
    for (const we of ['.coasys', '.coasys-staging', '.coasys-dev', '.ad4m', '.ad4m-staging', '.ad4m-dev']) assert.notEqual(u.folder, we);
  }
});

test('an unknown universe is an error, and local is not a release', () => {
  assert.throws(() => universe('prod'), /unknown universe/);
  assert.throws(() => universe(undefined), /unknown universe/);
  assert.throws(() => universe('__proto__'), /unknown universe/);
  assert.throws(() => releaseUniverse('local'), /developers only/);
  assert.equal(releaseUniverse('staging').appId, 'org.coasys.app.staging');
  assert.equal(fileName(UNIVERSES.staging), 'Coasys-Staging');
});

test('a packed app runs in the universe it was built for, and the environment can not change it', () => {
  assert.equal(runningUniverse({ packaged: true, stamped: 'staging', env: { COASYS_BROWSER_UNIVERSE: 'local' } }), 'staging');
  assert.throws(() => runningUniverse({ packaged: true, stamped: undefined, env: {} }), /unknown universe/);
  assert.throws(() => runningUniverse({ packaged: true, stamped: 'local', env: {} }), /developers only/);
});

test('from source it is development, or what the environment names', () => {
  assert.equal(runningUniverse({ packaged: false, env: {} }), 'development');
  assert.equal(runningUniverse({ packaged: false, env: { COASYS_BROWSER_UNIVERSE: 'local' } }), 'local');
  assert.equal(runningUniverse({ packaged: false, env: { COASYS_BROWSER_UNIVERSE: 'staging' } }), 'staging');
  assert.throws(() => runningUniverse({ packaged: false, env: { COASYS_BROWSER_UNIVERSE: 'nope' } }), /unknown universe/);
});

test('each universe has its own folder, and one never opens the folder of another', () => {
  const h = mkdtempSync(path.join(tmpdir(), 'coasys-uni-'));
  const roots = RELEASES.map((n) => ownFolder(n, h).root);
  assert.deepEqual(roots.map((r) => path.basename(r)), ['.coasys-browser-dev', '.coasys-browser-staging', '.coasys-browser']);
  // The window's own data is inside the folder of the universe: nothing is shared by a product name.
  for (const n of RELEASES) assert.equal(ownFolder(n, h).window, path.join(h, UNIVERSES[n].folder, 'window'));
  // A staging mark in the production folder is refused.
  const prod = path.join(h, '.coasys-browser');
  writeFileSync(path.join(prod, 'coasys-browser.json'), JSON.stringify({ app: 'coasys-browser', universe: 'staging' }));
  assert.throws(() => ownFolder('production', h), /for the universe "staging"/);
});

test('a folder of the We app is never taken', () => {
  const h = mkdtempSync(path.join(tmpdir(), 'coasys-uni-'));
  mkdirSync(path.join(h, '.coasys-browser'));
  writeFileSync(path.join(h, '.coasys-browser', 'x'), '');
  assert.throws(() => ownFolder('production', h), /made by something else/);
});
