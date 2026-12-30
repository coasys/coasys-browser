/** What the checks over an executor share: a page that is connected, and the executor seen from outside it. */
import { existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const require = createRequire(new URL('../web/package.json', import.meta.url));
export const { chromium } = require('playwright');
export const { Ad4mClient } = require('@coasys/ad4m');
/** The port of the page the checks are about. There is none by itself: on any one port somebody else's page may be served. */
export function port() {
  if (!Number(process.env.PORT)) throw new Error('PORT is not set: the port of the page the checks are about, as `scripts/serve.sh` serves it');
  return Number(process.env.PORT);
}
export const base = `http://127.0.0.1:${process.env.PORT}`;
export const ARGS = ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist', '--use-fake-device-for-media-stream=device-count=2', '--use-fake-ui-for-media-stream'];
// The four arrangements and the levels for kinds from before, which most of the checks are about. The one map for all is `check-one-way.mjs`.
export const OLD = () => { try { localStorage.setItem('ways', 'old'); } catch { /* A frame without a store of its own. */ } };
export const chrome = [process.env.CHROME, '/usr/bin/chromium', '/opt/google/chrome/google-chrome'].find((p) => p && existsSync(p));
export const launch = async () => {
  port();
  const browser = await chromium.launch({ executablePath: chrome, args: ARGS });
  const make = browser.newContext.bind(browser);
  if (process.env.WAYS !== 'one') browser.newContext = async (how) => { const c = await make(how); await c.addInitScript(OLD); return c; };
  return browser;
};

/** What the page calls a space of an executor, or with `node` the executor itself, and the uuid out of such a name. */
export const sourceOf = (world, uuid) => `${new URL(world.url).host}/${uuid}`;
export const uuidOf = (source) => source.split('/').pop();

export function counter() {
  let bad = 0;
  let good = 0;
  const ok = (what, yes, seen = '') => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `  saw: ${JSON.stringify(seen)?.slice(0, 600)}`}`); yes ? good++ : bad++; };
  return { ok, end: () => { console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`); process.exit(bad ? 1 : 0); } };
}
/** The words a person reads for a perspective, which more than one check looks for. */
export const WORDS = { join: 'Join with a link', shared: 'New shared perspective', own: 'New private perspective', empty: 'Empty perspective', mine: 'My private perspectives', hidden: 'Private perspective' };
/** What is mine, opened: over my face on the line of the home, or over the corner of a place. */
export async function toMe(page) {
  await page.waitForFunction(() => ['line', 'corner'].includes(document.documentElement.dataset.my));
  // On the way from one level to another I am on my way too: then it is pressed again where I stand now.
  for (let n = 0; ; n++) {
    const at = await page.evaluate(() => document.documentElement.dataset.my);
    try { return await page.locator(at === 'line' ? '[data-my=me]' : '.my-corner').click({ timeout: 3000 }); } catch (e) { if (n > 4) throw e; }
  }
}
/** One of the three places, opened from my side: `app` (This app) or `host` (My host). In a perspective my side comes up first. Without a host there is only This app. */
export async function toPlace(page, place) {
  // Who is not signed in has no host: there is only This app.
  // Right after the page came it may only not be known yet.
  const out = () => document.documentElement.hasAttribute('data-my-begins');
  if (place === 'host') await page.waitForFunction(() => !document.documentElement.hasAttribute('data-my-begins'), null, { timeout: 3000 }).catch(() => {});
  if (await page.evaluate(out)) place = 'app';
  const at = page.locator(place === 'app' ? '[data-my=app]:visible, .my-land [data-key=app]:visible' : '[data-my=device]:visible').first();
  // On the way from one level to another I am on my way too, and right after a reload: then it is pressed again where I stand now.
  for (let n = 0; !(await page.locator('.layer[open]').count()); n++) {
    await page.waitForFunction(() => ['line', 'corner', 'half', 'full'].includes(document.documentElement.dataset.my));
    // Signed out This app has a sign of its own beside the way in.
    if (!(await page.evaluate(out)) && (await page.evaluate(() => document.documentElement.dataset.my)) === 'corner') await toMe(page);
    if (await page.locator('.layer[open]').count()) break;
    try { await ((await at.count()) ? at.click({ timeout: 2500 }) : toMe(page)); } catch (e) { if (n > 4) throw e; }
    await page.waitForTimeout(50);
  }
}
export const toApp = (page) => toPlace(page, 'app');
/** My host, where the settings begin, or with `connection` what is said about the sign-in. */
export async function toSettings(page, way = '') {
  await toPlace(page, 'host');
  if (way === 'connection') await page.locator('.layer[open] .sheet we-button', { hasText: /^\s*(Connection|Continue with Coasys ID)\s*$/ }).first().click();
}
/** To one thing of the host or of this app by its name, or to a page of the three places: it stands open. */
export async function choose(page, name) {
  await page.evaluate((n) => window.browser.toPlace(n), name);
  await page.locator('.layer[open] .sheet').waitFor();
  await page.waitForTimeout(150);
}
/** Presses what is in the row of a call, behind its “more”, or in its settings: `via` and `seen` are there. */
export async function inCall(page, what) {
  const it = page.locator(`.call [data-do=${what}]`).first();
  if (await it.isVisible().catch(() => false)) return it.click();
  await page.locator('.call [data-do=more]').click();
  if (!['via', 'seen'].includes(what)) { await it.click(); return page.keyboard.press('Escape'); }
  await page.locator('.call [data-do=devices]').click();
  await it.click();
  await page.locator('.call [data-do=done]').click();
}
export const poll = async (f, ms = 6000) => { for (const t = Date.now(); Date.now() - t < ms; ) { if (await f()) return true; await new Promise((r) => setTimeout(r, 60)); } return false; };

