import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Kept, LastHost, type Line, type Session, whole } from '../src/ad4m/kept';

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

test('an address the token may not go to is no session, wherever it comes from', async () => {
  for (const url of ['http://example.org', 'http://192.168.1.2:12000', 'ws://127.0.0.1:1', 'javascript:alert(1)', 'nothing at all']) {
    assert.equal(whole(session({ url })), undefined, url);
    const s = store();
    s.all.set('ad4m-session', JSON.stringify(session({ url })));
    assert.equal(new Kept(s).get(), undefined, url);
    assert.equal(s.all.size, 0, 'nothing of it stays');
    const line = room();
    const other = line();
    other.onmessage = (e) => e.data.type === 'ask' && other.postMessage({ type: 'here', session: session({ url }) });
    assert.equal(await new Kept(store(), line()).ask(), undefined, url);
  }
  for (const url of ['http://127.0.0.1:12000', 'http://localhost:1', 'https://node.example.org']) assert.equal(whole(session({ url }))?.url, url);
  assert.equal(whole(session({ url: 'https://node.example.org/some/where?x=1' }))?.url, 'https://node.example.org', 'the address and nothing behind it');
});

test('a renewed token does not move a session to another node', () => {
  const line = room();
  const [a, other] = [new Kept(store(), line()), line()];
  let told = 0;
  a.renewed = () => told++;
  a.save(session());
  other.postMessage({ type: 'renewed', session: session({ url: 'https://node.example.org', token: 't2', expiresAt: Date.now() / 1000 + 7200 }) });
  assert.deepEqual([a.get()?.url, a.get()?.token, told], ['http://127.0.0.1:1', 't1', 0]);
});

test('beside tabs at different nodes a new tab does not pick one by chance', async () => {
  const line = room();
  const [a, b, c, fresh] = [1, 2, 3, 4].map(() => new Kept(store(), line()));
  a.save(session()); b.save(session());
  assert.equal((await fresh.ask())?.token, 't1', 'two at the same node');
  c.save(session({ url: 'https://node.example.org', grantId: 'other' }));
  assert.equal(await fresh.ask(), undefined);
});

test('the host of last time is an address and a kind, and nothing that is no address a token may go to', () => {
  const s = store();
  const last = new LastHost(() => s);
  assert.equal(last.get(), undefined);
  last.save({ ...session(), url: 'https://dev.ad4m.dev', kind: 'read' } as never);
  assert.equal(s.all.get('ad4m-host'), '{"url":"https://dev.ad4m.dev","kind":"read"}', 'nothing more is written down');
  assert.deepEqual(last.get(), { url: 'https://dev.ad4m.dev', kind: 'read' });
  for (const bad of ['{', 'null', '{"url":"http://example.org"}', '{"url":"javascript:1"}', '{}']) {
    s.all.set('ad4m-host', bad);
    assert.equal(last.get(), undefined, bad);
  }
  last.save({ url: 'https://dev.ad4m.dev', kind: 'write' });
  last.forget();
  assert.equal(s.all.size, 0);
  const shut = new LastHost(() => { throw new Error('no storage here'); });
  shut.save({ url: 'https://dev.ad4m.dev', kind: 'write' });
  shut.forget();
  assert.equal(shut.get(), undefined);
});
