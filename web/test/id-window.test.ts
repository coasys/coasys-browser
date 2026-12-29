import assert from 'node:assert/strict';
import { mock, test } from 'node:test';
import { installDom } from '../../scripts/mini-dom.mjs';
import { byHand, desktopStep, identityOrigin, KEY_ACTS, KEYS, keyUrl, openTop, whenSeen } from '../src/me/id';
import { mePage } from '../src/me/page';
import { qrSvg } from '../src/me/qr';
import { deviceKeyAt, readMe } from '../src/node/meRead';

const SIGN = 'dev.coasys.id';
const flush = () => new Promise((done) => setTimeout(done, 0));

test('the identity page is the universe address, else the sign-in host, and only over https or this machine', () => {
  assert.equal(identityOrigin({ identityServices: 'https://id.example/me/extra' }, SIGN), 'https://id.example');
  assert.equal(identityOrigin(undefined, SIGN), 'https://dev.coasys.id');
  assert.equal(identityOrigin(null, 'https://dev.coasys.id'), 'https://dev.coasys.id');
  assert.equal(identityOrigin({ identityServices: '' }, SIGN), 'https://dev.coasys.id');
  assert.equal(identityOrigin({ identityServices: 'javascript:alert(1)' }, SIGN), 'https://dev.coasys.id');
  assert.equal(identityOrigin({ identityServices: 'http://evil.example/me' }, SIGN), 'https://dev.coasys.id');
  assert.equal(identityOrigin({ identityServices: 'http://127.0.0.1:4545/id' }, SIGN), 'http://127.0.0.1:4545');
  assert.equal(identityOrigin({ identityServices: 'http://localhost:4545/id' }, SIGN), 'http://localhost:4545');
  assert.equal(identityOrigin({ identityServices: 'data:text/html,hi' }, 'not a url'), undefined);
});

test('each act has its own address, and adding a bot is /me#bot', () => {
  const origin = 'https://id.example';
  assert.equal(keyUrl(origin, 'add-device'), 'https://id.example/d');
  assert.equal(keyUrl(origin, 'add-bot'), 'https://id.example/me#bot');
  assert.equal(keyUrl(origin, 'remove'), 'https://id.example/me');
  assert.equal(keyUrl(origin, 'replace'), 'https://id.example/restore#change');
  assert.equal(keyUrl(origin, 'phrase'), 'https://id.example/restore#list');
  assert.equal(KEYS['add-bot'].path, '/me#bot');
  assert.equal(KEY_ACTS.length, 5);
  for (const act of KEY_ACTS) assert.match(KEYS[act].sentence, /^Scan this with your phone to /);
  assert.equal(KEYS['add-device'].sentence, 'Scan this with your phone to add a device.');
  assert.equal(KEYS.remove.sentence, 'Scan this with your phone to remove a device.');
  assert.equal(KEYS.replace.sentence, 'Scan this with your phone to replace the master key.');
  assert.equal(KEYS.phrase.sentence, 'Scan this with your phone to check the recovery phrase.');
  assert.doesNotMatch(KEY_ACTS.map((act) => `${KEYS[act].label}\n${KEYS[act].sentence}`).join('\n'), /\b(abandon|zoo|legal|wine)\b/);
});

test('the desktop program gets a step, and a removal only with a key', () => {
  assert.deepEqual(desktopStep('add-device'), { kind: 'add-device' });
  assert.deepEqual(desktopStep('add-bot'), { kind: 'add-bot' });
  assert.deepEqual(desktopStep('replace'), { kind: 'rotate-master' });
  assert.deepEqual(desktopStep('phrase'), { kind: 'restore' });
  assert.equal(desktopStep('remove'), undefined);
  assert.deepEqual(desktopStep('remove', 'k1'), { kind: 'unlink', keyId: 'k1' });
});

