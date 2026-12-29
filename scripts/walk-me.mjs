/**
 * Presses through the mock-up of the home that begins with me, as a person does, in both layouts and on both sizes: node scripts/walk-me.mjs <address or file://…/index.html>
 * Fails on an error of the page, on a request to anywhere else, on words of the layer that are cut or lie on each other.
 */
import { chromium, counter } from './lib.mjs';
const at = process.argv[2];
const { ok: said, end } = counter();
const ok = (yes, what, seen) => said(what, Boolean(yes), seen);
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--disable-gpu'] });
const one = async (layout, size, phone) => {
  const context = await browser.newContext({ viewport: size, hasTouch: phone });
  const page = await context.newPage();
  page.setDefaultTimeout(4000);
  const tag = `${layout}${phone ? ' phone' : ''}`;
  const [wrong, away] = [[], []];
  page.on('pageerror', (e) => wrong.push(String(e.stack).slice(0, 300)));
  page.on('request', (r) => { if (!/^(data|blob|file):/.test(r.url()) && !r.url().startsWith(new URL(at).origin)) away.push(r.url()); });
  await page.goto(`${at}?mock=me&layout=${layout}&scene=1&bare`);
  await page.waitForFunction(() => window.mock && window.browser?.plane.settled(), null, { timeout: 15000 });
  const rest = (ms = 900) => page.waitForTimeout(ms);
  /** Boxes with words that touch, among what the mock-up draws and the names of the places. */
  const clash = () => page.evaluate(() => {
    const seen = (e) => { const s = getComputedStyle(e); const r = e.getBoundingClientRect(); return r.width > 1 && s.visibility !== 'hidden' && e.checkVisibility({ opacityProperty: true }) && r.bottom > 60 && r.top < innerHeight; };
    const all = [...document.querySelectorAll('.me-orb > .ring, .me-node > .ring, .me-orb .words > *, .me-node .words > *, .me-note > :not(.row), .me-note .pill, .me-news > *, .onland > .under-it > b, .onland > .orb, .land-words button, .land-words .side')].filter(seen);
    const range = document.createRange();
    const box = (e) => { if (e.matches('.ring, .orb, button')) return e.getBoundingClientRect(); range.selectNodeContents(e); return range.getBoundingClientRect(); };
    const boxes = all.map((e) => [e.getAttribute('aria-label') ?? e.textContent.slice(0, 40), box(e), e]);
    const quay = document.querySelector('.me-quay:not([hidden])');
    return boxes.flatMap(([a, r, e], i) => boxes.slice(i + 1).filter(([, o, f]) => !e.contains(f) && !f.contains(e) && !(quay && quay.contains(e) !== quay.contains(f)) && Math.min(r.right - o.left, o.right - r.left, r.bottom - o.top, o.bottom - r.top) > 3 && !(e.matches('.ring') && f.matches('.ring'))).map(([b]) => `${a} / ${b}`));
  });
  const free = async (what) => { const c = await clash(); ok(!c.length, `${tag}: ${what}: nothing lies on another`, c.slice(0, 4).join(' · ')); };
  const state = (k) => page.evaluate((x) => window.mock.state[x], k);
  await free('first time');
  await page.getByRole('button', { name: 'Create your Coasys ID' }).click();
  ok(await page.locator('.me-window').isVisible(), `${tag}: creating opens the window`);
  await page.getByRole('button', { name: 'Not now' }).click();
  await page.getByRole('button', { name: 'I have one' }).click();
  await page.getByRole('button', { name: 'Yes, it is me' }).click();
  await rest();
  ok((await state('id')) === 'yes', `${tag}: signed in`);
  await free('signed in');
  await page.locator('.me-node[data-n=host] .pill').click();
  await rest(1500);
  await page.waitForFunction(() => window.mock.state.link === 'on', null, { timeout: 5000 });
  await rest();
  ok((await page.locator('.onland[data-faint]').count()) === 0, `${tag}: all places are alive`);
  await free('every day');
  await page.locator('.me-orb > .ring').click();
  await rest(1000);
  ok(await page.getByRole('heading', { name: 'Devices and keys' }).isVisible(), `${tag}: I am opened`);
  await page.keyboard.press('Escape');
  await rest();
  ok((await state('open')) === '', `${tag}: Esc goes out`);
  await page.locator('.me-node[data-n=host] .ring').click();
  await page.locator('.me-card').getByRole('button', { name: 'Open' }).click();
  await rest(1000);
  ok(await page.getByRole('heading', { name: 'Connected apps' }).isVisible(), `${tag}: the node is opened`);
  await page.locator('.bar [data-node]').click();
  await rest(1000);
  await page.locator('.me-level').getByRole('button', { name: 'Light', exact: true }).click();
  ok(await page.evaluate(() => localStorage.getItem('look')) === 'glow-light', `${tag}: the look changes`);
  await page.locator('.bar [data-home]').first().click();
  await rest();
  ok((await state('open')) === '', `${tag}: the mark leads home`);
  // Into a place and out again: the real way in, with the layer out of the way.
  await page.evaluate(() => window.browser.plane.go(['home', 'garden|']));
  await page.waitForFunction(() => window.browser.plane.settled());
  await rest(700);
  ok(await page.evaluate(() => window.browser.world.map('garden|')?.things.length > 10), `${tag}: the garden is a map`);
  ok(!(await page.locator('.me-orb > .ring').isVisible()) || await page.evaluate(() => document.documentElement.hasAttribute('data-mock-away')), `${tag}: in a place the layer is away`);
  await page.screenshot({ path: `/tmp/me-shots/in-${layout}${phone ? '-phone' : ''}.png` });
  await page.evaluate(() => window.browser.plane.go(['home']));
  await rest(1200);
  for (const k of ['8', '9', '9b', '9c']) { await page.evaluate(([x, l]) => { window.mock.set({ ...window.mock.SCENES['4'].s, trouble: '', two: false, card: '', layout: l, ...window.mock.SCENES[x].s, card: '' }); }, [k, layout]); await rest(900); await free(`scene ${k}`); }
  await page.evaluate(() => window.mock.set({ trouble: '', two: true, card: 'laptop' }));
  await page.locator('.me-card').getByRole('button', { name: 'Change to Laptop' }).click();
  await page.waitForFunction(() => window.mock.state.link === 'on' && window.mock.state.node === 'laptop', null, { timeout: 5000 });
  await rest(800);
  const faint = await page.evaluate(() => [...document.querySelectorAll('.onland[data-faint] .under-it b')].map((e) => e.textContent).sort().join());
  ok(faint === 'Letters to answer,New ground,Recipes,Riverside garden,Street questions,Workshop', `${tag}: after the change only what the laptop holds is alive`, faint);
  ok(!wrong.length, `${tag}: no error`, wrong[0]);
  ok(!away.length, `${tag}: nothing is asked of anybody`, away.slice(0, 3).join(' '));
  await context.close();
};
const big = { width: 1440, height: 900 }, small = { width: 390, height: 844 };
await Promise.all([one('a', big, false), one('b', big, false), one('a', small, true), one('b', small, true)].map((p) => p.catch((e) => ok(false, 'the walk broke off', String(e).slice(0, 500)))));
await browser.close();
end();
