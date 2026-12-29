/**
 * "This node" in the page, over a throwaway executor (`scripts/ad4m-world.mjs`, AD4M_WORLD): what two
 * callers see, one write from the CAN tree end to end, and what goes over the line. A second client with
 * the world's own credential looks at the executor from outside the page.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-node.mjs [folder for pictures]
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { choose, port, toSettings } from './lib.mjs';
const require = createRequire(new URL('../web/package.json', import.meta.url));
const { chromium } = require('playwright');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
if (shots) mkdirSync(shots, { recursive: true });
/** What the page calls this node. */
const N = `${new URL(world.url).host}/node`;
const base = `http://127.0.0.1:${port()}`;

/** The executor seen from outside the page. */
const outside = (() => {
  const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${world.admin}`);
  const waiting = new Map();
  let next = 0;
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
  const ready = new Promise((ok) => (ws.onopen = ok));
  return { close: () => ws.close(), call: async (type, params = {}) => { await ready; const id = `o${++next}`; return new Promise((ok) => { waiting.set(id, (d) => ok(d.result ?? d)); ws.send(JSON.stringify({ id, type, params })); }); } };
})();
const names = async () => (await outside.call('perspective.all')).map((p) => p.name);

const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
let bad = 0;
const ok = (what, yes, seen = '') => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `  saw: ${JSON.stringify(seen)?.slice(0, 500)}`}`); if (!yes) bad++; };

async function open(token, query = '') {
  const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem('ways', 'old'); } catch {} });
  const errors = [];
  const wire = {};
  const asked = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => /Content Security Policy/.test(m.text()) && errors.push(m.text()));
  page.on('websocket', (ws) => ws.on('framesent', (f) => { try { const t = JSON.parse(f.payload).type; wire[t] = (wire[t] ?? 0) + 1; } catch {} }));
  page.on('dialog', (d) => { asked.push(d.message()); void (page.answer === false ? d.dismiss() : d.accept()); });
  await page.goto(`${base}/?${query}#ad4m=${world.url}&token=${token}`);
  await page.waitForFunction(() => window.browser?.world.node.endsWith('/node|'), null, { timeout: 20000 });
  const settle = async (ms = 500) => { await page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 }); await page.waitForTimeout(ms); };
  await settle(800);
  return {
    page, errors, wire, asked, settle,
    // The host has no level of its own on the map any more. What a view does over its things is looked at past that, by the camera itself.
    go: async (...ids) => { await page.keyboard.press('Escape'); await page.evaluate((p) => { const { fly, world } = window.browser; document.querySelectorAll('dialog.layer[open]').forEach((d) => d.querySelector('.layer-x').click()); return fly(p.length ? world.wayTo(...p) : ['home']); }, ids); await settle(); },
    mode: async (m) => { await page.evaluate((m) => { const { world, plane } = window.browser; world.setMode(plane.current, m); plane.refresh(); }, m); await settle(700); },
    tree: (address) => page.evaluate(([n, a]) => window.browser.engine.open(n, a) ?? '', [N, address]),
    links: (id) => page.evaluate((i) => window.browser.world.links(i).map((l) => l.child), id),
    text: async () => (await page.locator('.frame.current .rect').innerText()).replace(/\s+/g, ' '),
    shot: async (name) => shots && page.screenshot({ path: `${shots}/${name}.png` }),
    until: (f, arg) => page.waitForFunction(f, arg, { timeout: 8000 }).then(() => true, () => false),
    /** Fill the form of an action and press its button. */
    send: async (action, values = {}) => {
      const form = page.locator(`.frame.current [data-action="${action}"]`);
      for (const [field, value] of Object.entries(values)) await form.locator(`we-input[name="${field}"] input`).fill(value);
      await form.locator('we-button').click();
      await page.waitForTimeout(300);
    },
  };
}
/** What no view may do stands on the browser's own page of the node: a list on the left, the thing, its button, what it needs, and yes. */
const host = async (p, noun, title, act, { value, yes = true } = {}) => {
  await p.go();
  await choose(p.page, noun);
  await p.page.waitForTimeout(300);
  if (title) await p.page.locator('.layer[open] .sheet .thing summary', { hasText: title }).first().click();
  await p.page.locator(`.layer[open] .sheet .deeds [data-act="${act}"]`).first().click();
  if (value !== undefined) { await p.page.locator('.layer[open] .sheet .edit input').fill(value); await p.page.keyboard.press('Enter'); }
  // What else it could be told is left as it is.
  const none = p.page.locator('.layer[open] .sheet .edit .picks button', { hasText: '–' });
  if (await none.count()) await none.first().click();
  const ask = p.page.locator('.layer[open] .sheet .edit .ask');
  const question = await ask.textContent({ timeout: 800 }).catch(() => '');
  if (question) await p.page.locator('.layer[open] .sheet .edit button', { hasText: yes ? act : 'No' }).first().click();
  await p.page.waitForTimeout(300);
  return question;
};
const [LOCK, UNLOCK] = ['Lock', 'Unlock'];
const groups = (tree) => [...tree.matchAll(/^  GROUP\n    NAME (\S+)/gm)].map((m) => m[1]);
/** The actions of the node the tree is of, not of the records listed in it. */
const actions = (tree, word = 'ACTION') => [...tree.matchAll(new RegExp(`^ {4}${word}\\n +NAME (\\S+)`, 'gm'))].map((m) => m[1]);

