/**
 * What a real language model finds in what two people say in a call comes onto the canvas of the call at both nodes, and is
 * kept or skipped there. As `check-transcript.mjs`, with a language model at both nodes too. It takes some minutes on a CPU.
 *
 *   VOICES=… AD4M_WORLD=… PORT=4179 node scripts/check-found.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, ARGS, chromium, counter, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { team } = world;
const speaks = async (who) => {
  const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: [...ARGS, `--use-file-for-fake-audio-capture=${process.env.VOICES}/${who}.wav`] });
  return person(await browser.newContext({ viewport: { width: 1500, height: 950 }, permissions: ['camera', 'microphone'] }), { ...world[who], shots, name: `${who}-`, shut: true });
};
const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const offered = (p, what, ms = 20000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
const says = (p) => p.page.evaluate(() => ({ state: document.querySelector('.call [data-found]')?.dataset.found, text: document.querySelector('.call [data-found]')?.innerText.replace(/\s+/g, ' ') }));
const cards = (p) => p.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).map((l) => ({ id: l.child, ...world.label(l.child) })).map(({ id, name, word, suggested, talk, body, state }) => ({ id, name, word, suggested, talk, body, state })); });
// What is there already is matched, and not suggested anew.
for (const cls of ['we://TaskBlock', 'we://EventBlock']) for (const r of (await outside.perspective.modelQuery(team.uuid, cls, '{}')).instances) await outside.perspective.all().then((l) => l.find((p) => p.uuid === team.uuid)).then((p) => p.mutate([{ op: 'delete', class: cls, id: r.id }])).catch((e) => console.log('     not deleted', String(e).slice(0, 120)));
const [mira, yuki] = [await speaks('mira'), await speaks('yuki')];
await mira.go(`${at.mira}|`);
await yuki.go(`${at.yuki}|`);
await offered(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
await yuki.until(() => document.querySelectorAll('.call figure').length === 2);
await mira.page.locator('.call [data-do=find]').click();
ok('switched on, and one is on the canvas of the call', await poll(async () => (await mira.at()).includes(encodeURIComponent('/').slice(0, 3)) && (await says(mira)).state !== 'off', 10000), [await mira.at(), await says(mira)]);
ok('it begins empty, and says so', await mira.until(() => { const e = document.querySelector('.emptycall'); return !e.hidden && /Nothing here yet/.test(e.innerText); }), await cards(mira));
await mira.shot('70-empty-canvas');
ok('the transcript is on with it, and the other one sees both', await yuki.until(() => /Transcript on/.test(document.querySelector('.call').innerText) && /Interpreting/.test(document.querySelector('.call').innerText), null, 10000), await says(yuki));
await yuki.page.locator('.call [data-do=canvas]').click();
await yuki.settle();
ok('it says how much is not read yet', await mira.until(() => /\d+ lines? (not read yet|to go)/.test(document.querySelector('.call [data-says]')?.innerText ?? ''), null, 60000), await says(mira));
let t0 = Date.now();
ok('that somebody’s node reads', await poll(async () => { const [a, b] = [await says(mira), await says(yuki)]; return [a.state, b.state].includes('working'); }, 150000), [await says(mira), await says(yuki)]);
console.log(`     ${JSON.stringify([await says(mira), await says(yuki)])}`);
await mira.shot('71-reading');
t0 = Date.now();
const some = await poll(async () => (await cards(mira)).filter((c) => c.suggested).length >= 2, 400000);
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(await cards(mira))}`);
ok('suggestions come onto the canvas', some, [await cards(mira), await says(mira), await says(yuki)]);
await mira.shot('72-suggestions');
ok('at the other node the same ones', await poll(async () => JSON.stringify((await cards(yuki)).map((c) => c.name).sort()) === JSON.stringify((await cards(mira)).map((c) => c.name).sort()), 15000), await cards(yuki));
await yuki.shot('72-suggestions');
ok('dashed, each with Keep and Skip', await mira.page.evaluate(() => { const all = [...document.querySelectorAll('.frame[data-suggested]')].filter((f) => f.querySelector('[data-judge=keep]')); return all.length >= 2 && all.every((f) => getComputedStyle(f.querySelector('.disc')).borderStyle === 'dashed'); }));
ok('how much was said about it stands on it', (await cards(mira)).some((c) => /said in \d+ line/.test(c.talk ?? '')), await cards(mira));
const [first, second] = (await cards(mira)).filter((c) => c.suggested);
const press = (p, id, what) => p.page.evaluate(([i, w]) => [...document.querySelectorAll('.frame')].find((f) => f.dataset.path.endsWith(`/${i}`)).querySelector(`[data-judge=${w}]`).click(), [id, what]);
await press(mira, first.id, 'keep');
ok('kept: a card like any other, at both nodes', await poll(async () => { for (const p of [mira, yuki]) { const c = (await cards(p)).find((x) => x.name === first.name); if (!c || c.suggested) return false; } return true; }, 15000), [await cards(mira), await cards(yuki)]);
await press(yuki, second.id.replace(at.mira, at.yuki), 'skip');
ok('skipped by the other one: gone at both', await poll(async () => { for (const p of [mira, yuki]) if ((await cards(p)).some((x) => x.id.split('|')[1] === second.id.split('|')[1])) return false; return true; }, 15000), [await cards(mira), await cards(yuki)]);
const dec = (id) => decodeURIComponent(id.split('|')[1].replace(/%25/g, '%2525').replace(/%(25|7C|40|7E|23|2F)/g, (m) => m));
const raw = (id) => id.split('|')[1].replace(/%(25|7C|40|7E|23|2F)/g, (_, c) => String.fromCharCode(parseInt(c, 16)));
void dec;
const left = async (id) => (await outside.perspective.queryLinks(team.uuid, { source: raw(id) })).filter((l) => !/^ad4m:\/\/(interp|shape)/.test(l.data.predicate ?? '')).length;
ok('in the space the kept one is a record, and of the skipped one nothing is left', (await left(first.id)) > 0 && (await left(second.id)) === 0, [await left(first.id), await left(second.id)]);
await mira.shot('73-kept-and-skipped');
if ((await cards(mira)).some((c) => c.suggested)) {
  await mira.page.locator('.call [data-do=keepAll]').click();
  ok('Keep all', await poll(async () => !(await cards(mira)).some((c) => c.suggested), 20000), await cards(mira));
}
await mira.page.locator('.call [data-do=find]').click();
ok('switched off, for the other one too', await yuki.until(() => document.querySelector('.call [data-found]').dataset.found === 'off', null, 15000), await says(yuki));
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
for (const p of [mira, yuki]) { await p.page.locator('.call [data-leave]').click(); }
await mira.page.waitForTimeout(1500);
for (const p of [mira, yuki]) await p.page.context().browser().close();
end();
