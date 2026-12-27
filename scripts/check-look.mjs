/**
 * The look and the first level, over the examples: both themes, what is written and how big, what a level shows and what it
 * does not, the handle on a card, Tidy up, and the same on a phone. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-look.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const open = async (size, colorScheme, name, { look, ...more } = {}) => {
  const context = await browser.newContext({ viewport: size, colorScheme, ...more });
  if (look) await context.addInitScript((l) => localStorage.getItem('look') === null ? localStorage.setItem('look', l) : 0, look);
  return person(context, { shots, name, shut: true });
};
const BIG = { width: 1440, height: 900 };
const PHONE = { width: 390, height: 844 };

/** Everything that is written and can be seen: its words, its size on the screen and its contrast against what is behind it. */
const written = (p) => p.page.evaluate(() => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = '#000'; canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const light = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const out = [];
  const up = (n) => n.parentElement ?? n.getRootNode().host ?? null;
  const visit = (root) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walk.currentNode; n; n = walk.nextNode()) {
      if (n.nodeType === 1) { if (n.shadowRoot) visit(n.shadowRoot); continue; }
      const text = n.textContent.trim();
      if (!text) continue;
      const e = n.parentElement;
      if (!e || /^(style|script|title)$/i.test(e.tagName)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.x > innerWidth || r.y > innerHeight) continue;
      let see = true;
      for (let x = e; x && see; x = up(x)) { const s = getComputedStyle(x); see = s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) >= 0.05; }
      if (!see) continue;
      let fade = 1;
      const behind = [];
      for (let x = e; x; x = up(x)) {
        const s = getComputedStyle(x);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.05) { see = false; break; }
        fade *= Number(s.opacity);
        if (/gradient/.test(s.backgroundImage) && x.id !== 'app') { const first = [...s.backgroundImage.matchAll(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g)].map((m) => rgba(m[0])).filter((c) => c[3] > 0.5); if (first.length) { behind.push(...first.slice(0, 1)); break; } }
        const c = rgba(s.backgroundColor);
        if (c[3] > 0) { behind.push(c); if (c[3] > 0.98) break; }
        // A card is drawn beside its words, not around them.
        // The name of an orb stands under it, on the ground.
        const disc = (x.classList?.contains('cap') && !/^(ring|closed)$/.test(x.parentElement.dataset.look ?? '')) || x.classList?.contains('face') ? x.parentElement.querySelector(':scope > .disc') : null;
        if (disc) { const d = getComputedStyle(disc); const g = [...d.backgroundImage.matchAll(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g)].map((m) => rgba(m[0])); const c = g.at(-1) ?? rgba(d.backgroundColor); if (c[3] > 0.5) { behind.push(c); break; } }
      }
      if (!see) continue;
      const ground = rgba(getComputedStyle(document.body).backgroundColor);
      const bg = behind.reverse().reduce((b, a) => over(a, b), ground);
      const s = getComputedStyle(e);
      // How big it is after all that scales it.
      const box = e.getBoundingClientRect();
      const scale = e.offsetWidth ? box.width / e.offsetWidth : 1;
      const size = parseFloat(s.fontSize) * (scale > 0.02 && Math.abs(scale - 1) > 0.05 ? scale : 1);
      const ink = rgba(s.color);
      const fg = over([ink[0], ink[1], ink[2], ink[3] * fade], bg);
      const [a, b] = [light(fg), light(bg)].sort((x, y) => y - x);
      out.push({ text: text.slice(0, 40), size: +size.toFixed(1), contrast: +((a + 0.05) / (b + 0.05)).toFixed(2), bold: Number(s.fontWeight) >= 700, off: Boolean(e.closest('[disabled]') || e.getRootNode().host?.hasAttribute?.('disabled')), at: [Math.round(r.x), Math.round(r.y)] });
    }
  };
  visit(document.body);
  return out;
});
/** The screens of the browser's own. A ported template has a look that is not ours. */
const SCREENS = {
  home: [], examples: ['examples|'], group: ['hall|'], tasks: ['hall|', 'hall|Task'], task: ['hall|', 'hall|Task', 'hall|t-tiles'], person: ['hall|', 'hall|Person', 'hall|h-mira'], persons: ['hall|', 'hall|Person'],
  notes: ['notes|'], notesIn: ['notes|', 'notes|Note'], library: ['shelf|', 'shelf|Book'], words: ['hall|', 'hall|/?'], node: ['node|'],
};
let count = 0;
for (const [scheme, size, name] of [['dark', BIG, 'dark'], ['light', BIG, 'light'], ['dark', PHONE, 'phone-dark'], ['light', PHONE, 'phone-light']]) {
  const p = await open(size, scheme, `${name}-`, { look: 'system' });
  if (size === BIG) ok(`${name}: the look can follow the system`, (await p.page.evaluate(() => document.documentElement.dataset.look)) === `glow-${name}`);
  const small = [];
  const pale = [];
  for (const [screen, path] of Object.entries(SCREENS)) {
    if (path[0] === 'node|') await p.page.evaluate(() => window.browser.plane.go(['home', 'node|'])), await p.settle();
    else await p.go(...path);
    await p.settle(500);
    await p.shot(`${String(Object.keys(SCREENS).indexOf(screen) + 1).padStart(2, '0')}-${screen}`);
    const seen = await written(p);
    count += seen.length;
    small.push(...seen.filter((t) => t.size < 10.9).map((t) => ({ screen, ...t })));
    pale.push(...seen.filter((t) => !t.off && t.contrast < (t.size >= 24 || (t.bold && t.size >= 18.6) ? 3 : 4.5)).map((t) => ({ screen, ...t })));
  }
  ok(`${name}: nothing is written smaller than 11 px`, small.length === 0, small.slice(0, 6));
  ok(`${name}: every word stands out from what is behind it (4.5 to 1, large ones 3 to 1)`, pale.length === 0, pale.slice(0, 6));
  ok(`${name}: no errors`, p.errors.length === 0, p.errors);
  await p.page.context().close();
}
console.log(`     ${count} texts measured`);

