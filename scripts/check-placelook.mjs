/**
 * How a place looks: chosen where a new shared place gets its name, seen by who joins it from another node (at home, in the
 * bar, behind its map), read by We's own `Space` as We reads it, changed by the other one from the place's page and from its
 * card at home, taken away again, and not offered to who may only look.
 *
 *   PORT=… AD4M_WORLD=… LINK_BUNDLE=… WE_DIR=… node scripts/check-placelook.mjs [folder for pictures]      (the world of `people-world.mjs`, and `we-checkout.mjs`)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
import { weCheckout } from './we-checkout.mjs';

const shots = process.argv[2];
const { ok, end } = counter();
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const we = weCheckout();

/** We's own `Space`, bundled for this check. */
async function ofWe() {
  const pnpm = path.join(we, 'node_modules/.pnpm');
  const esbuild = path.join(pnpm, readdirSync(pnpm).filter((d) => d.startsWith('esbuild@')).at(-1), 'node_modules/esbuild/bin/esbuild');
  const dir = mkdtempSync(path.join(tmpdir(), 'check-placelook-'));
  writeFileSync(`${dir}/in.ts`, `export { Space } from ${JSON.stringify(`${we}/packages/backend-system/ad4m/src/entities/Space.ts`)};
export { Ad4mClient } from '@coasys/ad4m';`);
  writeFileSync(`${dir}/tsconfig.json`, JSON.stringify({ compilerOptions: { experimentalDecorators: true, useDefineForClassFields: false } }));
  execFileSync(esbuild, [`${dir}/in.ts`, '--bundle', '--platform=node', '--format=cjs', `--tsconfig=${dir}/tsconfig.json`, `--outfile=${dir}/out.cjs`, '--log-level=error'], { env: { ...process.env, NODE_PATH: `${we}/packages/backend-system/ad4m/node_modules` }, stdio: ['ignore', 'inherit', 'inherit'] });
  const out = (await import(`${dir}/out.cjs`)).default;
  rmSync(dir, { recursive: true });
  return out;
}
const WE = await ofWe();

