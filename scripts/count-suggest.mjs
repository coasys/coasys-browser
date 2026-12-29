/**
 * How good a real language model is at it: two people plan the garden of `garden.mjs` in sixty lines, made up, and what comes of it on the
 * map is counted: at the right place, at a wrong one, nonsense, missed, twice, and the seconds. After `people-world.mjs` and
 * `world-suggest.mjs`, over the real page and the real engine; only the voices are left out. MODEL_URL is a server on this computer in the form
 * of OpenAI (llama-server, ollama): nothing is sent anywhere else.
 *
 *   MODEL_URL=http://127.0.0.1:… MODEL=qwen3-4b AD4M_WORLD=… PORT=… node scripts/count-suggest.mjs [folder]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { ask } from './ask-node.mjs';
import { TALK, tally } from './garden-talk.mjs';
import { launch, person, poll, sourceOf } from './lib.mjs';
const { AD4M_WORLD, MODEL_URL, MODEL } = process.env;
const PLACE = 'count';
if (!/^http:\/\/(127\.0\.0\.1|localhost)[:/]/.test(MODEL_URL ?? '')) throw new Error('MODEL_URL has to be on this computer');
const world = JSON.parse(readFileSync(`${AD4M_WORLD}/world.json`, 'utf8'));
const place = world[PLACE];

// ---- the model, at both nodes ----
const nodes = { m: await ask(world.mira), y: await ask(world.yuki) };
const before = {};
for (const [k, node] of Object.entries(nodes)) {
  before[k] = await node('ai.getDefaultModel', { modelType: 'LLM' }).catch(() => undefined);
  const had = (await node('ai.models')).find((x) => x.name === `count ${MODEL}`);
  const id = had?.id ?? (await (async () => {
    const e = await node('ai.addEndpoint', { name: `count ${MODEL}`, kind: 'OPEN_AI_COMPATIBLE', baseUrl: MODEL_URL, capabilities: ['chat'] });
    const m = await node('ai.addModel', { model: { name: `count ${MODEL}`, modelType: 'LLM', endpointId: e.id ?? e, remoteModel: MODEL, nativeTools: true } });
    return m.id ?? m;
  })());
  await node('ai.setDefaultModel', { modelType: 'LLM', id });
}
const uuid = { m: place.uuid, y: place.yuki };

// ---- the call ----
const browser = await launch();
const mira = await person(await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] }), { ...world.mira, shots: process.argv[2], name: `count-${MODEL}-`, shut: true, strip: true, one: true });
mira.page.setDefaultTimeout(10000);
await mira.go(`${sourceOf(world.mira, place.uuid)}|`);
await mira.until(() => document.querySelector('.bar [data-call]'), null, 10000);
await mira.page.locator('.bar [data-call]').click();
await mira.until(() => window.browser.calls.where?.id, null, 15000);
await mira.page.locator('.call [data-do=mic]').click();
await mira.page.locator('.call [data-do=find-key]').click();
await mira.until(() => { const { calls, engine } = window.browser; return /STATE waiting/.test(engine.open(calls.where.source, `found:${calls.where.id}`)); }, null, 15000);
const id = await mira.page.evaluate(() => window.browser.calls.where.id);
const state = () => mira.page.evaluate(() => { const { calls, engine, maybes } = window.browser; const { source, id } = calls.where; const t = engine.open(source, `found:${id}`); return { behind: Number(/BEHIND (\d+)/.exec(t)?.[1]), lines: Number(/LINES (\d+)/.exec(t)?.[1]), state: /STATE (\S+)/.exec(t)?.[1], list: maybes.waiting(source, id).map((s) => ({ name: s.name, kind: s.kind, up: s.up?.name ?? '', change: s.change, offers: maybes.host.suggest.places(s).map((p) => p.name) })) }; });
let n = 0;
const seconds = [];
const failed = [];
for (const [i, part] of TALK.entries()) {
  for (const line of part.split('\n')) { const [who, text] = [line[0], line.slice(3)]; await nodes[who]('perspective.mutate', { uuid: uuid[who], ops: [{ op: 'create', class: 'Word', id: `w://${Date.now()}-${n++}`, values: { text, on: id } }] }); }
  const t = Date.now();
  // The engine goes on asking when an answer was no good.
  const done = await poll(async () => { const s = await state(); return s.lines === n && s.behind === 0 && !['working', 'waiting'].includes(s.state); }, Number(process.env.WAIT ?? 150_000));
  (done ? seconds : failed).push(Math.round((Date.now() - t) / 1000));
  console.log(`part ${i + 1}: ${done ? '' : 'not read, '}${Math.round((Date.now() - t) / 1000)} s, ${(await state()).list.length} wait`);
}
await mira.page.waitForTimeout(1500);
const { list } = await state();
await mira.shot('all');

// ---- what came ----
const { out, missed, offered, say } = tally(list);
console.log(say);
const sum = { model: MODEL, right: out.right.length, 'wrong place': out.wrong.length, 'no place': out.none.length, 'of these a right one offered': offered, twice: out.twice.length, 'not wanted': out.nonsense.length, changes: out.changes.length, missed: missed.length, seconds: seconds.join(' '), 'not read': failed.length };
console.log(JSON.stringify(sum));
if (process.argv[2]) writeFileSync(`${process.argv[2]}/count-${MODEL}.json`, JSON.stringify({ sum, out, missed }, null, 1));
if (!mira.errors.length) console.log('no mistakes on the page'); else console.log(mira.errors);
await mira.page.locator('.call [data-do=find-key]').click().catch(() => {});
await mira.page.waitForTimeout(500);
for (const [k, node] of Object.entries(nodes)) if (before[k]?.id) await node('ai.setDefaultModel', { modelType: 'LLM', id: before[k].id });
await browser.close();
process.exit();