// ---- the operator ----

const op = await open(world.admin);
ok('the node is no circle beside the spaces, it is behind my face', !(await op.links('home')).includes(`${N}|`) && (await op.page.evaluate(() => window.browser.world.node)) === `${N}|`);
await toSettings(op.page);
await op.settle();
ok('and that opens it, in a layer over the home', (await op.page.evaluate(() => window.browser.plane.current)) === 'home' && /AI models[\s\S]*Backup/.test(await op.page.locator('.layer[open]').innerText()), await op.page.locator('.layer[open]').innerText());
await op.page.keyboard.press('Escape');
await op.go();
await op.shot('01-level-0');
await op.go(`${N}|`);
const all = groups(await op.tree(''));
ok('the operator sees every group of the node', ['Perspective', 'Language', 'App', 'Agent', 'Runtime', 'Settings', 'Session'].every((g) => all.includes(g)), all);
await op.shot('02-node-data-operator');
await op.mode('view');
await op.shot('03-node-view-operator');
await op.go(`${N}|`, `${N}|Language`);
await op.shot('04-languages');
await op.go(`${N}|`, `${N}|Runtime`, `${N}|Runtime%2F-`);
await op.mode('view');
ok('runtime info is a record with the executor\'s fields', /ad4mExecutorVersion/.test(await op.text()), await op.text());
await op.shot('05-runtime-info');
await op.go(`${N}|`, `${N}|Agent`, `${N}|Agent%2F-`);
await op.mode('view');
ok('the agent offers lock and unlock, each with a secret, and so no view has a field for it', (await op.tree('Agent/-')).match(/GUARD secret/g)?.length === 2 && (await op.page.locator('.frame.current we-input').count()) === 0 && /Only on the browser’s own page of it/.test(await op.text()), await op.tree('Agent/-'));
await op.shot('06-agent-status');

// ---- one write, from the CAN tree ----