/** A page over `url`, as somebody sees it: `tap` presses a circle where it is on the screen. */
export async function person(context, { url, token, query = '', shots, name = '', shut = false, lobby = false, strip = false, one = process.env.WAYS === 'one' }) {
  port();
  const page = await context.newPage();
  // The talk is shut at first, as for everybody (`check-look.mjs`). Most checks are about somebody who has it open.
  // It is pinned at the side then: over the line at the bottom, as it is at first, it is in `check-ask.mjs`.
  if (!shut) await page.addInitScript(() => { if (localStorage.getItem('dock') === null) localStorage.setItem('dock', 'talk'), localStorage.setItem('ask-pin', 'yes'); });
  // Before a call one looks at oneself first (`check-around.mjs`). Most checks go in at once.
  if (!lobby) await page.addInitScript(() => localStorage.setItem('call-check', 'no'));
  // A call as a window, with all it has at hand. What everybody gets first is the strip (`check-hud.mjs`).
  if (!strip) await page.addInitScript(() => { for (const [k, v] of [['call-size', 'middle'], ['call-said', 'yes']]) if (localStorage.getItem(k) === null) localStorage.setItem(k, v); });
  if (one) await page.addInitScript(() => { try { localStorage.setItem('ways', 'one'); } catch { /* the same */ } });
  const errors = [];
  const wire = [];
  page.on('pageerror', (e) => errors.push(process.env.STACKS ? String(e.stack) : String(e)));
  page.on('console', (m) => /Content Security Policy/.test(m.text()) && errors.push(m.text()));
  page.on('websocket', (ws) => ws.on('framesent', (f) => { try { const { type, params } = JSON.parse(f.payload); wire.push({ type, params }); } catch {} }));
  if (shots) mkdirSync(shots, { recursive: true });
  await page.goto(`${base}/?${query}${token ? `#ad4m=${url}&token=${token}` : ''}`);
  const self = {
    page, errors, wire,
    writes: () => wire.filter((w) => w.type === 'perspective.mutate').length,
    until: (f, arg, timeout = 6000) => page.waitForFunction(f, arg, { timeout }).then(() => true, () => false),
    settle: async (ms = 450) => { await page.waitForFunction(() => window.browser?.plane.settled() && !window.browser.flip?.turning, null, { timeout: 60000 }); await page.waitForTimeout(ms); },
    go: async (...ids) => { await page.evaluate((p) => { const { plane, world } = window.browser; return plane.go(p.length ? world.wayTo(...p) : ['home']); }, ids); await self.settle(); },
    /** The level one is at, or on its other side the word of the DNA. */
    at: () => page.evaluate(() => { const { plane, flip } = window.browser; const a = flip?.at; return a ? `${a.source}|${a.of ? encodeURIComponent(a.of) : ''}/?${a.word}` : plane.current; }),
    tree: (source, address) => page.evaluate(([s, a]) => window.browser.engine.open(s, a) ?? '', [source, address]),
    act: (source, action) => page.evaluate(([s, a]) => window.browser.engine.act(s, a), [source, action]),
    circles: (id) => page.evaluate((i) => window.browser.world.links(i).map((l) => ({ id: l.child, ...window.browser.world.label(l.child) })), id),
    says: () => page.evaluate(() => window.browser.side.says),
    call: () => page.evaluate(() => { const { calls, world, plane } = window.browser; return { button: calls.button(world.at(plane.current)), why: calls.why }; }),
    tap: async (id) => {
      // Something new comes from the tools at the left, where there are some.
      const kind = id.match(/\/\+/) && (await page.evaluate((i) => ![...document.querySelectorAll('.frame')].some((e) => e.dataset.path.endsWith(`/${i}`)), id));
      if (kind) { await page.locator('.tools [data-kind]').first().click(); await page.waitForSelector('.writer', { timeout: 4000 }); return self.settle(120); }
      const [x, y] = await page.evaluate((i) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path.endsWith(`/${i}`)); const r = f.querySelector('.disc').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }, id);
      await page.mouse.move(x, y, { steps: 4 });
      await page.mouse.click(x, y);
      await page.waitForSelector('.edit', { timeout: 4000 }).catch(() => {});
      await self.settle(120);
    },
    /** Type into the field that is open, and send it. */
    type: async (text) => { await page.keyboard.press('Control+A'); await page.keyboard.type(text); await page.keyboard.press('Enter'); await page.waitForTimeout(80); },
    say: async (text) => { await page.evaluate(() => window.browser.ask.target === 'chat' || window.browser.ask.choose('chat')); await page.locator('.askline textarea').fill(text); await page.keyboard.press('Enter'); },
    shot: async (n) => shots && page.screenshot({ path: `${shots}/${name}${n}.png` }),
  };
  if (token) await self.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
  await self.settle(700);
  return self;
}
/** How one looks at a level, at the switch in the middle under the bar: `map`, `tree`, `list`, or the beginning of a name, `view:`. Also where it is one button that opens. */
export const lookAs = async (page, way) => {
  const one = page.locator('.viewswitch [data-way=all]');
  const more = page.locator('.viewswitch [data-way=more]');
  const there = page.locator(`.viewswitch [data-way^="${way}"]`);
  if (await there.count()) return there.first().click();
  await ((await one.count()) ? one : more).click();
  await page.locator(`.viewswitch-all [data-way^="${way}"]`).first().click();
};
/** The ways there are, by what they say, and which one is on. */
export const waysOf = async (page) => {
  const read = (q) => page.locator(`${q} [data-way]`).evaluateAll((l) => l.map((b) => ({ key: b.dataset.way, says: b.querySelector('span').textContent, on: b.getAttribute('aria-pressed') === 'true' })));
  const one = page.locator('.viewswitch [data-way=all]');
  if (!(await one.count())) return read('.viewswitch');
  await one.click();
  const all = await read('.viewswitch-all');
  await page.keyboard.press('Escape');
  return all;
};
/** What the colours say, wide: all its words and what can be pressed there. */
export const openKey = async (page) => { if ((await page.locator('.side-key').getAttribute('aria-expanded')) !== 'true') await page.locator('.side-key').click(); };

