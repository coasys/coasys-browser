/**
 * Where a suggestion goes is seen before anybody keeps it: dashed below the thing it speaks of, with the line, and "Goes below: …" on its
 * card, or "Goes into …" where nothing fits. It can be changed first, and Keep puts it exactly there, for both. With the older kinds of We,
 * which have no field for it. Mira at a wide window, Yuki on a phone, at two nodes; the canvas of the call says the same words.
 *
 *   AD4M_WORLD=… MODEL_PORT=… PORT=… node scripts/check-goes.mjs [folder for pictures]      (after `world-suggest.mjs`, which gives both nodes a model)
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { counter, launch, person, poll, sourceOf, Ad4mClient } from './lib.mjs';
const { Literal, Perspective, SHACLShape } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const { AD4M_WORLD, MODEL_PORT } = process.env;
const shots = process.argv[2];
const world = JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const [mc, yc] = [world.mira, world.yuki].map((w) => new Ad4mClient(w.url, w.admin));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const NAME = 'Goes somewhere';
const [FAIR, FOOD] = ['The summer fair', 'Food and drink'];
const [SIGN, CUPS, TENT] = ['Paint a sign for the summer fair', 'Buy cups for food and drink', 'Call the tent people'];

// The answers of the model stand in one file for all checks: these are added to it.
const file = `${AD4M_WORLD}/answers.json`;
const had = (() => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return []; } })();
writeFileSync(file, JSON.stringify([{ when: 'marzipan', say: JSON.stringify([SIGN, CUPS, TENT].map((title) => ({ class: 'TaskBlock', title }))) }, ...had.filter((r) => r.when !== 'marzipan')]));
const up = () => fetch(`http://127.0.0.1:${MODEL_PORT}/models`).then(() => true, () => false);
if (!(await up())) { const m = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, MODEL_PORT, file], { stdio: 'ignore' }); process.on('exit', () => m.kill()); await poll(up); }

const own = await mc.perspective.add(NAME);
await own.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
const lang = await mc.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: NAME }));
const url = await mc.neighbourhood.publishFromPerspective(own.uuid, lang.address, new Perspective([]));
const said = (predicate, word) => ({ source: `ad4m://obj/${own.uuid}`, predicate, target: Literal.from(word).toUrl() });
await mc.perspective.addLinks(own.uuid, [{ source: `ad4m://obj/${own.uuid}`, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, said('we://name', NAME), said('we://uuid', own.uuid), said('we://url', url.replace('neighbourhood://', ''))]);
await own.mutate([['fair', FAIR], ['food', FOOD]].map(([id, name]) => ({ op: 'create', class: 'we://Topic', id: `work://${id}`, values: { name } })));
const hers = (await yc.neighbourhood.joinFromUrl(url)).uuid;
await poll(async () => (await (await yc.perspective.all()).find((p) => p.uuid === hers)?.shapes())?.length >= shapes.length && (await yc.perspective.queryLinks(hers, { source: 'work://food' })).length > 0, 30_000);

const browser = await launch();
const enter = async (who, uuid, phone) => {
  const context = await browser.newContext({ viewport: phone ? { width: 390, height: 844 } : { width: 1440, height: 900 }, ...(phone ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}), colorScheme: 'dark', permissions: ['camera', 'microphone'] });
  const p = await person(context, { url: world[who].url, token: world[who].token ?? world[who].admin, shots, name: `${who}-`, shut: true, strip: true, one: true });
  p.page.setDefaultTimeout(8000);
  p.level = `${sourceOf(world[who], uuid)}|`;
  await p.go(p.level);
  p.up = (name) => p.page.evaluate(([l, n]) => { const m = window.browser.world.allOf(l.slice(0, -1)); const i = m?.things.findIndex((t) => t.name === n) ?? -1; return i < 0 ? undefined : (m.things[m.by[i]]?.name ?? ''); }, [p.level, name]);
  /** What the card of a suggestion says of where it goes, wherever that card is, and what its dashed place hangs on. */
  p.goes = (name) => p.page.evaluate((n) => { const m = window.browser.maybes; const e = [...document.querySelectorAll('.maybe-card')].find((x) => x.getClientRects().length && x.style.visibility !== 'hidden' && x.querySelector('.maybe-say')?.textContent === n); const s = m.shown.find((x) => x.name === n); const g = s && [...document.querySelectorAll('.maybe-ghost')].find((x) => x.dataset.ghost === s.id); return { says: e?.querySelector('.maybe-goes')?.firstChild.textContent ?? '', dashed: Boolean(g && g.style.visibility !== 'hidden'), at: g?.style.transform ?? '' }; }, name);
  return p;
};
const [mira, yuki] = await Promise.all([enter('mira', own.uuid, false), enter('yuki', hers, true)]);
const both = [mira, yuki];
const join = async (p, word) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), word, 25000); await p.page.locator('.bar [data-call]').click(); };
await join(mira, 'Call');
await join(yuki, 'Join');
await mira.until(() => document.querySelectorAll('.call figure').length === 2, null, 15000);
const call = await mira.page.evaluate(() => window.browser.calls.where.id);
await mira.page.locator('.call [data-do=find-key]').click();
await mira.until(() => /Stop interpreting/.test(document.querySelector('.call [data-do=find-key]')?.label ?? ''), null, 12000);
for (const [i, text] of ['I love marzipan.', 'There is so much to do.', 'Let us write it down.'].entries()) await own.mutate([{ op: 'create', class: 'we://TextBlock', id: `work://line${i}`, values: { text, source: 'spoken' }, parent: { id: call, relation: 'children', model: 'we://CollectionBlock' } }]);
ok('all three are suggested, to both', await poll(async () => (await Promise.all(both.map((p) => p.page.evaluate(() => window.browser.maybes.shown.length)))).every((n) => n === 3), 45000), await Promise.all(both.map((p) => p.page.evaluate(() => window.browser.maybes.shown.map((s) => s.name)))));
await mira.settle(900);
const seen = await Promise.all([SIGN, CUPS, TENT].map((n) => mira.goes(n)));
ok('each says where it goes: below what it speaks of, or into the place', seen.map((s) => s.says).join() === [`Goes below: ${FAIR}`, `Goes below: ${FOOD}`, `Goes into ${NAME}`].join(), seen);
ok('and has its dashed place there', seen.every((s) => s.dashed), seen);
await mira.shot('1-where');
await yuki.shot('1-map');
await yuki.page.locator('.maybe-title').tap();
await yuki.settle(400);
const small = await Promise.all([SIGN, TENT].map((n) => yuki.goes(n)));
ok('on a phone the same words', small.map((s) => s.says).join() === [`Goes below: ${FAIR}`, `Goes into ${NAME}`].join(), small);
await yuki.shot('2-cards');

