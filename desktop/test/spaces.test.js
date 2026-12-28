import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import test from 'node:test';

import { allOpen, spacesIn } from '../electron/node.js';

test('the node is ready when its spaces are open, and one that does not open holds nobody up', async () => {
  let n = 0;
  assert.deepEqual(await allOpen(['a', 'b'], async () => [[], ['a'], ['a', 'b']][Math.min(n++, 2)], 1000), []);
  assert.equal(n, 3);
  assert.deepEqual(await allOpen(['a', 'b'], async () => ['a'], 250), ['b']);
  n = 0;
  await allOpen([], async () => 'abc'.slice(0, n++).split(''), 250, true);
  assert.ok(n > 4, 'it waits while there come more');
});
test('which spaces there are is read from the database of the node, when it can be', () => {
  const dir = mkdtempSync(path.join(tmpdir(), 'cb-'));
  const db = new DatabaseSync(path.join(dir, 'a'));
  db.exec("CREATE TABLE perspective_handle (uuid TEXT); INSERT INTO perspective_handle VALUES ('a')");
  db.close();
  assert.deepEqual(spacesIn(path.join(dir, 'a')), ['a']);
  writeFileSync(path.join(dir, 'b'), 'something else');
  assert.deepEqual([spacesIn(path.join(dir, 'b')), spacesIn(path.join(dir, 'c'))], [undefined, []]);
});
