/**
 * The agent in the program itself, with a node of its own: nobody connects, without a model it says how to get one, and it takes
 * the one the person set up or chose.
 *
 *   TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check-agent.mjs [pictures]      needs a display; downloads 0.8 GB
 *   TEST_AI=no        without the download: only the model from a script
 *   TEST_KEPT=folder  models that were downloaded before are taken from there
 */
import { spawn } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { choose } from '../../scripts/lib.mjs';
import { FOLDER, HOME, into, launch, left, make, rpc } from './lib.mjs';
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 700)}`}`); };
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 150))) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
if (existsSync(FOLDER)) throw new Error('TEST_HOME has to be empty');

// ---- a model from a script, for what a small one can not do ----
const PORT = 16700;
const plants = readFileSync(new URL('../../scripts/plants.tree', import.meta.url), 'utf8').replace(/^#.*\n/, '').replace('NAME watered, VALUE true', 'NAME waterNext, VALUE null');
const shape = 'SHAPE\n  NAME Plant\n  LABEL "plant"\n  ICON plant\n  PROPERTY ( NAME name, TYPE string, REQUIRED )\n  PROPERTY ( NAME photo, TYPE picture )\n  PROPERTY ( NAME place, TYPE string )\n  PROPERTY ( NAME waterNext, TYPE time )';
const file = path.join(HOME, 'answers.json');
writeFileSync(file, JSON.stringify([{ when: '', say: `Here are your plants.\n\n\`\`\`shape\n${shape}\n\`\`\`\n\n\`\`\`view\n${plants}\`\`\`\n\n\`\`\`do\nCREATE Plant ( name "Basil", place "Kitchen", waterNext 2026-12-01 )\n\`\`\`` }]));
const model = spawn(process.execPath, [new URL('../../scripts/fake-model.mjs', import.meta.url).pathname, String(PORT), file], { stdio: 'ignore' });

const { app, page, errors } = await launch();
const over = async () => { await app.close().catch(() => {}); model.kill(); };
for (const e of ['uncaughtException', 'unhandledRejection']) process.on(e, async (x) => { console.error(x); await shot('error').catch(() => {}); await over(); process.exit(1); });
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
await page.setViewportSize({ width: 1440, height: 900 }).catch(() => {});
await until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 600_000);
await page.locator('.gate button', { hasText: 'Got it' }).click({ timeout: 4000 }).catch(() => {});
for (let i = 0; i < 3 && (await until(() => page.locator('.guide').isVisible(), 6000)); i++) await page.click('.guide [data-guide="next"]'), await page.waitForTimeout(700);
await page.waitForSelector('.tray [data-kind="new notes"]', { timeout: 90_000 });
await make(page, 'new notes', 'Window sill');
await until(async () => (await rpc(page, 'perspective.all')).length === 1);
await page.waitForTimeout(900);
const [space] = await rpc(page, 'perspective.all');
const agent = () => page.locator('.agent');
const words = async () => ((await agent().isVisible()) ? agent().innerText() : '');
const inside = async () => { await into(page, 'Window sill'); if (!(await agent().isVisible())) { if (!(await page.locator('.dock').isVisible())) await page.locator('.bar [data-about]').click(); await page.locator('[data-tab="agent"]').click(); } };
const home = async () => { await page.locator('.bar we-button[title="Home"]').click(); await page.waitForTimeout(1200); };
await inside();

// ---- none yet ----
ok('in the program nobody has to connect: the tab is there at once', (await agent().isVisible()) && !/connect again/i.test(await words()), await words());
ok('without a model it says so in one sentence', await until(async () => /needs a language model, and your node has none yet/.test(await words())), await words());
await shot('1-no-model');
await agent().locator('button', { hasText: 'Set up the AI' }).click();
const sheet = () => page.locator('.frame.current .sheet main').innerText();
ok('and a press leads to where one is set up', await until(async () => /AI on this computer|local AI/i.test(await sheet())), await sheet().catch(String));
await until(async () => /What fits here|download/i.test(await sheet()));
await page.waitForTimeout(500);
await shot('2-the-setup');

