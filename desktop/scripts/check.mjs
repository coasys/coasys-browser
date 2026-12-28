/**
 * The program from outside, as a person uses it, with a node of its own in the universe `local`:
 *
 *   TEST_HOME=/tmp/an/empty/folder node desktop/scripts/check.mjs [pictures]
 *   APP=/path/to/Coasys-Browser.AppImage TEST_HOME=… node desktop/scripts/check.mjs        the packed one
 *
 * It needs a display and a session bus. TEST_KEY=keyring|file says what is expected of the keyring there; without it both are right.
 */
import { execFileSync, spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { answers, ceremony, command, FOLDER, HOME, HOME_READY, into, launch, left, listens, make, rpc } from './lib.mjs';
import { choose } from '../../scripts/lib.mjs';

const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
let [good, bad] = [0, 0];
const ok = (what, is, more) => { is ? good++ : bad++; console.log(`${is ? 'ok  ' : 'FAIL'} ${what}${is || more === undefined ? '' : `\n     ${JSON.stringify(more).slice(0, 600)}`}`); };
const until = async (f, ms = 20_000) => { for (const end = Date.now() + ms; ; await new Promise((r) => setTimeout(r, 100))) { const v = await Promise.resolve().then(f).catch(() => undefined); if (v || Date.now() > end) return v; } };
const executors = () => left().filter((l) => /ad4m-executor run/.test(l)).map((l) => Number(l.split(' ')[0]));
const settings = () => JSON.parse(readFileSync(path.join(FOLDER, 'node-settings.json'), 'utf8'));

if (existsSync(FOLDER)) throw new Error('TEST_HOME has to be empty');
let t = 0;
const others = new Set(listens());
// ---- the first start ----
let { app, page, errors, at } = await launch();
const shot = async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` });
const running = () => until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 60_000);
const node = async (name) => {
  if (!(await page.locator('.frame.current .sheet').count())) await page.locator('.bar we-button[data-node]').click(), await page.waitForSelector('.frame.current .sheet nav');
  if (name.startsWith('|')) await choose(page, name.slice(1));
  else await page.locator(`.frame.current .sheet nav button[data-go$="${name}"]`).first().click();
  await page.waitForTimeout(700);
};
const row = (label) => page.locator('.frame.current .sheet main .row', { hasText: label }).first();
/** One of a list, open, and no other: the only one there is stands open by itself. */
const unfold = async (thing) => {
  await thing.waitFor();
  // The list may be drawn again just then.
  for (let i = 0, held = 0; i < 40 && held < 3; i++) {
    const so = await thing.evaluate((it) => { const all = [...document.querySelectorAll('.frame.current .sheet details.thing')]; const right = all.every((d) => d.open === (d === it)); for (const d of all) d.open = d === it; return right && it.childElementCount > 1; }).catch(() => false);
    held = so ? held + 1 : 0;
    await page.waitForTimeout(150);
  }
};
const act = async (label, ...values) => {
  // One that is seen: an entry that was open keeps its buttons when it is shut, and can stand first.
  await page.locator(`.frame.current .sheet main [data-act="${label}"]`).filter({ visible: true }).first().click();
  for (const v of values) {
    const pick = page.locator('.frame.current .sheet .edit button', { hasText: v });
    if (await pick.count()) await pick.first().click();
    else await page.keyboard.press('ControlOrMeta+A'), await page.keyboard.type(v), await page.keyboard.press('Enter');
    await page.waitForTimeout(80);
  }
};
const IDENTITY = Boolean(process.env.COASYS_BROWSER_STORE);
const guide = (what, ms = 15_000) => page.waitForFunction((w) => { const g = document.querySelector('.guide'); return g && !g.hidden && (w === undefined || g.querySelector('.step')?.dataset.step === w); }, what, { timeout: ms });
const next = () => page.click('.guide [data-guide="next"]');
await page.waitForTimeout(600);
await shot('01-first-start');
await guide('who', 600_000);
const up = Date.now() - at;
ok(`the first start is over after ${(up / 1000).toFixed(1)} s, and asks who one is`, await running());
/** Whether there is a keyring is seen, and not told: the page about it is read, once in each home. */
const sealed = async () => (await page.evaluate(() => window.coasysHost.state())).facts.key === 'keyring';
const keyPage = page_ => page_.locator('.gate [data-gate="Got it"]');
const readKeyPage = async () => { const there = await until(() => keyPage(page).isVisible(), 3000); if (there) await keyPage(page).click(); return Boolean(there); };
/** What the browser says stands beside a page and not on it, and what one has to press can be pressed. */
const clear = () => page.evaluate(() => {
  const box = (e) => e.getBoundingClientRect();
  const said = [...document.querySelectorAll('.sayings > *')].filter((e) => box(e).height).map(box);
  const sheet = document.querySelector('.frame.current .sheet');
  const apart = said.every((a, i) => said.every((b, j) => i >= j || a.bottom <= b.top) && (!sheet || a.bottom <= box(sheet).top + 1));
  const hit = [...document.querySelectorAll('.sayings button')].filter((b) => box(b).height).every((b) => { const r = box(b); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; });
  return said.length && apart && hit;
});
if (await sealed()) ok('with a keyring nothing is said about it', !(await keyPage(page).isVisible()));
else {
  await shot('01-no-keyring');
  ok('without a keyring that is a page of its own, before anything else', (await readKeyPage()) && !(await page.locator('.gate').isVisible()));
}
let words;
if (IDENTITY) {
  await shot('01-who');
  const made = await ceremony(app, page, 'Make a new identity', { shot: (box, n) => shots && box.screenshot({ path: `${shots}/01-identity-${n}.png` }) });
  words = made.words;
  const me = await until(async () => { const s = await rpc(page, 'identity.status'); return s.did && s; });
  ok('an identity is made in a window of its own: 12 words, two of them asked for, a passphrase', words?.length === 12 && /^did:scid:/.test(me?.did ?? ''), made.seen);
  ok('the page never had one of the words, nor the log', !words.join(' ').split(' ').some((w) => new RegExp(`\\b${w}\\b.*\\b${words[(words.indexOf(w) + 1) % 12]}\\b`).test(readFileSync(path.join(FOLDER, 'logs/ad4m.log'), 'utf8'))) && !(await page.evaluate((w) => document.body.innerText.includes(w), words.slice(0, 3).join(' '))));
  const found = spawnSync('grep', ['-rl', `${words[0]} ${words[1]} ${words[2]}`, FOLDER], { encoding: 'utf8' }).stdout.trim();
  ok('its master key is in a file of this app, and the words are in none', readdirSync(path.join(FOLDER, 'custody')).some((f) => f.endsWith('.bin')) && !found, [readdirSync(path.join(FOLDER, 'custody')), found]);
  await page.waitForFunction(() => document.querySelector('.guide [data-guide="next"]')?.textContent === 'Go on');
  await shot('01-who-made');
} else ok('without a place for identities it says so, and one can go on', /no identity store/.test(await page.locator('.guide').innerText()));
if (words) writeFileSync(path.join(HOME, 'did.json'), JSON.stringify((await rpc(page, 'identity.status')).did));
// With an identity its name is asked for on the same page, else on the next one.
if (!words) await next();
await guide(words ? 'who' : 'name');
await page.locator('.guide .row', { hasText: 'Name' }).first().locator('button').click();
await page.keyboard.type('Ada');
await page.keyboard.press('Enter');
ok('a name is kept where others read it', await until(async () => JSON.stringify((await rpc(page, 'agent.get')).perspective ?? '').includes('Ada')));
const picture = path.join(HOME, 'me.png');
writeFileSync(picture, Buffer.from(await page.evaluate(() => { const c = document.createElement('canvas'); c.width = c.height = 1200; const x = c.getContext('2d'); x.fillStyle = '#27804f'; x.fillRect(0, 0, 1200, 1200); x.fillStyle = '#f3c552'; x.beginPath(); x.arc(600, 600, 340, 0, 7); x.fill(); return c.toDataURL('image/png').split(',')[1]; }), 'base64'));
await until(async () => !(await page.locator('.guide .edit').count()));
await page.locator('.guide .row', { hasText: 'Picture' }).locator('button').click();
await page.locator('.guide input[type=file]').setInputFiles(picture);
ok('and a picture', await until(() => page.locator('.guide .row img.pic').count()));
await shot('01-name');
await next();
await guide('ai');
await until(async () => /choose one/i.test(await page.locator('.guide').innerText()));
ok('the AI step says what this computer is, what fits and how large it is, and nothing is downloaded', /GB of memory/.test(await page.locator('.guide').innerText()) && /0\.8b, [\d.]+ (GB|MB) to download[\s\S]*2b, [\d.]+ GB[\s\S]*4b, [\d.]+ GB[\s\S]*27b, 16\.6 GB to download/.test(await page.locator('.guide').innerText()) && !(await rpc(page, 'ai.localStatus')).installing);
await shot('01-ai');
await next();
await page.waitForSelector(HOME_READY, { timeout: 90_000 });
ok('the guide is over, and the place is mine', await page.locator('.guide').isHidden());
ok('my picture is in the bar', await until(() => page.evaluate(() => { const a = document.querySelector('.bar [data-me] we-avatar'); return /^data:image/.test(a?.src || a?.getAttribute('src') || ''); })), await page.evaluate(() => document.querySelector('.bar [data-me]')?.outerHTML.slice(0, 300)));
await page.waitForTimeout(400);
await shot('02-home');
ok('the first level is mine: no example but the one place for them', !(await page.locator('.frame', { hasText: 'Lantern Commons' }).count()));
ok('one way to the node at the lower edge, and one button that says where to begin', (await page.locator('.land-words .chip').isVisible()) && !(await page.locator('.ad4m > .open').isVisible()) && (await page.locator('.land-words .fill').allInnerTexts()).length === 1 && /Begin here/.test(await page.locator('.land-words').innerText()), await page.locator('.land-words').innerText());
await make(page, 'new notes', 'My notes');
await until(async () => (await rpc(page, 'perspective.all')).length === 1);
await page.waitForTimeout(700);
await into(page, 'My notes');
await page.waitForSelector('.tray [data-kind="Note"]');
await make(page, 'Note', 'The boat needs a new rope before spring');
const [space] = await rpc(page, 'perspective.all');
const cls = async (uuid, name) => (await rpc(page, 'perspective.shapes', { uuid })).find((s) => s.name === name)?.shape.target_class;
const notes = async (uuid = space.uuid) => JSON.parse(await rpc(page, 'perspective.modelQuery', { uuid, class_name: await cls(uuid, 'Note'), query_json: '{}' })).instances;
const written = await until(async () => (await notes()).some((n) => n.text === 'The boat needs a new rope before spring'));
const took = Date.now() - at;
ok(`from the first start to a written note: ${(took / 1000).toFixed(1)} s, with everything in between`, written, await notes().catch((e) => e.message));
await page.waitForTimeout(600);
await shot('03-a-note');

// ---- the other beginnings ----
await page.locator('.bar we-button[title="Home"]').click();
await page.waitForSelector('.land-words [data-make="shared"]');
await page.waitForTimeout(900);
for (const [kind, name, one] of [['new hall', 'The roof', 'Task'], ['new shelf', 'Books', 'Book'], ['new coasys', 'Lantern', 'Topic']]) {
  await make(page, kind, name);
  const it = await until(async () => (await rpc(page, 'perspective.all')).find((p) => p.name === name && (kind === 'new shelf' || p.sharedUrl)));
  const shapes = it && (await until(async () => { const l = await rpc(page, 'perspective.shapes', { uuid: it.uuid }); return l.length && l.map((s) => s.name); }));
  ok(`${name}: ${shapes?.length} kinds of things${it?.sharedUrl ? ', and shared' : ''}`, shapes?.includes(one), [it, shapes]);
  await page.waitForTimeout(900);
  await into(page, name);
  await page.waitForSelector(`.tray [data-kind="${one}"]`, { timeout: 8000 }).catch(() => {});
  await make(page, one, `The first ${one}`).catch((e) => console.log(e.message));
  ok(`a ${one} is made in it`, await until(async () => /The first/.test(await rpc(page, 'perspective.modelQuery', { uuid: it.uuid, class_name: await cls(it.uuid, one), query_json: '{}' })), 8000), await page.locator('.tray').innerText());
  await page.waitForTimeout(700);
  await shot(`03-${kind.slice(4)}`);
  await page.locator('.bar we-button[title="Home"]').click();
  await page.waitForTimeout(1200);
}
await shot('03-home-with-places');

// ---- what it is made of ----
const [pid] = executors();
const cmd = command(pid);
const first = await page.evaluate(() => window.coasysHost.state());
ok('one node, on its own folder and port, away from 12000 to 13000', executors().length === 1 && cmd.includes(path.join(FOLDER, 'node')) && !/:(12\d\d\d|13000)$/.test(first.access.url), cmd);
ok('the key to it is not in the command line', !cmd.join(' ').includes(first.access.token));
const open = listens().filter((a) => !others.has(a));
ok(`it listens on this machine only: ${open.join(' ')}`, open.some((a) => a.endsWith(first.access.url.split(':').pop())) && open.every((a) => /^(127\.0\.0\.1|\[::1\]|\[::ffff:127\.0\.0\.1\]):/.test(a)), open);
const key = JSON.parse(readFileSync(path.join(FOLDER, 'key.json'), 'utf8'));
ok(`the passphrase is kept: ${key.how}, for nobody else to read`, (!process.env.TEST_KEY || key.how === process.env.TEST_KEY) && (statSync(path.join(FOLDER, 'key.json')).mode & 0o77) === 0 && (statSync(FOLDER).mode & 0o77) === 0, key.how);
const page_ = await page.evaluate(() => ({ node: typeof window.require, process: typeof window.process, host: Object.keys(window.coasysHost), url: location.href }));
ok('the page has no Node, only what it was given', page_.node === 'undefined' && page_.process === 'undefined' && page_.host.length === 18 && page_.url.startsWith('coasys-browser://app/'), page_);
ok('no code from elsewhere', await page.evaluate(() => new Promise((done) => setTimeout(() => { try { new Function('return 1')(); done(false); } catch { done(true); } }))));
await app.evaluate(({ shell }) => { globalThis.opened = []; shell.openExternal = async (u) => void globalThis.opened.push(u); });
await page.evaluate(() => { for (const u of ['https://example.org/a', 'file:///etc/passwd', 'javascript:1', 'mailto:a@example.org']) window.open(u); });
await page.waitForTimeout(300);
const opened = await app.evaluate(() => globalThis.opened);
ok('links go to the browser of the system, only web and mail', opened.join() === 'https://example.org/a,mailto:a@example.org' && page.url().startsWith('coasys-browser://app/'), [opened, page.url()]);

// ---- settings ----
await node('|');
await shot('04-the-node');
await node('|Settings');
await row('port of these tools').locator('button').first().click();
await page.keyboard.type('28777');
await page.keyboard.press('Enter');
ok('a setting that is changed is in the file of the node', await until(() => settings().mcp_port === 28777), settings());
const conf = await until(async () => { const c = await rpc(page, 'runtime.config'); return c.restartPending && c; }) ?? (await rpc(page, 'runtime.config'));
ok('and the node says the same, and that it waits for a start', conf.values.mcp_port === 28777 && conf.restartPending, conf.values);
await page.waitForTimeout(500);
await shot('05-settings');
// The node tells nobody of a new endpoint: the page reads it with the new start.
await rpc(page, 'ai.addEndpoint', { name: 'Test endpoint', kind: 'OLLAMA', baseUrl: 'http://127.0.0.1:9', capabilities: [] });
await node('|Runtime');
await act('Restart', 'Restart').catch((e) => console.log(e.message));
await page.waitForTimeout(300);
ok('the node starts again when its page asks for it', await until(() => executors().length === 1 && executors()[0] !== pid, 20_000), executors());
await until(async () => (await page.evaluate(() => window.coasysHost.state())).access.token !== first.access.token);
await running();
ok('what was read about the keyring does not come back', !(await keyPage(page).isVisible()));
ok('and nobody has to come back in: the page has the new key', await until(async () => (await page.locator('.gate').isHidden()) && (await page.locator('.frame.current .sheet').count()) === 1) && (await page.evaluate(() => window.coasysHost.state())).access.token !== first.access.token);
const later = await rpc(page, 'runtime.config');
ok('the setting is in force now', !later.restartPending && later.values.mcp_port === 28777, later);

// ---- lists and forms of the node ----
const did = 'did:key:z6MkhaXgBZDvotDkL5257faiztiGiC2QtKLGpbnnEGta2doK';
await node('|Trusted');
await act('Trust somebody', did);
ok('somebody trusted is in the list of the node', await until(async () => (await rpc(page, 'agent.getTrustedAgents')).includes(did)));
await page.waitForTimeout(500);
await unfold(page.locator('.frame.current .sheet details.thing', { hasText: did }).first());
// In which order the node names them is another each time: the button is that of the one it is about.
await page.locator('.frame.current .sheet details.thing', { has: page.locator('summary', { hasText: did }) }).locator('[data-act="Trust no longer"]').click();
ok('the question names whom it is about', (await page.locator('.frame.current .sheet .edit').innerText()).includes(did));
await page.locator('.frame.current .sheet .edit button.danger').click();
ok('and gone again when it is taken back', await until(async () => !(await rpc(page, 'agent.getTrustedAgents')).includes(did)));
await node('|Endpoint');
await until(() => page.locator('.frame.current .sheet details.thing', { hasText: 'Test endpoint' }).count());
await unfold(page.locator('.frame.current .sheet details.thing', { hasText: 'Test endpoint' }).first());
await row('Name').locator('button').first().click();
await page.keyboard.press('ControlOrMeta+A');
await page.keyboard.type('Another name');
await page.keyboard.press('Enter');
const renamed = await until(async () => (await rpc(page, 'ai.endpoints')).find((e) => e.name === 'Another name'));
ok('one field of an endpoint is changed, and the others stay', renamed?.baseUrl === 'http://127.0.0.1:9/' && renamed.kind === 'OLLAMA', await rpc(page, 'ai.endpoints'));
await node('|Policy');
await page.waitForTimeout(600);
await row('at most').locator('button').first().click();
await page.keyboard.type('3');
await page.keyboard.press('Enter');
ok('a rule for guests is changed', await until(async () => (await rpc(page, 'host.policy')).maxTenants === 3), await rpc(page, 'host.policy').catch((e) => e.message));
await page.waitForTimeout(500);
await shot('06-who-may-join');
for (const [i, name] of ['Trusted', 'Standard', 'Found', 'Prompt', 'Network', 'Used', 'Tenant', 'Account', 'Invite', 'Hosting', 'Wallet'].entries()) {
  await node(`|${name}`);
  await page.waitForTimeout(name === 'Found' ? 2500 : 900);
  const text = await page.locator('.frame.current .sheet main').innerText();
  ok(`the page ${name} has an answer of the node`, text.length > 40 && !/\b(loading|unavailable|not-supported|no such call|Unknown method)\b/i.test(text), text);
  await shot(`07-${String(i).padStart(2, '0')}-${name}`);
}

// ---- the AI on this computer: a small model, from the plan to an answer ----
if (process.env.TEST_AI !== 'no') {
  await node('|Settings');
  await row('what local AI runs on').locator('button').first().click();
  await page.locator('.frame.current .sheet .edit .picks button', { hasText: 'cpu' }).click();
  await until(() => settings().local_ai_device === 'cpu');
  await until(async () => !(await page.locator('.frame.current .sheet .edit').count()));
  await act('Start the node again', 'Start the node again');
  // How often its page goes away while the node starts: once.
  await page.evaluate(() => { let was = Boolean(document.querySelector('.frame.current .sheet')); window.went = 0; new MutationObserver(() => { const is = Boolean(document.querySelector('.frame.current .sheet')); if (was && !is) window.went++; was = is; }).observe(document.body, { subtree: true, childList: true }); });
  await until(async () => !(await rpc(page, 'runtime.config')).restartPending, 60_000);
  await running();
  await until(() => page.locator('.frame.current .sheet main h2', { hasText: 'Settings' }).count());
  ok('the node starts again from its settings, and one is where one was', await page.locator('.frame.current .sheet main h2', { hasText: 'Settings' }).count() === 1);
  await page.waitForTimeout(2500);
  const went = await page.evaluate(() => window.went);
  ok('its page goes away once at most, and not again when the identity answers', went <= 1 && (await page.locator('.frame.current .sheet nav').count()) === 1, went);
  await node('|LocalAi');
  const view = () => page.locator('.frame.current .sheet main').innerText();
  await until(async () => /0\.8b/.test(await view()));
  const edit = page.locator('.frame.current .sheet .edit');
  let offered, question;
  const begin = async (which = '0.8b') => {
    await page.locator('.frame.current .sheet main [data-act="Choose a model"]').click();
    offered = await edit.locator('.picks button').allInnerTexts();
    await edit.locator('.picks button', { hasText: which }).click();
    await edit.locator('.go').click();
    question = await until(async () => { const x = await edit.innerText(); return /Download this now/.test(x) && x; }, 4000);
    await shot('12-ai-question');
    if (await page.evaluate(() => window.coasysHost.state().then((s) => s.model.phase))) question = 'it began before the question';
    await edit.locator('button.danger, button.yes, button', { hasText: 'Choose a model' }).last().click();
  };
  t = Date.now();
  await begin();
  ok('what fits is offered with size and memory, the small one first', /0\.8b: .*(MB|GB) to download, .* of memory/.test(offered[0]) && offered.length > 1, offered);
  ok('and the size is said again before a byte is fetched', /For writing: .*0\.8b: [\d.]+ (MB|GB) to download/.test(question ?? ''), question);
  ok('a download begins when it is asked for', await until(async () => /% downloaded/.test(await view()), 15_000), await view());
  await shot('12-ai-downloading');
  await answers(app, { button: 1 });
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].close());
  const asked = await until(() => app.evaluate(() => globalThis.asked?.join(' ')));
  ok('quitting now is asked about, and one can stay', /model is being downloaded/.test(asked ?? '') && (await page.title()).length > 0, asked);
  await act('Stop the download');
  ok('it can be stopped', await until(async () => !(await rpc(page, 'ai.localStatus')).installing) && (await until(async () => /Nothing is set up yet/.test(await view()))), await view());
  await begin();
  const runs = await until(async () => /It runs/.test(await view()), 600_000);
  ok(`and goes on: the model runs, ${((Date.now() - t) / 1000).toFixed(0)} s after the first press`, runs, await view());
  await shot('12-ai-runs');
  await begin('2b');
  const larger = await until(async () => { const r = await rpc(page, 'ai.localStatus'); const m = JSON.stringify(r.models); return /2b/i.test(m) && !(await page.evaluate(() => window.coasysHost.state().then((s) => s.model.phase))) && m; }, 900_000);
  ok('a larger one takes its place later', Boolean(larger) && !/0\.8b/i.test(larger), larger ?? await view());
  await page.waitForTimeout(800);
  await shot('12-ai-larger');
  await node('|Model');
  const chosen = page.locator('.frame.current .sheet details.thing', { hasText: '2b' }).first();
  await chosen.locator('summary').click();
  await chosen.locator('[data-act="Try it"]').click();
  await page.keyboard.press('Enter');
  const said = await until(() => page.locator('.frame.current .sheet .result').innerText(), 120_000);
  ok(`it answers: ${String(said).slice(0, 160)}`, said?.length > 5 && !/among meanings/.test(said));
  await shot('12-ai-answers');
  await node('|Standard');
  ok('and is the one apps get', await until(async () => /2b/.test(await view())), await view());
}
// ---- an app that asks to be let in ----
await page.evaluate(async () => { const { access } = await window.coasysHost.state(); const ws = new WebSocket(`${access.url.replace(/^http/, 'ws')}/api/v1/ws`); await new Promise((ok) => (ws.onopen = ok)); ws.send(JSON.stringify({ id: 'x', type: 'agent.requestCapability', params: { authInfo: { appName: 'A small calendar', appDesc: 'Shows what is due', appDomain: 'calendar.example', capabilities: [{ with: { domain: 'perspective', pointers: ['*'] }, can: ['READ'] }] } } })); setTimeout(() => ws.close(), 3000); });
ok('an app that asks is announced wherever one is', await until(() => page.locator('.urgent').isVisible(), 8000));
await shot('13-an-app-asks');
ok('with nothing under or over it', await until(clear, 3000));
await page.locator('.urgent button').click();
await page.waitForTimeout(600);
await unfold(page.locator('.frame.current .sheet details.thing').first());
await act('Let it in', 'Let it in');
const code = await until(() => page.locator('.frame.current .sheet .result').innerText(), 8000);
ok('it is let in after a question, and there is a code to give it', /Give this code to A small calendar: \d+/.test(code ?? ''), code);
await shot('13-let-in');

// ---- data, copies, logs ----
await node('|Data');
await answers(app, { save: path.join(HOME, 'data.json'), button: 0 });
await act('Write it into a file', 'Choose where');
ok('the data goes into a file one chooses', await until(() => existsSync(path.join(HOME, 'data.json'))));
await node('machine|Copy');
await answers(app, { save: path.join(HOME, 'logs.tar.gz'), button: 0 });
await act('Save the logs', 'Choose where');
ok('and the logs', await until(() => existsSync(path.join(HOME, 'logs.tar.gz')) && statSync(path.join(HOME, 'logs.tar.gz')).size > 500));
const PASS = 'a password for the copy';
await answers(app, { save: path.join(HOME, 'all.copy'), button: 0 });
await act('Save a copy of everything', 'Choose where');
await page.locator('.frame.current .sheet .edit input[type=password]').fill(PASS);
await page.keyboard.press('Enter');
ok('a copy of everything is saved, and the node runs again', await until(() => existsSync(path.join(HOME, 'all.copy')), 60_000) && (await until(() => executors().length === 1)) && (await running()));
ok('it is sealed', !readFileSync(path.join(HOME, 'all.copy')).includes('coasys-browser.json'));
await page.waitForTimeout(1500);
await shot('14-copies');
await node('machine|Sound');
await shot('14-sound');

// ---- the machine, and a node that is off ----
await node('machine|');
await page.waitForTimeout(1500);
const lines = await page.locator('.frame.current .sheet main .lines').innerText();
ok('the log lines are those of the node', /rust_executor|holochain/i.test(lines) && lines.split('\n').some((l) => l.length > 40 && readFileSync(path.join(FOLDER, 'logs/node/executor-0.log'), 'utf8').includes(l.trim().slice(30, 80))), lines);
await shot('08-this-machine');
await act('Stop the node', 'Stop the node');
ok('stopped from its page: no process', await until(() => executors().length === 0));
await page.waitForTimeout(1200);
ok('it says that it is off, and what was read is still there', /is off/.test(await page.locator('.gate').innerText()) && /off|no/.test(await row('running').innerText()));
ok('beside the page, and not on it', await until(clear, 3000));
await shot('09-off');
await act('Start the node');
ok('and started from there', await until(() => executors().length === 1) && (await running()));
await page.waitForTimeout(800);
process.kill(executors()[0], 'SIGKILL');
ok('one that is killed comes back by itself', await until(async () => /ended by itself/.test(await page.locator('.gate').innerText()), 5000) && (await until(() => executors().length === 1)) && (await running()));
await until(() => page.locator('.gate').isHidden());
await until(() => page.locator('.frame.current').count());

// ---- the end, and the next start ----
await rpc(page, 'perspective.all');
t = Date.now();
await answers(app, { button: 0 });
await app.close();
ok(`it ends in ${((Date.now() - t) / 1000).toFixed(1)} s and leaves no process`, await until(() => left().length === 0, 8000), left());
const before = errors;
({ app, page, errors, at } = await launch());
await page.waitForSelector(HOME_READY, { timeout: 90_000 });
await running();
ok(`the second start takes ${((Date.now() - at) / 1000).toFixed(1)} s`, true);
await page.waitForTimeout(1500);
ok('nor at the next start of the app', !(await keyPage(page).isVisible()));
ok('every space is there when the node says it runs, also the private ones', (await rpc(page, 'perspective.all')).length === 4);
ok('the note is still there', (await notes()).some((n) => /new rope/.test(n.text)));
ok('and the setting', (await rpc(page, 'runtime.config')).values.mcp_port === 28777);
await page.waitForTimeout(600);
await into(page, 'My notes');
// A place with few things shows them at once, one with many has a circle for each kind.
if (!/new rope/.test(await page.locator('.stage').innerText())) await into(page, 'Note');
await page.waitForTimeout(600);
ok('and it is on the screen', /new rope/.test(await page.locator('.stage').innerText()));
await shot('10-the-next-start');
for (const e of [...before, ...errors]) console.log(`     the page said: ${e.slice(0, 200)}`);
ok('the page had no error of its own', ![...before, ...errors].some((e) => !/WebSocket|Not allowed to load local resource|ERR_CONNECTION|Refused to|Content Security|sandbox|net::/.test(e)), [...before, ...errors]);

// ---- when it can not start ----
await app.evaluate(({ shell }) => { shell.openExternal = async () => {}; });
await page.evaluate(() => setTimeout(() => { location.href = 'https://example.org/b'; }));
await new Promise((r) => setTimeout(r, 1500));
ok('the page can not be led away', (await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].webContents.getURL())).startsWith('coasys-browser://app/'));
await app.close();
await until(() => left().length === 0, 8000);
const conf0 = readFileSync(path.join(FOLDER, 'node-settings.json'), 'utf8');
writeFileSync(path.join(FOLDER, 'node-settings.json'), JSON.stringify({ ...JSON.parse(conf0), not_a_setting: 1 }));
({ app, page } = await launch());
await until(async () => /did not start/.test(await page.locator('.gate').innerText()), 30_000);
const said = await page.locator('.gate').innerText();
ok('a node that can not start says why, with its last lines', /does not take one of its settings/.test(said) && /not_a_setting/.test(said), said);
await shot('11-can-not-start');
writeFileSync(path.join(FOLDER, 'node-settings.json'), conf0);
await page.locator('.gate button', { hasText: 'Try again' }).click();
ok('and starts when that is put right', await running());
// The program itself dies: its node goes with it.
const main = await app.evaluate(() => process.pid);
ok('its pages run in the sandbox of the system', !command(main).join(' ').includes('--no-sandbox') && left().some((l) => /--type=renderer/.test(l)) && !left().some((l) => /--no-sandbox/.test(l)), left());
process.kill(main, 'SIGKILL');
for (const l of left()) if (!/ad4m-executor/.test(l)) try { process.kill(Number(l.split(' ')[0]), 'SIGKILL'); } catch { /* gone */ }
ok('when the program dies its node ends too', await until(() => executors().length === 0, 15_000), left());

// ---- other versions, a second start, a download that breaks ----
await until(() => left().length === 0, 8000);
const mark = path.join(FOLDER, 'coasys-browser.json');
const asMade = readFileSync(mark, 'utf8');
writeFileSync(mark, JSON.stringify({ ...JSON.parse(asMade), opened: '99.1.0' }));
({ app, page } = await launch());
await until(async () => /did not start/.test(await page.locator('.gate').innerText()), 30_000);
ok('data of a newer version is not opened, and it says so', /newer version/.test(await page.locator('.gate').innerText()) && executors().length === 0, await page.locator('.gate').innerText());
await shot('15-newer-data');
await app.close();
writeFileSync(mark, JSON.stringify({ ...JSON.parse(asMade), opened: '0.12.0' }));
({ app, page } = await launch({ HTTPS_PROXY: 'http://127.0.0.1:9', HTTP_PROXY: '', ALL_PROXY: '' }, ['--proxy-server=127.0.0.1:9']));
ok('data of an older version is opened, with what can not be made again kept aside', (await until(() => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 120_000)) && readdirSync(FOLDER).some((f) => f.startsWith('before-')) && JSON.parse(readFileSync(mark, 'utf8')).opened !== '0.12.0');
await page.waitForSelector(HOME_READY, { timeout: 60_000 });
ok('and the guide does not come again', await page.locator('.guide').isHidden());
const second = spawn(process.env.APP ?? path.join(path.resolve(import.meta.dirname, '..'), 'node_modules/electron/dist/electron'), process.env.APP ? [] : [path.resolve(import.meta.dirname, '..')], { env: { ...process.env, HOME, COASYS_BROWSER_UNIVERSE: 'local', XDG_CONFIG_HOME: '', XDG_DATA_HOME: '' }, stdio: 'ignore' });
ok('a second start ends by itself, and the first one stays the only one', await Promise.race([new Promise((r) => second.on('exit', () => r(true))), new Promise((r) => setTimeout(() => r(false), 20_000))]) && executors().length === 1);
await node('|LocalAi');
await page.waitForTimeout(2500);
await page.locator('.frame.current .sheet main [data-act="Choose a model"]').click();
// The larger of the two in the middle, or the smaller one where only that has room.
await page.locator('.frame.current .sheet .edit .picks button', { hasText: /\b(2b|4b)\b/ }).last().click();
await page.locator('.frame.current .sheet .edit .go').click();
await page.locator('.frame.current .sheet .edit button', { hasText: 'Choose a model' }).last().click();
const broke = await until(async () => { const x = await page.locator('.frame.current .sheet main').innerText(); return /to go on/.test(x) && x; }, 90_000);
ok('a download that breaks says so, and how to go on', Boolean(broke), await page.locator('.frame.current .sheet main').innerText());
await shot('15-broken-download');
await answers(app, { button: 0 });
await app.close();
await until(() => left().length === 0, 8000);

// ---- on another computer: the identity by its words, and everything by the copy ----
if (words) {
  const there = path.join(HOME, 'there');
  mkdirSync(there, { recursive: true });
  ({ app, page, at } = await launch({ HOME: there }));
  await guide('who', 600_000);
  if (!(await sealed())) await readKeyPage();
  // In the universe `local` the language of agents reads its own folder only. The real one reads the store: the record of the store is put where this one looks.
  const mine = JSON.parse(readFileSync(path.join(HOME, 'did.json'), 'utf8'));
  const { profile, ...record } = await (await fetch(`${process.env.COASYS_BROWSER_STORE.split(' ')[0]}/v1/agents/${encodeURIComponent(mine)}`)).json();
  const speaks = (await rpc(page, 'language.all')).find((l) => l.name === 'local-agent-store').address;
  const kv = new DatabaseSync(path.join(there, '.coasys-browser-dev/node/ad4m/languages', speaks, 'language-kv.sqlite'));
  kv.prepare('INSERT OR REPLACE INTO kv (key, value) VALUES (?, ?)').run(`agent-${mine}`, JSON.stringify({ ...profile, proof: { ...profile.proof, record } }));
  kv.close();
  const back = await ceremony(app, page, 'Bring one back', { words, shot: (box, n) => shots && box.screenshot({ path: `${shots}/16-back-${n}.png` }) });
  const it = await until(async () => { const s = await rpc(page, 'identity.status'); return s.did && s; });
  ok('an identity is brought back with its words on an empty computer', it?.did === JSON.parse(readFileSync(path.join(HOME, 'did.json'), 'utf8')), [back.seen, it?.did]);
  ok('no other computer is ticked to be locked out, and it says what a tick does', back.ticks.length > 0 && back.ticks.every((x) => x.of > 0 && x.ticked === 0 && /They all stay/.test(x.text) && /locked out/.test(x.text)), back.ticks);
  await page.waitForFunction(() => document.querySelector('.guide [data-guide="next"]')?.textContent === 'Go on');
  await page.waitForTimeout(1500);
  await shot('16-back');
  const known = await until(async () => /Ada/.test(await page.locator('.guide').innerText()), 20_000);
  ok('the name comes along, on the same page', known, await page.locator('.guide').innerText());
  // Its bytes stay behind here: in `local` each home has a store of files of its own.
  ok('and the address of the picture, written again by this computer', await until(async () => { const me = await rpc(page, 'agent.get'); return me.perspective.links.some((l) => l.data.predicate === 'we://profile_image' && l.author === me.did); }, 5000));
  await shot('16-back-name');
  await next();
  ok('it is not asked for a second time', await guide('ai').then(() => true, () => false));
  while (await page.locator('.guide [data-guide="next"]').count()) await next(), await page.waitForTimeout(500);
  await node('machine|Copy');
  await answers(app, { open: path.join(HOME, 'all.copy'), button: 0 });
  await app.evaluate(({ app }) => { app.relaunch = () => { globalThis.again = true; }; });
  await act('Bring a copy back', 'Choose the file');
  await page.locator('.frame.current .sheet .edit input[type=password]').fill('not the password at all');
  await page.keyboard.press('Enter');
  await page.locator('.frame.current .sheet .edit button.danger').click();
  ok('a copy with a wrong password changes nothing', await until(async () => /password is another one/.test(await page.locator('.frame.current .sheet main').innerText()), 60_000), await page.locator('.frame.current .sheet main').innerText());
  await until(async () => page.evaluate(() => window.coasysHost.state().then((s) => s.phase === 'running')), 60_000);
  await page.waitForTimeout(1500);
  await act('Bring a copy back', 'Choose the file');
  await page.locator('.frame.current .sheet .edit input[type=password]').fill(PASS);
  await page.keyboard.press('Enter');
  const gone = new Promise((r) => app.on('close', r));
  await page.locator('.frame.current .sheet .edit button.danger').click();
  await Promise.race([gone, new Promise((r) => setTimeout(r, 60_000))]);
  await until(() => left().length === 0, 15_000);
  ({ app, page } = await launch({ HOME: there }));
  await page.waitForSelector(HOME_READY, { timeout: 120_000 });
  ok('with the right one everything is there: the note and the setting too', (await rpc(page, 'perspective.all')).length === 4 && (await notes()).some((n) => /new rope/.test(n.text)) && (await rpc(page, 'runtime.config')).values.mcp_port === 28777);
  ok('and what was there before is kept beside', readdirSync(there).some((f) => f.includes('.before-')));
  await page.waitForTimeout(800);
  await shot('17-from-the-copy');
  await answers(app, { button: 0 });
  await app.close();
  await until(() => left().length === 0, 8000);
}

if (words) {
  ({ app, page } = await launch());
  await page.waitForSelector(HOME_READY, { timeout: 120_000 });
  await running();
  const s = await rpc(page, 'identity.status');
  const [u] = await rpc(page, 'perspective.all');
  const link = await rpc(page, 'perspective.addLink', { uuid: u.uuid, link: { source: 'test://a', predicate: 'test://b', target: 'test://c' } }).catch((e) => e.message);
  ok('the first computer is still one of the identity, and writes', s.did === JSON.parse(readFileSync(path.join(HOME, 'did.json'), 'utf8')) && Boolean(link?.author), [s, link]);
  await answers(app, { button: 0 });
  await app.close();
  await until(() => left().length === 0, 8000);
}

// ---- a folder it did not make ----
const other = path.join(HOME, 'other');
mkdirSync(path.join(other, '.coasys-browser-dev'), { recursive: true });
writeFileSync(path.join(other, '.coasys-browser-dev', 'agent.json'), '{}');
const here = path.resolve(import.meta.dirname, '..');
const p = spawn(process.env.APP ?? path.join(here, 'node_modules/electron/dist/electron'), process.env.APP ? [] : [here], { env: { ...process.env, HOME: other, COASYS_BROWSER_UNIVERSE: 'local' }, stdio: ['ignore', 'pipe', 'pipe'], detached: true });
let out = '';
for (const s of [p.stdout, p.stderr]) s.on('data', (d) => (out += d));
await new Promise((r) => setTimeout(r, 6000));
const names = execFileSync('ls', ['-A', path.join(other, '.coasys-browser-dev')], { encoding: 'utf8' }).trim();
// On a Mac it says so in a box, which stays until it is read, and not on the command line.
ok('a folder it did not make is not touched, and no node starts', names === 'agent.json' && (/was made by something else/.test(out) || (process.platform === 'darwin' && !left().some((l) => /ad4m-executor run/.test(l)))), [names, out.slice(-400)]);
try { process.kill(-p.pid, 'SIGKILL'); } catch { /* it ended */ }
console.log(`${good} good, ${bad} bad`);
process.exit(bad ? 1 : 0);
