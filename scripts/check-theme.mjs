/**
 * One theme at a time: whatever was pressed before, the page looks as it does when it is opened with the same choice.
 * Every step is compared with a fresh page: each theme variable, `color-scheme` and the attributes of the document, of `#app`,
 * of the frames and of an open question. And what is written has to stand out from the page it is on, in every theme,
 * for a fresh page can be wrong as well. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-theme.mjs [folder for pictures]
 */
import { choose, counter, launch, lookAs, person } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const CHOICES = ['glow-dark', 'glow-light', 'system', 'glow', 'moss', 'workshop'];
const KEPT = ['look', 'display', 'theme-scope', 'template-theme'];
const errors = [];

/** What of a theme is on an element: each variable there is, what it paints with, and what is said about it. */
const seen = (page) => page.evaluate(() => {
  const ALIAS = ['--line', '--dim', '--surface', '--shadow', '--page', '--mint', '--mint-deep', '--mono', '--ground-tint'];
  const all = { html: document.documentElement, body: document.body, app: document.getElementById('app') };
  for (const f of document.querySelectorAll('.frame.current')) { const n = f.dataset.path; all[`frame ${n}`] = f; const r = f.querySelector(':scope > .rect'); if (r) all[`rect ${n}`] = r; }
  document.querySelectorAll('.edit').forEach((e, i) => (all[`question ${i}`] = e));
  const names = new Set([...ALIAS, 'color-scheme', 'color', 'background-color', 'background-image', 'font-size', 'font-family']);
  for (const e of Object.values(all)) for (const n of e.style) if (n.startsWith('--we-')) names.add(n);
  // One read: which names there are must not depend on what was on the page before.
  for (const e of document.querySelectorAll('[style*="--we-role"]')) for (const n of e.style) if (n.startsWith('--we-')) names.add(n);
  const out = {};
  for (const [k, e] of Object.entries(all)) {
    const s = getComputedStyle(e);
    for (const n of names) out[`${k} ${n}`] = s.getPropertyValue(n).trim();
    if (['html', 'body', 'app'].includes(k)) for (const a of e.attributes) if (a.name.startsWith('data-') && a.name !== 'data-my-glide') out[`${k} [${a.name}]`] = a.value;
  }
  return out;
});
const apart = (a, b) => [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => (a[k] ?? '') !== (b[k] ?? '')).map((k) => `${k}: ${String(a[k]).slice(0, 60)} | fresh: ${String(b[k]).slice(0, 60)}`);