const NAME = `Made in the browser ${Date.now() % 100000}`;
await op.go(`${N}|`, `${N}|Perspective`);
await op.mode('view');
ok('the collection offers create, join, and one that is shared at once', String(actions(await op.tree('Perspective'))) === 'create,join,shared', actions(await op.tree('Perspective')));
await op.shot('07-perspectives-form');
await op.send('create', {});
ok('an empty form is refused before anything is sent', !(await names()).includes('') && !op.wire['perspective.create']);
await op.send('create', { name: NAME });
ok('create: the executor has the new perspective', await op.until(() => true) && (await (async () => { for (let i = 0; i < 40; i++) { if ((await names()).includes(NAME)) return true; await new Promise((r) => setTimeout(r, 100)); } return false; })()));
ok('create: the page lists it without being asked', await op.until(([s, n]) => window.browser.engine.open(s, 'Perspective').includes(n), [N, NAME]));
ok('create: it is a circle at level 0 too', await op.until((n) => window.browser.world.links('home').some((l) => window.browser.world.label(l.child).name === n), NAME));
await op.settle();
await op.shot('08-created');
const uuid = (await outside.call('perspective.all')).find((p) => p.name === NAME).uuid;
await op.go(`${N}|`, `${N}|Perspective`, `${N}|Perspective%2F${uuid}`);
await op.mode('view');
ok('the record offers rename, share and remove', String(actions(await op.tree(`Perspective/${uuid}`))) === 'rename,share,remove');
await op.shot('09-record-form');
await op.send('rename', { name: `${NAME}, renamed` });
ok('rename: the executor has the new name', await (async () => { for (let i = 0; i < 40; i++) { if ((await names()).includes(`${NAME}, renamed`)) return true; await new Promise((r) => setTimeout(r, 100)); } return false; })());
ok('rename: the page shows it and says done', (await op.until((n) => document.querySelector('.frame.current .rect')?.innerText.includes(n), `${NAME}, renamed`)) && (await op.until(() => document.querySelector('.frame.current [data-last="done"]'))));
await op.settle();
await op.shot('10-renamed');
ok('a view has no button to take a whole space away, and says where it is', (await op.page.locator('.frame.current [data-action="remove"]').count()) === 0 && /Only on the browser’s own page of it/.test(await op.text()), await op.text());
const question = await host(op, 'Perspective', `${NAME}, renamed`, 'Remove', { yes: false });
ok('remove asks first, and "no" sends nothing', /Remove/.test(question) && (await names()).includes(`${NAME}, renamed`) && !op.wire['perspective.remove'], question);
await host(op, 'Perspective', `${NAME}, renamed`, 'Remove');
ok('remove: the executor no longer has it', await (async () => { for (let i = 0; i < 40; i++) { if (!(await names()).includes(`${NAME}, renamed`)) return true; await new Promise((r) => setTimeout(r, 100)); } return false; })());
ok('remove: it is gone from the node\'s list', await op.until(([s, u]) => !window.browser.engine.open(s, 'Perspective').includes(`RECORD Perspective/${u}`), [N, uuid]), (await op.tree('Perspective')).split('\n').filter((l) => l.includes(uuid)));
ok('remove: its circle is gone from level 0', await op.until((u) => !window.browser.world.links('home').some((l) => l.child.includes(u)), uuid), await op.links('home'));
await op.go(`${N}|`, `${N}|Perspective`);
await op.mode('view');
await op.send('join', { url: 'neighbourhood://not-a-real-one' });
ok('a refusal by the executor is shown where the action was', await op.until(() => document.querySelector('.frame.current [data-last="refused"]')), await op.text());
await op.settle();
await op.shot('11-refused');

// ---- lock and unlock, through the same forms. The passphrase is the one `ad4m-world.mjs` made the agent with. ----

await op.go(`${N}|`, `${N}|Agent`, `${N}|Agent%2F-`);
await op.mode('view');
ok('a passphrase is never typed into a view', (await op.page.locator('.frame.current [data-action="lock"], .frame.current [data-action="unlock"]').count()) === 0);
await host(op, 'Agent', '', LOCK, { value: 'throwaway' });
ok('lock: the executor says it is locked', await (async () => { for (let i = 0; i < 40; i++) { if ((await outside.call('agent.isLocked')) === true) return true; await new Promise((r) => setTimeout(r, 100)); } return false; })());
ok('lock: the agent\'s record follows, by the event', await op.until((s) => /isUnlocked false/.test(window.browser.engine.open(s, 'Agent/-')), N));
ok('lock: the passphrase is not kept in the form', (await (async () => { await op.page.locator(`.layer[open] .sheet .deeds [data-act="${LOCK}"]`).click(); const v = await op.page.locator('.layer[open] .sheet .edit input').inputValue(); await op.page.keyboard.press('Escape'); return v; })()) === '');
const whileLocked = await op.page.evaluate(() => window.node.rpc.call('perspective.all').then((l) => `${l.length} perspectives`, (e) => `refused ${e.code}`));
console.log(`     while locked, the page's open socket still reads: ${whileLocked}`);
await op.settle();
await op.shot('17-locked');
await host(op, 'Agent', '', UNLOCK, { value: 'throwaway' });
ok('unlock: the executor says it is unlocked', await (async () => { for (let i = 0; i < 100; i++) { if ((await outside.call('agent.isLocked')) === false) return true; await new Promise((r) => setTimeout(r, 100)); } return false; })());
ok('unlock: the agent\'s record follows', await op.until((s) => /isUnlocked true/.test(window.browser.engine.open(s, 'Agent/-')), N));
await op.settle();
await op.shot('18-unlocked');
ok('no errors in the page (operator)', op.errors.length === 0, op.errors);
const opWire = { ...op.wire };
const forecastMisses = await op.page.evaluate(() => window.node.misses);
await op.page.close();