const p = await open(BIG, 'light', 'use-');
ok('without a choice it is Glow, dark, whatever the system says', (await p.page.evaluate(() => document.documentElement.dataset.look)) === 'glow-dark');
const { page } = p;
const shown = () => page.evaluate(() => [...document.querySelectorAll('.frame')].filter((f) => { const d = f.querySelector('.disc'); const s = getComputedStyle(d); return getComputedStyle(f).visibility !== 'hidden' && Number(s.opacity) > 0.05; }).map((f) => f.dataset.path.split('/').at(-1)));

// ---- the first level ----
ok('the first level: me in the middle, and no demonstration beside it', (await page.locator('.hearth').isVisible()) && (await p.circles('home')).map((c) => c.name).join() === 'Examples', await p.circles('home'));
const mid = await page.locator('.hearth .dot').boundingBox();
ok('in the middle of the window', Math.abs(mid.x + mid.width / 2 - 720) < 2);
ok('no line of numbers at the bottom', !(await page.locator('.meter').isVisible()));
await p.go('hall|');
await p.settle(400);
const seen = await shown();
ok('a place one is in fills the window: neither its own circle nor what stands beside it is drawn', !seen.includes('hall|') && !seen.some((i) => ['notes|', 'shelf|', 'examples|'].includes(i)) && seen.includes('hall|Task'), seen);
ok('it says whose it is, at the same place in every place', /Shared · 5 people/.test(await page.locator('.horizon').innerText()));
await p.go('notes|');
ok('only me', /Only me/.test(await page.locator('.horizon').innerText()));
await p.go('shelf|');
ok('read only', /Read only/.test(await page.locator('.horizon').innerText()));
// ---- one sees at once in which space one is ----
const ground = () => page.evaluate(() => [...document.querySelectorAll('.of-space')].filter((e) => e.style.opacity !== '0').map((e) => ({ of: e.dataset.space, cover: e.hasAttribute('data-cover'), light: Number(e.style.opacity) })));
await p.go();
ok('the first level has the page of the theme behind it, and no space', (await ground()).length === 0, await ground());
const behind = [];
for (const way of [['hall|'], ['hall|', 'hall|Task'], ['hall|', 'hall|Task', 'hall|t-tiles'], ['notes|']]) { await p.go(...way); behind.push(...(await ground())); }
ok('a space brings its own ground, its picture when it has one, which stays with it all the way down and gets dimmer', behind.length === 4 && behind.slice(0, 3).every((g) => g.of === 'hall|' && g.cover) && behind[0].light > behind[1].light && behind[1].light > behind[2].light && behind[3].of === 'notes|' && !behind[3].cover, behind);
ok('and the bar has its orb and its name on every level', await (async () => { await p.go('hall|', 'hall|Task', 'hall|t-tiles'); return (await page.locator('.bar [data-orb]').count()) === 1 && /Hall roof group/.test(await page.locator('.bar').innerText()); })());
// It comes in with the camera, not after it.
await p.go('examples|');
const early = await page.evaluate(async () => { const { plane } = window.browser; const way = plane.go([...plane.currentPath, 'hall|']); await new Promise((r) => setTimeout(r, 150)); const there = Boolean(document.querySelector('.of-space[data-space="hall|"]')) && plane.moving; await way; return there; });
ok('it comes in together with the zoom', early);
// Components tell of keys with events that have no key.
await page.evaluate(() => { for (const at of [window, document.body]) at.dispatchEvent(new Event('keydown', { bubbles: true, composed: true })); });
await p.go('shelf|');