const PLACES = {
  settings: async (p) => { await p.go(); await choose(p.page, 'app'); await p.settle(200); },
  workshop: (p) => p.go('examples|', 'tool-library|'),
  moss: (p) => p.go('examples|', 'field-guide|'),
  glow: (p) => p.go('examples|', 'coasys|'),
  start: (p) => p.go(),
};
const kept = (page) => page.evaluate((ks) => Object.fromEntries(ks.map((k) => [k, localStorage.getItem(k)]).filter(([, v]) => v !== null)), KEPT);
const open = async (scheme, store = {}, query = '') => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: scheme });
  await context.addInitScript((s) => { if (sessionStorage.getItem('set')) return; sessionStorage.setItem('set', '1'); for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v); }, store);
  return person(context, { shots, name: 'theme-', shut: true, query });
};
const cache = new Map();
const fresh = async (scheme, store, place) => {
  const key = JSON.stringify([scheme, Object.entries(store).sort(), place]);
  if (!cache.has(key)) cache.set(key, (async () => {
    const f = await open(scheme, store);
    await PLACES[place](f);
    const all = await seen(f.page);
    errors.push(...f.errors);
    await f.page.context().close();
    return all;
  })());
  return cache.get(key);
};
/** Press it where it stands: the three of light and dark, or the list of “Your theme”. */
const pick = async (page, id, by) => {
  const three = { 'glow-light': 'Light', 'glow-dark': 'Dark', system: 'System' };
  if (by === 'segments' && three[id]) return page.locator('.layer[open] .sheet .segments we-button', { hasText: three[id] }).click();
  if (by === 'mine' && three[id]) { await choose(page, 'app'); await page.locator(`.layer [data-look=${id}]`).click(); }
  await page.locator('.layer[open] .sheet main we-select').first().evaluate((s, v) => s.dispatchEvent(new CustomEvent('change', { detail: v })), id);
};
const compare = async (p, scheme, place, what, bad) => {
  const no = apart(await seen(p.page), await fresh(scheme, await kept(p.page), place));
  if (no.length) bad.push([what, no.length, ...no.slice(0, 4)]);
};
const light = (p) => p.page.evaluate(() => {
  const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  // As it is painted: on black and on white, so that what lets something through is not taken for a colour.
  const of = (v, under) => { c.fillStyle = under; c.fillRect(0, 0, 1, 1); c.fillStyle = 'rgba(0,0,0,0)'; c.fillStyle = v; c.fillRect(0, 0, 1, 1); const [r, g, b] = [...c.getImageData(0, 0, 1, 1).data].map((x) => { const y = x / 255; return y <= 0.04045 ? y / 12.92 : ((y + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const app = document.getElementById('app');
  const text = getComputedStyle(app).color;
  const ratio = (a, b) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const on = (v) => Math.min(...['#000', '#fff'].map((u) => ratio(of(text, '#888'), of(v, u))));
  const seg = document.querySelector('.frame.current .segments');
  return { page: on(getComputedStyle(app).backgroundColor), card: on(getComputedStyle(app).getPropertyValue('--we-role-surface')), ...(seg ? { box: on(getComputedStyle(seg).backgroundColor) } : {}) };
});

/** Which of the three is said to be on: also when it was chosen somewhere else. */
const said = (p) => p.page.evaluate(() => [...document.querySelectorAll('.layer[open] .segments we-button')].map((b) => b.getAttribute('aria-pressed')).join());
const SAID = { 'glow-light': 'true,false,false', 'glow-dark': 'false,true,false', system: 'false,false,true' };

const parts = [];
// ---- from every theme to every other one, in Settings ----
for (const [scheme, by] of [['dark', 'segments'], ['light', 'segments'], ['dark', 'mine'], ['light', 'list']]) parts.push(async () => {
  const p = await open(scheme);
  await PLACES.settings(p);
  const bad = [], pale = [], silent = [];
  let steps = 0;
  for (const from of CHOICES) for (const to of CHOICES) {
    if (from === to) continue;
    await pick(p.page, from, by);
    // Slowly for some, so that whatever fades is over; the others as fast as one can press.
    if (steps++ % 5 === 0) await p.page.waitForTimeout(450);
    await pick(p.page, to, by);
    await compare(p, scheme, 'settings', `${from} then ${to} (${by})`, bad);
    const l = await light(p);
    if (Math.min(...Object.values(l)) < 4.5) pale.push([from, to, l]);
    if ((await said(p)) !== (SAID[to] ?? 'false,false,false')) silent.push([from, to, await said(p)]);
  }
  ok(`${scheme}, ${by}: after any theme, any other looks as on a fresh page (${steps} ways)`, bad.length === 0, [bad.length, ...bad.slice(0, 3)]);
  ok(`${scheme}, ${by}: and what is written stands out from the page, from a card, and from the box of light and dark`, pale.length === 0, [pale.length, ...pale.slice(0, 4)]);
  ok(`${scheme}, ${by}: and an open Appearance says which it is`, silent.length === 0, [silent.length, ...silent.slice(0, 4)]);
  if (by === 'segments') { await pick(p.page, 'glow-light', by); await pick(p.page, 'glow', by); await p.settle(300); await p.shot(`light-then-glow-${scheme}`); }
  errors.push(...p.errors);
  await p.page.context().close();
});

// ---- the system changes its side in between ----
for (const some of [CHOICES.slice(0, 3), CHOICES.slice(3)]) parts.push(async () => {
  const p = await open('dark');
  await PLACES.settings(p);
  const bad = [];
  for (const id of some) for (const scheme of ['light', 'dark']) {
    await p.page.emulateMedia({ colorScheme: scheme });
    await pick(p.page, id, 'list');
    await compare(p, scheme, 'settings', `system ${scheme}, then ${id}`, bad);
    const other = scheme === 'dark' ? 'light' : 'dark';
    await p.page.emulateMedia({ colorScheme: other });
    // Ten pages at once: it is looked at when this one has heard of it, and not after so many ms.
    await p.page.waitForFunction(([i, o]) => i !== 'system' || document.documentElement.dataset.look === `glow-${o}`, [id, other], { timeout: 5000 }).catch(() => {});
    await p.page.waitForTimeout(60);
    await compare(p, other, 'settings', `${id}, then system ${other}`, bad);
  }
  ok(`the system may change its side before or after: ${some.join(', ')}`, bad.length === 0, [bad.length, ...bad.slice(0, 3)]);
  errors.push(...p.errors);
  await p.page.context().close();
});

// ---- contrast and size of the text go over a theme, and leave again ----
parts.push(async () => {
  const p = await open('dark');
  await PLACES.settings(p);
  const bad = [];
  const set = async (label, v) => { await choose(p.page, 'look'); await p.page.locator(`.layer[open] .sheet main we-select[label="${label}"]`).evaluate((s, x) => s.dispatchEvent(new CustomEvent('change', { detail: x })), v); await choose(p.page, 'app'); };
  for (const id of ['glow-light', 'glow', 'moss']) for (const [c, z] of [['more', '1.3'], ['standard', '1']]) {
    await set('Contrast', c);
    await pick(p.page, id, 'list');
    await set('Text size', z);
    await compare(p, 'dark', 'settings', `${id}, contrast ${c}, size ${z}`, bad);
  }
  ok('contrast and the size of text, before and after a theme', bad.length === 0, [bad.length, ...bad.slice(0, 3)]);
  errors.push(...p.errors);
  await p.page.context().close();
});

// ---- in and out of spaces that bring a theme, with the two switches of Space themes ----
for (const [name, store] of [['whole window', { 'theme-scope': 'global' }], ['own content', {}], ['no theme of theirs', { 'template-theme': 'off', 'theme-scope': 'global' }]]) for (const some of [CHOICES.slice(0, 2), CHOICES.slice(2, 4), CHOICES.slice(4)]) parts.push(async () => {
  const p = await open('dark', store);
  const bad = [], pale = [];
  for (const id of some) {
    await PLACES.settings(p);
    await pick(p.page, id, 'list');
    for (const place of ['workshop', 'settings', 'moss', 'glow', 'start']) {
      await PLACES[place](p);
      await compare(p, 'dark', place, `${id}, ${place}`, bad);
      const l = await light(p);
      if (Math.min(...Object.values(l)) < 4.5) pale.push([id, place, l]);
      if (id === 'glow-light' && place !== 'start' && name === 'whole window') await p.shot(`whole-${place}`);
    }
  }
  ok(`${name}: in and out of a space and of Settings, ${some.join(' and ')}`, bad.length === 0, [bad.length, ...bad.slice(0, 3)]);
  ok(`${name}: what is written stands out there, ${some.join(' and ')}`, pale.length === 0, [pale.length, ...pale.slice(0, 4)]);
  errors.push(...p.errors);
  await p.page.context().close();
});

// ---- whose theme is on the window: the one of the space one is in, on its bar too; and the switches while the page is open ----
parts.push(async () => {
  const p = await open('dark');
  const { page } = p;
  const on = () => page.evaluate(() => document.getElementById('app').dataset.themed ?? '');
  const flip = async (label) => { await choose(page, 'look'); await page.locator(`.layer[open] .sheet main we-switch[label="${label}"]`).click(); await p.settle(100); };
  await flip('Let perspectives theme the whole window');
  const was = [];
  for (const place of ['workshop', 'moss', 'glow', 'start', 'moss', 'workshop', 'settings']) { await PLACES[place](p); was.push(await on()); }
  ok('the window wears the theme of the space one is in, whatever is drawn beside it', was.join() === 'workshop,moss,glow,,moss,workshop,', was);
  await PLACES.moss(p);
  const same = await page.evaluate(() => { const app = document.getElementById('app'); const e = document.createElement('i'); e.style.background = 'var(--we-role-surface)'; app.append(e); const want = getComputedStyle(e).backgroundColor; e.remove(); return [getComputedStyle(document.querySelector('.bar')).backgroundColor, want]; });
  ok('and so does the bar', same[0] === same[1], same);
  await page.evaluate(() => window.browser.mode('data'));
  await p.settle();
  ok('shown as data it has the person’s own', (await on()) === '', await on());
  await page.evaluate(() => window.browser.mode('view'));
  await p.settle();
  ok('and as itself again its own', (await on()) === 'moss', await on());
  await flip('Let templates bring their own theme');
  await PLACES.moss(p);
  ok('and none where templates may not bring one', (await on()) === '' && (await page.locator('.frame.current > .rect[data-themed]').count()) === 0, await on());
  errors.push(...p.errors);
  await page.context().close();
});

// ---- a space as a map: its own theme only where its view is open, and on the window only when that view is of the place one is in ----
for (const look of ['glow-dark', 'glow-light']) for (const scope of ['', 'global']) parts.push(async () => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([l, s]) => { localStorage.setItem('look', l); if (s) localStorage.setItem('theme-scope', s); }, [look, scope]);
  const p = await person(context, { shots, name: `theme-map-${look}${scope && '-whole'}-`, shut: true, one: true });
  const { page } = p;
  const box = (id) => page.locator(`.map-place[data-id="${id}"]`);
  const press = async (id, to) => { if (await page.evaluate((i) => window.browser.plane.current === i, id)) await lookAs(page, to === 'map' ? 'map' : 'view:'); else await box(id).locator(`.switch button[data-to=${to}]`).evaluate((e) => e.click()); await p.until(([i, m]) => (document.querySelector(`.map-place[data-id="${i}"]`)?.dataset.mode ?? 'map') === m, [id, to]); await p.settle(200); };
  // What the canvas is drawn with has to be what the page round it says now, and not what it said before.
  const state = () => page.evaluate(() => {
    const { map } = window.browser;
    const e = document.createElement('i');
    document.querySelector('.stage').append(e);
    const now = (v) => { e.style.color = v; return getComputedStyle(e).color; };
    const want = [now('var(--we-role-text)'), now('var(--we-role-ground)'), now('var(--we-role-place-moss)'), now('var(--we-role-place-gold)')];
    e.remove();
    const c = map.look();
    return { on: document.getElementById('app').dataset.themed ?? '', map: map.on, stale: JSON.stringify([c.text, c.ground, c.bands[4], map.places.colour()]) === JSON.stringify(want) ? '' : [c.text, c.ground, c.bands[4], map.places.colour(), want] };
  });
  const text = (id) => box(id).locator('.live').evaluate((e) => { const i = document.createElement('i'); i.style.color = 'var(--we-role-text)'; e.append(i); const want = getComputedStyle(i).color; i.remove(); return [e.dataset.themed ?? '', getComputedStyle(e).color === want]; });
  const said = [];
  for (const [id, theme] of [['tool-library|', 'workshop'], ['field-guide|', 'moss'], ['tool-library|', 'workshop']]) {
    await p.go('examples|', id);
    await page.locator('.viewswitch [data-way^="view:"]').first().waitFor();
    const before = await state();
    await press(id, 'view');
    const [open, live] = [await state(), await text(id)];
    if (theme === 'moss') await p.shot('open');
    await press(id, 'map');
    const after = await state();
    if (theme === 'moss') await p.shot('map');
    said.push({ id, before, open, live, after, good: before.map && before.on === '' && open.on === (scope && theme) && live.join() === `${theme},true` && after.on === '' && ![before, open, after].some((x) => x.stale) });
  }
  ok(`${look}${scope && ', whole window'}: a space as a map is in the person’s theme, its open view in its own, and the canvas goes along`, said.every((x) => x.good), said.filter((x) => !x.good));
  // Out of it while it is open, and to its list.
  await press('tool-library|', 'view');
  await p.go();
  const out = (await state()).on;
  await p.go('examples|', 'tool-library|');
  await p.until(() => document.querySelector('.map-place')?.dataset.mode === 'view');
  await page.evaluate(() => window.browser.mode('list'));
  await p.until(() => !document.querySelector('.map-place') && !document.getElementById('app').dataset.themed);
  const list = (await state()).on;
  await page.evaluate(() => window.browser.mode('data'));
  await p.settle();
  ok(`${look}${scope && ', whole window'}: left while it is open, or turned into a list, it takes its theme along`, out === '' && list === '', [out, list]);
  // The view of one thing on the map, from near: one is still at the place, and not in that view.
  const near = await page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return m.things.find((t, i) => m.below[i] && world.viewOf(t.id))?.id; });
  // It is open again there, as it was left.
  await p.until(() => document.querySelector('.map-place[data-id="tool-library|"]')?.dataset.mode === 'view');
  await press('tool-library|', 'map');
  if (near) {
    await page.evaluate((i) => window.browser.map.show(i), near);
    for (let i = 0; i < 5 && !(await box(near).count()); i++) { await p.settle(1350); if (!(await box(near).count())) await page.evaluate(() => window.browser.plane.zoomBy(1.4)); }
    await press(near, 'view');
    const [s, live] = [await state(), await text(near)];
    ok(`${look}${scope && ', whole window'}: a view open at a thing beside brings its theme to its own box only`, s.on === '' && live.join() === 'workshop,true' && !s.stale, [near, s, live]);
    await p.shot('near');
  } else ok('a thing on the map has a view of its own', false, near);
  errors.push(...p.errors);
  await context.close();
});

// ---- a question that is open while the theme changes, and another window ----
parts.push(async () => {
  const p = await open('light', { 'theme-scope': 'global' }, 'machine=1');
  await PLACES.workshop(p);
  await p.page.evaluate(() => { const box = document.createElement('div'); box.className = 'edit'; document.getElementById('app').append(box); window.browser.hands.askIn(window.browser.world.deeds('machine|Person/-')[0], box, () => {}); });
  const two = await p.page.context().newPage();
  await two.goto(p.page.url());
  await two.waitForFunction(() => window.browser?.look);
  const own = () => p.page.evaluate(() => { const of = (e) => { const s = getComputedStyle(e); return ['--we-role-text', '--we-role-ground', '--surface', '--line'].map((n) => s.getPropertyValue(n).trim()).concat(s.colorScheme).join('|'); }; return [of(document.documentElement), of(document.querySelector('#app > .edit')), document.documentElement.dataset.look]; });
  const bad = [];
  for (const id of ['glow-light', 'glow', 'system', 'moss', 'glow-dark']) {
    await two.evaluate((i) => window.browser.look.choose(i), id);
    await p.until((i) => document.documentElement.dataset.look === i, id === 'system' ? 'glow-light' : id, 3000);
    const [html, box, look] = await own();
    if (html !== box || look !== (id === 'system' ? 'glow-light' : id)) bad.push([id, look, html, box]);
  }
  ok('a theme chosen in another window is on here too, and on the question that is open', bad.length === 0, bad);
  errors.push(...p.errors);
  await p.page.context().close();
});

// Each part has pages of its own: some at a time.
let next = 0;
await Promise.all(Array.from({ length: 12 }, async () => { while (next < parts.length) await parts[next++](); }));
ok('no errors in the pages', errors.length === 0, errors);
await browser.close();
end();