// ---- changed before it is kept ----
const card = (n) => mira.page.locator('.maybes > .maybe-card', { has: mira.page.locator('.maybe-say', { hasText: n }) });
await card(TENT).locator('.maybe-goes').click();
await mira.page.waitForSelector('.maybe-card select');
ok('a press on the words asks for another place, at once', await poll(() => mira.page.evaluate(() => document.activeElement?.matches('.maybe-card select')), 2000));
const was = await mira.page.evaluate(() => [...document.querySelectorAll('.maybe-ghost')].map((g) => g.style.transform).join());
await mira.page.locator('.maybe-card select').selectOption({ label: FAIR });
await mira.settle(400);
ok('chosen, its dashed place is there', (await mira.page.evaluate(() => [...document.querySelectorAll('.maybe-ghost')].map((g) => g.style.transform).join())) !== was);
await mira.shot('3-changed');
await mira.page.locator('.maybe-card:has(textarea) [data-judge=keep]').click();
const at = async (name, where) => { let now; const is = await poll(async () => (now = await Promise.all(both.map((p) => p.up(name)))).every((u) => u === where), 12000); return [is, now]; };
ok('kept, it is exactly there, for both', ...(await at(TENT, FAIR)));
// ---- kept as it is, by the other one, on the phone ----
await yuki.page.locator('.maybe-card', { has: yuki.page.locator('.maybe-say', { hasText: SIGN }) }).locator('[data-judge=keep]').tap();
ok('kept on the phone as it is, it is where it said', ...(await at(SIGN, FAIR)));
// ---- on the canvas of the call ----
await mira.go(mira.level, `${mira.level}${call.replace(/[%|@~#/]/g, (c) => ({ '%': '%25', '|': '%7C', '@': '%40', '~': '%7E', '#': '%23', '/': '%2F' })[c])}`);
await mira.settle(700);
const frame = mira.page.locator('.frame[data-suggested]', { hasText: CUPS });
ok('the canvas of the call says the same words', (await frame.locator('.goes').textContent({ timeout: 5000 }).catch(() => '')) === `Goes below: ${FOOD}`, await frame.innerText().catch((e) => String(e)));
await mira.shot('4-canvas');
await frame.locator('[data-judge=keep]').click();
ok('and Keep there puts it there', ...(await at(CUPS, FOOD)));
ok('one step takes it back whole', await (async () => { await mira.go(mira.level); await mira.page.waitForTimeout(2500); await mira.page.keyboard.press('Control+z'); return poll(async () => (await Promise.all(both.map((p) => p.up(CUPS)))).every((u) => u === undefined), 15000); })(), await Promise.all(both.map((p) => p.up(CUPS))));
ok('no error on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
await browser.close();
end();
