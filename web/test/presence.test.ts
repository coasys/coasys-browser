import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Presence, type Status } from '../src/ad4m/presence';
import { settle } from './executor';

const ROOM = 'work://call';
/** Two machines and what they tell each other, with a clock that stands still until it is moved. */
function town() {
  const statuses = new Map<string, Status[]>();
  const at = { now: 1_000_000 };
  const lines = { cut: false };
  const one = (did: string, device: string) => {
    let told = 0;
    const p = new Presence({
      device,
      now: () => at.now,
      everybody: async () => { if (lines.cut) throw new Error('no line'); return [...statuses].filter(([d]) => d !== did).map(([d, links]) => ({ did: d, links })); },
      own: async () => statuses.get(did) ?? [],
      set: async (links) => void statuses.set(did, links),
      me: did,
      changed: () => void told++,
    });
    return { p, told: () => told };
  };
  return { statuses, at, one, lines };
}

test('who is somewhere is known to the others, and not before anybody was asked', async () => {
  const t = town();
  const [a, b] = [t.one('did:a', 'x'), t.one('did:b', 'y')];
  assert.equal(b.p.at(ROOM), undefined);
  await a.p.put(ROOM);
  await b.p.look();
  assert.deepEqual(b.p.at(ROOM), ['did:a']);
  assert.deepEqual(b.p.at('work://other'), []);
  assert.deepEqual(a.p.at(ROOM), ['did:a'], 'I know of myself at once');
  await a.p.take(ROOM);
  await b.p.look();
  assert.deepEqual(b.p.at(ROOM), []);
  assert.ok(b.told() >= 2);
  a.p.stop(); b.p.stop();
});

test('a machine that goes off is gone after a short time, one that goes on is not', async () => {
  const t = town();
  const [a, b, c] = [t.one('did:a', 'x'), t.one('did:b', 'y'), t.one('did:c', 'z')];
  await a.p.put(ROOM);
  await c.p.put(ROOM);
  await b.p.look();
  for (let i = 0; i < 6; i++) {
    t.at.now += 10_000;
    await c.p.beat();
    await b.p.look();
    if (i === 1) assert.deepEqual(b.p.at(ROOM), ['did:a', 'did:c'], 'two beats that are late are nothing');
  }
  assert.deepEqual(b.p.at(ROOM), ['did:c']);
  a.p.stop(); b.p.stop(); c.p.stop();
});

test('the clocks of two machines need not agree', async () => {
  const t = town();
  const [a, b] = [t.one('did:a', 'x'), t.one('did:b', 'y')];
  await a.p.put(ROOM);
  t.at.now += 3_600_000;
  await b.p.look();
  assert.deepEqual(b.p.at(ROOM), ['did:a']);
  a.p.stop(); b.p.stop();
});

test('what others wrote into the same status stays: the call’s own session, another device', async () => {
  const t = town();
  const other: Status = { source: 'did:a#phone', predicate: 'ad4m://session/in-call', target: ROOM };
  t.statuses.set('did:a', [other]);
  const a = t.one('did:a', 'x');
  await a.p.put(ROOM);
  await a.p.beat();
  assert.deepEqual(t.statuses.get('did:a')!.filter((l) => l.source === other.source), [other]);
  assert.equal(t.statuses.get('did:a')!.length, 3);
  await a.p.take(ROOM);
  assert.deepEqual(t.statuses.get('did:a'), [other]);
  a.p.stop();
});

test('what the session of a page that died left in the status is nobody', async () => {
  const t = town();
  t.statuses.set('did:w', [{ source: 'did:w#1', predicate: 'ad4m://session/in-call', target: ROOM }, { source: 'did:w#1', predicate: 'ad4m://session/in-call-beat', target: ROOM }]);
  const b = t.one('did:b', 'y');
  await b.p.look();
  assert.deepEqual(b.p.at(ROOM), []);
  b.p.stop();
});

test('when nobody can be asked, who is there is not known: nobody is taken for gone', async () => {
  const t = town();
  const [a, b] = [t.one('did:a', 'x'), t.one('did:b', 'y')];
  await a.p.put(ROOM);
  await b.p.look();
  t.lines.cut = true;
  t.at.now += 60_000;
  await b.p.look();
  assert.equal(b.p.at(ROOM), undefined);
  await settle(1);
  t.lines.cut = false;
  await b.p.look();
  assert.deepEqual(b.p.at(ROOM), ['did:a'], 'and time that nobody could see does not count');
  await settle(1);
  a.p.stop(); b.p.stop();
});