ok('the panel is shut at first', await page.locator('.dock').isHidden());
await p.go('hall|');
await page.locator('.bar [data-talk]').click();
await p.settle(400);
ok('Talk opens in it, and the things keep clear of it', (await page.locator('.dock .side').isVisible()) && (await page.evaluate(() => { const x = document.querySelector('.dock').getBoundingClientRect().x; return [...document.querySelectorAll('.frame.near .disc')].every((d) => d.getBoundingClientRect().right <= x); })));
await page.locator('.dock [data-tab=about]').click();
await p.settle(400);
ok('About is beside it, in the same panel', (await page.locator('.about').isVisible()) && !(await page.locator('.side .panel').isVisible()));
await page.locator('.dock .x').click();
await p.settle(400);

// ---- a choice of the look ----
await page.locator('.bar [data-me]').click();
await page.locator('.mine [data-look=glow-light]').click();
ok('the light side can be chosen', (await page.evaluate(() => document.documentElement.dataset.look)) === 'glow-light');
await page.locator('.mine .shut').click();
await page.reload();
await p.settle(800);
ok('and it is so the next time', (await page.evaluate(() => document.documentElement.dataset.look)) === 'glow-light');
await page.locator('.bar [data-me]').click();
await page.locator('.mine [data-look=system]').click();
await page.locator('.mine .shut').click();

// ---- how big a place is to me ----
const press = async (id) => { const r = await page.evaluate((i) => { const b = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith(`/${i}`)).querySelector('.disc').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height * 0.3, b.width]; }, id); await page.mouse.click(r[0], r[1]); await page.waitForTimeout(250); return r[2]; };
const was = await press('examples|');
await page.locator('.sizes [data-size=large]').click();
await p.settle(700);
ok('three sizes, by hand', (await press('examples|')) > was * 1.25, was);
await page.keyboard.press('Escape');

// ---- the handle ----
await p.go('hall|', 'hall|Task');
await p.settle(400);
const roof = 'hall|t-roof';
const beside = () => page.evaluate((i) => window.browser.world.label(i).kids?.beside, roof);
const bud = page.locator('.frame.near[data-path$="hall|t-roof"] > .kids');
ok('what a task has stands beside it', await beside());
await bud.click();
await p.settle(700);
ok('pressed, it goes back in', (await beside()) === false);
await press(roof);
await page.keyboard.press('Space');
await p.settle(700);
ok('Space on the chosen one does the same', (await beside()) === true);
const b = await bud.boundingBox();
await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
await page.mouse.down();
await page.mouse.move(b.x + 60, b.y - 30, { steps: 6 });
await page.mouse.move(b.x + 90, b.y - 40, { steps: 4 });
await p.shot('pulled');
await page.mouse.up();
await p.settle(700);
ok('and so does pulling it', (await beside()) === false);
await page.keyboard.press('Space');
await p.settle(700);
await page.keyboard.press('t');
await page.waitForTimeout(500);
ok('T turns the chosen card', (await page.locator('.frame.turned').count()) === 1);
await page.keyboard.press('t');
await page.waitForTimeout(500);

// ---- from far down to the start: what is above is never drawn hundreds of times as big, which made the graphics card stand still ----
for (let i = 0; i < 3; i++) {
  await page.evaluate(() => window.browser.world.setMode('coasys|', 'data'));
  await p.go('coasys|', 'coasys|ActionItem', 'coasys|action-0-0-1', 'coasys|topic-0', 'coasys|action-0-0-1', 'coasys|topic-0', 'coasys|action-0-0-1');
  await page.locator('.bar').getByText('Lantern Commons', { exact: true }).first().click();
  await p.settle(300);
  await p.go();
}
ok('from seven levels down to the start, and the page still draws', (await p.at()) === 'home' && await page.evaluate(() => new Promise((r) => { let n = 0; const t = setTimeout(() => r(false), 3000); const f = () => (++n > 20 ? (clearTimeout(t), r(true)) : requestAnimationFrame(f)); f(); })));