/** Cards and circles of the level that lie under something the browser has fixed on the window, at rest. */
export const covered = (page) => page.evaluate(() => {
  const over = [...document.querySelectorAll('.rail, .dock, .west, .call, .tools, .askline, .horizon b, .saybar, .viewswitch, .map-side, .sift, .whohere')].filter((e) => { const s = getComputedStyle(e); return !e.hidden && s.display !== 'none' && s.visibility !== 'hidden' && e.getClientRects().length && e.childElementCount; }).map((e) => [e.className, e.getBoundingClientRect()]);
  return [...document.querySelectorAll('.frame.near > .disc')].flatMap((d) => { const r = d.getBoundingClientRect(); return over.filter(([, o]) => r.x < o.right - 2 && r.right > o.x + 2 && r.y < o.bottom - 2 && r.bottom > o.y + 2).map(([c]) => `${d.parentElement.dataset.path.split('/').at(-1)} under ${c}`); });
});

/** What the browser has fixed on the window and lies on something else of it. Boxes that open for a moment are not asked about. */
export const onEachOther = (page) => page.evaluate(() => {
  const each = ['.bar', '.tools', '.zoomer', '.viewswitch', '.map-side', '.hints', '.askline', '.dock', '.west', '.call', '.whohere', '.horizon b', '.sift :is(.line > button, .box)', '.hello', '.since', '.tools-note', '.map-place .switch', '.map-steps button', '.map-doors .way', '.emptyplace .card', '.emptyplace .edit', '.emptyplace .more', '.list-acts', '.maybe-round', '.preview'];
  const all = each.flatMap((q) => [...document.querySelectorAll(q)].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && e.childNodes.length).map((e) => { const r = e.getBoundingClientRect(); return { q, x: r.x, y: r.y, r: r.right, b: r.bottom }; })).filter((r) => r.r - r.x > 2 && r.b - r.y > 2);
  const out = all.filter((r) => r.x < -1 || r.r > innerWidth + 1 || r.b > innerHeight + 1).map((r) => `${r.q} is out of the window`);
  all.forEach((a, i) => { for (const b of all.slice(i + 1)) if (a.q !== b.q && a.x < b.r - 1 && b.x < a.r - 1 && a.y < b.b - 1 && b.y < a.b - 1) out.push(`${a.q} on ${b.q}: ${Math.round(Math.min(a.r, b.r) - Math.max(a.x, b.x))} x ${Math.round(Math.min(a.b, b.b) - Math.max(a.y, b.y))}`); });
  return out;
});