// ---- a grant with two capabilities: agent READ, perspective READ and SUBSCRIBE ----

const few = await open(world.token);
await few.go(`${N}|`);
const some = groups(await few.tree(''));
ok('the grant sees only what it may read: no languages, no settings', String(some) === 'Profile,Asking,Perspective,App,Agent,Runtime,Data,Person,Session,Used', some);
ok('a group it may not read is absent, not an empty one', (await few.tree('Settings')) === '' && (await few.tree('Language')) === '');
await few.shot('12-node-data-grant');
ok('the grant gets no action: no CAN on the collection or on a record', actions(await few.tree('Perspective')).length === 0 && !/CAN/.test(await few.tree('Perspective')));
await few.go(`${N}|`, `${N}|Runtime`, `${N}|Runtime%2F-`);
await few.mode('view');
ok('runtime info is public: the grant reads it', /ad4mExecutorVersion/.test(await few.text()));
const forced = await few.page.evaluate((s) => window.browser.engine.act(s, 'EMIT ( OP act ( ARG Perspective, ARG create, ARG ( OBJECT ( ENTRY ( NAME name, VALUE "forced" ) ) ) ) )'), N);
ok('an action the tree did not offer is refused before the socket', /REFUSAL/.test(forced) && !few.wire['perspective.create'] && !(await names()).includes('forced'), forced);
ok('the grant\'s forecast matched the executor on every read', (await few.page.evaluate(() => window.node.misses)).length === 0);
ok('no errors in the page (grant)', few.errors.length === 0, few.errors);
const fewWire = { ...few.wire };
await few.page.close();

// ---- the same grant, asking also for what is closed ----

const shown = await open(world.token, 'closed=1');
await shown.go(`${N}|`);
const withClosed = await shown.tree('');
ok('asked for, the closed groups come with their reason', /NAME Settings[\s\S]*?WHAT "only the operator of this host"/.test(withClosed) && /NAME Language[\s\S]*?WHAT "needs language:READ"/.test(withClosed), withClosed.slice(0, 900));
await shown.settle(1500);
await shown.shot('13-node-data-grant-closed');
await shown.go(`${N}|`, `${N}|Perspective`);
await shown.mode('view');
ok('closed actions are shown, shut, with the reason', String(actions(await shown.tree('Perspective'), 'CLOSED')) === 'create,join,shared' && /needs perspective:CREATE/.test(await shown.text()), await shown.text());
await shown.shot('14-closed-actions');
await shown.page.close();

// ---- every write the map has for a perspective, with no overlay ----

const raw = await open(world.admin, 'node=all');
const one = (await outside.call('perspective.all'))[0].uuid;
await raw.go(`${N}|`, `${N}|Perspective`, `${N}|Perspective%2F${one}`);
await raw.mode('view');
const every = actions(await raw.tree(`Perspective/${one}`));
const shutToo = await raw.page.evaluate(([s, a]) => window.browser.engine.open(s, a), [N, `Perspective/${one}`]);
console.log(`     without an overlay a perspective offers ${every.length} actions with ${(shutToo.match(/^ +PARAM$/gm) ?? []).length} fields, ${(shutToo.match(/TYPE json/g) ?? []).length} of them raw JSON`);
ok('with no overlay every write of the map on a perspective is a form', every.length > 20, every.length);
await raw.shot('15-all-generated');
await raw.page.locator('.frame.current .rect').evaluate((el) => (el.querySelector('[data-action="perspective.addLink"]') ?? el.lastElementChild).scrollIntoView());
await raw.page.waitForTimeout(400);
await raw.shot('16-all-generated-forms');
await raw.page.close();

console.log(`\nover the line, operator: ${Object.entries(opWire).map(([k, v]) => `${v} ${k}`).join(', ')}`);
console.log(`over the line, grant: ${Object.entries(fewWire).map(([k, v]) => `${v} ${k}`).join(', ')}`);
console.log(`forecast said yes, executor said no (operator): ${forecastMisses.length}`);
outside.close();
await browser.close();
console.log(bad ? `\n${bad} FAILED` : '\nall passed');
process.exit(bad ? 1 : 0);
