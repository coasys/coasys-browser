/**
 * Keep at a suggestion: it is seen at once, however long the node takes, and nothing of it stays or comes back. What is left on the map
 * after it is another suggestion, and that is said. One person alone; what the model says is written down here. After `people-world.mjs`
 * and `world-suggest.mjs`, at its place `round`.
 *
 *   AD4M_WORLD=… MODEL_PORT=… PORT=… node scripts/check-keep.mjs [folder for pictures]
 */
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';
import { ask } from './ask-node.mjs';
import { alone, answer, under } from './garden.mjs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
const { AD4M_WORLD, MODEL_PORT } = process.env;
const world = JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const t = Date.now() % 1e6;
const [GATE, HEDGE] = ['The gate opens and closes', 'The hedge is thick and green'];
const [LAMP, BELL, ROPE, HUT, POND, SEAT] = ['A lamp', 'A bell', 'A rope', 'A hut', 'A pond', 'A seat'].map((x, i) => `${x} number ${t + i} is where everybody finds it`);
const rules = {
  [`first${t}`]: answer(under(GATE, LAMP, BELL)),
  [`again${t}`]: answer(under(GATE, LAMP), under(HEDGE, ROPE)),
  [`third${t}`]: answer(under(HEDGE, HUT, POND), alone(SEAT)),
};
const file = `${AD4M_WORLD}/answers-keep.json`;
writeFileSync(file, JSON.stringify(Object.entries(rules).map(([when, say]) => ({ when, say }))));
const model = spawn(process.execPath, [new URL('./fake-model.mjs', import.meta.url).pathname, MODEL_PORT, file], { stdio: 'ignore' });
process.on('exit', () => model.kill());

const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], colorScheme: 'dark' });
// The node as it is on a bad day: `late` holds an answer back, `no` refuses, by the name of what was asked.
const day = { late: {}, no: {} };
await context.routeWebSocket(/\/api\/v1\/ws/, (ws) => {
  const node = ws.connectToServer();
  const waits = new Map();
  ws.onMessage((m) => {
    const { id, type } = JSON.parse(m);
    if (day.no[type]) return ws.send(JSON.stringify({ id, error: day.no[type] }));
    if (day.late[type]) waits.set(String(id), day.late[type]);
    node.send(m);
  });
  node.onMessage((m) => {
    const id = waits.size ? /"id":"?([^",}]+)/.exec(String(m))?.[1] : undefined;
    const ms = id !== undefined && waits.get(id);
    ms ? setTimeout(() => ws.send(m), ms) : ws.send(m);
  });
});
const p = await person(context, { ...world.mira, shots: process.argv[2], name: 'keep-', shut: true, strip: true, one: true });
p.page.setDefaultTimeout(8000);
const at = sourceOf(world.mira, world.round.uuid);
await p.go(`${at}|`);
await p.until(() => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith('Call'), null, 20000);
await p.page.locator('.bar [data-call]').click();
await p.until(() => window.browser.calls.in?.session, null, 20000);
const id = await p.page.evaluate(() => window.browser.calls.where.id);
await p.page.locator('.call [data-do=mic]').click();
await p.page.locator('.call [data-do=find-key]').click();
await p.until(() => /STATE waiting/.test(window.browser.engine.open(window.browser.calls.where.source, `found:${window.browser.calls.where.id}`)), null, 20000);
const node = await ask(world.mira);
let n = 0;
const talk = (word) => node('perspective.mutate', { uuid: world.round.uuid, ops: [`So ${word} it is.`, 'Yes, that is good.', 'Then we write it down.'].map((text) => ({ op: 'create', class: 'Word', id: `w://keep${t}-${n++}`, values: { text, on: id } })) });
const cards = () => p.page.evaluate(() => [...document.querySelectorAll('.maybes > .maybe-card')].filter((e) => e.getClientRects().length && e.style.visibility !== 'hidden').map((e) => e.innerText.replace(/\s+/g, ' ')));
const card = async (name) => (await cards()).find((c) => c.includes(name));
const waits = () => p.page.evaluate(() => { const c = window.browser.calls.where; return window.browser.maybes.waiting(c.source, c.id).map((s) => s.name); });
const real = (name) => p.page.evaluate((x) => { const { world, plane } = window.browser; const m = world.allOf(plane.current.split('|')[0]); const i = m?.things.findIndex((q) => q.name === x) ?? -1; return i >= 0 && (m.things[m.by[i]]?.name ?? 'at the top'); }, name);
const press = (name, what) => p.page.evaluate(([x, w]) => [...document.querySelectorAll('.maybes > .maybe-card')].find((e) => e.innerText.includes(x)).querySelector(`[data-judge=${w}]`).click(), [name, what]);
const saying = () => p.page.evaluate(() => { const s = document.querySelector('.saying'); return s.hidden ? '' : s.innerText.replace(/\s+/g, ' '); });
const come = (...names) => poll(async () => { const w = await waits(); return names.every((x) => w.includes(x)); }, 45_000);
const rest = (...names) => poll(async () => { const w = await waits(); return !names.some((x) => w.includes(x)); }, 2000);