// ---- the small one it can download ----
const said = async (ms) => { await until(async () => !/Thinking/.test(await words()), ms); return words(); };
if (process.env.TEST_AI !== 'no') {
  await rpc(page, 'runtime.setConfig', { values: { local_ai_device: 'cpu' } }).catch(async (e) => console.log('     set by hand:', e.message));
  const now = JSON.parse(readFileSync(path.join(FOLDER, 'node-settings.json'), 'utf8'));
  if (now.local_ai_device !== 'cpu') {
    await choose(page, 'Settings');
    await page.waitForTimeout(600);
    await page.locator('.frame.current .sheet main .row', { hasText: 'what local AI runs on' }).first().locator('button').first().click();
    await page.locator('.frame.current .sheet .edit .picks button', { hasText: 'cpu' }).click();
    await until(() => JSON.parse(readFileSync(path.join(FOLDER, 'node-settings.json'), 'utf8')).local_ai_device === 'cpu');
    await until(async () => !(await page.locator('.frame.current .sheet .edit').count()));
  }
  await choose(page, 'Settings');
  await page.waitForTimeout(600);
  await page.locator('.frame.current .sheet main [data-act="Start the node again"]').first().click();
  await page.locator('.frame.current .sheet .edit button', { hasText: 'Start the node again' }).first().click();
  await until(async () => !(await rpc(page, 'runtime.config')).restartPending, 90_000);
  await until(() => page.locator('.frame.current .sheet main h2', { hasText: 'Settings' }).count(), 60_000);
  await page.waitForTimeout(1200);
  await choose(page, 'LocalAi');
  await until(async () => /0\.8b/.test(await sheet()), 30_000);
  const { storageDir } = await rpc(page, 'ai.localStatus');
  console.log(`     its models go to ${storageDir}`);
  if (process.env.TEST_KEPT && existsSync(process.env.TEST_KEPT)) cpSync(process.env.TEST_KEPT, storageDir, { recursive: true });
  await page.locator('.frame.current .sheet main [data-act="Download and set up"]').click();
  await page.locator('.frame.current .sheet .edit .picks button', { hasText: 'writing and answering' }).click();
  await page.locator('.frame.current .sheet .edit .go').click();
  const t0 = Date.now();
  ok('the small model is set up from there', await until(async () => /It runs/.test(await sheet()), 900_000), await sheet());
  console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);
  await home();
  await inside();
  ok('the agent takes the model that was set up, by its name', await until(async () => /0\.8b.*, on your node/i.test(await words()), 20_000), await words());
  await shot('3-small-model');
  const t = Date.now();
  await agent().locator('textarea').fill('Hello! What can you do here?');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(1500);
  const answer = await said(600_000);
  const last = (await rpc(page, 'ai.sessionMessages', { sessionId: (await rpc(page, 'ai.sessionList'))[0].id })).filter((m) => m.role === 'assistant').at(-1);
  console.log(`     the small model, after ${Math.round((Date.now() - t) / 1000)} s: ${last.status} ${last.error ?? ''} ${JSON.stringify(last.content.text ?? '').slice(0, 500)}`);
  ok('it answers, or it is said why not', last.status === 'done' ? answer.length > 200 : /did not work/.test(answer), answer.slice(-400));
  await shot('4-small-model-answers');
  await agent().locator('button', { hasText: 'Begin anew' }).click();
  await home();
  await inside();
}

// ---- another one, chosen as the model of this node ----
const end = await rpc(page, 'ai.addEndpoint', { name: 'scripted', kind: 'OPEN_AI_COMPATIBLE', baseUrl: `http://127.0.0.1:${PORT}`, capabilities: ['chat'] });
const id = await rpc(page, 'ai.addModel', { model: { name: 'scripted', modelType: 'LLM', endpointId: end.id ?? end, remoteModel: 'scripted', nativeTools: true } });
await rpc(page, 'ai.setDefaultModel', { modelType: 'LLM', id: id.id ?? id });
if (process.env.TEST_AI === 'no') { await home(); await inside(); ok('one that was set up meanwhile is taken without a new start', await until(async () => /scripted, on your node/.test(await words())), await words()); }
await agent().locator('textarea').fill('Add plants with a photo, a place and when to water');
await page.keyboard.press('Enter');
ok('a model chosen meanwhile answers the next question, and is named', await until(async () => /scripted, on your node/.test(await words()) && /A new kind: plant/.test(await words()), 30_000), await words());
const press = await until(() => page.locator('.preview .writes').innerText());
ok('the preview says that the button “Watered” empties the date', /“Watered” empties water next/.test(press ?? ''), press);
await page.waitForTimeout(600);
await shot('5-preview');
await agent().locator('.proposal button', { hasText: 'Put it in' }).click();
for (let i = 0; i < 2; i++) { await page.waitForSelector('dialog.trust', { timeout: 15_000 }); if (!i) await shot('6-asked'); await page.click('dialog.trust button[name=do]'); await page.waitForTimeout(500); }
ok('and all of it goes in after a yes', await until(async () => /It is in\./.test(await words())), await words());
const cls = (await rpc(page, 'perspective.shapes', { uuid: space.uuid })).find((s) => s.name === 'Plant')?.shape.target_class;
const rows = cls ? JSON.parse(await rpc(page, 'perspective.modelQuery', { uuid: space.uuid, class_name: cls, query_json: '{}' })).instances : [];
ok('the node has the plant', rows.length === 1 && rows[0].name === 'Basil', rows);
await page.waitForTimeout(800);
ok('the plants are a place one can go into, though there is one only', await page.locator('.frame.near', { hasText: /plant/i }).count() > 0);
await agent().locator('button', { hasText: 'Show it' }).click();
ok('and a press shows them by the new view', await until(async () => /Basil[^]*Watered/.test(await page.locator('.frame.current .rect').innerText())), await page.locator('.frame.current').innerText().catch(String));
await page.waitForTimeout(900);
await shot('7-in');
const [session] = await rpc(page, 'ai.sessionList');
ok('its session may only read this one space', JSON.stringify(session.capabilities) === JSON.stringify([{ with: { domain: 'perspective', pointers: [space.uuid] }, can: ['READ'] }]), session.capabilities);
ok('nothing went wrong on the page', !errors.length, errors);
await over();
ok('and nothing of it runs on', await until(() => !left().length, 15_000), left());
console.log(bad ? `\n${bad} FAILED, ${good} passed` : `\nall ${good} passed`);
process.exit(bad ? 1 : 0);
