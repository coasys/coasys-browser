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
import { counter, launch, person, toMe, toSettings } from './lib.mjs';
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
  for (const size of ['d', 'm']) {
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
  }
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
      await page.waitForTimeout(650);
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
    await page.waitForTimeout(650);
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
  await page.waitForTimeout(650);
  const before = { me: await boxOf(page, '.my-me .my-ring'), zoom: await boxOf(page, '.zoomer'), ask: await boxOf(page, '.askline') };
  await page.evaluate((id) => { const { hands, world, plane } = window.browser; const l = world.links(plane.current)[0]; hands.choosing(l.child); }, at.out);
  await page.waitForTimeout(1100);
  const [dock, me, ask] = [await boxOf(page, '.dock'), await boxOf(page, '.my-me .my-ring'), await boxOf(page, '.askline')];
  ok('the panel of a chosen thing moves me and the line to its left', dock.d > 300 && me.right < dock.left && ask.right < me.left && Math.abs(before.me.x - me.x - dock.d) < 2, [dock, me, ask]);
  const zoom = await page.locator('.zoomer').isVisible() ? await boxOf(page, '.zoomer') : undefined;
  ok('and minus and plus with us, above me', !zoom || (zoom.right < dock.left && zoom.bottom <= me.top + 4), [zoom, me]);
  const lies = await clash(page);
  ok('with the panel nothing lies on another', !lies.length, lies);
  await p.shot('panel');
  await page.evaluate(() => window.browser.hands.choosing());
  await page.waitForTimeout(1100);
  ok('shut, all is where it was', Math.abs((await boxOf(page, '.my-me .my-ring')).x - before.me.x) < 2);
  ok('panel: no errors', !p.errors.length, p.errors);
  await page.context().close();
  const m = await open('m', 12, { hasTouch: true });
  await m.go('examples|', 'hall|');
  await m.page.waitForTimeout(650);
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
const LED = { looks: ['Light', 'Dark', 'As the system'], areas: ['Overview', 'Account', 'Appearance', 'Spaces & data', 'Library & modules', 'AI & connections', 'Devices', 'Advanced'] };
const led = async (p, tag) => {
  const { page } = p;
  await toMe(page);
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
  await p.page.waitForTimeout(650);
  ok('signed out, in a place: an empty ring in the corner', (await p.page.locator('.my-me[data-empty]').count()) === 1 && (await p.page.locator('.my-corner').isVisible()));
  await led(p, 'signed out, in a place');
  await p.go('examples|', 'coasys|');
  await p.page.waitForTimeout(650);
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
  await q.page.locator('.frame.current .sheet nav button[data-go$="|spaces"]').click();
  await q.page.waitForTimeout(500);
  ok('the backup is in Spaces & data', /Backup/.test(await q.page.locator('.frame.current .sheet main').innerText()));
  await q.page.locator('.frame.current .sheet nav button[data-go$="|advanced"]').click();
  await q.page.waitForTimeout(500);
  ok('camera and microphone are in Advanced', /Camera & microphone/i.test(await q.page.locator('.frame.current .sheet main').innerText()));
  await q.go();
  await q.page.locator('[data-my=device]').click();
  await q.settle(900);
  ok('my device leads to its page', /This computer|Host|Devices/.test(await q.page.locator('.frame.current .sheet nav [aria-current]').innerText()), await q.page.locator('.frame.current .sheet nav').innerText());
  await q.go();
  const place = (await places(q.page)).out;
  await q.go(place);
  await q.page.waitForTimeout(650);
  await q.page.evaluate(() => { const { rpc } = window.node; for (const f of rpc.turns) f(false); });
  ok('a host that does not answer is said without a press', await q.until(() => /doesn’t answer/.test(document.querySelector('.my-tip[data-says]')?.textContent ?? ''), null, 6000));
  await q.page.waitForTimeout(300);
  ok('in words one sees', await q.page.locator('.my-tip').isVisible());
  await q.page.evaluate(() => { const { rpc } = window.node; for (const f of rpc.turns) f(true); });
  ok('and is gone when it is back', await q.until(() => !document.querySelector('.my-tip[data-says]'), null, 3000));
  ok('signed in: no errors', !q.errors.length, q.errors);
  await q.page.context().close();
};

const run = Object.entries(parts).filter(([k]) => !only || only.includes(k));
await Promise.all(run.map(([k, f]) => f().catch((e) => ok(`${k}: broke off`, false, String(e.stack).slice(0, 500)))));
await browser.close();
end();