await talk(`first${t}`);
ok('two are suggested at once', await come(LAMP, BELL), await waits());
await p.page.waitForTimeout(600);

// ---- a node that takes its time ----
day.late = { 'perspective.acceptInterpretation': 2500 };
await press(LAMP, 'keep');
const at0 = Date.now();
const soon = await poll(async () => (await real(LAMP)) === GATE && !(await card(LAMP)), 1500);
ok('kept: the card is gone and the thing is real at its place while the node still works on it', soon && Date.now() - at0 < 1500, [Date.now() - at0, await real(LAMP), await cards()]);
await p.shot('at-once');
ok('what still waits is the other one, and it is not touched', JSON.stringify(await waits()) === JSON.stringify([BELL]) && Boolean(await card(BELL)), await waits());
ok('and it is said that another one waits', await poll(async () => /^Kept\..*1 other suggestion waits/.test(await saying()), 6000), await saying());
day.late = {};

// ---- the list of what is suggested can not be read, right after it ----
day.no = { 'perspective.interpretationOverlays': { code: 503, message: 'the node is busy' } };
await press(BELL, 'keep');
ok('kept while the node can not say what is suggested', await poll(async () => (await real(BELL)) === GATE && !(await card(BELL)), 3000), [await real(BELL), await cards()]);
await p.page.waitForTimeout(1500);
day.no = {};
await talk(`again${t}`);
ok('the next reading comes all the same', await come(ROPE), await waits());
ok('what is there already is not suggested once more', await rest(LAMP, BELL), await waits());
await p.page.waitForTimeout(12_500);
ok('and nothing that was kept is back after a while', !(await waits()).some((x) => [LAMP, BELL].includes(x)) && (await real(LAMP)) === GATE && (await real(BELL)) === GATE, [await waits(), await real(LAMP), await real(BELL)]);

// ---- no ----
day.no = { 'perspective.acceptInterpretation': { code: 403, message: 'you may not do that here' } };
await press(ROPE, 'keep');
ok('refused: the card is back with the reason, and it is no thing of the place', await poll(async () => /may not do that|not-allowed/.test((await card(ROPE)) ?? '') && !(await real(ROPE)), 6000), [await cards(), await real(ROPE)]);
await p.shot('refused');
day.no = {};
await press(ROPE, 'skip');
ok('and then it can be skipped', await poll(async () => !(await waits()).includes(ROPE) && !(await card(ROPE)), 1500), await waits());

// ---- all at once ----
await talk(`third${t}`);
ok('three more', await come(HUT, POND, SEAT), await waits());
await p.page.waitForTimeout(600);
const from = Date.now();
for (const x of [HUT, POND, SEAT]) await press(x, 'keep').catch(() => {});
ok('three kept one right after the other: all three are there, and no card is left', await poll(async () => (await real(HUT)) === HEDGE && (await real(POND)) === HEDGE && Boolean(await real(SEAT)) && !(await cards()).length, 2500), [Date.now() - from, await cards(), await real(HUT), await real(POND), await real(SEAT)]);
const kept = async () => { const ids = (await node('perspective.queryLinks', { uuid: world.round.uuid, predicate: 'soa://title' })).filter((l) => [HUT, POND, SEAT, LAMP, BELL].some((x) => decodeURIComponent(l.data.target).includes(x))).map((l) => l.data.source); const open = await node('perspective.interpretationOverlays', { uuid: world.round.uuid }); return [ids.length, open.filter((o) => ids.includes(o.base)).length]; };
ok('and the node has all five as real things, each once', await poll(async () => (await kept()).join() === '5,0', 8000), await kept());
ok('nothing waits, so nothing says so', !/waits/.test(await saying()) && (await rest(HUT, POND, SEAT)), await saying());
// Taken back right after a Keep: it is a suggestion again.
await p.page.keyboard.press('Control+z');
ok('Ctrl+Z after it: a suggestion again', await poll(async () => (await waits()).length === 1 && Boolean((await cards())[0]), 15_000), await waits());
ok('no mistakes on the page', !p.errors.length, p.errors);
await browser.close();
end();