/** The words of the names on circles and cards of the map that are cut in their middle, and the drawn names that another point is nearer to than their own. */
export const misread = (page) => page.evaluate(() => {
  const cut = [...document.querySelectorAll('.map-near b')].filter((b) => b.getClientRects().length && b.firstChild?.nodeType === 3).flatMap((b) => {
    const text = b.firstChild;
    return [...text.data.matchAll(/[^\s-]+/g)].filter((m) => { const r = document.createRange(); r.setStart(text, m.index); r.setEnd(text, m.index + m[0].length); const parts = [...r.getClientRects()].filter((q) => q.width > 1);
      // Broken over two lines, or with an end of it outside of what cuts there.
      const by = getComputedStyle(b.parentElement).overflowX === 'visible' ? undefined : b.parentElement.getBoundingClientRect();
      return new Set(parts.map((q) => Math.round(q.y))).size > 1 || (by !== undefined && parts.some((q) => q.left < by.left - 0.5 || q.right > by.right + 0.5)); }).map((m) => `${m[0]} in “${text.data}”`);
  });
  const { map, world, plane } = window.browser;
  const m = world.map(plane.current);
  const off = (b, i) => Math.hypot(Math.max(b[0] - map.sx[i], 0, map.sx[i] - b[2]), Math.max(b[1] - map.sy[i], 0, map.sy[i] - b[3])) - map.sr[i];
  const strange = !m || map.boxed ? [] : [...map.said].flatMap(([id, b]) => {
    const i = m.at.get(id);
    if (i === undefined || (!m.middle && i === m.tops[0])) return [];
    const j = m.things.findIndex((_, k) => k !== i && map.al[k] > 0.3 && map.sr[k] > 3.5 && off(b, k) < off(b, i) - 0.5);
    return j < 0 ? [] : [`“${m.things[i].name}” by “${m.things[j].name}”`];
  });
  return { cut, strange, named: map.said.size };
});

/** A copied link begins with the app's public page. A check opens it on its own page, never out there. */
export const onThisPage = (link) => (link.startsWith('https://app.coasys.app/#') ? `${base}/${new URL(link).hash}` : '');
