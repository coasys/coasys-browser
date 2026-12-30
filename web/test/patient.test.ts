import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { patient } from '../src/ad4m/patient';

/** A socket that is told what comes, as the browser would. */
class Fake extends EventTarget {
  readyState = 1;
  sent: string[] = [];
  constructor(readonly url: string) { super(); }
  send(data: string): void { this.sent.push(data); }
}
const said = (type: string, data?: string) => { const e = data === undefined ? new Event(type) : new MessageEvent(type, { data }); Object.defineProperty(e, 'isTrusted', { value: true }); return e; };
const PING = '{"type":"ping"}';
const open = (wait: number) => {
  const ws = new (patient(Fake as never))('ws://x') as unknown as Fake;
  const pongs: number[] = [];
  ws.addEventListener('message', (e) => (e as MessageEvent).data === '{"type":"pong"}' && pongs.push(Date.now()));
  mock.timers.tick(wait);
  ws.dispatchEvent(said('open'));
  return { ws, pongs };
};

test('a slow node is given a sign of life for, and one that says nothing for a minute is not', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const { ws, pongs } = open(15_000);
    ws.send(PING);
    mock.timers.tick(3000);
    assert.equal(pongs.length, 1);
    assert.deepEqual(ws.sent, [PING], 'it is asked all the same');
    mock.timers.tick(60_000);
    ws.send(PING);
    mock.timers.tick(3000);
    assert.equal(pongs.length, 1);
  } finally { mock.timers.reset(); }
});

test('a node that was quick is judged as before, and one that was slow has as long as it took', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    for (const [wait, then, given] of [[50, 0, 0], [15_000, 0, 1], [15_000, 50_000, 0]]) {
      const { ws, pongs } = open(wait);
      mock.timers.tick(wait);
      ws.dispatchEvent(said('message', '{"id":"1"}'));
      mock.timers.tick(then);
      ws.send(PING);
      mock.timers.tick(3000);
      assert.equal(pongs.length, given, `${wait} ms, silent for ${then}`);
    }
  } finally { mock.timers.reset(); }
});

test('a question still out is not silence, and one that was answered is', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const { ws, pongs } = open(50);
    mock.timers.tick(50);
    ws.dispatchEvent(said('message', '{"id":"1"}'));
    ws.send('{"id":"q","type":"perspective.queryLinks","params":{}}');
    mock.timers.tick(20_000);
    ws.send(PING);
    mock.timers.tick(3000);
    assert.equal(pongs.length, 1, 'the large answer has not come back');
    ws.dispatchEvent(said('message', '{"id":"q","result":[]}'));
    ws.send(PING);
    mock.timers.tick(3000);
    assert.equal(pongs.length, 1, 'a quick line is judged as before once the question is answered');
  } finally { mock.timers.reset(); }
});

test('nothing is made up when the node answers', () => {
  mock.timers.enable({ apis: ['setTimeout', 'Date'] });
  try {
    const { ws, pongs } = open(4000);
    ws.send(PING);
    mock.timers.tick(1000);
    ws.dispatchEvent(said('message', '{"id":"1"}'));
    mock.timers.tick(5000);
    assert.equal(pongs.length, 0);
  } finally { mock.timers.reset(); }
});
