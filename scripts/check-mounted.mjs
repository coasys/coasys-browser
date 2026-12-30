/**
 * A view opened from a thing fills the page, in the light and the dark and on a phone, and Back returns to the map
 * where one was.
 *
 *   PORT=… node scripts/check-mounted.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const REST = 1350;
const box = (p, id) => p.page.locator(`.map-place[data-id="${id}"]`);
const near = async (p, id) => {
  await p.page.evaluate((i) => window.browser.map.show(i), id);
  await p.settle(200);
  for (let i = 0; i < 4 && !(await box(p, id).count()); i++) { await p.page.evaluate(() => window.browser.plane.zoomBy(1.4)); await p.settle(REST); }
};
const open = async (p, id) => {
  await box(p, id).locator('.switch button[data-to=view]').evaluate((e) => e.click());
  await p.until(([i]) => document.querySelector(`.map-place[data-id="${i}"]`)?.dataset.mode === 'view', [id], 3000);
  await p.page.waitForTimeout(250);
};

/** The free page, the same insets the map gives a view, and the box that is open over a thing. */
const seen = () => {
  const place = document.querySelector('.map-place[data-mode=view]:not([data-held])');
  const css = getComputedStyle(document.documentElement);
  const num = (name) => parseFloat(css.getPropertyValue(name)) || 0;
  const [west, call, right, low] = ['--west', '--beside-call', '--east', '--line-room'].map(num);
  const tools = innerWidth >= 700 ? document.querySelector('.tools')?.getBoundingClientRect() : undefined;
  const aside = tools?.width ? Math.max(0, tools.right - (west + call)) : 0;
  // The same head the map uses: what stands in the middle under the bar, including the greeting.
  const mid = (innerWidth + west + call - right) / 2;
  const over = [...document.querySelectorAll('.viewswitch, .sift, .whohere, .map-side, .hello, .saybar, .since, .horizon b, .call[data-size=small]')].map((e) => e.getBoundingClientRect()).filter((q) => q.width > 0 && q.y < 160 && q.x < mid + 110 && q.right > mid - 110);
  const head = Math.max(64, ...over.map((q) => q.bottom));
  const pad = 8;
  const page = { x: west + call + aside + pad, y: head + pad, w: innerWidth - (west + call + aside) - right - pad * 2, h: innerHeight - head - low - pad * 2 };
  if (!place) return { none: true, page };
  const r = place.getBoundingClientRect();
  const back = place.querySelector('button[data-to=map]');
  const b = back?.getBoundingClientRect();
  const on = b ? document.elementFromPoint(b.x + b.width / 2, b.y + b.height / 2) : null;
  return {
    page, x: r.x, y: r.y, w: r.width, h: r.height,
    back: back?.textContent?.trim() ?? '',
    label: back?.getAttribute('aria-label') ?? '',
    tall: b?.height ?? 0,
    hit: Boolean(back && on && back.contains(on)),
  };
};

const id = 'hall|t-roof';
for (const theme of ['light', 'dark']) for (const [width, height] of [[1440, 900], [390, 844]]) {
  const context = await browser.newContext({ viewport: { width, height }, colorScheme: theme, hasTouch: width < 700, isMobile: width < 700 });
  await context.addInitScript((look) => { try { localStorage.setItem('look', look); } catch { /* the page keeps it */ } }, theme === 'light' ? 'glow-light' : 'glow-dark');
  const p = await person(context, { one: true, shut: true, strip: true, shots: process.argv[2], name: `${theme}-${width}-` });
  p.page.setDefaultTimeout(8000);
  await p.go('hall|');
  const where = await p.at();
  await near(p, id);
  // A chosen thing has its strip beside it: that and the zoom are of the map.
  await p.page.evaluate((i) => window.browser.map.choose(i), id);
  // The panel opens, and the map makes room for it.
  await p.settle(REST);
  await open(p, id);
  await p.shot('open');
  const got = await p.page.evaluate(seen);
  const page = got.page;
  const covers = !got.none && Math.abs(got.x - page.x) <= 24 && Math.abs(got.y - page.y) <= 24 && Math.abs(got.w - page.w) <= 24 && Math.abs(got.h - page.h) <= 24;
  ok(`${theme} ${width}: the view opened from a thing covers the page`, covers, got);
  ok(`${theme} ${width}: Back is there and can be pressed`, got.back === 'Back' && got.label === 'Back' && got.hit && (width >= 700 || got.tall >= 40), got);
  const on = await p.page.evaluate(() => [...document.querySelectorAll('.map-strip, .zoomer, .map-steps')].filter((e) => !e.hidden && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden').map((e) => e.className));
  ok(`${theme} ${width}: nothing of the map lies on the open view`, !on.length, on);
  await box(p, id).locator('button[data-to=map]').click();
  await p.until(([i]) => (document.querySelector(`.map-place[data-id="${i}"]`)?.dataset.mode ?? 'map') !== 'view', [id], 3000);
  await p.settle(200);
  await p.shot('back');
  ok(`${theme} ${width}: Back returns to the map where one was`, (await p.at()) === where && (await box(p, id).getAttribute('data-mode').catch(() => 'map')) !== 'view', [where, await p.at()]);
  ok(`${theme} ${width}: no errors`, !p.errors.length, p.errors);
  await context.close();
}
await browser.close();
end();
