/**
 * The edges of a call: who goes while one is being set up, what the row and the chat say of one, its name, the keys in it, coming
 * back to it, and beginning one where nothing was yet. Over `people-world.mjs`, `world-coasys.mjs` and `world-talk.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-calllife.mjs [folder for pictures] [gone | row | waits | named | keys | first | tally | again]
 */
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [shots, only] = process.argv.slice(2);
const { ok, end } = counter();
const { dids, team } = world;
const browser = await launch();
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const calls = async () => (await outside.perspective.modelQuery(team.uuid, 'we://CollectionBlock', JSON.stringify({ order: [['timestamp', 'DESC']] }))).instances;

/**
 * A page of one of them that keeps what it was given of microphone and camera. `slow` holds back what the node answers, and
 * `wait` the browser's own answer for the devices, both by so many milliseconds from when the check says so.
 */
async function calling(who, { view = {}, ...more } = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], ...view });
  const held = { slow: 0 };
  await context.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    // One after the other, as they came.
    let line = Promise.resolve();
    real.onMessage((m) => {
      const until = Date.now() + held.slow;
      line = line.then(async () => { await new Promise((r) => setTimeout(r, Math.max(0, until - Date.now()))); try { ws.send(m); } catch { /* shut meanwhile */ } });
    });
  });
  await context.addInitScript(() => {
    window.tracks = [];
    window.waits = 0;
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (what) => { await new Promise((r) => setTimeout(r, window.waits)); const s = await real(what); window.tracks.push(...s.getTracks()); return s; };
  });
  const p = await person(context, { ...world[who], shots, name: `${who}-`, shut: true, ...more });
  return Object.assign(p, { held });
}
const offered = (p, what, ms = 20000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
const live = (p) => p.page.evaluate(() => window.tracks.filter((t) => t.readyState === 'live').length);
const window_ = (p) => p.page.evaluate(() => ({ call: !document.querySelector('.call').hidden, lobby: Boolean(document.querySelector('.lobby[open]')), live: window.tracks.filter((t) => t.readyState === 'live').length, in: window.browser.calls.on }));
/** As the button of the door does it: also while the lobby is over everything. */
const logOut = (p) => p.page.evaluate(() => { document.querySelector('.ad4m button[name=leave]').click(); document.querySelector('dialog.logout button[name=go]').click(); });

/** Who logs out while the call is only being set up: the microphone and camera go off, and no call comes up later. */
async function gone() {
  const at = sourceOf(world.mira, team.uuid);
  const before = (await calls()).length;
  const nothing = async (p, what) => {
    const off = await poll(async () => (await live(p)) === 0, 1500);
    ok(`${what}: microphone and camera are off at once`, off, await window_(p));
    await p.page.waitForTimeout(7000);
    const now = await window_(p);
    ok(`${what}: and no call comes up later`, !now.call && !now.lobby && !now.in && !now.live, now);
    ok(`${what}: no mistakes on the page`, !p.errors.length, p.errors);
    await p.page.context().close();
  };
  {
    const p = await calling('mira', { lobby: true });
    await p.go(`${at}|`);
    await offered(p, 'Call');
    await p.page.locator('.bar [data-call]').click();
    await p.page.waitForSelector('.lobby[open]');
    await p.until(() => window.tracks.length === 2);
    await logOut(p);
    await nothing(p, 'gone while looking at oneself');
    ok('and nobody was called', (await calls()).length === before);
  }
  {
    const p = await calling('mira');
    await p.go(`${at}|`);
    await offered(p, 'Call');
    await p.page.evaluate(() => (window.waits = 2000));
    await p.page.locator('.bar [data-call]').click();
    await p.page.waitForTimeout(400);
    await logOut(p);
    await p.page.waitForTimeout(2500);
    await nothing(p, 'gone while the browser still asked for the devices');
    ok('and nobody was called', (await calls()).length === before);
  }
  {
    const p = await calling('mira');
    await p.go(`${at}|`);
    await offered(p, 'Call');
    p.held.slow = 1000;
    await p.page.locator('.bar [data-call]').click();
    await p.until(() => window.tracks.length === 2);
    await p.page.waitForTimeout(500);
    await logOut(p);
    await nothing(p, 'gone after “Call”, while the node had not answered');
    const left = (await calls()).slice(0, (await calls()).length - before);
    ok('and the call that was made has nobody in it and is not offered', left.every((c) => !(c.participants ?? []).includes(dids.mira)), left);
  }
}

/** With the transcript on, the row of a call says how many lines there are and, for a moment, the last one. */
async function row() {
  const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
  for (const [name, more] of [['wide', {}], ['phone', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }]]) {
    const [m, y] = [await calling('mira', { strip: true, view: more }), await calling('yuki', { strip: true })];
    await m.go(`${at.mira}|`);
    await y.go(`${at.yuki}|`);
    await offered(m, 'Call');
    await m.page.locator('.bar [data-call]').click();
    await offered(y, 'Join');
    await y.page.locator('.bar [data-call]').click();
    const key = m.page.locator('.call [data-do=read-lines]');
    ok(`${name}: without the transcript the row has no number`, !(await key.count()));
    await m.page.locator('.call [data-do=write-key]').click();
    ok(`${name}: with it, how many lines there are`, await m.until(() => document.querySelector('.call [data-do=read-lines]')?.innerText.trim() === '0', null, 15000), await m.page.locator('.call').innerText());
    const id = await m.page.evaluate(() => window.browser.calls.where.id);
    const space = await outside.perspective.byUUID(team.uuid);
    const words = `The beans are up, ${name}`;
    const high = () => m.page.evaluate(() => document.querySelector('.call').getBoundingClientRect().height);
    const before = await high();
    await space.mutate([{ op: 'create', class: 'we://TextBlock', id: `t://${name}-${Date.now()}`, values: { text: words, source: 'spoken' }, parent: { id, relation: 'children', model: 'we://CollectionBlock' } }]);
    ok(`${name}: a new one stands under the row`, await m.until((w) => { const e = document.querySelector('.call [data-latest]'); if (!e?.getClientRects().length) return false; const [r, bar] = [e.getBoundingClientRect(), document.querySelector('.call [data-bar]').getBoundingClientRect()]; return e.innerText.includes(w) && r.top >= bar.bottom - 1 && r.left >= 0 && r.right <= innerWidth; }, words, 15000), await m.page.locator('.call').innerText());
    ok(`${name}: and nothing lies over it`, await m.page.evaluate(() => { const e = document.querySelector('.call [data-latest]'); const r = e.getBoundingClientRect(); return [0.1, 0.5, 0.9].every((x) => e.contains(document.elementFromPoint(r.x + r.width * x, r.y + r.height / 2))); }));
    await m.shot(`row-${name}-line`);
    ok(`${name}: and it is counted`, await m.until(() => document.querySelector('.call [data-do=read-lines]').innerText.trim() === '1'), await key.innerText());
    ok(`${name}: the row is no higher for it`, (await high()) === before, [before, await high()]);
    ok(`${name}: and every key of it is in the window`, await m.page.evaluate(() => [...document.querySelectorAll('.call [data-bar] we-button')].filter((b) => b.getClientRects().length).every((b) => { const r = b.getBoundingClientRect(); return r.left >= 0 && r.right <= innerWidth; })));
    ok(`${name}: for a moment only`, await m.until(() => !document.querySelector('.call [data-latest]'), null, 12000));
    await key.click();
    ok(`${name}: a press on the number opens the transcript`, await m.until((w) => document.querySelector(':is(.west, .ask-body) > .side [data-lines=said]')?.innerText.includes(w), words, 8000));
    ok(`${name}: no mistakes on the pages`, !m.errors.length && !y.errors.length, [m.errors, y.errors]);
    for (const p of [m, y]) await p.page.locator('.call [data-leave]').click();
    for (const p of [m, y]) await p.page.context().close();
  }
}

