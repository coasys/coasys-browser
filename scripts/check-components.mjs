/**
 * Every part of every library, as it stands on the page "Components" of the examples: each draws something, or says in a sentence why not.
 *
 *   PORT=… node scripts/check-components.mjs [folder for pictures]
 */
import { mkdirSync } from 'node:fs';
import { base, counter, launch } from './lib.mjs';
const { ok, end } = counter();
const [, , shots] = process.argv;
if (shots) mkdirSync(shots, { recursive: true });
const LOOKS = ['glow-dark', 'glow-light', 'workshop'];
const LIBRARIES = ['we', 'coasys', 'html'];
/** Draw nothing until somebody sends them something: that is said on their card. */
const EMPTY = ['we:ToastContainer'];
const browser = await launch();

async function open(look) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  await context.addInitScript((l) => { localStorage.setItem('look', l); localStorage.setItem('ways', 'one'); }, look);
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const seen = { errors: [], asked: [], stopped: [] };
  page.on('pageerror', (e) => seen.errors.push(String(e).slice(0, 300)));
  page.on('request', (r) => new URL(r.url()).protocol.startsWith('http') && !r.url().startsWith(base) && seen.asked.push(r.url()));
  await page.addInitScript(() => { window.stopped = []; document.addEventListener('securitypolicyviolation', (e) => window.stopped.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  await page.goto(base);
  const settled = () => page.waitForFunction(() => window.browser?.plane.settled());
  await settled();
  await page.evaluate(() => window.browser.plane.go(window.browser.world.wayTo('components|Library')));
  await settled();
  await page.locator('[data-library=we]').waitFor();
  return { context, page, seen, settled };
}
const show = async (page, library) => { await page.locator(`[data-library=${library}]`).click(); await page.locator(`[data-part^="${library}:"]`).first().waitFor(); };
/** What each card shows under its sentence: how large, and whether it says that it is not here. */
const drawn = (page) => page.locator('.frame.current [data-part*=":"]').evaluateAll((cards) => cards.map((c) => {
  const at = c.querySelector('[data-example]');
  let [w, h] = [0, 0];
  const walk = (root) => { for (const e of root.children) { const r = e.getBoundingClientRect(); if (r.width * r.height > w * h) [w, h] = [r.width, r.height]; if (e.shadowRoot) walk(e.shadowRoot); walk(e); } };
  walk(at);
  const missing = at.querySelector('.missing')?.textContent ?? '';
  return { name: c.dataset.part, w: Math.round(w), h: Math.round(h), missing, needs: /Needs: /.test(c.innerText), wide: c.scrollWidth > c.clientWidth + 1 };
}));

await Promise.all(LOOKS.map(async (look) => {
  const { context, page, seen, settled } = await open(look);
  const first = look === LOOKS[0];
  for (const library of LIBRARIES) {
    await show(page, library);
    // The heavy ones come when they are drawn first.
    if (library === 'we') await page.waitForFunction(() => document.querySelector('[data-part="we:CodeEditor"] .cm-content') && document.querySelector('[data-part="we:BlockComposer"] .ProseMirror') && /Written with the editor/.test(document.querySelector('[data-part="we:BlockRenderer"] [data-example]')?.innerText ?? '') && /Hall/.test(document.querySelector('[data-part="we:GraphView"] [data-example]')?.innerText ?? ''));
    if (library === 'coasys') await page.waitForFunction(() => /Is the roof dry/.test(document.querySelector('[data-part="coasys:TreeCanvas"] [data-example]')?.innerText ?? ''));
    await page.waitForTimeout(600);
    const list = await drawn(page);
    const none = list.filter((c) => c.w * c.h < 100 && !EMPTY.includes(c.name) && !c.missing);
    ok(`${look}, ${library}: each of its ${list.length} parts draws something`, list.length > 3 && none.length === 0, none);
    const gone = list.filter((c) => /not in this host|only for views/.test(c.missing));
    ok(`${look}, ${library}: none is unknown here, or kept from a view of the browser`, gone.length === 0, gone);
    const unsaid = list.filter((c) => (c.missing || EMPTY.includes(c.name)) && !c.needs);
    ok(`${look}, ${library}: one that is not drawn says what it needs`, unsaid.length === 0, unsaid);
    if (shots) {
      // As tall as it is: the frame of a level is the window otherwise.
      const tall = await page.locator('.frame.current .rect').evaluate((e) => Math.max(e.scrollHeight, ...[...e.querySelectorAll('*')].slice(0, 6).map((x) => x.scrollHeight)));
      await page.setViewportSize({ width: 1600, height: Math.min(tall + 80, 12000) });
      await settled();
      await page.waitForTimeout(700);
      await page.screenshot({ path: `${shots}/components-${library}-${look}.png` });
      await page.setViewportSize({ width: 1600, height: 1000 });
      await settled();
    }
  }
  if (first) {
    await show(page, 'we');
    const all = await page.evaluate(() => [...document.querySelectorAll('[data-part^="we:"]')].map((c) => c.dataset.part.slice(3)));
    const has = await page.evaluate((names) => { const p = document.querySelector('[data-part="we:Canvas"] [data-we-artboard]'); return { place: [...p.children].map((c) => getComputedStyle(c).position), scale: p.getBoundingClientRect().width / 400, unknown: names.filter((n) => /^[a-z]/.test(n) && !customElements.get(`we-${n}`)) }; }, all);
    ok('what stands on a Canvas is placed on it', has.place.length === 2 && has.place.every((p) => p === 'absolute') && has.scale > 0.2, has);
    ok('each small part is an element that is there', has.unknown.length === 0, has.unknown);
    // Those that open over the page: for a view of the browser they open, and go again.
    for (const [part, tag] of [['modal', 'we-modal'], ['drawer', 'we-drawer'], ['ImageLightbox', 'we-modal']]) {
      const [button, it] = [page.locator(`[data-part="we:${part}"] [data-opens]`), page.locator(`${tag}:popover-open`)];
      await button.click();
      const open = await it.waitFor({ timeout: 4000 }).then(() => true, () => false);
      // Not with Esc: that is also the way out of the place.
      if (open) await (part === 'ImageLightbox' ? it.locator('we-button').first() : it.locator('[part=close-button]')).click().catch(() => {});
      ok(`${part}: it opens for a view of the browser, and closes`, open && (await it.waitFor({ state: 'detached', timeout: 4000 }).then(() => true, () => false)));
    }
    await page.locator('[data-part="we:FlipCard"] .we-flip-card').click();
    ok('FlipCard: what is given for its front and its back stands there', await page.locator('[data-part="we:FlipCard"]').evaluate((c) => /question/.test(c.querySelector('.we-flip-card__front').textContent) && /answer/.test(c.querySelector('.we-flip-card__back').textContent)));
  }
  ok(`${look}: nothing broke, and the policy had nothing to stop`, seen.errors.length === 0 && (await page.evaluate(() => window.stopped.length)) === 0, [seen.errors, await page.evaluate(() => [...new Set(window.stopped)])]);
  ok(`${look}: and nothing was asked for from elsewhere`, seen.asked.length === 0, seen.asked);
  await context.close();
}));
await browser.close();
end();
