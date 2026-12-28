import assert from 'node:assert/strict';
import { test } from 'node:test';
import { KEY_WAIT, QUIET_MS, waitingForKey, type KeyWaitStatus } from '../src/keywait';

const OPEN = 1_000_000;
const after = OPEN + QUIET_MS;
const during = OPEN + QUIET_MS - 1;

const held = (n: number): KeyWaitStatus => ({ language: { report: { cursor: 1, heldEntries: n } }, outbound: { queuedDiffs: 0, parkedDiffs: 0 } });

test('the sentence is the one the page says', () => {
  assert.equal(KEY_WAIT, 'Waiting for the key of this place: somebody who is in it has to be online');
});

test('held entries, once the first pull has had its moment', () => {
  assert.equal(waitingForKey(held(2), OPEN, after), true);
  assert.equal(waitingForKey(held(2), OPEN, during), false);
  assert.equal(waitingForKey(held(2), OPEN, OPEN), false);
  assert.equal(waitingForKey(held(1), OPEN, after), true);
});

test('nothing held is not a wait', () => {
  assert.equal(waitingForKey(held(0), OPEN, after), false);
});

test('a language that does not report held entries says nothing', () => {
  const noReport: KeyWaitStatus = { language: { loaded: true } as KeyWaitStatus['language'], outbound: { queuedDiffs: 0, parkedDiffs: 0 } };
  const other: KeyWaitStatus = { language: { report: { cursor: 4, roomHead: 4 } }, outbound: { queuedDiffs: 0, parkedDiffs: 0 } };
  const none: KeyWaitStatus = {};
  assert.equal(waitingForKey(noReport, OPEN, after), false);
  assert.equal(waitingForKey(other, OPEN, after), false);
  assert.equal(waitingForKey(none, OPEN, after), false);
  assert.equal(waitingForKey(undefined, OPEN, after), false);
});

test('a parked or queued diff whose last commit error names a key', () => {
  const error = 'commit: no room key to encrypt with yet';
  const parked: KeyWaitStatus = { outbound: { queuedDiffs: 0, parkedDiffs: 1, lastCommitError: error } };
  const queued: KeyWaitStatus = { outbound: { queuedDiffs: 2, parkedDiffs: 0, lastCommitError: error } };
  assert.equal(waitingForKey(parked, OPEN, after), true);
  assert.equal(waitingForKey(queued, OPEN, after), true);
  assert.equal(waitingForKey(parked, OPEN, during), false);
  assert.equal(waitingForKey({ outbound: { queuedDiffs: 0, parkedDiffs: 1, lastCommitError: 'the server refused the diff' } }, OPEN, after), false);
  assert.equal(waitingForKey({ outbound: { queuedDiffs: 0, parkedDiffs: 0, lastCommitError: error } }, OPEN, after), false);
  assert.equal(waitingForKey({ language: { report: { cursor: 0 } }, outbound: { queuedDiffs: 1, parkedDiffs: 0, lastCommitError: error } }, OPEN, after), true);
});
