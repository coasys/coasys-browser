/**
 * A page and a panel go with the wheel to their very end, and are not left by it. The page that says what a place is (its "DNA") also
 * with a finger, the keys and its bar; it is left by Esc, by back and by the way at the top. No node is needed; the settings of a node are
 * those of a machine that is not real. The agent and the talk of a node are in `check-ask.mjs`.
 *
 *   PORT=… node scripts/check-wheel.mjs [folder for pictures]
 */
import { counter, launch, person, poll } from './lib.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const browser = await launch();
const kind = (name, more = '') => `    SHAPE\n      NAME ${name}\n      LABEL "${name.toLowerCase()}"\n      WHAT_FOR "What it is for, in a sentence that is as long as people write them"\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n${more}`;
const fields = Array.from({ length: 26 }, (_, i) => `      PROPERTY ( NAME field${i}, TYPE string, WHAT_FOR "What field ${i} says about it" )\n`).join('');
const text = `NEIGHBOURHOOD orchard
  NAME "Orchard"
  WHAT_FOR "Trees we look after together"
  DNA
    MAY ( VALUE dna, VALUE create, VALUE edit, VALUE delete )
${kind('Tree', fields)}${kind('Shrub').replace('What it is for,', `${'It is lower than a tree and wants water in summer. '.repeat(90)}What it is for,`)}${Array.from({ length: 24 }, (_, i) => kind(`Kind${i}`)).join('')}  GROUP
    OF Tree
${Array.from({ length: 60 }, (_, i) => `    RECORD t${i} ( title "Tree ${i}", ${Array.from({ length: 26 }, (_, k) => `field${k} "Something about it ${k}"`).join(', ')}, AT 2026-12-28T04:${10 + (i % 50)} )`).join('\n')}
`;
const PAGE = '.frame.current > .rect';
/** The DNA is no page on the map: it is on the other side of the space. */
const DNA = '.flipside > .page';
/** What goes up and down in a box, the box with it: how far it is, and how far it can go. */
const scrolls = (page, box) => page.evaluate((q) => {
  const all = [...document.querySelectorAll(q)].filter((e) => e.getClientRects().length).flatMap((b) => [b, ...b.querySelectorAll('*')]).filter((n) => n.scrollHeight > n.clientHeight + 1 && n.clientHeight > 30 && /auto|scroll/.test(getComputedStyle(n).overflowY));
  const area = (n) => n.clientHeight * n.clientWidth;
  const n = all.sort((a, b) => area(b) - area(a))[0];
  if (!n) return undefined;
  const r = n.getBoundingClientRect();
  return { top: Math.ceil(n.scrollTop), max: n.scrollHeight - n.clientHeight, x: r.x + r.width / 2, y: r.y + r.height / 2, bar: n.offsetWidth - n.clientWidth, name: n.className };
}, box);
const where = (page) => page.evaluate(() => { const { plane, flip } = window.browser; return `${plane.currentPath.join(' > ')} ${plane.moving} ${flip.at?.word}`; });

/** Turn the wheel over it till it goes no further, and then as often again: at its end, and one is where one was. */
async function wheel(p, name, box, over) {
  const { page } = p;
  const at = await where(page);
  const before = await scrolls(page, box);
  if (!before) return ok(`${name}: there is something to go down to`, false, box);
  await page.mouse.move(over?.[0] ?? before.x, over?.[1] ?? before.y);
  let last = -1;
  for (let i = 0; i < 80; i++) {
    for (let k = 0; k < 4; k++) await page.mouse.wheel(0, 240);
    await page.waitForTimeout(60);
    const now = await scrolls(page, box);
    if (!now || now.top === last) break;
    last = now.top;
  }
  for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 240), await page.waitForTimeout(20);
  await page.waitForTimeout(350);
  const [now, still] = [await scrolls(page, box), await where(page)];
  ok(`${name}: the wheel goes to its very end, and leads nowhere else`, still === at && now && now.top >= now.max - 1, [at, still, before, now]);
  for (let i = 0; i < 80 && still === at && (await scrolls(page, box))?.top; i++) { for (let k = 0; k < 4; k++) await page.mouse.wheel(0, -240); await page.waitForTimeout(40); }
  for (let i = 0; i < 6; i++) await page.mouse.wheel(0, -240);
  await page.waitForTimeout(300);
  ok(`${name}: and back to its beginning, where one stays too`, (await where(page)) === at && (await scrolls(page, box))?.top === 0, [at, await where(page), await scrolls(page, box)]);
}
/** The last thing on the page is all in the window, and nothing of the browser lies on it. */
const lastSeen = (page) => page.evaluate(() => {
  const box = document.querySelector('.flipside > .page');
  const all = [...box.querySelectorAll('.dna button, .dna p, .dna summary, .dna .river g[data-word]')].filter((e) => e.checkVisibility({ contentVisibilityAuto: true, visibilityProperty: true }) && !e.closest('.dna-side'));
  const e = all.reduce((a, b) => (b.getBoundingClientRect().bottom >= a.getBoundingClientRect().bottom ? b : a));
  const r = e.getBoundingClientRect();
  const hit = document.elementFromPoint(r.x + Math.min(r.width / 2, 60), r.y + r.height / 2);
  return { text: e.textContent, bottom: Math.round(r.bottom), high: innerHeight, on: Boolean(hit && (e.contains(hit) || hit.contains(e))), hit: hit?.className };
});

