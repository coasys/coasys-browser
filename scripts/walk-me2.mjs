/**
 * Presses through the second mock-up as a person does, with a mouse, with keys and with a finger: node scripts/walk-me2.mjs <address or file://…/index.html>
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
          const seen = (e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 1 && s.visibility !== 'hidden' && e.checkVisibility({ opacityProperty: true }) && r.bottom > 60 && r.top < innerHeight && !(lift && !e.matches('[class*=sh-], [class*=sh-] *') && r.bottom > mine); };
          const over = document.querySelector('.sh-over');
          const all = [...document.querySelectorAll('.sh-me > .ring, .sh-dev > .ring, .sh-me .words > *, .sh-dev .words > *, .sh-place > .orb, .sh-place b, .sh-head, .sh-new, .sh-this, .sh-strip > span, .sh-label, .sh-ask, .sh-call, .onland:not(.sh-place) > .under-it > b, .onland:not(.sh-place) > .orb, .land-words button, .land-words .side, .bar button, .tools, .zoomer, .map-legend, .map-tilt button, .horizon b, .sift button')].filter(seen).filter((e) => !over && !window.mock.state.open);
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
  ok(!(await page.locator('.sh-slab').isVisible()), 'the land is gone');
  await free('shared place');
  const c = [view.width - 60, 30];
  await page.mouse.move(700, 400);
  await page.mouse.move(...c, { steps: 6 });
  await rest(120);
  await page.mouse.move(700, 300, { steps: 6 });
  await rest(700);
  ok((await s()).lift === '', 'passing the upper right brings nothing');
  await page.mouse.move(...c, { steps: 4 });
  await rest(900);
  ok((await s()).lift === 'glance', 'resting there brings the glance');
  await free('glance');
  // Slowly down, longer than what is allowed beside it.
  for (let i = 1; i <= 24; i++) { await page.mouse.move(c[0] - i * 20, 30 + (i * (view.height * 0.8 - 30)) / 24); await rest(50); }
  ok((await s()).lift === 'glance', 'on the way down to it it stays');
  const [ask, land] = await page.evaluate(() => { const r = document.querySelector('.sh-ask').getBoundingClientRect(); const e = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return [Boolean(e?.closest('.sh-ask')), document.querySelector('.sh-slab').getBoundingClientRect().top]; });
  ok(ask, 'the line one writes in is on top of the land', land);
  await page.mouse.move(640, 250, { steps: 3 });
  await rest(1300);
  ok((await s()).lift === '', 'away from it it goes');
  await page.keyboard.press('/');
  await page.keyboard.type('Who has');
  await page.mouse.move(...c, { steps: 4 });
  await rest(900);
  ok((await s()).lift === '', 'whoever writes is not disturbed');
  ok(await page.locator('.sh-ask input').inputValue() === 'Who has', 'what is written stays');
  await page.keyboard.press('Escape');
  await page.mouse.move(640, 300);
  await page.keyboard.press('m');
  await rest(700);
  ok((await s()).lift === 'glance', 'M brings the glance');
  await page.keyboard.press('/');
  await rest(700);
  ok((await s()).lift === '' || !(await page.evaluate(() => document.activeElement?.matches('.sh-ask input'))), 'beginning to write sends it away');
  await page.keyboard.press('Escape'); await page.keyboard.press('Escape');
  await rest(600);
  await page.mouse.click(...c);
  await rest();
  ok((await s()).lift === 'full', 'a press opens my side');
  await free('my side');
  await page.locator('.sh-head.title').click();
  await rest();
  ok((await s()).focus, 'my private places come to the front');
  await free('my private places');
  await page.keyboard.press('Escape');
  await rest();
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
  ok((await s()).lift === 'full' && !(await s()).open, 'Esc goes back step by step');
  await page.locator('.sh-dev[data-n=host] > .ring').click();
  await rest(900);
  ok((await s()).open === 'host', 'my device is opened');
  await page.keyboard.press('Escape'); await rest(900);
  await page.locator('.sh-strip').click();
  await rest();
  ok((await s()).lift === '' && (await page.evaluate(() => window.browser.plane.current)) === 'garden|', 'the strip leads back to where I was');
  await page.mouse.click(...c);
  await rest();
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
});
const finger = () => open('phone', small, true, '', async ({ page, rest, s, into, ok, free }) => {
  const cdp = await page.context().newCDPSession(page);
  const pull = async (x, y0, y1) => { const send = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] }); await send('touchStart', y0); for (let i = 1; i <= 8; i++) { await send('touchMove', y0 + ((y1 - y0) * i) / 8); await rest(16); } await send('touchEnd'); await rest(900); };
  await free('home');
  await into('garden');
  await free('shared place');
  await page.touchscreen.tap(363, 26);
  await rest(700);
  ok((await s()).lift === 'glance', 'a press brings the glance');
  await free('glance');
  await page.touchscreen.tap(195, 250);
  await rest(700);
  ok((await s()).lift === '', 'a press beside it sends it away');
  await pull(300, 815, 640);
  ok((await s()).lift === 'glance', 'a pull from the lower edge brings it', (await s()).lift);
  await pull(195, 640, 400);
  ok((await s()).lift === 'full', 'a second pull brings all of it', (await s()).lift);
  await free('my side');
  await page.locator('.sh-head.title').tap();
  await rest();
  await free('my private places');
  await page.keyboard.press('Escape');
  await rest();
  await page.locator('.sh-me > .ring').tap();
  await rest();
  ok((await s()).open === 'me', 'I am opened');
  ok(await page.evaluate(() => { const e = document.querySelector('.sh-level .me-cols'); return e.scrollWidth <= e.clientWidth + 1; }), 'nothing is wider than the phone');
  await page.locator('.sh-out .pill').tap();
  await rest();
  await page.locator('.sh-strip').tap();
  await rest();
  ok((await s()).lift === '' && (await s()).base === 'out', 'back in the place');
  await into('');
  ok(!(await s()).small, 'home');
});
const call = (tag, view, touch) => open(tag, view, touch, 'call', async ({ page, s, into, ok, free }) => {
  await into('garden');
  ok(await page.evaluate(() => document.documentElement.hasAttribute('data-strip')), 'what stands under the bar makes room for the call');
  await free('in a call');
  for (const l of ['glance', 'full']) {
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
  if (view.width < 700) { ok(st.small, 'with the line out of the window I am at the upper right'); await page.touchscreen.tap(363, 26); await rest(1500); ok(!(await s()).small, 'and a press leads back to it'); }
  await into('garden');
  await page.evaluate(() => window.mock.setLift('glance')); await rest(700); await free('glance');
  await page.evaluate(() => window.mock.setLift('full')); await rest(); await free('my side');
  await page.evaluate(() => window.mock.focus(true)); await rest(); await free('my private places');
});
await Promise.all([mouse('desk', big), mouse('low', mid), finger()]);
await Promise.all([call('call', big, false), call('call phone', small, true), forty('forty', big, false), forty('forty phone', small, true)]);
await browser.close();
end();
