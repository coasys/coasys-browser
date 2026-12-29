/**
 * What a real language model finds in what two people say in a call comes onto the canvas of the call at both nodes, and is
 * kept or skipped there. As `check-transcript.mjs`, with a language model at both nodes too. It takes some minutes on a CPU.
 *
 * What is in the space already is matched and not suggested anew: `world-coasys.mjs` makes a new space for each run.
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
const cards = (p) => p.page.evaluate(() => { const { plane, world } = window.browser; const m = world.map(plane.current); return (m ? m.things.map((t) => t.id) : world.links(plane.current).map((l) => l.child)).map((id) => ({ id, ...world.label(id) })).map(({ id, name, word, suggested, talk, body, state }) => ({ id, name, word, suggested, talk, body, state })); });
// One thing that was there before, and is spoken of; and one that nobody mentions.
const space = (await outside.perspective.all()).find((p) => p.uuid === team.uuid);
await space.mutate([{ op: 'create', class: 'we://TaskBlock', id: 'work://old', values: { title: 'Paint the garden gate' } }, { op: 'create', class: 'we://TaskBlock', id: 'work://other', values: { title: 'Sharpen all chisels' } }]);
const [mira, yuki] = [await speaks('mira'), await speaks('yuki')];
await mira.go(`${at.mira}|`);
await yuki.go(`${at.yuki}|`);
await offered(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
await yuki.until(() => document.querySelectorAll('.call figure').length === 2);
await mira.page.locator('.call [data-do=find]').click();
// Reading takes nobody anywhere. The button is there only once something was found: until then the level is opened the same way the button does.
const toCanvas = (p) => p.page.evaluate(() => {
  const b = document.querySelector('.call [data-do=canvas]');
  if (b) return b.click(), true;
  const { calls, plane, world } = window.browser;
  const at = calls.where;
  const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
  if (at) void plane.go(world.wayTo(`${at.source}|`, `${at.source}|${enc(at.id)}`));
  return false;
});
await toCanvas(mira);
ok('switched on, and one is on the canvas of the call', await poll(async () => (await mira.at()).includes(encodeURIComponent('/').slice(0, 3)) && (await says(mira)).state !== 'off', 10000), [await mira.at(), await says(mira)]);
ok('it begins empty, and says so', await mira.until(() => { const e = document.querySelector('.emptycall'); return !e.hidden && /Nothing here yet/.test(e.innerText); }), await cards(mira));
await mira.shot('70-empty-canvas');
ok('the transcript is on with it, and the other one sees both', await yuki.until(() => /Transcript on/.test(document.querySelector('.call').innerText) && /Interpret is on/.test(document.querySelector('.call').innerText), null, 10000), await says(yuki));
await toCanvas(yuki);
await yuki.settle();
ok('it says how much is not read yet', await mira.until(() => /\d+ lines? (not read yet|to go)/.test(document.querySelector('.call [data-says]')?.innerText ?? ''), null, 60000), await says(mira));
let t0 = Date.now();
ok('that somebody’s node reads', await poll(async () => { const [a, b] = [await says(mira), await says(yuki)]; return [a.state, b.state].includes('working'); }, 150000), [await says(mira), await says(yuki)]);
console.log(`     ${JSON.stringify([await says(mira), await says(yuki)])}`);
await mira.shot('71-reading');
t0 = Date.now();
const some = await poll(async () => { const all = (await cards(mira)).filter((c) => c.suggested); return all.length >= 2 && all.some((c) => !/^Change:/.test(c.body ?? '')); }, 400000);
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s: ${JSON.stringify(await cards(mira))}`);
ok('suggestions come onto the canvas', some, [await cards(mira), await says(mira), await says(yuki)]);
await mira.page.waitForTimeout(1500);
ok('what was there before and is spoken of comes too; what nobody mentions only when a change of it is suggested', await poll(async () => { const all = await cards(mira); return all.some((c) => c.name === 'Paint the garden gate') && all.every((c) => c.name !== 'Sharpen all chisels' || /^Change:/.test(c.body)); }, 10000), await cards(mira));
await mira.shot('72-suggestions');
// One line alone is read after two minutes, and then the model takes its time.
ok('and nothing is left to read', await poll(async () => /Nothing is left/.test((await says(mira)).text), 220000), await says(mira));
ok('none behind the call', await mira.page.evaluate(() => { const c = document.querySelector('.call').getBoundingClientRect(); return [...document.querySelectorAll('.frame[data-suggested] > .disc')].filter((d) => d.parentElement.dataset.path.startsWith(`${window.browser.plane.currentPath.join('/')}/`)).every((d) => d.getBoundingClientRect().x >= c.right); }));
ok('at the other node the same ones', await poll(async () => JSON.stringify((await cards(yuki)).map((c) => c.name).sort()) === JSON.stringify((await cards(mira)).map((c) => c.name).sort()), 15000), await cards(yuki));
await yuki.shot('72-suggestions');
ok('dashed, each with Keep and Skip', await mira.page.evaluate(() => { const all = [...document.querySelectorAll('.frame[data-suggested]')].filter((f) => f.querySelector('[data-judge=keep]')); return all.length >= 2 && all.every((f) => getComputedStyle(f.querySelector('.disc')).borderStyle === 'dashed'); }));
ok('how much was said about it stands on it', (await cards(mira)).some((c) => /said in \d+ line/.test(c.talk ?? '')), await cards(mira));
const isNew = (c) => c.suggested && !/^Change:/.test(c.body ?? '');
// What the model finds is another each time: the second may be a change to what was there.
const first = (await cards(mira)).find(isNew);
const second = (await cards(mira)).filter((c) => c.suggested && c.id !== first.id).sort((a, b) => isNew(b) - isNew(a))[0];
const fresh = isNew(second);
console.log(`     kept: ${first.name}; skipped: ${second.name}, ${fresh ? 'new' : second.body}`);
const press = (p, id, what) => p.page.evaluate(([i, w]) => [...document.querySelectorAll('.frame')].find((f) => f.dataset.path === `${window.browser.plane.currentPath.join('/')}/${i}`).querySelector(`[data-judge=${w}]`).click(), [id, what]);
await press(mira, first.id, 'keep');
ok('kept: a card like any other, at both nodes', await poll(async () => { for (const p of [mira, yuki]) { const c = (await cards(p)).find((x) => x.id.split('|')[1] === first.id.split('|')[1]); if (!c || c.suggested) return false; } return true; }, 15000), [await cards(mira), await cards(yuki)]);
ok('and one line says where it is, with a way back', await mira.until(() => /Kept\. It is on the place now/.test(document.body.innerText)), await mira.says?.());
await press(yuki, second.id.replace(at.mira, at.yuki), 'skip');
ok(fresh ? 'skipped by the other one: gone at both' : 'a change skipped by the other one: no suggestion any more at both, and it is called as before', await poll(async () => { for (const p of [mira, yuki]) if ((await cards(p)).some((x) => x.id.split('|')[1] === second.id.split('|')[1] && (fresh || x.suggested || x.name !== second.name))) return false; return true; }, 15000), [await cards(mira), await cards(yuki)]);
const dec = (id) => decodeURIComponent(id.split('|')[1].replace(/%25/g, '%2525').replace(/%(25|7C|40|7E|23|2F)/g, (m) => m));
const raw = (id) => id.split('|')[1].replace(/%(25|7C|40|7E|23|2F)/g, (_, c) => String.fromCharCode(parseInt(c, 16)));
void dec;
const left = async (id) => (await outside.perspective.queryLinks(team.uuid, { source: raw(id) })).filter((l) => !/^ad4m:\/\/(interp|shape)/.test(l.data.predicate ?? '')).length;
ok('in the space the kept one is a record, and of a skipped new one nothing is left', (await left(first.id)) > 0 && ((await left(second.id)) === 0) === fresh, [await left(first.id), await left(second.id)]);
await mira.shot('73-kept-and-skipped');
const titles = async () => (await outside.perspective.modelQuery(team.uuid, 'we://TaskBlock', '{}')).instances.filter((r) => /^work:/.test(r.id)).map((r) => r.title).sort().join();
// With LEAVE=1 what is left stays undecided, to see that it is not on the place.
if (!process.env.LEAVE && (await cards(mira)).some(isNew)) {
  await mira.page.locator('.call [data-do=keepAll]').click();
  ok('Keep all', await poll(async () => !(await cards(mira)).some(isNew), 20000), await cards(mira));
}
ok('and nothing that was there before is another by it', (await titles()) === 'Paint the garden gate,Sharpen all chisels', await titles());
// Where a thing stands in its flow, on the card.
const task = (await cards(mira)).find((c) => /task/.test(c.word) && !c.suggested && c.name !== 'Paint the garden gate');
if (task) {
  ok('a task that was kept shows where it stands in its flow', task.state === 'to do', task);
  await mira.page.evaluate(([s, a]) => window.browser.engine.act(s, `EMIT ( OP act ( ARG "${a}", ARG "Work.Start", ARG ( OBJECT ) ) )`), [at.mira, raw(task.id)]).catch((e) => console.log(String(e).slice(0, 200)));
  ok('and the next state when somebody takes the step, at both nodes', await poll(async () => { for (const p of [mira, yuki]) if ((await cards(p)).find((c) => c.id.split('|')[1] === task.id.split('|')[1])?.state !== 'doing') return false; return true; }, 20000), [await cards(mira), await cards(yuki)]);
}
await mira.page.waitForTimeout(1200);
await mira.shot('74-flow-state');
// On the place is what was there and what was kept, and no suggestion.
const open = (await cards(yuki)).filter(isNew).map((c) => c.id);
console.log(`     left undecided: ${open.length}`);
const keptAt = first.id.replace(at.mira, at.yuki);
await yuki.go(`${at.yuki}|`);
ok('what was kept stands on the place of the other one, and no suggestion', await poll(async () => { const all = await cards(yuki); return all.some((c) => c.id === keptAt) && all.some((c) => c.name === 'Sharpen all chisels') && all.every((c) => !open.includes(c.id) && !c.suggested); }, 10000), [keptAt, open, await cards(yuki)]);
await yuki.shot('75-the-place');
await mira.page.locator('.call [data-do=find]').click();
ok('switched off, for the other one too', await yuki.until(() => document.querySelector('.call [data-found]').dataset.found === 'off', null, 15000), await says(yuki));
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
for (const p of [mira, yuki]) { await p.page.locator('.call [data-leave]').click(); }
await mira.page.waitForTimeout(1500);
// They start again: what was kept is where everybody sees it, and the call is in the chat.
for (const [p, n] of [[mira, 'mira'], [yuki, 'yuki']]) {
  await p.page.reload();
  await p.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
  await p.settle(700);
  await p.go(`${at[n]}|`);
  ok(`after the call and a new start ${n} has the kept one on the place, and no call among the things`, await poll(async () => { const all = await cards(p); return all.some((c) => c.id === first.id.replace(at.mira, at[n]) && !c.suggested) && all.every((c) => !open.some((o) => o.split('|')[1] === c.id.split('|')[1])) && !all.some((c) => /^Calls? ·|^Call, /.test(c.name) || c.word === 'Call'); }, 40000), await cards(p));
  await p.shot('76-after');
}
for (const p of [mira, yuki]) await p.page.context().browser().close();
end();
