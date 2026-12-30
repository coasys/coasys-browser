import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { Ad4mSpace } from '../src/ad4m/space';
import { KEY_WAIT, POLL_MS, QUIET_MS, waitingForKey, type KeyWaitStatus } from '../src/app/keywait';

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

test('a parked or queued diff the room key refused', () => {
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

test('a sentence that merely contains the word does not say to wait', () => {
  const stuck = (lastCommitError: string): KeyWaitStatus => ({ outbound: { queuedDiffs: 0, parkedDiffs: 1, lastCommitError } });
  assert.equal(waitingForKey(stuck('primary key'), OPEN, after), false);
  assert.equal(waitingForKey(stuck('invalid API key'), OPEN, after), false);
  assert.equal(waitingForKey(stuck("server-link-language: cannot commit yet — this room's E2E key ring could not be acquired/decrypted. Retry once connectivity/auth recovers."), OPEN, after), false);
});

test('the refusal a commit throws when it has no room key', () => {
  const stuck = (lastCommitError: string): KeyWaitStatus => ({ outbound: { queuedDiffs: 1, parkedDiffs: 0, lastCommitError } });
  const held = 'server-link-language: cannot commit yet — this agent holds no room key it can open. The admin rotates one in, or a member holding one grants it when it is next online.';
  assert.equal(waitingForKey(stuck('commit: no room key to encrypt with yet'), OPEN, after), true);
  assert.equal(waitingForKey(stuck(held), OPEN, after), true);
  assert.equal(waitingForKey(stuck(`Runtime error in language Qmabc: ${held}`), OPEN, after), true);
});

test('a report that says it waits for a key, while held entries still count', () => {
  const status = (waiting: number, held: number): KeyWaitStatus => ({ language: { report: { cursor: 1, heldEntries: held, waitingForKey: waiting } }, outbound: { queuedDiffs: 0, parkedDiffs: 0 } });
  assert.equal(waitingForKey(status(1, 0), OPEN, after), true);
  assert.equal(waitingForKey(status(1, 0), OPEN, during), false);
  assert.equal(waitingForKey(status(0, 0), OPEN, after), false);
  assert.equal(waitingForKey(status(0, 2), OPEN, after), true);
});

/** How many times the open place asks after one answer. */
async function asked(error: { code: number; message: string }): Promise<number> {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout'] });
  try {
    let calls = 0;
    let reject: (e: unknown) => void = () => {};
    const space = new Ad4mSpace({ onGap: () => () => {} } as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, { status: () => (calls++, new Promise((_, no) => { reject = no; })) } as never);
    space.watchKey(true);
    reject(error);
    await Promise.resolve();
    await Promise.resolve();
    mock.timers.tick(POLL_MS);
    space.dispose();
    return calls;
  } finally {
    mock.timers.reset();
  }
}

test('a 403 stops asking that place, and another answer does not', async () => {
  assert.equal(await asked({ code: 403, message: 'forbidden' }), 1);
  assert.equal(await asked({ code: 500, message: 'later' }), 2);
});

/** How many times the open place has asked after so many rounds of {@link POLL_MS}. `says`: how many entries its status holds at the n-th answer. */
async function polled(says: (n: number) => number, rounds: number[]): Promise<number[]> {
  mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'] });
  try {
    let calls = 0;
    const status = async () => held(says(++calls));
    const space = new Ad4mSpace({ onGap: () => () => {} } as never, { uuid: 'u', name: 'x', sharedUrl: 'neighbourhood://x' }, () => {}, { status } as never);
    const settle = async () => { for (let i = 0; i < 5; i++) await Promise.resolve(); };
    space.watchKey(true);
    await settle();
    const counts: number[] = [];
    for (const n of rounds) {
      for (let i = 0; i < n; i++) (mock.timers.tick(POLL_MS), await settle());
      counts.push(calls);
    }
    space.dispose();
    return counts;
  } finally {
    mock.timers.reset();
  }
}

test('a place that waits for no key is asked in its first moments only', async () => {
  const [first, later] = await polled(() => 0, [QUIET_MS / POLL_MS, 10]);
  assert.equal(first, QUIET_MS / POLL_MS + 1);
  assert.equal(later, first, 'then nobody asks');
});

test('a place is asked as long as its key is awaited, and no more once it came', async () => {
  // The key comes with the eighth answer.
  const [waiting, after] = await polled((n) => (n < 8 ? 2 : 0), [6, 10]);
  assert.equal(waiting, 7, 'asked all the while it waits');
  assert.equal(after, 8, 'the answer that says it came is the last');
});
