import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Around, type Heard, TIMES } from '../src/ad4m/around';

/** Everybody in one space hears what each one says, and a clock that stands still until it is moved. */
function space() {
  const all: Around[] = [];
  const at = { now: 1_000_000, cut: false, sent: 0 };
  const one = (did: string, device: string) => {
    let told = 0;
    const a: Around = new Around({ me: did, device, now: () => at.now, changed: () => void told++, tell: async (links) => { at.sent++; if (at.cut) throw new Error('no line'); for (const o of all) o.hear({ author: did, links } as Heard); } });
    all.push(a);
    return { a, told: () => told };
  };
  return { at, one };
}
const who = (a: Around) => a.list().map((s) => [s.did, s.path.join('>'), s.call?.id ?? '']);

test('who comes learns at once who is there and where, and the others learn of them', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: ['Topic', 'work://1'] });
  await b.a.be({ path: [], call: { id: 'c1', at: '' } });
  assert.deepEqual(who(b.a), [['did:a', 'Topic>work://1', '']]);
  assert.deepEqual(who(a.a), [['did:b', '', 'c1']]);
  await b.a.be({ path: ['Topic'] });
  assert.deepEqual(who(a.a), [['did:b', 'Topic', '']]);
  a.a.stop(); b.a.stop();
});
test('who only looks is told, and nobody hears of them', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: [] });
  await b.a.be();
  assert.equal(b.a.list().length, 1);
  assert.equal(a.a.list().length, 0);
  a.a.stop(); b.a.stop();
});
test('leaving is known at once, and a machine that says nothing any more is gone after the time that is stated', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: [] });
  await b.a.be({ path: [] });
  await b.a.be(undefined);
  assert.equal(a.a.list().length, 0);
  await b.a.be({ path: [] });
  s.at.now += TIMES.gone - 1;
  a.a.look();
  assert.equal(a.a.list().length, 1);
  s.at.now += 1;
  a.a.look();
  assert.equal(a.a.list().length, 0);
  a.a.stop(); b.a.stop();
});
test('a pointer is beside a thing, goes with a change of place, and an old one is not drawn', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: [] });
  await b.a.be({ path: [] });
  await b.a.point({ on: 'work://1', x: 0.25, y: 0.5 });
  assert.deepEqual(a.a.list()[0].point, { on: 'work://1', x: 0.25, y: 0.5 });
  s.at.now += TIMES.point;
  a.a.look();
  assert.equal(a.a.list()[0].point, undefined);
  await b.a.point({ on: 'work://1', x: 0.25, y: 0.5 });
  await b.a.be({ path: ['Topic'] });
  assert.equal(a.a.list()[0].point, undefined);
  a.a.stop(); b.a.stop();
});
test('what is not in this form is not listened to', async () => {
  const s = space();
  const a = s.one('did:a', 'x').a;
  const W = 'https://coasys.org/sdna/presence#where';
  for (const target of ['', 'now:%', 'now:1', `now:${encodeURIComponent('{"n":1,"p":"no"}')}`, `now:${encodeURIComponent('{"n":1,"p":[1]}')}`, `now:${'x'.repeat(7000)}`]) a.hear({ author: 'did:m', links: [{ source: 'm', predicate: W, target }] });
  assert.equal(a.list().length, 0);
  a.stop();
});
test('what somebody looks at goes along, and is another thing without being another place; hidden is said and nothing else', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: ['t'] });
  await b.a.be({ path: ['t'], on: 'work://1' });
  await b.a.point({ on: 'work://1', x: 0.5, y: 0.5 });
  const told = a.told();
  await b.a.be({ path: ['t'], on: 'work://2' });
  assert.equal(a.a.list()[0]!.on, 'work://2');
  assert.ok(a.told() > told, 'whoever draws it is told');
  assert.ok(a.a.list()[0]!.point, 'the pointer is of the same place still');
  await b.a.be({ path: [], hidden: true, call: { id: 'c1', at: '' } });
  const now = a.a.list()[0]!;
  assert.deepEqual([now.hidden, now.on, now.call?.id], [true, undefined, 'c1']);
  a.a.stop(); b.a.stop();
});

test('who is on the other side of the space is said, and it is news when they turn', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: [] });
  await b.a.be({ path: [] });
  const told = b.told();
  await a.a.be({ path: [], back: true });
  assert.equal(b.a.list()[0]!.back, true);
  assert.equal(b.told(), told + 1);
  await a.a.be({ path: [] });
  assert.equal(b.a.list()[0]!.back, undefined);
  a.a.stop(); b.a.stop();
});
test('who is in a call and still on the way to its host says so, and it is heard', async () => {
  const s = space();
  const [a, b] = [s.one('did:a', 'x'), s.one('did:b', 'y')];
  await a.a.be({ path: [] });
  await b.a.be({ path: [], call: { id: 'c1', at: '[]', how: 'comes' } });
  assert.equal(a.a.list()[0].call?.how, 'comes');
  a.a.stop(); b.a.stop();
});
