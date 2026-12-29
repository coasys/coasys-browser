/**
 * Presses through the second mock-up as a person does, with a mouse, with keys and with a finger: node scripts/walk-me2.mjs <address or file://…/index.html> [part]
 * Fails on an error of the page, on a request to anywhere else, and where things that are drawn lie on each other.
 */
import { chromium, counter } from './lib.mjs';
const at = process.argv[2];
const { ok: said, end } = counter();
const ok = (yes, what, seen) => said(what, Boolean(yes), seen);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
async function open(tag, viewport, touch, query, f) {
  const context = await browser.newContext({ viewport, hasTouch: touch });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const [wrong, away] = [[], []];
  page.on('pageerror', (e) => wrong.push(String(e.stack).slice(0, 300)));
  page.on('request', (r) => { if (!/^(data|blob|file):/.test(r.url()) && !r.url().startsWith(new URL(at).origin)) away.push(r.url()); });
  try {
    await page.goto(`${at}?mock=me&${query}`);
    await page.waitForFunction(() => window.mock && window.browser?.plane.settled(), null, { timeout: 15000 });
    const t = {
      page, rest: (ms = 1100) => page.waitForTimeout(ms),
      s: () => page.evaluate(() => window.mock.state),
      into: async (id) => { await page.evaluate((x) => window.mock.go(x ? ['home', `${x}|`] : ['home']), id); await page.waitForTimeout(1300); },
      ok: (yes, what, seen) => ok(yes, `${tag}: ${what}`, seen),
      /** Boxes that touch, among rings, names, buttons and rows. */
      free: async (what) => {
        const c = await page.evaluate(() => {
          const lift = window.mock.state.lift;
          const mine = document.querySelector('.sh-slab')?.getBoundingClientRect().top + 60;
          const seen = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && s.visibility !== 'hidden' && e.checkVisibility({ opacityProperty: true }) && Number(s.opacity) > 0.05 && r.bottom > 60 && r.top < innerHeight && !(lift && !e.matches('[class*=sh-], [class*=sh-] *') && r.bottom > mine); };
          const over = document.querySelector('.sh-over');
          const all = [...document.querySelectorAll('.sh-me > .ring, .sh-dev > .ring, .sh-me .words > *, .sh-dev .words > *, .sh-place > .orb, .sh-place b, .sh-head, .sh-new, .sh-this, .sh-strip > span, .socket, .sh-hid, .sh-tip, .sh-ask input, .sh-ask button, .sh-call, .onland:not(.sh-place) > .under-it > b, .onland:not(.sh-place) > .orb, .land-words button, .land-words .side, .bar button, .tools, .zoomer, .map-legend, .map-tilt button, .horizon b, .sift button')].filter(seen).filter((e) => !over && !window.mock.state.open);
          const range = document.createRange();
          const box = (e) => { if (e.matches('.ring, .orb, button, .sh-ask, .sh-call, .tools, .zoomer, .map-legend')) return e.getBoundingClientRect(); if (e.scrollWidth > e.clientWidth + 1) return e.getBoundingClientRect(); range.selectNodeContents(e); return range.getBoundingClientRect(); };
          const boxes = all.map((e) => [e.getAttribute('aria-label') ?? e.textContent.slice(0, 40), box(e), e]);
          return boxes.flatMap(([a, r, e], i) => boxes.slice(i + 1).filter(([, o, f]) => !e.contains(f) && !f.contains(e) && Math.min(r.right - o.left, o.right - r.left, r.bottom - o.top, o.bottom - r.top) > 3 && !(e.matches('.sh-me *, .sh-dev *') && f.matches('.sh-me *, .sh-dev *') && e.matches('.ring') && f.matches('.ring'))).map(([b]) => `${a} / ${b}`));
        });
        ok(!c.length, `${tag}: ${what}: nothing lies on another`, c.slice(0, 5).join(' · '));
      },
    };
    await f(t);
  } catch (e) { ok(false, `${tag}: the walk broke off`, String(e).slice(0, 500)); }
  ok(!wrong.length, `${tag}: no error`, wrong[0]);
  ok(!away.length, `${tag}: nothing is asked of anybody`, away.slice(0, 3).join(' '));
  await context.close();
}
const big = { width: 1440, height: 900 }, mid = { width: 1280, height: 720 }, small = { width: 390, height: 844 };
const mouse = (tag, view) => open(tag, view, false, '', async ({ page, rest, s, into, ok, free }) => {
  await free('home');
  await page.locator('[data-path$="garden|"] > .orb').click({ force: true });
  await rest(500);
  await page.locator('[data-path$="garden|"] > .orb').click({ force: true });
  await rest(1400);
  ok((await s()).base === 'out' && (await s()).small, 'two presses lead into a shared place, and I am small');
  ok(!(await page.locator('.sh-slab').isVisible()) && (await page.locator('.sh-hill').isVisible()), 'the land is gone but for the hill');
  ok(await page.evaluate(() => { const r = document.querySelector('.sh-me > .ring').getBoundingClientRect(); return r.right > innerWidth - 80 && r.bottom < innerHeight && r.top > innerHeight - 110; }), 'I stand at the lower right');
  ok(!(await page.locator('.bar [data-me], .bar [data-node]').filter({ visible: true }).count()), 'the round sign and the gear are gone');
  await free('shared place');
  const c = [view.width - 92, view.height - 40];
  await page.mouse.move(700, 400);
  await page.mouse.move(...c, { steps: 6 });
  await rest(1500);
  ok((await s()).lift === '', 'a pointer that rests there brings nothing up');
  ok(await page.locator('.sh-tip').isVisible(), 'but it says who I am and where');
  await free('hover');
  await page.mouse.down(); await page.mouse.up();
  await rest(900);
  ok((await s()).lift === 'half', 'a press brings my side');
  await free('my side');
  await page.mouse.down(); await page.mouse.up();
  await rest(900);
  ok((await s()).lift === '', 'a press at the same spot lets it sink');
  await page.mouse.down(); await page.mouse.up();
  await rest(900);
  await page.mouse.click(view.width / 2 - 250, 130);
  await rest(900);
  ok((await s()).lift === '' && !(await page.evaluate(() => window.browser.plane.chosen)), 'a press on the place above lets it sink, and chooses nothing there', await page.evaluate(() => window.browser.plane.chosen));
  await page.keyboard.press('/');
  await page.keyboard.type('Who has');
  await page.mouse.click(...c);
  await rest(900);
  const [box, line] = await page.evaluate(() => [document.querySelector('.sh-ask').getBoundingClientRect().bottom, document.querySelector('.sh-me > .ring').getBoundingClientRect().top]);
  ok(box < line && (await page.locator('.sh-ask input').inputValue()) === 'Who has', 'what one writes stays, and stands above my land', `${box} ${line}`);
  await free('writing, my side up');
  await page.keyboard.press('Escape');
  await rest(900);
  ok((await s()).lift === '' && (await s()).base === 'out', 'Esc lets it sink, and I stay in the place');
  await page.keyboard.press('m'); await rest(900);
  ok((await s()).lift === 'half', 'M brings it too');
  await page.locator('.sh-head.title').click();
  await rest(900);
  ok((await s()).lift === 'full', 'my private places come to the front');
  await free('my private places');
  await page.keyboard.press('Escape');
  await rest(900);
  await page.locator('.sh-me > .ring').click();
  await rest();
  ok((await s()).open === 'me', 'I am opened');
  await page.getByRole('button', { name: 'Show all 11 entries' }).click();
  ok(await page.getByText('You created your ID').isVisible(), 'the whole key log');
  await page.locator('.srow', { hasText: 'Only on paper' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Replace master key' }).click();
  ok(await page.locator('.sh-phone').getByText('Enter it only on your own phone').isVisible(), 'the master key goes on on the phone');
  await page.keyboard.press('Escape');
  await page.locator('.srow', { hasText: 'Save my key log' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Save the file' }).click();
  await page.getByRole('button', { name: 'Your saved file' }).click();
  ok(await page.getByText('This file is good.').isVisible(), 'a file is checked');
  await page.getByRole('button', { name: 'Done' }).click();
  await page.locator('.sh-app').click();
  ok((await s()).open === 'app', 'this app is behind me');
  await page.locator('.sh-level').getByRole('button', { name: 'Light', exact: true }).click();
  ok(await page.evaluate(() => localStorage.getItem('look')) === 'glow-light', 'the look changes');
  await page.keyboard.press('Escape'); await rest(200); await page.keyboard.press('Escape'); await rest(900);
  ok((await s()).lift === 'half' && !(await s()).open, 'Esc goes back step by step');
  await page.locator('.sh-this').click(); await rest(700);
  ok((await s()).open === 'app', 'this app is on my land too');
  await page.keyboard.press('Escape'); await rest(700);
  await page.locator('.sh-dev[data-n=host] > .ring').click();
  await rest(900);
  ok((await s()).open === 'host', 'my device is opened');
  await page.keyboard.press('Escape'); await rest(900);
  await page.locator('.sh-head.title').click(); await rest(900);
  await page.locator('.sh-strip').click({ position: { x: 90, y: 40 } });
  await rest();
  ok((await s()).lift === '' && (await page.evaluate(() => window.browser.plane.current)) === 'garden|', 'the strip leads back to where I was');
  await page.evaluate(() => window.mock.choose('garden|g3')); await rest(900);
  ok(await page.evaluate(() => document.querySelector('.sh-dev[data-n=host] > .ring').getBoundingClientRect().right <= document.querySelector('.dock').getBoundingClientRect().left), 'the panel of a chosen thing does not cover me: I go to its left');
  ok(await page.evaluate(() => { const box = (q) => document.querySelector(q).getBoundingClientRect(); return box('.sh-ask').right <= box('.sh-corner').left + 6; }), 'and the line one writes in is clear of me');
  await page.keyboard.press('Escape'); await rest(900);
  ok((await s()).base === 'out' && await page.evaluate(() => innerWidth - document.querySelector('.sh-corner').getBoundingClientRect().right < 2), 'the panel gone I am in the corner again');
  await page.mouse.click(...c);
  await rest(900);
  await page.locator('.sh-place[data-id=recipes] > .orb').click();
  await rest(1500);
  ok((await s()).base === 'mine' && (await s()).lift === '', 'from my side straight into a private place');
  await free('private place');
  await page.keyboard.press('Escape');
  await rest(1500);
  ok((await s()).base === 'home' && !(await s()).small, 'and home');
  await free('home again');
  // Turned round on the way: it ends where one is.
  await page.evaluate(() => { void window.browser.plane.go(['home', 'garden|']); setTimeout(() => void window.browser.plane.go(['home']), 300); });
  await rest(2200);
  ok((await s()).base === (await page.evaluate(() => (window.browser.plane.current === 'home' ? 'home' : 'out'))) && !(await s()).sail, 'turned round on the way it is whole', JSON.stringify(await s()));
  await into('garden');
  await page.evaluate(() => { window.mock.setLift('half'); setTimeout(() => window.mock.setLift(''), 200); });
  await rest(1200);
  ok(!(await s()).sail && (await s()).lift === '' && !(await page.locator('.sh-slab').isVisible()), 'pressed twice in a hurry it is down again', JSON.stringify(await s()));
});
const finger = () => open('phone', small, true, '', async ({ page, rest, s, into, ok, free }) => {
  const cdp = await page.context().newCDPSession(page);
  const pull = async (x, y0, y1) => { const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await send('touchStart', y0); for (let i = 1; i <= 8; i++) { await send('touchMove', y0 + ((y1 - y0) * i) / 8); await rest(16); } await send('touchEnd'); await rest(900); };
  await free('home');
  await into('garden');
  await free('shared place');
  await page.touchscreen.tap(338, 800);
  await rest(900);
  ok((await s()).lift === 'half', 'a press on me brings my side');
  await free('my side');
  await page.touchscreen.tap(195, 200);
  await rest(900);
  ok((await s()).lift === '', 'a press on the place above lets it sink');
  await pull(200, 815, 640);
  ok((await s()).lift === 'half', 'a pull from the lower edge brings it', (await s()).lift);
  await pull(195, 640, 400);
  ok((await s()).lift === 'full', 'a second pull brings my places', (await s()).lift);
  await free('my private places');
  await pull(195, 300, 560);
  ok((await s()).lift === 'half', 'down again by one', (await s()).lift);
  await page.locator('.sh-me > .ring').tap();
  await rest();
  ok((await s()).open === 'me', 'I am opened');
  ok(await page.evaluate(() => { const e = document.querySelector('.sh-level .me-cols'); return e.scrollWidth <= e.clientWidth + 1; }), 'nothing is wider than the phone');
  await page.locator('.sh-out .pill').tap();
  await rest();
  await page.touchscreen.tap(338, 800);
  await rest();
  ok((await s()).lift === '' && (await s()).base === 'out', 'back in the place');
  await page.locator('.sh-ask input').tap();
  await rest(500);
  ok(await page.evaluate(() => document.querySelector('.sh-me > .ring').getBoundingClientRect().top >= innerHeight && document.querySelector('.sh-ask .send').getBoundingClientRect().width > 0), 'whoever writes has all of the lower edge');
  await page.keyboard.press('Escape');
  await rest(500);
  ok(await page.evaluate(() => document.querySelector('.sh-me > .ring').getBoundingClientRect().bottom < innerHeight), 'and then I am there again');
  await into('');
  ok(!(await s()).small, 'home');
});
const sharing = () => open('sharing', big, false, 'call', async ({ page, rest, s, into, ok, free }) => {
  await into('garden');
  await page.locator('.sh-call [data-share]').click();
  await page.mouse.move(big.width - 92, big.height - 40);
  await rest(400);
  ok((await page.locator('.sh-tip').textContent()) === 'My side', 'while I share my screen a pointer there does not say my device');
  await page.mouse.click(big.width - 92, big.height - 40);
  await rest(900);
  const names = () => page.locator('.sh-place b').filter({ visible: true }).count();
  ok(!(await names()) && await page.getByText('4 places. You share your screen').isVisible(), 'my places are a number');
  await free('sharing, my side up');
  await page.getByRole('button', { name: 'Show them' }).click();
  await rest(300);
  ok(await names() === 4, 'till I say so');
  await page.keyboard.press('Escape'); await rest(900); await page.keyboard.press('m'); await rest(900);
  ok(!(await names()), 'and only for that once');
});
const call = (tag, view, touch) => open(tag, view, touch, 'call', async ({ page, s, into, ok, free }) => {
  await into('garden');
  ok(await page.evaluate(() => document.documentElement.hasAttribute('data-strip')), 'what stands under the bar makes room for the call');
  await free('in a call');
  for (const l of ['half', 'full']) {
    await page.evaluate((x) => window.mock.setLift(x), l);
    await page.waitForTimeout(1100);
    ok(await page.evaluate(() => { const b = document.querySelector('.sh-call .end').getBoundingClientRect(); return Boolean(document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2)?.closest('.end')); }), `${l}: one can leave the call`);
    await free(l);
  }
});
const forty = (tag, view, touch) => open(tag, view, touch, 'many=32', async ({ page, rest, s, into, ok, free }) => {
  const inWay = await page.evaluate(() => { const box = (e) => e.getBoundingClientRect(); const mine = [...document.querySelectorAll('.sh-me .ring, .sh-dev:not([data-off]) .ring, .sh-me .words, .sh-dev:not([data-off]) .words > *')].map(box); return [...document.querySelectorAll('.onland:not(.sh-place) > .orb, .onland:not(.sh-place) > .under-it > *')].filter((e) => { const r = box(e); return mine.some((m) => m.width && Math.min(r.right - m.left, m.right - r.left, r.bottom - m.top, m.bottom - r.top) > 2); }).map((e) => e.textContent.slice(0, 30)); });
  ok(!inWay.length, 'forty places keep away from me and my device', inWay.join());
  await page.mouse.move(200, 400);
  await page.mouse.wheel(0, -3000);
  await rest(900);
  const st = await s();
  if (view.width < 700) { ok(st.small, 'with the line out of the window I am in the corner'); await page.touchscreen.tap(338, 800); await rest(1500); ok(!(await s()).small, 'and a press leads back to it'); }
  await into('garden');
  await page.evaluate(() => window.mock.setLift('half')); await rest(900); await free('my side');
  await page.evaluate(() => window.mock.setLift('full')); await rest(900); await free('my private places');
});
// All of it, or one part by its name, so that the parts can run beside each other.
const parts = { desk: () => mouse('desk', big), low: () => mouse('low', mid), phone: finger, sharing, call: () => Promise.all([call('call', big, false), call('call phone', small, true)]), forty: () => Promise.all([forty('forty', big, false), forty('forty phone', small, true)]) };
const only = process.argv[3];
if (only && !parts[only]) throw new Error(`there is no part ${only}`);
for (const [name, f] of Object.entries(parts)) if (!only || name === only) await f();
await browser.close();
end();
