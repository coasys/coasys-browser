/**
 * What is mine: I and my device on the line of the home, in the corner of a place, and my side when it comes up. Over places that are
 * only trees, with nobody else and no node. The page has to be served: `scripts/serve.sh`. The parts run beside each other, each on a
 * page of its own; what counts time runs alone, at the end.
 *
 * With `AD4M_WORLD` (`people-world.mjs`) it also counts what one reaches when signed in, and sees a host that goes away.
 *
 *   PORT=… node scripts/check-land.mjs [folder for pictures]        ONLY=home,corner … runs some of the parts
 */
import { existsSync, readFileSync } from 'node:fs';
import { put } from './home-places.mjs';
import { counter, inCall, launch, person, toApp, toSettings, WORDS } from './lib.mjs';
import { measureWay } from './measure-way.mjs';
import { written } from './written.mjs';
const { ok, end } = counter();
const shots = process.argv[2];
const only = process.env.ONLY?.split(',');
const browser = await launch();
const SIZES = { d: { width: 1440, height: 900 }, xl: { width: 2000, height: 1050 }, low: { width: 1280, height: 600 }, m: { width: 390, height: 844 } };
const HOST = 'https://host.example';
/** A page with so many places on a host, or signed out with none. */
const open = async (size, n, { look = 'dark', at = HOST, ...more } = {}) => {
  const context = await browser.newContext({ viewport: SIZES[size], colorScheme: look, ...more });
  await context.addInitScript((l) => localStorage.setItem('look', l), `glow-${look}`);
  const p = await person(context, { shots, name: `land-${size}-${look}-${n}-`, shut: true });
  if (n) await put(p.page, n, at);
  await p.settle(600);
  return p;
};
const boxOf = (page, q) => page.locator(q).first().evaluate((e) => { const r = e.getBoundingClientRect(); return { left: r.x, right: r.right, top: r.y, bottom: r.bottom, x: r.x + r.width / 2, y: r.y + r.height / 2, d: r.width }; });
/** All that is mine stands where it goes to: however slow the computer is, nothing is looked at on its way. */
const still = async (page) => {
  await page.waitForTimeout(120);
  await page.waitForFunction(() => { const at = [...document.querySelectorAll('.my-ring, .my-land, .my-hill, .dock, .askline')].map((e) => { const r = e.getBoundingClientRect(); return `${r.x} ${r.y} ${r.width}`; }).join(); const same = at === window.stoodAt; window.stoodAt = at; const runs = document.getAnimations().some((a) => a.playState === 'running' && a.effect?.target?.closest?.('.my-me, .my-dev, .my-land, .my-slab, .my-hill, .dock')); return same && !runs && !window.browser.plane.moving && !document.documentElement.hasAttribute('data-my-glide') && !document.documentElement.dataset.mySail; }, null, { polling: 90, timeout: 15000 });
};
const over = (a, b) => Math.min(a.right - b.left, b.right - a.left, a.bottom - b.top, b.bottom - a.top);
const parts = {};

