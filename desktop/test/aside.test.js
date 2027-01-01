import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { test } from 'node:test';

import { asideName, ownFolder, setAside, wishAside } from '../electron/folder.js';

const WHEN = new Date(2026, 4, 3, 9, 7);
const home = (t) => {
  const h = mkdtempSync(path.join(tmpdir(), 'aside-'));
  t.after(() => rmSync(h, { recursive: true, force: true }));
  return h;
};
/** A folder of ours with something of a person in it, and the wish to set it aside, as a program that has ended left it. */
const wished = (h) => {
  const folder = ownFolder('local', h);
  mkdirSync(folder.data);
  writeFileSync(path.join(folder.data, 'seed'), 'the keys');
  writeFileSync(folder.key, '{}');
  wishAside(folder, WHEN);
  const file = path.join(folder.root, 'log-out.json');
  writeFileSync(file, JSON.stringify({ ...JSON.parse(readFileSync(file, 'utf8')), by: spawnSync('true').pid }));
  return folder;
};

test('the folder is renamed whole, and the next one is new', (t) => {
  const h = home(t);
  const folder = wished(h);
  const { moved } = setAside('local', { home: h });
  assert.equal(moved, `${folder.root}-set-aside-2026-05-03-0907`);
  assert.equal(existsSync(folder.root), false);
  assert.equal(readFileSync(path.join(moved, 'node', 'seed'), 'utf8'), 'the keys');
  assert.deepEqual(readdirSync(moved).sort(), ['coasys-browser.json', 'key.json', 'node']);
  assert.deepEqual(readdirSync(ownFolder('local', h).root), ['coasys-browser.json']);
  assert.deepEqual(setAside('local', { home: h }), {});
});

test('what is there already is never written over', (t) => {
  const h = home(t);
  const folder = wished(h);
  const taken = `${folder.root}-set-aside-2026-05-03-0907`;
  mkdirSync(taken); // Empty: a plain rename would take its place.
  writeFileSync(`${taken}-2`, 'a file');
  assert.equal(asideName(folder.root, WHEN), `${taken}-3`);
  assert.equal(setAside('local', { home: h }).moved, `${taken}-3`);
  assert.deepEqual(readdirSync(taken), []);
  assert.equal(readFileSync(`${taken}-2`, 'utf8'), 'a file');
});

test('a folder that is not ours is left as it is', (t) => {
  for (const mark of [undefined, 'not json', '{"app":"other"}', '{"app":"coasys-browser","universe":"production"}']) {
    const h = home(t);
    const root = path.join(h, '.coasys-browser-dev');
    mkdirSync(root);
    writeFileSync(path.join(root, 'log-out.json'), JSON.stringify({ at: WHEN.toISOString() }));
    if (mark) writeFileSync(path.join(root, 'coasys-browser.json'), mark);
    const before = readdirSync(root);
    assert.deepEqual(setAside('local', { home: h }), {});
    assert.deepEqual(readdirSync(root), before);
    assert.deepEqual(readdirSync(h), ['.coasys-browser-dev']);
  }
});

test('a link in the place of the folder is not followed', (t) => {
  const h = home(t);
  const folder = wished(home(t));
  symlinkSync(folder.root, path.join(h, '.coasys-browser-dev'));
  assert.deepEqual(setAside('local', { home: h }), {});
  assert.equal(existsSync(path.join(folder.root, 'log-out.json')), true);
});

test('when the rename fails nothing is lost, it says why, and it is not tried again by itself', (t) => {
  const h = home(t);
  const folder = wished(h);
  const { failed } = setAside('local', { home: h, rename: () => { throw new Error('the disk says no'); } });
  assert.match(failed, /the disk says no/);
  assert.equal(readFileSync(path.join(folder.data, 'seed'), 'utf8'), 'the keys');
  assert.deepEqual(setAside('local', { home: h }), {});
  assert.deepEqual(readdirSync(h), ['.coasys-browser-dev']);
});

test('a crash between the wish and the next start: the next one that starts does it', (t) => {
  const h = home(t);
  wished(h);
  // Nothing ran in between. Days later is the same.
  assert.ok(setAside('local', { home: h }).moved);
});

test('a crash between the rename and the new folder: a new one is made', (t) => {
  const h = home(t);
  wished(h);
  const { moved } = setAside('local', { home: h });
  assert.equal(existsSync(path.join(moved, 'log-out.json')), false, 'brought back by hand, it stays');
  assert.deepEqual(setAside('local', { home: h }), {});
  assert.ok(ownFolder('local', h).made);
});

test('while somebody still runs on the folder it stays where it is', (t) => {
  const h = home(t);
  const folder = wished(h);
  mkdirSync(folder.window);
  // The test runner that started this file: a live process that is not this one.
  symlinkSync(`this-host-${process.ppid}`, path.join(folder.window, 'SingletonLock'));
  assert.deepEqual(setAside('local', { home: h }), {});
  assert.equal(existsSync(path.join(folder.root, 'log-out.json')), true, 'the wish is kept');
});