test('a phone is what the browser says, not how wide the window is', () => {
  assert.equal(byHand({ mobile: true }), true);
  assert.equal(byHand({ mobile: false, userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)' }), false);
  assert.equal(byHand({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15' }), true);
  assert.equal(byHand({ userAgent: 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 Chrome/120.0.0.0' }), false);
  assert.equal(byHand({ platform: 'MacIntel', maxTouchPoints: 5 }), true);
  assert.equal(byHand({ coarsePointer: true, noHover: true }), true);
  assert.equal(byHand({ coarsePointer: true, noHover: false }), false);
});

test('a popup is the top window and carries no opener', () => {
  const child = { opener: { post: true }, close() {} };
  const seen: unknown[][] = [];
  const yes = openTop('https://dev.coasys.id/d', (...args) => (seen.push(args), child));
  assert.equal(yes, true);
  assert.deepEqual(seen, [['https://dev.coasys.id/d', '_blank', 'popup,noopener,noreferrer']]);
  assert.equal(child.opener, null);
});

test('a window that answers nothing because it has no opener is still open', () => {
  const probe = { opener: null, closed: false, close() { this.closed = true; } };
  let n = 0;
  const yes = openTop('https://dev.coasys.id/d', () => (n++ === 0 ? null : probe));
  assert.equal(yes, true);
  assert.equal(probe.closed, true);
  assert.equal(n, 2);
});

test('two empty answers mean the window was blocked', () => {
  const seen: unknown[][] = [];
  const yes = openTop('https://dev.coasys.id/me#bot', (...args) => (seen.push(args), null));
  assert.equal(yes, false);
  assert.equal(seen.length, 2);
  assert.deepEqual(seen[0], ['https://dev.coasys.id/me#bot', '_blank', 'popup,noopener,noreferrer']);
  assert.equal(String(seen[1][2]).includes('noopener'), false);
});

test('coming back to the page looks again, and a message is not a way in', () => {
  mock.timers.enable({ apis: ['setTimeout'] });
  const types: string[] = [];
  const target = new EventTarget();
  const add = target.addEventListener.bind(target);
  target.addEventListener = ((type: string, fn: EventListener) => { types.push(type); return add(type, fn); }) as typeof target.addEventListener;
  const doc = { visibilityState: 'visible' };
  const prior = (globalThis as { document?: unknown }).document;
  (globalThis as { document?: unknown }).document = doc;
  let n = 0;
  try {
    const stop = whenSeen(() => { n += 1; }, target);
    assert.deepEqual(types.slice().sort(), ['focus', 'pageshow', 'visibilitychange']);
    assert.equal(types.includes('message'), false);
    target.dispatchEvent(new Event('focus'));
    assert.equal(n, 0);
    mock.timers.tick(299);
    assert.equal(n, 0);
    mock.timers.tick(1);
    assert.equal(n, 1);
    doc.visibilityState = 'hidden';
    target.dispatchEvent(new Event('visibilitychange'));
    mock.timers.tick(300);
    assert.equal(n, 1);
    doc.visibilityState = 'visible';
    target.dispatchEvent(new Event('visibilitychange'));
    mock.timers.tick(300);
    assert.equal(n, 2);
    stop();
    target.dispatchEvent(new Event('pageshow'));
    mock.timers.tick(300);
    assert.equal(n, 2);
  } finally {
    (globalThis as { document?: unknown }).document = prior;
    mock.timers.reset();
  }
});

test('the code is a drawing of the address and not a phrase', async () => {
  const url = 'https://dev.coasys.id/d';
  const svg = qrSvg(url);
  assert.match(svg, /<svg/);
  assert.equal(svg.includes('abandon'), false);
  assert.equal(svg.includes('z6Mk'), false);
  const { default: encodeQR } = await import('qr');
  assert.equal(svg, encodeQR(url, 'svg', { ecc: 'medium', border: 4 }));
  const raw = encodeQR(url, 'raw', { ecc: 'medium', border: 4 });
  const height = raw.length;
  const width = raw[0]?.length ?? 0;
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    const i = (y * width + x) * 4;
    const v = raw[y][x] ? 0 : 255;
    data[i] = data[i + 1] = data[i + 2] = v;
    data[i + 3] = 255;
  }
  const { default: decodeQR } = await import('qr/decode.js');
  assert.equal(decodeQR({ width, height, data }), url);
});

const rpc = (answers: Record<string, unknown>) => ({
  async call(type: string) {
    const found = answers[type];
    if (found instanceof Error) throw found;
    return found;
  },
});

test('a listed device keeps its key off the page, in the same order as the lines', async () => {
  const secret = 'z6MkDeviceKeyNotForThePage';
  const known = await readMe(rpc({
    'identity.status': { did: 'did:scid:coasys:1:abc' },
    'user.currentSession': { scid: 'did:scid:coasys:1:abc', keyId: null },
    'identity.devices': [
      { keyId: secret, bot: false, addedSeq: 0, revokedSeq: null, unlinkedSeq: null, thisDevice: true },
      { keyId: 'gone', bot: false, addedSeq: 1, revokedSeq: 2, unlinkedSeq: null, thisDevice: false },
      { keyId: 'live', bot: true, addedSeq: 3, revokedSeq: null, unlinkedSeq: null, thisDevice: false },
    ],
    'identity.log': { events: [] },
    'agent.get': { did: 'did:key:z', perspective: { links: [] } },
  }));
  assert.equal(deviceKeyAt(0), secret);
  assert.equal(deviceKeyAt(1), 'live');
  assert.equal(deviceKeyAt(2), undefined);
  assert.equal(deviceKeyAt(-1), undefined);
  const blob = JSON.stringify(known);
  assert.equal(blob.includes(secret), false);
  assert.equal(blob.includes('gone'), false);
  assert.equal(blob.includes('live'), false);
});

const paint = (does?: Parameters<typeof mePage>[1]) => {
  installDom();
  const page = mePage(undefined, does);
  document.body.append(page.el);
  page.show({ id: 'did:scid:coasys:1:abc', name: 'Ada' });
  return page;
};

test('with an id, the five acts are buttons and not grey sentences', () => {
  const page = paint();
  const keys = [...page.el.querySelectorAll('[data-key]')].map((b) => `${b.getAttribute('data-key')}:${b.textContent}`);
  assert.deepEqual(keys, [
    'add-device:Add a device',
    'add-bot:Add a bot',
    'remove:Remove a device',
    'replace:Replace the master key',
    'phrase:Check the recovery phrase',
  ]);
  const text = page.el.textContent ?? '';
  assert.match(text, /On your phone/);
  assert.match(text, /The master key stays on your phone/);
  assert.equal(text.includes('Adding a device is on your phone.'), false);
  assert.equal(page.el.querySelector('iframe'), null);
  assert.doesNotMatch(text, /\b(abandon|zoo|legal|wine)\b/);
});

test('on a computer the page shows a code, one sentence, and the desktop app', async () => {
  const page = paint({
    save: async () => '',
    again() {},
    async key(act) {
      assert.equal(act, 'add-device');
      return { where: 'computer', url: 'https://dev.coasys.id/d' };
    },
  });
  page.el.querySelector<HTMLElement>('[data-key="add-device"]')!.click();
  await flush();
  const img = page.el.querySelector('[data-qr]');
  assert.equal(img?.getAttribute('data-qr'), 'https://dev.coasys.id/d');
  assert.match(img?.getAttribute('src') ?? '', /^data:image\/svg\+xml/);
  assert.equal((img?.getAttribute('src') ?? '').length > 80, true);
  const text = page.el.textContent ?? '';
  assert.match(text, /Scan this with your phone to add a device\./);
  assert.match(text, /or in the desktop app/);
  assert.equal(page.el.querySelector('iframe'), null);
  page.show({ id: 'did:scid:coasys:1:abc', log: [{ title: 'You created your ID' }] });
  assert.equal(page.el.querySelector('[data-qr]')?.getAttribute('data-qr'), 'https://dev.coasys.id/d');
});

test('on a phone the page opens, and a blocked window leaves the address', async () => {
  const seen: unknown[][] = [];
  let block = false;
  (globalThis as { window?: unknown }).window = {
    open: (...args: unknown[]) => {
      seen.push(args);
      if (block) return null;
      return { opener: { any: true }, close() {} };
    },
  };
  const page = paint({
    save: async () => '',
    again() {},
    async key(act) {
      const url = act === 'replace' ? 'https://dev.coasys.id/restore#change' : 'https://dev.coasys.id/me#bot';
      return { where: 'phone', url };
    },
  });
  page.el.querySelector<HTMLElement>('[data-key="replace"]')!.click();
  await flush();
  assert.equal(seen[0]?.[0], 'https://dev.coasys.id/restore#change');
  assert.equal(String(seen[0]?.[2]).includes('noopener'), true);
  assert.equal(page.el.querySelector('a'), null);
  assert.equal(page.el.querySelector('iframe'), null);
  block = true;
  seen.length = 0;
  page.el.querySelector<HTMLElement>('[data-key="add-bot"]')!.click();
  await flush();
  const link = page.el.querySelector('a');
  assert.equal(link?.getAttribute('href'), 'https://dev.coasys.id/me#bot');
  assert.equal(link?.getAttribute('target'), '_blank');
  assert.match(link?.getAttribute('rel') ?? '', /noopener/);
  assert.equal(link?.textContent, 'https://dev.coasys.id/me#bot');
  assert.equal(page.el.querySelector('iframe'), null);
  const phrase = 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon';
  page.el.dispatchEvent({ type: 'message', detail: phrase });
  assert.equal((page.el.textContent ?? '').includes('abandon'), false);
});

test('in the program the page does not open a window and does not show a code', async () => {
  let opens = 0;
  (globalThis as { window?: unknown }).window = { open: () => { opens += 1; return null; } };
  const asked: unknown[] = [];
  const page = paint({
    save: async () => '',
    again() {},
    async key(act, index) {
      asked.push([act, index]);
      if (act === 'remove' && index === undefined) return { where: 'choose', url: 'https://dev.coasys.id/me', names: ['This host', 'a device'] };
      return { where: 'program', url: 'https://dev.coasys.id/d' };
    },
  });
  page.el.querySelector<HTMLElement>('[data-key="add-device"]')!.click();
  await flush();
  assert.deepEqual(asked, [['add-device', undefined]]);
  assert.equal(opens, 0);
  assert.equal(page.el.querySelector('[data-qr]'), null);
  assert.equal(page.el.querySelector('iframe'), null);
  page.el.querySelector<HTMLElement>('[data-key="remove"]')!.click();
  await flush();
  const picks = [...page.el.querySelectorAll('[data-pick]')].map((b) => b.textContent);
  assert.deepEqual(picks, ['This host', 'a device']);
  assert.equal((page.el.textContent ?? '').includes('z6Mk'), false);
  page.el.querySelector<HTMLElement>('[data-pick="1"]')!.click();
  await flush();
  assert.deepEqual(asked[2], ['remove', 1]);
  assert.equal(opens, 0);
});