// ---- 1: on the line of the home ----
parts.home = async () => {
  await Promise.all(['d', 'xl', 'low', 'm'].flatMap((size) => ['dark', 'light'].map(async (look) => {
    const p = await open(size, 12, { look });
    const { page } = p;
    const tag = `home, ${size}, ${look}`;
    const [me, dev] = [await boxOf(page, '[data-my=me]'), await boxOf(page, '[data-my=device]')];
    const line = await page.evaluate(() => { const s = window.browser.world.land.shore; return document.querySelector('.landed > svg').getBoundingClientRect().y + s.line - s.bow; });
    ok(`${tag}: I stand in the middle of the line, with my device`, Math.abs(me.x - SIZES[size].width / 2) < 2 && Math.abs(me.y - line) < 2 && dev.x > me.x && Math.abs(dev.y - line) < 24, [me, dev, line]);
    const hits = await page.evaluate(() => {
      const r = (e) => e.getBoundingClientRect();
      const mine = [...document.querySelectorAll('.my-ring, .my-words:not([data-quiet] *) > *')].map((e) => [e.textContent || e.dataset.my, r(e)]).filter(([, b]) => b.width);
      const rest = [...document.querySelectorAll('.onland .orb, .onland .under-it > *, .land-words button, .land-words .side')].map((e) => [e.textContent || e.getAttribute('aria-label'), r(e)]).filter(([, b]) => b.width);
      return mine.flatMap(([a, x]) => rest.filter(([, y]) => Math.min(x.right - y.left, y.right - x.left, x.bottom - y.top, y.bottom - x.top) > 1).map(([b]) => `${a} / ${b}`));
    });
    ok(`${tag}: no place, word or button lies on us`, !hits.length, hits);
    const said = await page.locator(size === 'm' ? '.my-me' : '.my-dev').innerText();
    ok(`${tag}: the host has its name, and says how it is doing`, /host\.example/.test(said) && /connected/i.test(said), said);
    const w = (await written(page)).filter((t) => t.size < 10.9 || (!t.off && t.contrast < (t.size >= 24 ? 3 : 4.5)));
    ok(`${tag}: all is to be read`, !w.length, w.slice(0, 3));
    await p.shot('home');
    ok(`${tag}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  })));
};
parts.known = async () => {
  const p = await open('d', 12);
  const { page } = p;
  ok('nothing is made up: without a name I am “Me”, and there is no other device', (await page.locator('.my-me .my-words b').innerText()) === 'Me' && (await page.locator('.my-dev').count()) === 1);
  const place = await page.evaluate(() => window.browser.world.land.stays.find((s) => s.side === 'mine').id);
  const shared = await page.evaluate(() => window.browser.world.land.stays.find((s) => s.side === 'out' && !s.far).id);
  await p.go(place);
  ok('a private place says whose it is and where it is kept', (await page.locator('.horizon b').innerText()) === 'Only me · on host.example', await page.locator('.horizon b').innerText());
  await p.go(shared);
  ok('a shared one says with how many', /^Shared · \d people$/.test(await page.locator('.horizon b').innerText()), await page.locator('.horizon b').innerText());
  await page.evaluate(() => { const { world } = window.browser; world.hold('carrier', 'NODE carrier\n  ADDRESS "http://127.0.0.1:1"\n  ME did:x:me\n'); });
  await p.go(place);
  ok('on this computer it says so', (await page.locator('.horizon b').innerText()) === 'Only me · on this computer', await page.locator('.horizon b').innerText());
  ok('known: no errors', !p.errors.length, p.errors);
  await page.context().close();
};
parts.out = async () => {
  await Promise.all(['d', 'm'].map(async (size) => {
    const p = await open(size, 0);
    const { page } = p;
    ok(`signed out, ${size}: an empty ring, and no device`, (await page.locator('.my-me[data-empty]').count()) === 1 && !(await page.locator('.my-dev').isVisible()) && !(await page.locator('.my-me .my-words').innerText()).trim());
    const [ring, begin] = [await boxOf(page, '[data-my=me]'), await boxOf(page, '.land-words .none:nth-of-type(2), .land-words .none:last-of-type')];
    ok(`signed out, ${size}: it lies on nothing that is said there`, over(ring, begin) <= 0, [ring, begin]);
    await page.locator('[data-my=me]').click();
    ok(`signed out, ${size}: it leads to how the app looks and to signing in`, (await page.locator('dialog.mine [data-look]').count()) === 3 && (await page.locator('dialog.mine').getByRole('button', { name: 'Connect' }).isVisible()));
    await p.shot('out');
    ok(`signed out, ${size}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }));
};

// ---- 2: in the corner of a place ----
const places = (page) => page.evaluate(() => { const { stays } = window.browser.world.land; return { mine: stays.find((s) => s.side === 'mine')?.id, out: stays.find((s) => s.side === 'out' && !s.far)?.id }; });
/** What is drawn at the lower edge, and what of it lies on another. */
const clash = (page) => page.evaluate(() => {
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.width > 1 && e.checkVisibility({ opacityProperty: true, visibilityProperty: true }) && r.top < innerHeight; };
  const all = [...document.querySelectorAll('.my-ring, .my-tip, .ask-row > *:not([hidden]), .tools button, .zoomer, .map-legend, .map-tilt button, .horizon b, .sift button, .dock:not([hidden]), .call')].filter(seen).map((e) => [e.getAttribute('aria-label') || e.className || e.textContent, e.getBoundingClientRect(), e]);
  return all.flatMap(([a, x, e], i) => all.slice(i + 1).filter(([, y, f]) => !e.contains(f) && !f.contains(e) && !(e.matches('.my-ring') && f.matches('.my-ring')) && Math.min(x.right - y.left, y.right - x.left, x.bottom - y.top, y.bottom - x.top) > 2).map(([b]) => `${a} / ${b}`));
});
parts.corner = async () => {
  await Promise.all(['d', 'xl', 'low', 'm'].map(async (size) => {
    const p = await open(size, 12, { look: size === 'xl' ? 'light' : 'dark' });
    const { page } = p;
    const v = SIZES[size];
    const at = await places(page);
    ok(`${size}: the bar has no gear and no round sign`, !(await page.locator('.bar [data-node], .bar [data-me]').count()));
    for (const [kind, id] of Object.entries(at)) {
      await p.go(id);
      await still(page);
      const [me, dev, hill] = [await boxOf(page, '.my-me .my-ring'), await boxOf(page, '.my-dev .my-ring'), await boxOf(page, '.my-hill')];
      ok(`${size}, ${kind}: I stand at the lower right with my device, on the hill`, me.right > v.width - 130 && dev.right <= v.width && me.bottom < v.height && me.top > v.height - 110 && hill.right >= v.width - 1 && dev.x > me.x, [me, dev, hill]);
      const lies = await clash(page);
      ok(`${size}, ${kind}: nothing at the lower edge lies on another`, !lies.length, lies);
      ok(`${size}, ${kind}: ${kind === 'mine' ? 'there is no green line where all is mine' : 'the edge of my land is green'}`, (await page.evaluate(() => document.documentElement.hasAttribute('data-my-own'))) === (kind === 'mine'));
      await p.shot(`corner-${kind}`);
    }
    await page.locator('.my-corner').focus();
    ok(`${size}: it says who and where to who can not see it`, /My side: me, host\.example, connected/.test(await page.locator('.my-corner').getAttribute('aria-label')), await page.locator('.my-corner').getAttribute('aria-label'));
    await page.mouse.move(v.width - 80, v.height - 40);
    await page.waitForTimeout(900);
    ok(`${size}: a pointer that rests there opens nothing`, !(await page.locator('dialog[open]').count()) && !(await page.evaluate(() => document.documentElement.dataset.myLift)));
    await p.go();
    await still(page);
    ok(`${size}: at home I am on the line again`, Math.abs((await boxOf(page, '.my-me .my-ring')).x - v.width / 2) < 2);
    ok(`${size}: corner: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }));
};
/** With the panel of a chosen thing, the line that is written in, and a phone where one writes. */
parts.panel = async () => {
  const p = await open('d', 12);
  const { page } = p;
  const at = await places(page);
  await p.go(at.out);
  await still(page);
  const before = { me: await boxOf(page, '.my-me .my-ring'), zoom: await boxOf(page, '.zoomer'), ask: await boxOf(page, '.askline') };
  await page.evaluate((id) => { const { hands, world, plane } = window.browser; const l = world.links(plane.current)[0]; hands.choosing(l.child); }, at.out);
  await still(page);
  const [dock, me, ask] = [await boxOf(page, '.dock'), await boxOf(page, '.my-me .my-ring'), await boxOf(page, '.askline')];
  ok('the panel of a chosen thing moves me and the line to its left', dock.d > 300 && me.right < dock.left && ask.right < me.left && Math.abs(before.me.x - me.x - dock.d) < 2, [dock, me, ask]);
  const zoom = await page.locator('.zoomer').isVisible() ? await boxOf(page, '.zoomer') : undefined;
  ok('and minus and plus with us, above me', !zoom || (zoom.right < dock.left && zoom.bottom <= me.top + 4), [zoom, me]);
  const lies = await clash(page);
  ok('with the panel nothing lies on another', !lies.length, lies);
  await p.shot('panel');
  await page.evaluate(() => window.browser.hands.choosing());
  await still(page);
  ok('shut, all is where it was', Math.abs((await boxOf(page, '.my-me .my-ring')).x - before.me.x) < 2);
  ok('panel: no errors', !p.errors.length, p.errors);
  await page.context().close();
  const m = await open('m', 12, { hasTouch: true });
  await m.go('examples|', 'hall|');
  await still(m.page);
  await m.page.locator('.askline textarea').focus();
  await m.page.waitForTimeout(200);
  const row = await boxOf(m.page, '.askline textarea');
  ok('phone: while one writes the line has the row, and I am away', !(await m.page.locator('.my-me .my-ring').isVisible()) && row.right > 300, row);
  await m.page.locator('.askline textarea').blur();
  await m.page.waitForTimeout(200);
  ok('phone: then I am there again', await m.page.locator('.my-me .my-ring').isVisible());
  await m.page.context().close();
};
/** All that the round sign and the gear led to, counted before they went. */
const LED = { looks: ['Light', 'Dark', 'As the system'], areas: ['Overview', 'Account', 'Appearance', 'AI & connections', 'Devices', 'Advanced'] };
const led = async (p, tag) => {
  const { page } = p;
  await toApp(page);
  const looks = await page.locator('dialog.mine [data-look]').allInnerTexts();
  const ways = await page.locator('dialog.mine [data-way]').allInnerTexts();
  await page.locator('dialog.mine .shut').click();
  await toSettings(page);
  await p.settle(900);
  const nav = (await page.locator('.frame.current .sheet nav button[data-go]').allInnerTexts()).map((t) => t.split('\n')[0]);
  const missing = [...LED.looks.filter((l) => !looks.includes(l)), ...LED.areas.filter((a) => !nav.includes(a))];
  ok(`${tag}: all that the round sign and the gear led to is reached`, !missing.length && ways.length >= 2, { missing, looks, ways, nav });
};
parts.reach = async () => {
  const p = await open('d', 0);
  await led(p, 'signed out, at home');
  await p.go('examples|', 'coasys|');
  await still(p.page);
  ok('signed out, in a place: an empty ring in the corner', (await p.page.locator('.my-me[data-empty]').count()) === 1 && (await p.page.locator('.my-corner').isVisible()));
  await led(p, 'signed out, in a place');
  await p.go('examples|', 'coasys|');
  await still(p.page);
  await toSettings(p.page, 'connection');
  ok('and it leads to signing in', await p.page.locator('.ad4m dialog').isVisible());
  await p.page.context().close();
  const file = `${process.env.AD4M_WORLD ?? ''}/world.json`;
  if (!process.env.AD4M_WORLD || !existsSync(file)) return console.log('     no AD4M_WORLD: signed in, and a host that goes away, are not looked at');
  const { mira } = JSON.parse(readFileSync(file, 'utf8'));
  const q = await person(await browser.newContext({ viewport: SIZES.d }), { url: mira.url, token: mira.token, shut: true, query: 'machine=1' });
  await q.until(() => window.browser?.world.links('home').length > 1, null, 20000);
  await q.settle(700);
  await led(q, 'signed in, at home');
  await q.page.locator('.frame.current .sheet nav button[data-go$="|account"]').click();
  await q.page.waitForTimeout(500);
  ok('signing out is in Account', /Log out/.test(await q.page.locator('.frame.current .sheet main').innerText()) || /Disconnect/.test(await q.page.locator('.frame.current .sheet main').innerText()));
  await q.page.locator('.frame.current .sheet nav button[data-go$="|advanced"]').click();
  await q.page.waitForTimeout(500);
  ok('the backup is in Advanced', /Backup/.test(await q.page.locator('.frame.current .sheet main').innerText()));
  ok('camera and microphone are in Advanced', /Camera & microphone/i.test(await q.page.locator('.frame.current .sheet main').innerText()));
  await q.go();
  await q.page.locator('[data-my=device]').click();
  await q.settle(900);
  ok('my device leads to its page', /This computer|Host|Devices/.test(await q.page.locator('.frame.current .sheet nav [aria-current]').innerText()), await q.page.locator('.frame.current .sheet nav').innerText());
  await q.go();
  const place = (await places(q.page)).out;
  await q.go(place);
  await still(q.page);
  await q.page.evaluate(() => { const { rpc } = window.node; for (const f of rpc.turns) f(false); });
  ok('a host that does not answer is said without a press', await q.until(() => /doesn’t answer/.test(document.querySelector('.my-tip[data-says]')?.textContent ?? ''), null, 6000));
  await q.page.waitForTimeout(300);
  ok('in words one sees', await q.page.locator('.my-tip').isVisible());
  await q.page.evaluate(() => { const { rpc } = window.node; for (const f of rpc.turns) f(true); });
  ok('and is gone when it is back', await q.until(() => !document.querySelector('.my-tip[data-says]'), null, 3000));
  ok('signed in: no errors', !q.errors.length, q.errors);
  await q.page.context().close();
};

// ---- 3: a press brings my side up ----
const state = (page) => page.evaluate(() => ({ my: document.documentElement.dataset.my, up: document.documentElement.hasAttribute('data-my-up'), at: window.browser.plane.current, focus: document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || document.activeElement?.tagName }));
const lift = async (page) => { await page.locator('.my-corner').click(); await still(page); };
/** What of my side is drawn, whether it is in the window, and what of it lies on another. */
const mineClash = (page) => page.evaluate(() => {
  const words = [...document.querySelectorAll('.my-me .my-words > *, .my-dev:not([data-quiet]) .my-words > *, .my-title, .my-acts > *, .my-place, .my-hid, .my-none, .my-down, .my-me > .my-ring, .my-dev > .my-ring')].map((e) => [e.getAttribute('aria-label') || e.textContent || e.className, e.getBoundingClientRect(), e]).filter(([, r]) => r.width);
  const lies = words.flatMap(([a, x, e], i) => words.slice(i + 1).filter(([, y, f]) => !(e.matches('.my-ring') && f.matches('.my-ring')) && Math.min(x.right - y.left, y.right - x.left, x.bottom - y.top, y.bottom - x.top) > 1).map(([b]) => `${a} / ${b}`));
  const out = words.filter(([, r]) => r.left < 0 || r.right > innerWidth || r.bottom > innerHeight + 1).map(([a]) => a);
  const low = Math.max(...words.filter(([, , e]) => e.matches('.my-place, .my-hid, .my-none, .my-app')).map(([, r]) => r.bottom));
  return { lies, out, top: document.querySelector('.my-land').getBoundingClientRect().top, below: innerHeight - low };
});
parts.side = async () => {
  await Promise.all([['d', 12, 'dark'], ['xl', 12, 'light'], ['low', 12, 'dark'], ['m', 12, 'dark'], ['d', 40, 'light'], ['m', 40, 'light'], ['low', 40, 'dark']].map(async ([size, n, look]) => {
    const p = await open(size, n, { look });
    const { page } = p;
    const tag = `${size}, ${n} places`;
    const v = SIZES[size];
    const at = await places(page);
    await p.go(at.out);
    await still(page);
    await lift(page);
    const [s, c, me] = [await state(page), await mineClash(page), await boxOf(page, '.my-me .my-ring')];
    ok(`${tag}: a press brings my side up, with me in the middle`, s.my === 'half' && Math.abs(me.x - v.width / 2) < 2, [s, me]);
    ok(`${tag}: it is less than half, and nothing is empty below`, c.top > v.height * 0.5 - 1 && c.below < 70, c);
    ok(`${tag}: nothing on it lies on another or is out of the window`, !c.lies.length && !c.out.length, c);
    ok(`${tag}: one stays in the place, and the line one writes in is put away`, s.at === at.out && !(await page.locator('.askline').isVisible()));
    const w = (await written(page)).filter((t) => t.size < 10.9 || (!t.off && t.contrast < (t.size >= 24 ? 3 : 4.5)));
    ok(`${tag}: all of it is to be read`, !w.length, w.slice(0, 3));
    await p.shot('side');
    const mine = await page.evaluate(() => window.browser.world.land.stays.filter((x) => x.side === 'mine').length);
    const shown = await page.locator('.my-place:not(.my-more)').count();
    if (mine > shown) {
      await page.locator('button.my-title').click();
      await still(page);
      const f = await state(page);
      ok(`${tag}: “My private perspectives” goes on, and has all of them`, f.my === 'full' && (await page.locator('.my-place').count()) === mine, [f, mine]);
      const z = await mineClash(page);
      ok(`${tag}: nothing lies on another there`, !z.lies.length, z.lies);
      await p.shot('all');
      await page.locator('.my-back').click({ position: { x: 60, y: 30 } });
      await still(page);
      ok(`${tag}: what is seen of the place leads back to it`, (await state(page)).my === 'corner');
      await lift(page);
    } else ok(`${tag}: all of my places are there, so there is nothing to go on to`, shown === mine && !(await page.locator('button.my-title').count()), [shown, mine]);
    await page.locator('.my-place').first().click();
    await p.settle(700);
    const own = await page.evaluate(() => { const { world, plane } = window.browser; return world.seen(`${plane.current.split('|')[0]}|`).kind; });
    ok(`${tag}: one of my places is gone into from there`, own === 'private' && (await state(page)).my === 'corner', [own, await state(page)]);
    ok(`${tag}: side: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }));
};
/** All ways up and down, with the mouse and with the keys. */
parts.ways = async () => {
  const p = await open('d', 40);
  const { page } = p;
  const at = await places(page);
  await p.go('examples|', 'hall|');
  await still(page);
  const field = page.locator('.askline textarea');
  await field.fill('Who has the');
  await field.focus();
  await lift(page);
  ok('while my side is up what was being written waits', !(await page.locator('.askline').isVisible()) && (await field.inputValue()) === 'Who has the');
  ok('the keys go with it', /my profile/.test((await state(page)).focus), await state(page));
  const reach = [];
  for (let i = 0; i < 30; i++) { reach.push(await page.evaluate(() => { const e = document.activeElement; return e === document.body ? 'body' : e.closest('.my-land, .my-me, .my-dev, .my-corner, .bar, .my-back') ? 'mine' : e.className || e.tagName; })); await page.keyboard.press('Tab'); }
  ok('with Tab one stays on my side and the bar', reach.every((r) => r === 'mine' || r === 'body'), [...new Set(reach)]);
  await page.keyboard.press('Escape');
  await still(page);
  ok('Esc lets it sink, one is still in the place, and goes on writing', (await state(page)).at === 'hall|' && !(await state(page)).up && (await field.inputValue()) === 'Who has the' && (await field.evaluate((e) => e === document.activeElement)), await state(page));
  await field.fill('');
  await page.keyboard.press('Escape');
  await page.keyboard.press('m');
  await still(page);
  ok('M brings it up', (await state(page)).up);
  await page.locator('.my-corner').click();
  await still(page);
  ok('the same corner lets it sink, and has the keys', !(await state(page)).up && /^My side/.test((await state(page)).focus), await state(page));
  await lift(page);
  const chosen = await page.evaluate(() => window.browser.hands.chosen);
  await page.mouse.click(700, 200);
  await still(page);
  ok('a press on the place above lets it sink, and does nothing else there', !(await state(page)).up && (await state(page)).at === 'hall|' && (await page.evaluate(() => window.browser.hands.chosen)) === chosen);
  await lift(page);
  await page.keyboard.press('/');
  await page.waitForTimeout(700);
  ok('/ is for the place: my side sinks and one writes', !(await state(page)).up && (await field.evaluate((e) => e === document.activeElement)), await state(page));
  await page.keyboard.press('Escape');
  await lift(page);
  await page.locator('button.my-title').click();
  await still(page);
  await page.keyboard.press('Escape');
  await still(page);
  ok('from all my places Esc goes back one step', (await state(page)).my === 'half');
  await page.locator('[data-my=me]').click();
  ok('a press on my face opens me', await page.locator('dialog.mine').isVisible());
  await page.locator('dialog.mine .shut').click();
  await page.locator('.my-app').click();
  ok('“This app” has how it looks', (await page.locator('dialog.mine h2').innerText()) === 'This app' && (await page.locator('dialog.mine [data-look]').count()) === 3);
  await page.locator('dialog.mine .shut').click();
  await page.locator('.my-land [data-make]').click();
  ok('a new place is asked for from there, as at home', await page.locator('.land-ask').isVisible());
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  ok('Esc shuts that and not my side', !(await page.locator('.land-ask').count()) && (await state(page)).my === 'half', await state(page));
  await page.locator('.bar we-button[data-home], .bar [data-home]').first().click();
  await p.settle(700);
  ok('Home leads home, and my side is not up there', (await state(page)).my === 'line' && !(await state(page)).up, await state(page));
  ok('nothing is left that can not be reached', !(await page.locator('body > [inert]:not(.my-me, .my-dev), #app > [inert]').count()));
  await p.go(at.mine);
  await still(page);
  await lift(page);
  ok('in a private place it is the same, and says where one is', (await page.locator('.my-place[aria-current]').count()) === 1 && (await state(page)).my === 'half');
  await page.locator('.my-place[aria-current]').click();
  await still(page);
  ok('the place one is in already: my side sinks', !(await state(page)).up && (await state(page)).at === at.mine);
  ok('ways: no errors', !p.errors.length, p.errors);
  await page.context().close();
};
/** Over the DNA, the other side of a place: I stand in the corner there too, and my side comes up over it. */
parts.back = async () => {
  await Promise.all(['d', 'm'].map(async (size) => {
    const p = await open(size, 12);
    const { page } = p;
    await p.go('hall|');
    await page.evaluate(() => { const b = window.browser; return b.flip.open(b.plane.current.split('|')[0]); });
    await still(page);
    const up = () => page.evaluate(() => [Boolean(window.browser.flip.at), window.browser.mySide.lifted]);
    const c = await page.evaluate(() => { const [me, foot] = [document.querySelector('[data-my=me]').getBoundingClientRect(), document.querySelector('.flipside > .page').getBoundingClientRect()]; return { right: innerWidth - me.right, foot: foot.bottom - document.querySelector('.askline').getBoundingClientRect().top }; });
    ok(`on the back, ${size}: I stand in the corner of the window, and the page ends above the line`, c.right < 80 && c.foot <= 1, c);
    await p.shot('back');
    if (size === 'd') await page.keyboard.press('m'); else await page.locator('.my-corner').click();
    await still(page);
    ok(`on the back, ${size}: my side comes up over it`, JSON.stringify(await up()) === '[true,true]', await up());
    await p.shot('back-up');
    await page.keyboard.press('Escape');
    await still(page);
    ok(`on the back, ${size}: Esc lets it sink, and the back stays`, JSON.stringify(await up()) === '[true,false]', await up());
    await page.evaluate(() => document.activeElement?.blur());
    await page.keyboard.press('/');
    await page.waitForTimeout(150);
    ok(`on the back, ${size}: “/” writes here`, await page.evaluate(() => document.activeElement.matches('.askline textarea')));
    await page.evaluate(() => document.activeElement.blur());
    await page.keyboard.press('Escape');
    await still(page);
    ok(`on the back, ${size}: then Esc turns to the map`, JSON.stringify(await up()) === '[false,false]', await up());
    ok(`on the back, ${size}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }));
};
/** While others see my screen. That it is shared is only said here: the call itself is another check. */
parts.shared = async () => {
  await Promise.all(['d', 'm'].map(async (size) => {
    const p = await open(size, 12);
    const { page } = p;
    await p.go((await places(page)).out);
    await still(page);
    await page.evaluate(() => { Object.defineProperty(window.browser.calls, 'shares', { get: () => window.sharing, configurable: true }); window.sharing = true; window.browser.open('outline'); window.browser.world.onChange(); });
    await page.waitForTimeout(300);
    ok(`sharing, ${size}: the corner says no name`, (await page.locator('.my-corner').getAttribute('aria-label')) === 'My side' && !/host\.example/.test(await page.locator('.my-tip').textContent()), await page.locator('.my-corner').getAttribute('aria-label'));
    await lift(page);
    const text = await page.locator('body').evaluate(() => [...document.querySelectorAll('.my-land, .my-me, .my-dev')].map((e) => e.innerText + [...e.querySelectorAll('[aria-label], [title]')].map((x) => `${x.ariaLabel} ${x.title}`).join()).join(' '));
    ok(`sharing, ${size}: my places are a number, and no device has a name`, /3 perspectives\. You share your screen/.test(text) && !/Notebook|Drafts|Reading list|host\.example/.test(text), text);
    const c = await mineClash(page);
    ok(`sharing, ${size}: nothing lies on another`, !c.lies.length && !c.out.length, c);
    await p.shot('shared');
    await page.locator('.my-hid button').click();
    await page.waitForTimeout(200);
    ok(`sharing, ${size}: “Show them” shows both`, (await page.locator('.my-place').count()) === 3 && /host\.example/.test(await page.locator('.my-dev, .my-me').allInnerTexts().then((t) => t.join())));
    await page.locator('.my-corner').click();
    await still(page);
    await lift(page);
    ok(`sharing, ${size}: the next time they are a number again`, await page.locator('.my-hid').isVisible());
    // The same at home, as land and as a list: what is mine has no name there either, until one asks for it.
    const h = await open(size, 12);
    const all = () => h.page.evaluate(() => [...document.querySelectorAll('.frame.onland, .land-card, .listing')].map((e) => e.innerText + [...e.querySelectorAll('[aria-label], [title]')].filter((x) => x.getClientRects().length).map((x) => `${x.ariaLabel} ${x.title}`).join()).join(' '));
    ok(`at home, ${size}: my places have their names`, /Notebook/.test(await all()));
    await h.page.evaluate(() => { Object.defineProperty(window.browser.calls, 'shares', { get: () => window.sharing, configurable: true }); window.sharing = true; window.browser.world.onChange(); });
    await h.page.waitForTimeout(400);
    ok(`sharing at home, ${size}: they have none, and those of the shared ones stay`, !/Notebook|Drafts|Reading list/.test(await all()) && (await all()).includes(WORDS.hidden), await all());
    await h.shot('shared-home');
    await h.page.evaluate(() => window.browser.mode('list'));
    await h.page.waitForTimeout(500);
    ok(`sharing at home, ${size}: nor in the list`, !/Notebook|Drafts|Reading list/.test(await all()) && (await all()).includes(WORDS.hidden), await all());
    await h.page.evaluate(() => window.browser.mode('data'));
    await h.page.waitForTimeout(500);
    await h.page.locator('.land-words .veil').click();
    await h.page.waitForTimeout(400);
    ok(`sharing at home, ${size}: “Show names” brings them back`, /Notebook/.test(await all()) && !(await h.page.locator('.land-words .veil').count()));
    ok(`sharing at home, ${size}: no errors`, !h.errors.length, h.errors);
    await h.page.context().close();
    await page.context().close();
  }));
};

// ---- 4: the way in and out ----
parts.way = async () => {
  await Promise.all([['shared', 'out'], ['private', 'mine']].map(async ([kind, side]) => {
    const p = await open('d', 12);
    const { page } = p;
    const id = (await places(page))[side];
    const track = (path) => page.evaluate((to) => new Promise((done) => {
      const seen = [];
      const f = () => { const me = document.querySelector('.my-me .my-ring').getBoundingClientRect(); const slab = document.querySelector('.my-slab:not(:empty)'); seen.push({ x: me.x + me.width / 2, y: me.y + me.height / 2, slab: slab ? slab.getBoundingClientRect().y : null, behind: Boolean(slab?.classList.contains('my-under')), moving: window.browser.plane.moving }); if (seen.length < 6 || window.browser.plane.moving || document.documentElement.hasAttribute('data-my-glide')) requestAnimationFrame(f); else done(seen); };
      void window.browser.plane.go(to);
      requestAnimationFrame(f);
    }), path);
    const one = (list, way) => list.every((v, i) => !i || (v - list[i - 1]) * way >= -1.5);
    for (const [name, path, way] of [['in', ['home', id], 1], ['out', ['home'], -1]]) {
      const seen = await track(path);
      const land = seen.filter((s) => s.slab !== null);
      ok(`the way ${name}, ${kind}: I slide along to the ${way > 0 ? 'corner' : 'line'}, in one movement`, one(seen.map((s) => s.x), way) && one(seen.map((s) => s.y), way) && new Set(seen.map((s) => Math.round(s.x))).size > 5, seen.map((s) => Math.round(s.x)).join());
      ok(`the way ${name}, ${kind}: my land goes ${(kind === 'shared') === (way > 0) ? 'down' : 'up'}, ${kind === 'shared' ? 'over the place' : 'behind the things'}`, land.length > 5 && one(land.map((s) => s.slab), kind === 'shared' ? way : -way) && land.every((s) => s.behind === (kind === 'private')), land.map((s) => Math.round(s.slab)).join());
      await still(page);
      ok(`the way ${name}, ${kind}: nothing of it is left`, (await page.locator('.my-slab:not(:empty)').count()) === 0 && !(await page.evaluate(() => document.documentElement.dataset.mySail)));
    }
    ok(`the way, ${kind}: at home my places are where they were`, (await page.locator('.frame.onland[data-side=mine] > .orb').first().isVisible()) && (await page.evaluate(() => getComputedStyle(document.querySelector('.landed > svg .line')).visibility)) === 'visible');
    // Turned round in the middle of it.
    await page.evaluate((i) => { const { plane } = window.browser; void plane.go(['home', i]); setTimeout(() => void plane.go(['home']), 200); }, id);
    await p.settle(600);
    await still(page);
    ok(`the way, ${kind}: turned round on it nothing is left behind`, (await page.locator('.my-slab:not(:empty)').count()) === 0 && (await state(page)).my === (await page.evaluate(() => (window.browser.plane.current === 'home' ? 'line' : 'corner'))), await state(page));
    // From my side straight into a place of mine.
    await p.go((await places(page)).out);
    await still(page);
    await lift(page);
    await page.locator('.my-place').first().click();
    await p.settle(600);
    await still(page);
    ok(`from my side into a place of mine (${kind}): one is there, and my side is away`, (await state(page)).my === 'corner' && !(await state(page)).up && (await page.evaluate(() => document.querySelector('.my-land').checkVisibility({ visibilityProperty: true }))) === false, await state(page));
    ok(`the way, ${kind}: no errors`, !p.errors.length, p.errors);
    await page.context().close();
  }));
  const q = await open('d', 12, { reducedMotion: 'reduce' });
  const id = (await places(q.page)).out;
  const calm = await q.page.evaluate((i) => new Promise((done) => { let slab = 0; let n = 0; const xs = new Set(); const t0 = performance.now(); void window.browser.plane.go(['home', i]); const f = () => { slab += document.querySelector('.my-slab:not(:empty)') ? 1 : 0; const r = document.querySelector('.my-me .my-ring').getBoundingClientRect(); xs.add(Math.round(r.x)); if (++n < 30) requestAnimationFrame(f); else done({ slab, xs: [...xs], ms: performance.now() - t0 }); }; requestAnimationFrame(f); }), id);
  ok('who wants less movement gets none: no land on its way, and I am there at once', calm.slab === 0 && calm.xs.length <= 2, calm);
  await lift(q.page);
  ok('and my side is there at once', (await mineClash(q.page)).out.length === 0);
  await q.page.context().close();
};

/** Two people at two hosts, in a call: my side comes up in the middle of it, and says less while the screen is shared. */
parts.call = async () => {
  const file = `${process.env.AD4M_WORLD ?? ''}/world.json`;
  if (!process.env.AD4M_WORLD || !existsSync(file)) return console.log('     no AD4M_WORLD: a real call with two people is not looked at');
  const world = JSON.parse(readFileSync(file, 'utf8'));
  const enter = async (who, uuid) => {
    const context = await browser.newContext({ viewport: SIZES.d, permissions: ['camera', 'microphone'] });
    await context.addInitScript(() => { const c = document.createElement('canvas'); c.width = 400; c.height = 300; navigator.mediaDevices.getDisplayMedia = async () => { c.getContext('2d').fillRect(0, 0, 9, 9); return c.captureStream(5); }; });
    const p = await person(context, { ...world[who], shut: true, strip: true, shots, name: `land-call-${who}-` });
    const source = `${new URL(world[who].url).host}/${uuid}`;
    await p.until((s) => window.browser?.world.has(`${s}|`), source, 30000);
    await p.go(`${source}|`);
    await still(p.page);
    return p;
  };
  const [mira, yuki] = [await enter('mira', world.team.uuid), await enter('yuki', world.team.yuki)];
  const { page } = mira;
  ok('two people, each in their own corner, at their own host', (await page.locator('.my-corner').getAttribute('aria-label')) !== '' && (await yuki.page.locator('.my-corner').isVisible()));
  await mira.until(() => /^Call/.test(document.querySelector('.bar [data-call]')?.textContent.trim() ?? ''), null, 20000);
  await page.locator('.bar [data-call]').click();
  ok('the other one is offered to join', await yuki.until(() => /^Join/.test(document.querySelector('.bar [data-call]')?.textContent.trim() ?? ''), null, 20000), await yuki.page.locator('.bar [data-call]').innerText());
  await yuki.page.locator('.bar [data-call]').click();
  ok('they are in a call', await mira.until((d) => [...document.querySelectorAll(':is(.call, .call-people) figure')].some((f) => f.dataset.did === d), world.dids.yuki, 25000), await page.evaluate(() => [...document.querySelectorAll('figure')].map((f) => `${f.dataset.did} ${f.parentElement.className}`)));
  await still(page);
  const lies = await clash(page);
  ok('in a call nothing at the lower edge lies on another', !lies.length, lies);
  await lift(page);
  const [call, land] = [await boxOf(page, '.call'), await page.evaluate(() => document.querySelector('.my-land').getBoundingClientRect().top)];
  ok('my side comes up under the call, and what one needs of the call stays', call.bottom < land && (await page.locator('.call [data-do=mic]').isVisible()), [call, land]);
  await page.locator('.call [data-do=mic]').click();
  ok('it is still pressed, and my side stays', (await state(page)).up && (await mira.until(() => window.browser.calls.live || true)));
  await page.locator('.call [data-do=mic]').click();
  await mira.shot('up');
  await page.locator('.my-corner').click();
  await still(page);
  await inCall(page, 'screen');
  ok('the screen is shared', await mira.until(() => window.browser.calls.shares, null, 9000));
  await mira.until(() => document.querySelector('.my-corner').getAttribute('aria-label') === 'My side', null, 5000);
  await lift(page);
  const said = await page.evaluate(() => [...document.querySelectorAll('.my-land, .my-me, .my-dev')].map((e) => e.innerText).join(' '));
  ok('then my device has no name, and my places are a number, if there are any', !/127\.0\.0\.1|This computer/.test(said) && !(await page.locator('.my-place').count()), said);
  await mira.shot('shares');
  await page.locator('.my-corner').click();
  await still(page);
  await inCall(page, 'screen');
  ok('no longer shared, it is said again', await mira.until(() => /This computer/.test(document.querySelector('.my-corner').getAttribute('aria-label')), null, 9000), await page.locator('.my-corner').getAttribute('aria-label'));
  for (const p of [mira, yuki]) { await inCall(p.page, 'leave').catch(() => {}); ok('call: no errors', !p.errors.length, p.errors); await p.page.context().close(); }
};

const run = Object.entries(parts).filter(([k]) => !only || only.includes(k));
await Promise.all(run.map(([k, f]) => f().catch((e) => ok(`${k}: broke off`, false, String(e.stack).slice(0, 500)))));
// Alone, for it counts time: the way as it was before my land moved, and as it is, one after the other on the same page.
if (!only || only.includes('time')) for (const [name, w] of Object.entries(await measureWay(browser, undefined, { tries: 3, places: ['shared', 'big shared', 'big private'], beside: true }))) {
  const more = { in: w.in.ms - w.in.was, out: w.out.ms - w.out.was };
  console.log(`     ${name}: in ${w.in.ms} ms (${more.in} more), out ${w.out.ms} ms (${more.out} more), ${w.in.late + w.out.late} of ${w.in.frames + w.out.frames} pictures late, the emptiest ${w.in.thin}`);
  ok(`${name}: the way takes no more than 0.15 s longer than before`, more.in <= 150 && more.out <= 150, w);
  ok(`${name}: no picture on the way is nearly empty`, w.in.thin >= 0.5 && w.out.thin >= 0.5, [w.in.thin, w.out.thin]);
}
await browser.close();
end();
