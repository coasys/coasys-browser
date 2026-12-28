import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kept, type Line, type Session, whole } from '../src/ad4m/kept';

const session = (over: Partial<Session> = {}): Session => ({ url: 'http://127.0.0.1:1', token: 't1', grantId: 'g', state: 's', expiresAt: Date.now() / 1000 + 3600, ...over });
const store = () => { const all = new Map<string, string>(); return { all, getItem: (k: string) => all.get(k) ?? null, setItem: (k: string, v: string) => void all.set(k, v), removeItem: (k: string) => void all.delete(k) }; };
/** Lines that hear each other and not themselves, as the tabs of a browser do. */
const room = () => { const all: Line[] = []; return () => { const one: Line = { onmessage: null, postMessage: (data) => all.forEach((l) => l !== one && l.onmessage?.({ data } as MessageEvent)) }; all.push(one); return one; }; };

test('a tab that is loaded again has its session, and one that ended or is not whole is gone', () => {
  const s = store();
  new Kept(s).save(session());
  assert.equal(new Kept(s).get()?.token, 't1');
  for (const bad of [JSON.stringify(session({ expiresAt: 1 })), JSON.stringify({ ...session(), grantId: undefined }), '{', 'null']) {
    s.all.set('ad4m-session', bad);
    assert.equal(new Kept(s).get(), undefined);
    assert.equal(s.all.size, 0, 'nothing of it stays');
  }
  assert.equal(whole({ ...session(), more: 1 })!.hasOwnProperty('more'), false);
});

test('a new tab gets it from one that is open, and nothing when there is none', async () => {
  const line = room();
  const a = new Kept(store(), line());
  const b = new Kept(store(), line());
  assert.equal(await b.ask(), undefined);
  a.save(session());
  assert.equal((await b.ask())?.token, 't1');
});

test('who renews tells the others of the same session, and nobody is told twice', () => {
  const line = room();
  const [a, b, c] = [1, 2, 3].map(() => new Kept(store(), line()));
  const told: string[] = [];
  a.renewed = () => told.push('a');
  b.renewed = (s) => (told.push(`b ${s.token}`), b.save(s));
  c.renewed = () => told.push('c');
  a.save(session()); b.save(session()); c.save(session({ grantId: 'other' }));
  a.save(session({ token: 't2', expiresAt: Date.now() / 1000 + 7200 }));
  assert.deepEqual(told, ['b t2']);
  assert.deepEqual([a, b, c].map((k) => k.get()?.token), ['t2', 't2', 't1']);
});

test('who logs out is forgotten in every tab of that session and in no other', () => {
  const line = room();
  const [a, b, c] = [1, 2, 3].map(() => new Kept(store(), line()));
  let left = 0;
  for (const k of [a, b, c]) k.left = () => left++;
  a.save(session()); b.save(session()); c.save(session({ grantId: 'other' }));
  a.forget();
  assert.deepEqual([a, b, c].map((k) => Boolean(k.get())), [false, false, true]);
  assert.equal(left, 1);
  b.save(session()); a.save(session());
  a.drop();
  assert.equal(b.get()?.token, 't1', 'to leave it here only is no log out');
});