/** The entry of a call in the chat also says what nobody has decided about, and leads there. */
async function waits() {
  const at = sourceOf(world.mira, team.uuid);
  const action = (predicate, target) => ({ action: target === 'value' ? 'setSingleTarget' : 'addLink', source: 'this', predicate, target });
  const BOOK = SHACLShape.fromJSON({ node_shape_uri: 'ad4m://InterpretationOverlayShape', target_class: 'ad4m://InterpretationOverlay', constructor_actions: [action('ad4m://interp/kind', 'create')], destructor_actions: [],
    properties: [{ path: 'ad4m://interp/kind', name: 'kind', min_count: 1, max_count: 1, setter: [action('ad4m://interp/kind', 'value')] }, { path: 'ad4m://interp/run', name: 'run', min_count: 0, max_count: 1, setter: [action('ad4m://interp/run', 'value')] }] });
  const space = await outside.perspective.byUUID(team.uuid);
  await space.registerShapes([BOOK]);
  const p = await calling('mira');
  await p.go(`${at}|`);
  await offered(p, 'Call');
  await p.page.locator('.bar [data-call]').click();
  await p.until(() => window.browser.calls.where);
  const id = await p.page.evaluate(() => window.browser.calls.where.id);
  await p.page.waitForTimeout(1500);
  for (const [i, title] of ['Order the hedge plants', 'Repair the garden gate'].entries()) {
    const base = `we://interpreted/${encodeURIComponent(id)}/taskblock/${Date.now()}-${i}`;
    await space.mutate([{ op: 'create', class: 'we://TaskBlock', id: base, values: { title } }]);
    await space.addLinks([{ source: id, predicate: 'we://extracted', target: base }, { source: base, predicate: 'ad4m://interp/kind', target: 'literal:string:create' }]);
  }
  await p.page.locator('.call [data-leave]').click();
  await p.page.locator('.bar [data-talk]').click();
  const entry = p.page.locator(`:is(.west, .ask-body) > .side [data-call-entry="${id}"]`);
  const says = p.page.locator(`:is(.west, .ask-body) > .side [data-waits="${id}"]`);
  ok('the entry of the call says that two suggestions wait', await poll(async () => (await says.innerText().catch(() => '')).includes('2 suggestions wait'), 30000), [await entry.innerText().catch(() => ''), await says.innerText().catch(() => '')]);
  await p.shot('waits');
  await says.click({ timeout: 4000 }).catch(() => {});
  ok('a press there leads to the canvas of the call, where they are', await p.until((i) => window.browser.plane.current.endsWith(`|${encodeURIComponent(i)}`) || decodeURIComponent(window.browser.plane.current).endsWith(`|${i}`), id, 8000) && (await poll(async () => (await p.page.evaluate(() => { const { plane, world } = window.browser; return world.links(plane.current).filter((l) => world.label(l.child).suggested).length; })) === 2, 15000)), await p.at());
  ok('no mistakes on the page', !p.errors.length, p.errors);
  await p.page.context().close();
}

