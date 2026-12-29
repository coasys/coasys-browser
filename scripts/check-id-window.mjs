/**
 * Master-key acts in Me open the identity page at the top, never in a frame. A computer shows a code for the phone.
 * A blocked window leaves the address. The desktop program opens its own identity window, when that program is here.
 * No host. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-id-window.mjs [folder for pictures]
 */
import { createRequire } from 'node:module';
import { existsSync } from 'node:fs';
import { counter, launch, person } from './lib.mjs';

const { devices } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();

const sample = {
  name: 'Ada',
  id: 'did:scid:coasys:1:abc',
  devices: [{ name: 'This host', kind: 'host' }, { name: 'a device', kind: 'device' }],
  log: [{ title: 'You created your ID', kind: 'start' }, { title: 'You replaced your master key', detail: 'with your recovery phrase', kind: 'words' }],
};

/** The identity page is this answer, so nothing is asked of dev.coasys.id. */
const answer = async (context) => {
  await context.route('https://dev.coasys.id/**', (route) => route.fulfill({
    status: 200, contentType: 'text/html', body: '<!doctype html><title>identity</title><p>identity page</p>',
  }));
};

const show = (page) => page.evaluate((known) => window.browser.me.show(known), sample);
const textOf = (page) => page.evaluate(() => {
  const d = document.querySelector('dialog.me-page');
  return { text: d?.textContent ?? '', html: d?.innerHTML ?? '', frames: d?.querySelectorAll('iframe').length ?? 0 };
});