// The second node learns the server language: a place made on it then reaches the first one.
const server = await yc.languages.publish(process.env.LINK_BUNDLE, { name: 'server-link-language', description: 'Syncs through a link server', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
await yc.runtime.addKnownLinkLanguageTemplates([server.address]);

const browser = await launch();
const open = async (name, url, token, how = { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }) => person(await browser.newContext(how), { url, token, shots, name: `${name}-`, shut: true, one: true, strip: true });
const yuki = await open('yuki', world.yuki.url, world.yuki.admin);
const { page } = yuki;
const box = page.locator('.land-ask');

/**
 * The file language of a test node keeps its files to itself, where a universe has one store for all. So this check hands
 * each file of a place to the other node, as that store would: the same bytes have the same address there.
 */
async function carry(from, to, uuid) {
  const files = (await to.languages.all()).find((l) => /file-?_?stor/i.test(l.name));
  for (const l of await from.perspective.queryLinks(uuid, {})) {
    if (!['we://image', 'we://thumbnail'].includes(l.data.predicate)) continue;
    const e = await from.expression.get(l.data.target);
    if (e) await to.expression.create(typeof e.data === 'string' ? e.data : JSON.stringify(e.data), files.address);
  }
}

// ---- chosen where it gets its name ----
await page.evaluate(() => window.browser.home.light(undefined));
await page.locator('.land-words [data-make="shared"]').click();
await box.locator('[data-kit=""]').click();
await box.locator('.linkline .change').click();
await box.locator('.linkline .way[data-way=server] .pick').click();
await box.locator('.linkline input[name=SERVER_URL]').fill(world.linkUrl);
await box.locator('.linkline .change').click();
await box.locator('textarea').first().fill('Boathouse');
await box.locator('.lookline .change').click();
await box.locator('.lookfields [data-sign="icon:boat"]').click();
await box.locator('.lookfields [data-ground=sea]').click();
ok('the form shows what it will be, under its name', (await box.locator('.lookfields .looked').getAttribute('data-calm')) === 'sea' && /Boathouse/.test(await box.locator('.lookfields .looked').innerText()) && (await box.locator('.lookfields .looked we-icon').count()) === 1, await box.locator('.lookfields .looked').innerText());
await yuki.shot('1-making');
await box.locator('textarea').first().press('Enter');
let own;
ok('it is made and shared', await poll(async () => (own = (await yc.perspective.all()).find((p) => p.name === 'Boathouse' && p.sharedUrl)), 90_000));
await yuki.until(() => { const { world, plane } = window.browser; return plane.current !== world.root && !plane.moving && world.label(plane.current).name === 'Boathouse'; }, null, 60_000);
const links = async (client, uuid) => (await client.perspective.queryLinks(uuid, {})).map((l) => l.data);
const of = async (client, uuid, predicate) => (await links(client, uuid)).filter((l) => l.predicate === predicate).map((l) => l.target);
ok('kept at the record of the place: We’s picture and colour, and our icon and ground', await poll(async () => (await of(yc, own.uuid, 'we://image')).length === 1 && (await of(yc, own.uuid, 'we://hue')).join() === 'literal:number:228' && (await of(yc, own.uuid, 'coasys://browser/look_icon')).join() === 'literal:string:icon%3Aboat' && (await of(yc, own.uuid, 'coasys://browser/look_ground')).join() === 'literal:string:sea', 30_000), (await links(yc, own.uuid)).filter((l) => /image|hue|look/.test(l.predicate)));

// ---- the other one ----
const theirs = await mc.neighbourhood.joinFromUrl(own.sharedUrl);
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'check', appDesc: 'check', appDomain: 'check.localhost', appUrl: 'http://check.localhost', capabilities: [may('agent', ['READ']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ'])] };
const requestId = await mc.agent.requestCapability(auth);
const signedIn = await mc.agent.generateJwt(requestId, await mc.agent.permitCapability(JSON.stringify({ requestId, auth })));
const mira = await open('mira', world.mira.url, signedIn);
const at = { yuki: sourceOf(world.yuki, own.uuid), mira: sourceOf(world.mira, theirs.uuid) };
await poll(async () => (await mc.perspective.queryLinks(theirs.uuid, { predicate: 'we://image' })).length === 1, 60_000);
await carry(yc, mc, own.uuid);
/** How a place shows: on the home, in the bar, and behind its map. */
const home = (w, s) => w.page.evaluate((src) => { const { world } = window.browser; const stay = world.land?.stays.find((x) => x.id.startsWith(`${src}|`)); const orb = stay && window.browser.plane.element(['home', stay.id])?.querySelector('.orb .inner'); return orb ? (orb.style.backgroundImage.startsWith('url("data:image/') ? 'picture' : orb.querySelector('.sigil') ? 'sigil' : '') : ''; }, s);
const behind = (w) => w.page.evaluate(() => { const g = [...document.querySelectorAll('.of-space')].at(-1); return g ? { calm: g.dataset.calm ?? '', cover: g.hasAttribute('data-cover'), tint: g.dataset.tint } : {}; });
// What is drawn, not what was handed to the element: it takes a picture as `image` and draws a pattern of its own without one.
const bar = (w) => w.page.evaluate(() => document.querySelector('.bar [data-orb] we-avatar')?.shadowRoot?.querySelector('img')?.src ?? '');
ok('at home the other one sees its picture', await poll(async () => (await home(mira, at.mira)) === 'picture', 60_000), await home(mira, at.mira));
await mira.shot('2-home');
await mira.go(`${at.mira}|`);
ok('behind its map the calm ground', await poll(async () => (await behind(mira)).calm === 'sea', 20_000), await behind(mira));
ok('and in the way at the top its picture', await poll(async () => (await bar(mira)).startsWith('data:image/'), 20_000), (await bar(mira)).slice(0, 40));
await mira.shot('3-map');
// The ring a place is seen in from around it: the list of the levels above goes by way of it.
const rings = () => mira.page.evaluate((s) => [...document.querySelectorAll('.frame we-avatar')].filter((a) => a.closest('.frame').dataset.path.endsWith(`${s}|`)).map((a) => Boolean(a.shadowRoot?.querySelector('img'))), at.mira);
ok('and in the ring around it', await poll(async () => { const all = await rings(); return all.length > 0 && all.every(Boolean); }, 10_000), await rings());

// ---- We reads it as its own ----
const [wc] = [new WE.Ad4mClient(world.mira.url, world.mira.admin)];
const proxy = (await wc.perspective.all()).find((p) => p.uuid === theirs.uuid);
await WE.Space.register(proxy);
const [space] = await WE.Space.findAll(proxy);
ok('We’s own Space reads the picture as a picture, and the colour', space?.name === 'Boathouse' && /^data:image\/png;base64,/.test(space.avatar ?? '') && Number(space.hue) === 228, space && [space.name, String(space.avatar).slice(0, 40), space.hue]);

// ---- changed by the other one, from the page of the place ----
/** A bright, busy picture: the worst there is to read on. */
const busy = Buffer.from((await mira.page.evaluate(() => { const c = document.createElement('canvas'); c.width = 3000; c.height = 2000; const x = c.getContext('2d'); for (let i = 0; i < 600; i++) { x.fillStyle = `hsl(${(i * 47) % 360} 95% ${55 + (i % 4) * 12}%)`; x.fillRect((i * 331) % 3000, (i * 197) % 2000, 420, 260); } return c.toDataURL('image/png'); })).split(',')[1], 'base64');
await mira.go(`${at.mira}|`, `${at.mira}|/?`);
await mira.page.locator('.dna-about > summary').click();
await mira.page.locator('.dna-look').click();
const form = mira.page.locator('dialog.looks-of');
ok('the form opens with what is there', (await form.locator('[data-sign="icon:boat"]').getAttribute('aria-pressed')) === 'true' && (await form.locator('[data-ground=sea]').getAttribute('aria-pressed')) === 'true');
await form.locator('input[name=letter]').fill('Bo');
await form.locator('input[data-for=cover]').setInputFiles({ name: 'bright.png', mimeType: 'image/png', buffer: busy });
await poll(async () => form.locator('.looked[data-cover]').count(), 10_000);
await mira.shot('4-form');
await form.locator('button.yes').click();
await form.waitFor({ state: 'detached', timeout: 30_000 });
ok('a letter and a picture behind it are kept', await poll(async () => (await of(mc, theirs.uuid, 'coasys://browser/look_icon')).join() === 'literal:string:letter%3ABo' && (await of(mc, theirs.uuid, 'we://thumbnail')).length === 1 && !(await of(mc, theirs.uuid, 'coasys://browser/look_ground')).length, 30_000), (await links(mc, theirs.uuid)).filter((l) => /image|hue|look|thumb/.test(l.predicate)));
const cover = (await WE.Space.findAll(proxy))[0].coverImage ?? '';
const size = await mira.page.evaluate((u) => new Promise((done) => { const i = new Image(); i.onload = () => done([i.width, i.height]); i.onerror = () => done([]); i.src = u; }), cover);
await carry(mc, yc, theirs.uuid);
ok('the picture was made small in the page, and We reads it', Math.max(...size) === 1600 && cover.length < 900_000, [size, cover.length]);
await yuki.go(`${at.yuki}|`);
ok('the one who made it sees the picture behind its map', await poll(async () => (await behind(yuki)).cover === true, 40_000), await behind(yuki));

// ---- words on it, in both themes and on a phone ----
await yuki.go(`${at.yuki}|`, `${at.yuki}|/?`);
await page.locator('.dna-offer[data-bundle=coasys] .dna-yes').click();
await page.waitForSelector('dialog.trust');
await page.locator('dialog.trust button[name=do]').click();
await page.waitForSelector('dialog.trust', { state: 'detached' });
await poll(async () => page.evaluate((s) => /LABEL topic/.test(window.browser.engine.open(s, 'DiscussionTopic', 'DESCRIBE') ?? ''), at.yuki), 30_000);
await yuki.go();
await yuki.go(`${at.yuki}|`);
await page.evaluate((s) => void window.browser.send(s, 'DiscussionTopic', 'create', { title: 'Paint for the rowing boat' }), at.yuki);
await poll(async () => (await page.evaluate(() => { const { world, plane } = window.browser; return world.map(plane.current)?.things.length ?? 0; })) > 0, 30_000);
await yuki.settle(800);
ok('a thing stands on the map over the picture', (await yuki.at()) === `${at.yuki}|` && (await behind(yuki)).cover === true, [await yuki.at(), await behind(yuki)]);
await yuki.shot('5-cover-dark');
await page.evaluate(() => window.browser.look.choose('glow-light'));
await yuki.settle(800);
await yuki.shot('5-cover-light');
await page.setViewportSize({ width: 390, height: 844 });
await yuki.settle(1000);
await yuki.shot('5-cover-phone-light');
await page.evaluate(() => window.browser.look.choose('glow-dark'));
await yuki.settle(800);
await yuki.shot('5-cover-phone-dark');
await page.setViewportSize({ width: 1440, height: 900 });
await yuki.settle(500);

// ---- from the card at home, by a press on its name: taken away again ----
await yuki.go();
const card = page.locator('.land-card');
const light = (w, s) => w.page.evaluate((src) => { const { world, home } = window.browser; home.light(world.land.stays.find((x) => x.id.startsWith(`${src}|`)).id); }, s);
await light(yuki, at.yuki);
await yuki.shot('6-card');
await card.locator('h3 .named').click();
const form2 = page.locator('dialog.looks-of');
ok('a press on its name at home opens the same form', await form2.waitFor({ timeout: 15_000 }).then(() => true, () => false));
await form2.locator('button[aria-label="No icon"]').click();
await form2.locator('button[aria-label="Nothing behind it"]').click();
await page.setViewportSize({ width: 390, height: 844 });
await yuki.settle(500);
ok('on a phone the whole form can be reached', await form2.evaluate((e) => { const r = e.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth && r.top >= 0 && r.bottom <= innerHeight; }), await form2.evaluate((e) => e.getBoundingClientRect().toJSON()));
await yuki.shot('6-form-phone');
await page.setViewportSize({ width: 1440, height: 900 });
await form2.locator('button.yes').click();
await form2.waitFor({ state: 'detached', timeout: 30_000 });
ok('taken away, nothing of it is left at the place', await poll(async () => !(await links(yc, own.uuid)).some((l) => /we:\/\/(image|thumbnail|hue)|look_/.test(l.predicate)), 30_000), (await links(yc, own.uuid)).filter((l) => /image|hue|look|thumb/.test(l.predicate)));
await mira.go();
ok('and the other one sees the drawn sign again', await poll(async () => (await home(mira, at.mira)) === 'sigil', 40_000), await home(mira, at.mira));

// ---- a colour ----
await mira.go(`${at.mira}|`, `${at.mira}|/?`);
await mira.page.locator('.dna-lead .dna-name').click();
await form.locator('input[type=range]').fill('20');
await form.locator('button.yes').click();
await form.waitFor({ state: 'detached', timeout: 30_000 });
await yuki.go(`${at.yuki}|`);
ok('a colour of one’s own is behind the map as it was chosen', await poll(async () => (await page.evaluate(() => [...document.querySelectorAll('.of-space')].at(-1)?.style.getPropertyValue('--h') ?? '')).includes('20'), 30_000), await behind(yuki));

// ---- who may only look ----
const reader = await open('reader', world.mira.url, world.mira.read);
await reader.go(`${at.mira}|`, `${at.mira}|/?`);
await poll(async () => /Boathouse/.test(await reader.page.evaluate(() => document.querySelector('.dna h1')?.innerText ?? '')), 20_000);
ok('who may only look is not offered to change it, on the page', !(await reader.page.locator('.dna-look, .dna-name').count()), await reader.page.locator('.dna-lead').innerText());
await reader.go();
await light(reader, at.mira);
await reader.settle(1500);
ok('nor on the card at home', !(await reader.page.locator('.land-card h3 .named').count()) && /Boathouse/.test(await reader.page.locator('.land-card h3').innerText()), await reader.page.locator('.land-card').innerText());

for (const [n, w] of [['yuki', yuki], ['mira', mira]]) ok(`${n}: no error on the page`, !w.errors.length, w.errors.slice(0, 3));
await browser.close();
end();