/** A call is named by when it began: on the map, up in the bar, in the chat, in a space of We and in one with kinds of its own. */
async function named() {
  const NAME = /^Call, \d{1,2} \w{3,4},? \d\d:\d\d$/;
  for (const [what, key] of [['We', 'team'], ['own kinds', 'garden']]) {
    const at = sourceOf(world.mira, world[key].uuid);
    const p = await calling('mira');
    await p.go(`${at}|`);
    await offered(p, 'Call');
    await p.page.locator('.bar [data-call]').click();
    await p.until(() => window.browser.calls.where);
    const id = await p.page.evaluate(() => window.browser.calls.where.id);
    const full = `${at}|${id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`)}`;
    const label = () => p.page.evaluate((i) => window.browser.world.label(i).name, full);
    ok(`${what}: a call is named by when it began`, await poll(async () => NAME.test(await label()), 8000), await label());
    await p.page.locator('.call [data-leave]').click();
    await p.go(`${at}|`);
    await p.go(`${at}|`, full);
    ok(`${what}: and so still when everybody left`, await poll(async () => NAME.test(await label()), 8000), await label());
    ok(`${what}: also up in the bar`, await poll(async () => /Call, \d{1,2} \w{3,4},? \d\d:\d\d/.test(await p.page.locator('.bar').innerText()), 8000), await p.page.locator('.bar').innerText());
    await p.go(`${at}|`);
    await p.page.locator('.bar [data-talk]').click();
    const entry = p.page.locator(`:is(.west, .ask-body) > .side [data-call-entry="${id}"]`);
    await entry.waitFor({ timeout: 20000 }).catch(() => {});
    const says = await entry.innerText().catch(() => '');
    ok(`${what}: in the chat the time is said once`, says.startsWith('Call, ') && (says.match(/\d\d:\d\d/g) ?? []).length === 1, says);
    await p.shot(`named-${key}`);
    ok(`${what}: no mistakes on the page`, !p.errors.length, p.errors);
    await p.page.context().close();
  }
}

/** Esc in the settings of a call closes them and leaves nobody anywhere else; after a reload one press leads back into the call. */
async function keys() {
  const at = sourceOf(world.mira, team.uuid);
  const p = await calling('mira');
  await p.go(`${at}|`);
  await offered(p, 'Call');
  await p.page.locator('.bar [data-call]').click();
  await p.until(() => window.browser.calls.where);
  const id = await p.page.evaluate(() => window.browser.calls.where.id);
  const where = await p.at();
  await p.page.locator('.call [data-do=more]').click();
  await p.page.locator('.call [data-do=devices]').click();
  await p.page.waitForSelector('.call [data-do=done]', { state: 'visible' });
  await p.page.keyboard.press('Escape');
  await p.page.waitForTimeout(900);
  ok('Esc closes the settings of the call', !(await p.page.locator('.call [data-do=done]').count()));
  ok('and does not leave the place', (await p.at()) === where, [where, await p.at()]);
  const reload = async () => {
    await p.page.reload();
    await p.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
    await p.settle(700);
  };
  await reload();
  ok('after a reload the bar leads back into the call, wherever one is', await offered(p, 'Join again'), await p.page.locator('.bar').innerText());
  await p.shot('join-again');
  await p.page.locator('.bar [data-call]').click({ timeout: 4000 }).catch(() => {});
  ok('one press, and one is in it again', await p.until((i) => window.browser.calls.where?.id === i && !document.querySelector('.call').hidden && !document.querySelector('.lobby[open]'), id, 12000), await p.page.evaluate(() => window.browser.calls.where));
  await p.page.locator('.call [data-leave]').click({ timeout: 4000 }).catch(() => {});
  await p.page.waitForTimeout(1500);
  await reload();
  await p.go(`${at}|`);
  ok('who left is not led back', (await offered(p, 'Call')) && !(await offered(p, 'Join again', 1500)), await p.page.locator('.bar').innerText());
  ok('no mistakes on the page', !p.errors.length, p.errors);
  await p.page.context().close();
}

/** A new shared space with nothing in it, over the link server: Mira's own and what Yuki joined. */
async function bare() {
  const yukiOutside = new Ad4mClient(world.yuki.url, world.yuki.admin);
  const server = (await outside.perspective.all()).find((p) => p.uuid === world.garden.uuid).neighbourhood.data.linkLanguage;
  const space = await outside.perspective.add(`Bare ground ${Date.now() % 1e5}`);
  const lang = await outside.languages.applyTemplateAndPublish(server, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'bare' }));
  const url = await outside.neighbourhood.publishFromPerspective(space.uuid, lang.address, new Perspective([]));
  return { space, there: (await yukiOutside.neighbourhood.joinFromUrl(url)).uuid };
}

/** In a call one sees how many of the space are here, and who is here and not in the call. */
async function tally() {
  const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
  const [m, y] = [await calling('mira', { strip: true }), await calling('yuki', { strip: true })];
  await m.go(`${at.mira}|`);
  await y.go(`${at.yuki}|`);
  await offered(m, 'Call');
  await m.page.locator('.bar [data-call]').click();
  const row = () => m.page.evaluate(() => ({ tally: document.querySelector('.whohere .tally')?.textContent ?? '', without: [...document.querySelectorAll('.whohere [data-without]')].map((e) => e.innerText.replace(/\s+/g, ' ')), all: document.querySelectorAll('.whohere [data-who]').length }));
  ok('in a call: how many of the space are here', await poll(async () => /^2 of [2-9] here$/.test((await row()).tally), 30000), await row());
  ok('and who is here and not in the call', await poll(async () => /not in the call/.test((await row()).without.join()) && (await row()).without.length === 1, 15000), await row());
  await m.shot('tally');
  await offered(y, 'Join', 30000);
  await y.page.locator('.bar [data-call]').click();
  ok('who joins is not said to be outside of it any more', await poll(async () => (await row()).without.length === 0 && (await row()).all === 1, 30000), await row());
  for (const p of [m, y]) await p.page.locator('.call [data-leave]').click({ timeout: 4000 }).catch(() => {});
  ok('and after the call the row is as it was', await poll(async () => (await row()).tally === '', 10000), await row());
  ok('no mistakes on the pages', !m.errors.length && !y.errors.length, [m.errors, y.errors]);
  for (const p of [m, y]) await p.page.context().close();
}

/** A shared space with nothing in it offers a call from the start, and the kinds it needs come with the first one. */
async function first() {
  const { space, there } = await bare();
  const kinds = async () => (await space.shapes()).length;
  const [m, y] = [await calling('mira'), await calling('yuki')];
  await m.go(`${sourceOf(world.mira, space.uuid)}|`);
  await y.go(`${sourceOf(world.yuki, there)}|`);
  ok('a space with nothing in it offers a call', await offered(m, 'Call', 40000), await m.call());
  ok('and nothing is put into it before somebody calls', (await kinds()) === 0, await kinds());
  await m.page.locator('.bar [data-call]').click({ timeout: 4000 }).catch(() => {});
  ok('one press, and one is in a call', await m.until(() => window.browser.calls.where && !document.querySelector('.call').hidden, null, 40000), await m.call());
  ok('with the kinds it needs', (await kinds()) === 2, await kinds());
  ok('the other one is offered to join it', await offered(y, 'Join', 40000), await y.call());
  await y.page.locator('.bar [data-call]').click({ timeout: 4000 }).catch(() => {});
  ok('and both are in one call', await m.until(() => document.querySelectorAll('.call figure').length === 2, null, 30000), await m.page.locator('.call').innerText().catch(() => ''));
  ok('no mistakes on the pages', !m.errors.length && !y.errors.length, [m.errors, y.errors]);
  for (const p of [m, y]) await p.page.locator('.call [data-leave]').click({ timeout: 4000 }).catch(() => {});
  for (const p of [m, y]) await p.page.context().close();
  await setFirst();
}

/** A set taken before anybody wrote or called takes neither away. */
async function setFirst() {
  const { space } = await bare();
  const m = await calling('mira');
  const at = sourceOf(world.mira, space.uuid);
  await m.go(`${at}|`);
  await offered(m, 'Call', 40000);
  const no = await m.page.evaluate(async (x) => window.browser.change(x, '', 'bring', window.browser.sets.find((s) => s.key === 'affairs').bundle, true), at);
  ok('a set is taken first', no === '' && (await poll(async () => (await space.shapes()).length === 1, 30000)), [no, (await space.shapes()).length]);
  await m.settle(1500);
  ok('and one can still call here', (await offered(m, 'Call', 8000)), await m.page.locator('.bar').innerText());
  ok('and write', await m.page.locator('.saybar, .askline[data-to=chat] textarea:not([hidden])').count() > 0 || (await m.says()).kinds.length > 0, await m.says());
  await m.page.locator('.bar [data-call]').click({ timeout: 4000 }).catch(() => {});
  ok('one press, and one is in a call', await m.until(() => window.browser.calls.where && !document.querySelector('.call').hidden, null, 40000), await m.call());
  ok('and the call brought what it needs', (await space.shapes()).length === 3, (await space.shapes()).length);
  ok('no mistakes on the page', !m.errors.length, m.errors);
  await m.shot('set-first');
  await m.page.locator('.call [data-leave]').click({ timeout: 4000 }).catch(() => {});
  await m.page.context().close();
}

/** The node's list of who is online can be behind, right after a call before: there is sound all the same. */
async function again() {
  const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
  let behind = false;
  const asked = new Set();
  // Mira's node, as far as her page can tell, has not heard yet that Yuki is in this call: its list says nothing of it.
  const lagging = async (context) => context.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    ws.onMessage((m) => { const q = JSON.parse(m); if (/neighbourhood\.(onlineAgents|otherAgents)/.test(q.type)) asked.add(q.id); real.send(m); });
    real.onMessage((m) => {
      const a = JSON.parse(m);
      if (!behind || !asked.has(a.id) || !Array.isArray(a.result)) return ws.send(m);
      for (const agent of a.result) if (agent?.status?.data?.links) agent.status.data.links = agent.status.data.links.filter((l) => !/session\/in-call/.test(l.data.predicate));
      ws.send(JSON.stringify(a));
    });
  });
  const counts = () => { const pcs = (window.pcs = []); const Real = window.RTCPeerConnection; window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); pcs.push(this); } }; };
  const one = async (who, more) => {
    const context = await browser.newContext({ viewport: { width: 1200, height: 800 }, permissions: ['camera', 'microphone'] });
    await context.addInitScript(counts);
    await more?.(context);
    return person(context, { ...world[who], shut: true });
  };
  const [m, y] = [await one('mira', lagging), await one('yuki')];
  const comes = (p) => p.page.evaluate(async () => { let n = 0; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived; return n; });
  await m.go(`${at.mira}|`);
  await y.go(`${at.yuki}|`);
  await offered(m, 'Call');
  behind = true;
  await m.page.locator('.bar [data-call]').click();
  await offered(y, 'Join', 30000);
  await y.page.locator('.bar [data-call]').click();
  const since = Date.now();
  const heard = await poll(async () => (await comes(m)) > 20 && (await comes(y)) > 20, 40000);
  const took = (Date.now() - since) / 1000;
  ok('with the list behind, both hear each other within a few seconds', heard && took < 9, `${took} s`);
  console.log(`     after ${took} s`);
  // The link server takes a hundred messages a minute from a node and drops the rest without a word: a call does not waste them.
  await m.page.waitForTimeout(8000);
  const notices = m.wire.filter((w) => w.type === 'neighbourhood.sendBroadcast' && /\\\\?"kind\\\\?":\\\\?"data/.test(JSON.stringify(w.params))).length;
  ok('what I send of my microphone and camera is said a few times, and not over and over', notices >= 2 && notices <= 5, notices);
  behind = false;
  await y.page.locator('.call [data-leave]').click();
  ok('and who leaves is gone, when the list says so again', await m.until(() => document.querySelectorAll('.call figure').length === 1, null, 40000), await m.page.locator('.call').innerText().catch(() => ''));
  ok('no mistakes on the pages', !m.errors.length && !y.errors.length, [m.errors, y.errors]);
  await m.page.locator('.call [data-leave]').click();
  for (const p of [m, y]) await p.page.context().close();
}

for (const [name, run] of Object.entries({ gone, row, waits, named, keys, first, tally, again })) if (!only || only === name) await run();
await browser.close();
end();
