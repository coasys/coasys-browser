import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import test from 'node:test';

const root = path.resolve(import.meta.dirname, '../..');
const run = (args) => spawnSync(process.execPath, [path.join(root, 'scripts/check-identity-walls.mjs'), ...args], { cwd: root, encoding: 'utf8' });

test('the identity window imports nothing of the page, and builds no HTML from a string', () => {
  const r = run([]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});

test('an import of the page, a tree or a view, and HTML from a string, are refused', () => {
  const r = run(['--self']);
  assert.equal(r.status, 0, r.stdout + r.stderr);
});