// ---- Tidy up ----
// The same group, where one may also delete: what goes leaves a hole.
await page.evaluate((t) => window.browser.world.hold('yard', t), readFileSync(new URL('../trees/data/hall.tree', import.meta.url), 'utf8').replace('NEIGHBOURHOOD hall', 'NEIGHBOURHOOD yard').replace('VALUE edit, VALUE place )', 'VALUE edit, VALUE place, VALUE delete )').replace('MODE tree', 'MODE grow'));
await p.go('yard|', 'yard|Task');
await p.settle(500);
const places = () => page.evaluate(() => JSON.stringify(window.browser.world.links('yard|Task').map((l) => [l.child, l.x.toFixed(4), l.y.toFixed(4)]).sort()));
page.on('dialog', (d) => d.accept());
await p.act('yard', 'EMIT ( DELETE t-hooks )');
await p.act('yard', 'EMIT ( DELETE t-sail )');
await p.settle(700);
const before = await places();
await page.locator('.rail [data-tidy]').click();
await p.settle(300);
const said = await page.locator('.saybar').innerText();
ok('Tidy up says first what it would do, and does nothing yet', /Tidy up would move [1-9]\d* of \d+ things/.test(said) && (await places()) === before, said);
await p.shot('tidy');
const n = Number(/move (\d+)/.exec(said)?.[1] ?? 0);
{
  ok('with an outline where each would go', (await page.locator('.strings rect.plan').count()) === n);
  await page.locator('.saybar .pri').click();
  await p.settle(700);
  const moved = JSON.parse(await places()).filter((x, i) => JSON.stringify(x) !== JSON.stringify(JSON.parse(before)[i])).length;
  ok('then it moves as many as it said', moved === n, [moved, n]);
  await page.locator('.saybar button', { hasText: 'Undo' }).click();
  await p.settle(700);
  ok('and takes it back', (await places()) === before);
}
ok('no errors in the page', p.errors.length === 0, p.errors);

// ---- a phone ----
const m = await open(PHONE, 'dark', 'phone-use-', { hasTouch: true, isMobile: true });
await m.go('hall|');
await m.settle(500);
ok('phone: every group can be reached', (await m.circles('hall|')).filter((c) => c.look === 'soft').length === 5, (await m.circles('hall|')).map((c) => c.name));
ok('phone: nothing is wider than the screen', await m.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth && [...document.querySelectorAll('.frame.near .disc')].every((d) => { const r = d.getBoundingClientRect(); return r.x >= 0 && r.right <= innerWidth; })));
await m.page.locator('.bar [data-talk]').tap();
await m.settle(400);
await m.page.locator('.side we-input input').fill('Is anybody there?');
await m.page.locator('.side we-button').last().tap();
ok('phone: one can read and talk', await m.until(() => document.querySelector('.side [data-lines]')?.innerText.includes('Is anybody there?')));
await m.shot('talk');
await m.page.locator('.dock .x').tap();
await m.settle(300);
await m.page.locator('.tray .kinds button').first().tap();
await m.page.locator('.tray .asking textarea').fill('From the phone');
await m.shot('adding');
await m.page.locator('.tray .asking .go').tap();
await m.settle(500);
await m.go('hall|', 'hall|Task');
ok('phone: and add something', (await m.circles('hall|Task')).some((c) => c.name === 'From the phone'), await m.circles('hall|Task'));
await m.go('hall|');
await m.page.evaluate(() => { const r = [...document.querySelectorAll('.frame.near')].find((e) => e.dataset.path.endsWith('/hall|Task')).querySelector('.disc').getBoundingClientRect(); window.spot = [r.x + r.width / 2, r.y + r.height / 2]; });
await m.page.touchscreen.tap(...(await m.page.evaluate(() => window.spot)));
await m.page.locator('.over [data-open]').tap();
await m.settle(500);
ok('phone: a chosen thing can be opened with a finger', (await m.at()) === 'hall|Task', await m.at());
const small = await m.page.evaluate(() => [...document.querySelectorAll('.bar we-button, .bar button, .tray .kinds button, .frame.near .disc')].map((e) => { const r = e.getBoundingClientRect(); return [e.className || e.tagName, Math.round(r.width), Math.round(r.height)]; }).filter(([, w, h]) => w && Math.min(w, h) < 28));
ok('phone: what one presses is not smaller than 28 px', small.length === 0, small);
ok('phone: no errors', m.errors.length === 0, m.errors);
await browser.close();
end();