try {
  const desk = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await answer(desk);
  const opened = [];
  desk.on('page', (p) => opened.push(p));
  const computer = await person(desk, { query: 'me=page&machine=1', shut: true });
  const pagesAtRest = opened.length;
  const { page } = computer;
  await show(page);
  await page.locator('dialog.me-page [data-key="add-device"]').click();
  await page.waitForTimeout(200);
  const shown = await textOf(page);
  const qr = await page.evaluate(() => {
    const img = document.querySelector('dialog.me-page [data-qr]');
    return { url: img?.getAttribute('data-qr') ?? '', alt: img?.getAttribute('alt') ?? '', src: (img?.getAttribute('src') ?? '').slice(0, 24) };
  });
  ok('on a computer, adding a device is a code and one sentence, and no window', qr.url === 'https://dev.coasys.id/d' && qr.src.startsWith('data:image/svg+xml') && shown.text.includes('Scan this with your phone to add a device.') && shown.text.includes('or in the desktop app') && shown.frames === 0 && opened.length === pagesAtRest, { qr, frames: shown.frames, opened: opened.length - pagesAtRest });
  ok('the code says nothing of a key or a phrase', !/z6Mk|abandon|zoo|legal|wine/.test(`${qr.alt}\n${shown.text}`) && !/z6Mk/.test(shown.html), qr.alt);

  const decodeQR = (await import(createRequire(new URL('../web/package.json', import.meta.url)).resolve('qr/decode.js'))).default;
  const read = async () => {
    const png = await page.locator('dialog.me-page [data-qr]').screenshot();
    const data = await page.evaluate(async (b) => {
      const i = new Image();
      i.src = `data:image/png;base64,${b}`;
      await i.decode();
      const c = document.createElement('canvas');
      c.width = i.naturalWidth;
      c.height = i.naturalHeight;
      const x = c.getContext('2d');
      x.drawImage(i, 0, 0);
      return { width: c.width, height: c.height, data: [...x.getImageData(0, 0, c.width, c.height).data] };
    }, png.toString('base64'));
    return decodeQR({ width: data.width, height: data.height, data: Uint8ClampedArray.from(data.data) });
  };
  let coded = '';
  try { coded = await read(); } catch (e) { coded = String(e); }
  ok('the code is the identity page for adding a device', coded === 'https://dev.coasys.id/d', coded);
  if (shots) await page.screenshot({ path: `${shots}/id-computer-dark-1440.png` });
  await page.evaluate(() => window.browser.look.choose('glow-light'));
  if (shots) await page.screenshot({ path: `${shots}/id-computer-light-1440.png` });

  await page.evaluate(() => window.postMessage({ phrase: 'abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon abandon' }, '*'));
  await page.waitForTimeout(150);
  ok('a message from another window is not taken up', !(await textOf(page)).text.includes('abandon'));

  const narrow = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark' });
  await answer(narrow);
  const phoneSized = await person(narrow, { query: 'me=page&machine=1', shut: true });
  await show(phoneSized.page);
  await phoneSized.page.locator('[data-key="add-bot"]').click();
  const narrowQr = await phoneSized.page.evaluate(() => document.querySelector('dialog.me-page [data-qr]')?.getAttribute('data-qr') ?? '');
  ok('a narrow window on a computer is still a code, not a phone', narrowQr === 'https://dev.coasys.id/me#bot', narrowQr);
  if (shots) await phoneSized.page.screenshot({ path: `${shots}/id-computer-dark-390.png` });
  await phoneSized.page.evaluate(() => window.browser.look.choose('glow-light'));
  if (shots) await phoneSized.page.screenshot({ path: `${shots}/id-computer-light-390.png` });

  const hand = devices['iPhone 13'];
  const blocked = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark', userAgent: hand.userAgent, isMobile: true, hasTouch: true });
  await answer(blocked);
  await blocked.addInitScript(() => { window.open = () => null; });
  const held = await person(blocked, { query: 'me=page&machine=1', shut: true });
  await show(held.page);
  await held.page.locator('[data-key="add-bot"]').click();
  await held.page.waitForTimeout(150);
  const link = await held.page.evaluate(() => {
    const a = document.querySelector('dialog.me-page a');
    return { href: a?.getAttribute('href') ?? '', target: a?.getAttribute('target') ?? '', rel: a?.getAttribute('rel') ?? '', text: a?.textContent ?? '', frames: document.querySelectorAll('dialog.me-page iframe').length };
  });
  ok('a blocked window leaves a plain link, and still no frame', link.href === 'https://dev.coasys.id/me#bot' && link.target === '_blank' && link.rel.includes('noopener') && link.text === link.href && link.frames === 0, link);
  if (shots) await held.page.screenshot({ path: `${shots}/id-blocked-dark-1440.png` });

  const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'dark', userAgent: hand.userAgent, isMobile: true, hasTouch: true });
  await answer(mobile);
  const popped = [];
  mobile.on('page', (p) => popped.push(p));
  const touch = await person(mobile, { query: 'me=page&machine=1', shut: true });
  await show(touch.page);
  await touch.page.locator('[data-key="replace"]').click();
  await touch.page.waitForTimeout(400);
  const popup = popped.find((p) => !p.isClosed() && /dev\.coasys\.id/.test(p.url()));
  const where = popup ? await popup.evaluate(() => ({ href: location.href, opener: window.opener, top: window.top === window, referrer: document.referrer })).catch(() => null) : null;
  ok('on a phone the identity page opens at the top, in one window, with no opener and no referrer', where?.href === 'https://dev.coasys.id/restore#change' && where.opener === null && where.top === true && where.referrer === '' && popped.length === 2, { where, urls: popped.map((p) => p.url()) });
  if (shots) await touch.page.screenshot({ path: `${shots}/id-phone-dark-390.png` });
  ok('nothing went wrong on these pages', computer.errors.length + phoneSized.errors.length + held.errors.length + touch.errors.length === 0, [...computer.errors, ...phoneSized.errors, ...held.errors, ...touch.errors]);

  const program = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'dark' });
  await answer(program);
  await program.addInitScript(() => {
    const state = {
      phase: 'running', words: '', lines: [], first: false,
      facts: { browser: 'test', executor: 'test', commit: 'abc', universe: 'development', folder: '/tmp', key: '' },
      person: { did: 'did:scid:coasys:1:abc', holdsMaster: { index: 0 }, blocked: null, pending: null, masterWaiting: false, unsent: false, encMismatch: false, anotherCopy: false, devices: [{ keyId: 'z6MkLaptopKey', name: 'Laptop' }, { keyId: 'z6MkOldKey', name: 'Old phone' }], requests: [] },
    };
    window.__steps = [];
    window.coasysHost = {
      state: async () => state,
      onState() {},
      lines: async () => [],
      load: async () => ({}),
      start: async () => {},
      stop: async () => {},
      restart: async () => {},
      openFolder: async () => '',
      person: async () => {},
      step: async (step) => { window.__steps.push(step); return { ok: 'done' }; },
      file: async () => '',
      saveLogs: async () => ({ ok: null }),
      saveCopy: async () => ({ ok: null }),
      bringCopy: async () => ({ ok: null }),
      holding: async () => {},
    };
  });
  const app = await person(program, { query: 'me=page&machine=1', shut: true });
  await app.page.evaluate((known) => window.browser.me.show({ ...known, id: 'did:scid:coasys:1:abc' }), sample);
  for (const key of ['add-device', 'add-bot', 'replace']) {
    await app.page.locator(`[data-key="${key}"]`).click();
    await app.page.waitForTimeout(80);
  }
  const steps = await app.page.evaluate(() => window.__steps);
  ok('the desktop program opens its identity window on those three steps', JSON.stringify(steps) === JSON.stringify([{ kind: 'scan-device' }, { kind: 'add-bot' }, { kind: 'rotate-master' }]), steps);
  await app.page.locator('[data-key="phrase"]').click();
  await app.page.waitForTimeout(80);
  const phrase = await app.page.evaluate(() => ({ steps: window.__steps.length, url: document.querySelector('dialog.me-page [data-qr]')?.getAttribute('data-qr') ?? '', text: document.querySelector('dialog.me-page')?.textContent ?? '' }));
  ok('the program has no step for checking the phrase: the code for the phone', phrase.steps === 3 && phrase.url === 'https://dev.coasys.id/restore#list' && !phrase.text.includes('or in the desktop app'), { steps: phrase.steps, url: phrase.url });
  await app.page.locator('[data-key="remove"]').click();
  await app.page.waitForTimeout(80);
  const picks = await app.page.evaluate(() => ({ names: [...document.querySelectorAll('dialog.me-page [data-pick]')].map((b) => b.textContent), steps: window.__steps.length, html: document.querySelector('dialog.me-page')?.innerHTML ?? '' }));
  ok('removing a device asks which, by name, with no key on the page', JSON.stringify(picks.names) === '["Laptop","Old phone"]' && picks.steps === 3 && !/z6Mk/.test(picks.html), picks.names);
  if (shots) await app.page.screenshot({ path: `${shots}/id-program-dark-1440.png` });
  await app.page.locator('dialog.me-page [data-pick="1"]').click();
  await app.page.waitForTimeout(80);
  const last = await app.page.evaluate(() => window.__steps.at(-1));
  ok('the picked device is the one that is removed', JSON.stringify(last) === JSON.stringify({ kind: 'unlink', keyId: 'z6MkOldKey' }), last);
  ok('the program page itself stayed quiet', app.errors.length === 0, app.errors);

  const electron = new URL('../desktop/node_modules/electron/dist/electron', import.meta.url).pathname;
  if (!existsSync(electron)) console.log('skip  the desktop program\'s own window: electron is not installed');
  else console.log('skip  the desktop program\'s own window: this check drives the page, and the program is a separate harness');
} finally {
  await browser.close();
}
end();