async function big(width, height) {
  const size = `${width}x${height}`;
  const context = await browser.newContext({ viewport: { width, height } });
  const p = await person(context, { shots, name: `${size}-`, shut: true, one: true, query: 'machine=1' });
  const { page } = p;
  await page.evaluate((t) => window.browser.world.hold('orchard', t), text);
  const dna = async () => { await p.go('orchard|', 'orchard|/?@own'); await poll(async () => (await page.locator(`${DNA} .river g[data-word]`).count()) > 10); await p.settle(200); };

  // ---- the page that says what a place is ----
  await dna();
  await p.shot('dna');
  await wheel(p, `${size}, the DNA page`, DNA);
  await wheel(p, `${size}, the DNA page, from its edge`, DNA, [6, height - 60]);
  for (let i = 0; i < 30; i++) await page.mouse.wheel(0, 400), await page.waitForTimeout(20);
  await page.waitForTimeout(300);
  const l = await lastSeen(page);
  ok(`${size}, the DNA page: at the end its last line is in the window, and nothing lies on it`, l.bottom <= l.high && l.on, l);
  await p.shot('dna-end');
  await dna();
  const top = async () => (await scrolls(page, DNA)).top;
  const key = async (k) => { await page.keyboard.press(k); await page.waitForTimeout(900); return top(); };
  await key('Home');
  const [a, b, c, d, e, f] = [await key('ArrowDown'), await key('PageDown'), await key('Space'), await key('End'), await key('PageUp'), await key('Home')];
  const { max } = await scrolls(page, DNA);
  ok(`${size}, the DNA page: with the keys, as any page`, a > 0 && b > a && c >= b && d >= max - 1 && e < d && f === 0, { a, b, c, d, e, f, max });
  ok(`${size}: and the keys lead nowhere else`, (await p.at()) === 'orchard|/?@own', await p.at());
  await page.keyboard.down('Control');
  for (let i = 0; i < 10; i++) await page.mouse.wheel(0, 120), await page.waitForTimeout(20);
  await page.keyboard.up('Control');
  await page.waitForTimeout(700);
  ok(`${size}, the DNA page: two fingers on a touch pad do not lead out either`, (await p.at()) === 'orchard|/?@own', await p.at());
  await page.keyboard.press('Escape');
  await p.settle();
  ok(`${size}, the DNA page: Esc leaves it`, (await p.at()) === 'orchard|', await p.at());
  await dna();
  await page.locator('.bar [data-went=back]').click();
  await p.settle();
  ok(`${size}, the DNA page: back leaves it`, (await p.at()) !== 'orchard|/?@own', await p.at());
  await dna();
  await page.locator('.bar').getByText('Orchard', { exact: true }).click();
  await p.settle();
  ok(`${size}, the DNA page: the way at the top leaves it`, (await p.at()) === 'orchard|', await p.at());

  // ---- the others ----
  await p.go('orchard|', 'orchard|/?Shrub');
  await wheel(p, `${size}, the page of a kind`, DNA);
  await dna();
  await page.evaluate(() => window.browser.world.onDeed('orchard', 'edit Tree'));
  await page.waitForSelector('dialog.kind');
  for (let i = 0; i < 9; i++) await page.locator('dialog.kind button', { hasText: /a field|more field/i }).first().click({ timeout: 2000 });
  await wheel(p, `${size}, the form of a kind`, 'dialog.kind');
  await page.locator('dialog.kind button', { hasText: 'Close' }).click();
  await p.go('orchard|');
  await page.evaluate(() => window.browser.mode('list'));
  await p.settle(600);
  await wheel(p, `${size}, the list`, PAGE);
  await page.evaluate(() => window.browser.mode('data'));
  await p.settle(600);
  await page.evaluate(() => window.browser.open('outline'));
  await p.settle(500);
  // A thing with nothing inside has no arrow one can press. The list still goes down.
  const arrow = page.locator('.outline .arrow:visible');
  if (await arrow.count()) await arrow.first().click({ timeout: 2000 });
  await page.waitForTimeout(300);
  await wheel(p, `${size}, the outline`, '.outline');
  await page.evaluate(() => { const { map, world, plane } = window.browser; map.choose(world.map(plane.current).things.find((t) => t.id === 'orchard|t3').id); });
  await p.settle(500);
  await poll(async () => !(await page.evaluate(() => window.browser.plane.moving)));
  await wheel(p, `${size}, what is chosen`, '.inspector');
  await page.evaluate(() => window.browser.hands.choosing());
  await p.go('coasys|');
  await page.evaluate(() => window.browser.open('talk'));
  await p.settle(400);
  if (await scrolls(page, '.side')) await wheelTalk(p, size);
  ok(`${size}: nothing went wrong on the page`, !p.errors.length, p.errors);
  await context.close();
}
/** The settings, area by area. */
async function settings(width, height) {
  const size = `${width}x${height}`;
  const context = await browser.newContext({ viewport: { width, height } });
  const p = await person(context, { shots, name: `${size}-`, shut: true, one: true, query: 'machine=1' });
  const { page } = p;
  const PAGE = '.layer[open]';
  const areas = ['host', 'app', 'keys', 'ai', 'backup', 'start', 'log', 'machine', 'look', 'shortcuts', 'kept'];
  let tried = 0;
  for (const go of areas) {
    await page.evaluate((n) => window.browser.toPlace(n), go);
    // It is looked at where it stands, and not while it slides up.
    await page.waitForFunction(() => { const d = document.querySelector('.layer[open]'); return d && d.getAnimations().length === 0 && d.getBoundingClientRect().top < 60; });
    await page.waitForTimeout(250);
    const s = await scrolls(page, PAGE);
    if (!s) {
      const at = await where(page);
      await page.mouse.move(width / 2, height / 2);
      for (let i = 0; i < 8; i++) await page.mouse.wheel(0, 240), await page.waitForTimeout(20);
      await page.waitForTimeout(500);
      ok(`${size}, settings, ${go}: it is all in the window, and the wheel does not lead out of it`, (await where(page)) === at, await where(page));
    } else tried++, await wheel(p, `${size}, settings, ${go}`, PAGE);
  }
  ok(`${size}: settings that are longer than the window were among them`, tried > 0, areas);
  ok(`${size}: nothing went wrong on the page`, !p.errors.length, p.errors);
  await context.close();
}
/** The newest line is at the end already: there it goes up first. */
async function wheelTalk(p, size) {
  const { page } = p;
  const at = await where(page);
  const s = await scrolls(page, '.side');
  await page.mouse.move(s.x, s.y);
  for (const by of [-240, 240]) for (let i = 0; i < 30; i++) await page.mouse.wheel(0, by), await page.waitForTimeout(12);
  await page.waitForTimeout(300);
  ok(`${size}, the talk: the wheel over it moves nothing else`, (await where(page)) === at, await where(page));
}
/** A finger: down, up along the page, and let go. */
async function finger(cdp, page, x, from, to) {
  const t = (type, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  await t('touchStart', from);
  for (let i = 1; i <= 12; i++) await t('touchMove', from + ((to - from) * i) / 12), await page.waitForTimeout(12);
  await t('touchEnd');
  await page.waitForTimeout(120);
}
async function phone() {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const p = await person(context, { shots, name: 'phone-', shut: true, one: true, query: 'machine=1' });
  const { page } = p;
  const cdp = await context.newCDPSession(page);
  await page.evaluate((t) => window.browser.world.hold('orchard', t), text);
  const swipe = async (name, PAGE = '.frame.current > .rect') => {
    const at = await where(page);
    let last = -1;
    for (let i = 0; i < 70; i++) { await finger(cdp, page, 195, 640, 120); const s = await scrolls(page, PAGE); if (!s || s.top === last) break; last = s.top; }
    await page.waitForTimeout(600);
    for (let i = 0; i < 3; i++) await finger(cdp, page, 195, 640, 120);
    await page.waitForTimeout(400);
    const s = await scrolls(page, PAGE);
    ok(`phone, ${name}: a finger goes to its very end, and leads nowhere else`, (await where(page)) === at && s && s.top >= s.max - 1, [at, await where(page), s]);
  };
  await p.go('orchard|', 'orchard|/?@own');
  await poll(async () => (await page.locator(`${DNA} .river g[data-word]`).count()) > 10);
  await swipe('the DNA page', DNA);
  const l = await lastSeen(page);
  ok('phone, the DNA page: at the end its last line is in the window, and nothing lies on it', l.bottom <= l.high && l.on, l);
  await p.shot('dna-end');
  await p.go('orchard|', 'orchard|/?Shrub');
  await swipe('the page of a kind', DNA);
  await page.evaluate(() => window.browser.plane.go(['home', window.browser.world.node]));
  await p.settle(700);
  if (await scrolls(page, PAGE)) await swipe('the settings');
  ok('phone: nothing went wrong on the page', !p.errors.length, p.errors);
  await context.close();
}
/** The pages of a node that hosts others: a node that is not real, with more people than the window holds. */
async function hosting(width, height) {
  const size = `hosting, ${width}x${height}`;
  const context = await browser.newContext({ viewport: { width, height } });
  await context.addInitScript(() => {
    const users = Array.from({ length: 40 }, (_, i) => ({ did: `did:guest${i}`, email: `guest${i}@example.com`, lastSeen: new Date().toISOString(), perspectiveCount: i, remainingCredits: '4', freeAccess: false }));
    const table = { 'user.currentSession': { role: 'operator', did: 'did:op', email: '', stage: 'ready', modeConfirmed: true, setupDone: true, verified: true }, 'user.multiUserEnabled': true, 'user.list': users, 'runtime.hostRates': Array.from({ length: 20 }, (_, i) => ({ description: `r${i}`, label: `Rate ${i}`, priceInHOT: 0.05, per: 'per token', saved: true })), 'runtime.config': { values: {} } };
    window.__coasysRpc = { call: async (type) => table[type] ?? null };
  });
  const page = await context.newPage();
  await page.goto(`http://127.0.0.1:${process.env.PORT}/`);
  await page.waitForSelector('[data-host-layer] [aria-label="Dashboard"]', { timeout: 20000 });
  for (const name of ['users', 'prices']) {
    await page.click(`[data-go="${name}"]`);
    await page.waitForSelector(`[data-host-page="${name}"]`);
    await page.waitForTimeout(400);
    await wheel({ page }, `${size}, ${name}`, '[data-host-layer]');
  }
  await context.close();
}
/** The bar itself: a browser under test has none, so this one is told to have it. */
async function bar() {
  const { ARGS, chromium, OLD } = await import('./lib.mjs');
  const own = await chromium.launch({ executablePath: process.env.CHROME || '/usr/bin/chromium', args: ARGS, ignoreDefaultArgs: ['--hide-scrollbars'] });
  const context = await own.newContext({ viewport: { width: 1280, height: 720 } });
  await context.addInitScript(OLD);
  const p = await person(context, { shots, name: 'bar-', shut: true, one: true });
  const { page } = p;
  await page.evaluate((t) => window.browser.world.hold('orchard', t), text);
  await p.go('orchard|', 'orchard|/?@own');
  await poll(async () => (await page.locator(`${DNA} .river g[data-word]`).count()) > 10);
  const s = await scrolls(page, DNA);
  const r = await page.locator(DNA).boundingBox();
  await p.shot('dna');
  const x = r.x + r.width - s.bar / 2;
  await page.mouse.move(x, r.y + 20);
  await page.mouse.down();
  await page.mouse.move(x, r.y + r.height + 40, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(300);
  const now = await scrolls(page, DNA);
  ok('the DNA page has a bar, and pulled down it goes to the very end', s.bar >= 6 && now.top >= now.max - 1 && (await p.at()) === 'orchard|/?@own', [s, now, await p.at()]);
  await own.close();
}
await Promise.all([big(1440, 900), big(1280, 720), settings(1440, 900), settings(1280, 720), hosting(1280, 720), phone(), bar()]);
await browser.close();
end();
