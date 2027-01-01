/**
 * Somebody joins a place while two are in a call there, and goes into the call: a guest of the same host as one of the two, or a
 * person with a node of their own. The language of the place is new to their node. Over `third-world.mjs`; each case makes a place.
 *
 *   AD4M_WORLD=… PORT=4401 [WHO=jonas,juri] [WHEN=0,5,60,reload,asks,look,lobby,deaf,both,host,slow] [HOST=old] [LATE=1] node scripts/check-third.mjs [folder for pictures]
 *
 * WHEN: so many seconds after the place is there the button of the call is pressed, or after the page was loaded again. `asks`: the
 * browser asks for microphone and camera, and nobody answers it till one is in the call. `look`: a sign-in that may only look. Of who is in the
 * place already: `lobby`: the call begins while they look at themselves before one. `deaf`: no signal goes from or to them, and the call has
 * run for a while. `both`: the same, and two begin at once. `host` (with WHO=jonas,
 * and not among those run by itself): two guests of one host are in a call while a third member of the place is at another one, who then goes into it and
 * leaves again. `slow` (the same): the host takes 3.5 seconds for each answer about calls, and then does not answer whom it serves. HOST=old: the executor has no `sfu.servesAgents`, so all go directly from the beginning. LATE=1: the third one says for
 * a minute nothing of being here, and is in the call by its list alone. The cases run at the same time. WATCH=1 also prints what was seen and when.
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, inCall, launch, person, poll, sourceOf } from './lib.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const shots = process.argv[2];
const list = (v, all) => (v ?? all).split(',');
const cases = list(process.env.WHO, 'jonas,juri').flatMap((who) => list(process.env.WHEN, '0,5,60,reload,asks,look,lobby,deaf,both').map((when) => ({ who, when }))).filter((c) => c.when !== 'look' || c.who === 'juri');
const { ok, end } = counter();
const { dids } = world;
process.env.WAYS ??= 'one';
const outside = Object.fromEntries(['nadia', 'jonas', 'dora', 'juri'].map((n) => [n, new Ad4mClient(world[n].url, world[n].admin)]));
const nameOf = (did) => Object.keys(dids).find((n) => dids[n] === did) ?? did;
const browser = await launch();
const TRIO = 60_000;

async function page(who, name, { slow, asks = false, lobby = asks, deaf = false, late = 0, token = world[who].token } = {}) {
  const context = await browser.newContext({ viewport: { width: 1200, height: 760 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript(() => { const pcs = (window.pcs = []); const Real = window.RTCPeerConnection; window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); pcs.push(this); const t = Date.now(); this.was = []; for (const e of ['signalingstatechange', 'iceconnectionstatechange']) this.addEventListener(e, () => this.was.push(`${((Date.now() - t) / 1000).toFixed(1)} s ${this.signalingState}/${this.iceConnectionState}`)); } }; });
  // The node takes what they say of being here, and nobody gets it; and they get nothing of the others.
  if (deaf) await context.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    const online = new Set();
    ws.onMessage((m) => { const { id, type } = JSON.parse(m); if (/neighbourhood\.(sendBroadcast|sendSignal|setOnlineStatus)/.test(type)) return ws.send(JSON.stringify({ id, result: true })); if (type === 'neighbourhood.onlineAgents') online.add(id); real.send(m); });
    real.onMessage((m) => { const a = JSON.parse(m); if (a.id !== undefined && online.delete(a.id)) return ws.send(JSON.stringify({ id: a.id, result: [] })); if (a.id === undefined && /"(topic|type|event)":"signal"/.test(m)) return; ws.send(m); });
  });
  // What the host says of calls comes late, or what it serves not at all.
  if (slow) await context.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    const asked = new Map();
    ws.onMessage((m) => { const { id, type } = JSON.parse(m); asked.set(id, type); real.send(m); });
    real.onMessage((m) => { const type = asked.get(JSON.parse(m).id) ?? ''; if (slow.mute && type === 'sfu.servesAgents') return; if (slow.ms && type.startsWith('sfu.')) setTimeout(() => ws.send(m), slow.ms); else ws.send(m); });
  });
  // Where they say they are leaves only after a while. What a line is made with does not wait.
  if (late) await context.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    const from = Date.now() + late;
    ws.onMessage((m) => setTimeout(() => real.send(m), /presence#where/.test(m) ? Math.max(0, from - Date.now()) : 0));
  });
  // The question of the browser, which stays open till `allow`.
  if (asks) await context.addInitScript(() => { const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices); const yes = new Promise((ok) => (window.allow = ok)); navigator.mediaDevices.getUserMedia = async (what) => (await yes, real(what)); });
  return person(context, { ...world[who], token, shots, name: `${name}-${who}-`, shut: true, lobby }).then((p) => (p.page.on('crash', () => console.log(`     ${name}-${who}: this page crashed`)), p));
}
/** What stands on the button of the call, in the call, and beside it. */
const looks = (p) => p.page.evaluate(() => ({
  button: document.querySelector('.bar [data-call]')?.textContent.trim() ?? '', why: window.browser?.calls.why,
  hint: document.querySelector('.call-wait')?.textContent.trim() ?? '', in: window.browser?.calls.where?.id, note: document.querySelector('.call:not([hidden]) [data-note]')?.textContent ?? '',
}));
const tiles = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call figure')].filter((f) => 'seen' in f.dataset && f.querySelector('video').videoWidth && !('own' in f.dataset)).map((f) => f.dataset.did));
/** Packets of sound in a second, by all lines there are: one line for each of the others. */
const lines = (p) => p.page.evaluate(async () => { const now = async () => { const out = []; for (const pc of window.pcs) if (pc.connectionState === 'connected') { let n = 0; for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived; out.push([pc, n]); } return out; }; const a = new Map(await now()); await new Promise((r) => setTimeout(r, 1000)); return (await now()).filter(([pc, n]) => n > (a.get(pc) ?? n)).length; });

/** Who may only look is told so, and what to do. */
async function onlyLooks(who, name, url) {
  const client = outside[who];
  const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
  const auth = { appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities: [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])] };
  const requestId = await client.agent.requestCapability(auth);
  const token = await client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
  const { uuid } = await client.neighbourhood.joinFromUrl(url);
  const p = await page(who, name, { token });
  await p.go(`${sourceOf(world[who], uuid)}|`);
  const there = await p.until(() => document.querySelector('.bar [data-call]')?.checkVisibility(), null, 40_000);
  // Before the place has come that is what a press says.
  const told = there && (await poll(async () => { await p.page.locator('.bar [data-call]').click(); return p.until(() => /may only look\. To go into a call, log out/.test(document.body.innerText), null, 1500); }, 40_000));
  ok(`${name}: who may only look is told why there is no way into the call, and what to do`, told, await looks(p));
  await p.shot('look');
  ok(`${name}: and nothing is sent for it`, !p.wire.some((w) => /mutate|setOnline|send/.test(w.type)));
  await p.page.context().close();
}

/** Whoever is in the place already does not begin a second call beside one, though they do not hear of it. */
async function beside(who, when, name, url, nadias) {
  const deaf = when !== 'lobby';
  const { uuid } = await outside[who].neighbourhood.joinFromUrl(url);
  await poll(async () => (await (await outside[who].perspective.byUUID(uuid)).shapes()).length >= shapes.length, 60_000);
  const [n, j] = await Promise.all([page('nadia', name), page(who, name, { lobby: !deaf, deaf })]);
  await Promise.all([n.go(`${sourceOf(world.nadia, nadias)}|`), j.go(`${sourceOf(world[who], uuid)}|`)]);
  const button = (p) => p.until(() => document.querySelector('.bar [data-call]')?.textContent.trim() === 'Call', null, 40_000);
  const press = (p) => p.page.locator('.bar [data-call]').click();
  await Promise.all([button(n), button(j)]);
  await j.page.waitForTimeout(2000);
  const t0 = Date.now();
  if (when === 'lobby') {
    await press(j);
    await j.page.waitForSelector('.lobby[open]');
    await press(n);
    await n.until(() => window.browser.calls.on);
    await j.page.waitForTimeout(5000);
    await j.page.locator('.lobby [data-lobby=yes]').click();
  } else if (when === 'deaf') {
    await press(n);
    // Longer than a call counts as one that has just begun.
    await n.page.waitForTimeout(50_000);
    await press(j);
  } else await Promise.all([press(n), press(j)]);
  const same = await poll(async () => { const [a, b] = await Promise.all([looks(n), looks(j)]); return Boolean(a.in && a.in === b.in); }, world.over === 'holochain' ? 110_000 : 45_000);
  if (process.env.WATCH) console.log(`     ${name}: ${same ? 'one call' : 'two calls'} after ${Math.round((Date.now() - t0) / 1000)} s`);
  await n.page.waitForTimeout(3000);
  const [a, b] = await Promise.all([looks(n), looks(j)]);
  ok(`${name}: both are in one call, and stay in it`, same && a.in === b.in, [a, b]);
  if (deaf) ok(`${name}: they see each other by the relay of their host, or are told that nothing is heard, and what to do`, await poll(async () => (await tiles(j)).length === 1 || /nothing is heard of/.test(await j.page.locator('.call').innerText()), 45_000), await j.page.locator('.call').innerText());
  else ok(`${name}: they see each other`, await poll(async () => (await tiles(n)).length === 1 && (await tiles(j)).length === 1, 30_000), [await tiles(n), await tiles(j)]);
  ok(`${name}: no errors in the pages`, [n, j].every((p) => !p.errors.length), [n, j].map((p) => p.errors));
  await j.shot(when);
  await Promise.all([n, j].map((p) => p.page.context().close()));
}

/**
 * Which way the call goes by who is in it: through the host while both are its guests, though a member of the place is elsewhere; directly,
 * once, when that one comes; and directly still when they have left. A new call is through the host again.
 */
async function byCall(name, url, nadias) {
  const old = process.env.HOST === 'old';
  const { jonas, dora } = outside;
  const [theirs, hers] = [await jonas.neighbourhood.joinFromUrl(url), await dora.neighbourhood.joinFromUrl(url)];
  for (const [c, p] of [[jonas, theirs], [dora, hers]]) await poll(async () => (await (await c.perspective.byUUID(p.uuid)).shapes()).length >= shapes.length, 60_000);
  const [n, j, d] = await Promise.all([page('nadia', name), page('jonas', name), page('dora', name, { late: process.env.LATE ? 60_000 : 0 })]);
  await Promise.all([n.go(`${sourceOf(world.nadia, nadias)}|`), j.go(`${sourceOf(world.jonas, theirs.uuid)}|`), d.go(`${sourceOf(world.dora, hers.uuid)}|`)]);
  const button = (p, what, ms = 40_000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
  const press = (p) => p.page.locator('.bar [data-call]').click();
  /** The way of each page, what stands at the switch, and every change of the way since it began. */
  const way = (p) => p.page.evaluate(() => ({ how: window.browser.calls.where?.how, via: document.querySelector('.call [data-via]')?.dataset.via, told: document.querySelector('.call [data-bar]')?.dataset.told }));
  const watch = (p) => p.page.evaluate(() => { window.ways = []; setInterval(() => { const how = window.browser.calls.where?.how; if (how && how !== window.ways.at(-1)?.[1]) window.ways.push([Date.now(), how]); }, 20); });
  const went = (p) => p.page.evaluate(() => window.ways.map((w) => w[1]));
  const are = (ps, how, ms = 30_000) => poll(async () => (await Promise.all(ps.map(way))).every((w) => w.how === how), ms);
  const sound = async (ps) => { let heard; const yes = await poll(async () => (await Promise.all(ps.map(tiles))).every((t) => t.length === ps.length - 1) && (heard = await Promise.all(ps.map(lines))).every((h) => h >= 1) && (await Promise.all(ps.map(comes))).every((c) => c > 25 * (ps.length - 1)), 45_000); return yes || (console.log('     heard', JSON.stringify(heard), JSON.stringify(await Promise.all(ps.map(tiles)))), false); };
  /** Packets of sound in a second, over all lines: through the host there is one line for all of the others. */
  const comes = (p) => p.page.evaluate(async () => { const now = async () => { let n = 0; for (const pc of window.pcs) if (pc.connectionState === 'connected') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived; return n; }; const a = await now(); await new Promise((r) => setTimeout(r, 1000)); return (await now()) - a; });
  for (const p of [n, j, d]) await watch(p);
  const first = old ? 'mesh' : 'relay';
  ok(`${name}: the first can call`, await button(n, 'Call'), await looks(n));
  await press(n);
  await button(j, 'Join');
  await press(j);
  ok(`${name}: two guests of the host, a member elsewhere: ${old ? 'an older host, directly' : 'through the host'}`, await are([n, j], first), [await way(n), await way(j)]);
  ok(`${name}: and hear each other`, await sound([n, j]));
  await n.page.waitForTimeout(3000);
  ok(`${name}: and stay so`, (await are([n, j], first, 1000)) && (await went(n)).length === 1 && (await went(j)).length === 1, [await went(n), await went(j)]);
  // Whose presence nobody hears is heard of by nobody either: their button says “Call”, and leads into the call by its record.
  ok(`${name}: the one elsewhere is offered the call`, await button(d, process.env.LATE ? 'Call' : 'Join'), await looks(d));
  // The longest time in which no packet of sound came to the first, while the call changes its way.
  await n.page.evaluate(() => { let last = Date.now(), had = new Map(); window.gap = 0; setInterval(async () => { let more = false; for (const pc of window.pcs) if (pc.connectionState !== 'closed') { let k = 0; for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') k += r.packetsReceived; if (k > (had.get(pc) ?? 0)) more = true; had.set(pc, k); } if (more) (window.gap = Math.max(window.gap, Date.now() - last)), (last = Date.now()); }, 100); });
  const t0 = Date.now();
  await press(d);
  // Their own page says the way of the host till that has answered: no line is opened before.
  ok(`${name}: they go into it, and all go directly`, await are([n, j, d], 'mesh'), await Promise.all([n, j, d].map(way)));
  ok(`${name}: all three hear and see each other`, await sound([n, j, d]));
  console.log(`     ${name}: all three heard ${((Date.now() - t0) / 1000).toFixed(1)} s after the press`);
  console.log(`     ${name}: the longest silence for the first: ${((await n.page.evaluate(() => window.gap)) / 1000).toFixed(1)} s`);
  await n.page.waitForTimeout(10_000);
  const changes = await Promise.all([n, j, d].map(went));
  ok(`${name}: each changed the way once at most, and nothing goes back and forth`, changes[0].join() === (old ? 'mesh' : 'relay,mesh') && changes[1].join() === changes[0].join() && /^(relay,)?mesh$/.test(changes[2].join()), changes);
  const grey = await way(n);
  ok(`${name}: the switch says why it is grey`, /Only when everybody in the call is at the same host/.test(grey.told), grey);
  await n.shot('outsider');
  await d.page.evaluate(() => window.browser.calls.leave());
  await n.page.waitForTimeout(15_000);
  ok(`${name}: they have left: the two stay direct`, (await are([n, j], 'mesh', 1000)) && (await went(n)).join() === (old ? 'mesh' : 'relay,mesh'), [await went(n), await went(j)]);
  ok(`${name}: and hear each other`, await sound([n, j]));
  // One who was never heard is on the list of this call for good: it stays direct.
  if (!old && !process.env.LATE) {
    ok(`${name}: the switch can be pressed again`, await poll(async () => !/Only when everybody/.test((await way(n)).told), 40_000), await way(n));
    await inCall(n.page, 'via');
    ok(`${name}: pressed, both go through the host again`, (await are([n, j], 'relay')) && (await sound([n, j])), [await way(n), await way(j)]);
  }
  await Promise.all([n, j].map((p) => p.page.evaluate(() => window.browser.calls.leave())));
  ok(`${name}: the call is over`, (await button(n, 'Call')) && (await button(j, 'Call')), [await looks(n), await looks(j)]);
  await Promise.all([press(n), press(j)]);
  const one = await poll(async () => { const [a, b] = await Promise.all([looks(n), looks(j)]); return Boolean(a.in && a.in === b.in); }, 45_000);
  ok(`${name}: two begin at once: one call, ${old ? 'directly' : 'through the host'}`, one && (await are([n, j], first)) && (await sound([n, j])), [await way(n), await way(j)]);
  ok(`${name}: no errors in the pages`, [n, j, d].every((p) => !p.errors.length), [n, j, d].map((p) => p.errors));
  await Promise.all([n, j, d].map((p) => p.page.context().close()));
}

/** A host that has a lot to do: two guests of it still go through it, and when it does not answer at all it is said why they do not. */
async function slowly(name, url, nadias) {
  const { uuid } = await outside.jonas.neighbourhood.joinFromUrl(url);
  await poll(async () => (await (await outside.jonas.perspective.byUUID(uuid)).shapes()).length >= shapes.length, 60_000);
  // New pages for each: a page remembers for a while whom the host serves.
  for (const mute of [false, true]) {
    const slow = { ms: 0, mute: false };
    const both = await Promise.all([page('nadia', name, { slow }), page('jonas', name, { slow })]);
    const [n, j] = both;
    const lines = [[], []];
    both.forEach((p, i) => p.page.on('console', (m) => m.text().startsWith('Call: ') && lines[i].push(m.text())));
    await Promise.all([n.go(`${sourceOf(world.nadia, nadias)}|`), j.go(`${sourceOf(world.jonas, uuid)}|`)]);
    const button = (p, what) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, 40_000);
    const press = (p) => p.page.locator('.bar [data-call]').click();
    const ways = () => Promise.all(both.map((p) => p.page.evaluate(() => [window.browser.calls.where?.how, document.querySelector('.call [data-bar]')?.dataset.told])));
    await Promise.all(both.map((p) => button(p, 'Call')));
    await n.page.waitForTimeout(3000);
    Object.assign(slow, mute ? { mute } : { ms: 3500 });
    await press(n);
    await button(j, 'Join');
    await press(j);
    ok(`${name}: ${mute ? 'a host that does not say whom it serves' : 'two at a slow host'}: they see each other`, await poll(async () => (await Promise.all(both.map(tiles))).every((t) => t.length === 1), 60_000), await Promise.all(both.map(looks)));
    // Longer than one may be missed at the host.
    if (!mute) await n.page.waitForTimeout(12_000);
    const now = await ways();
    if (!mute) ok(`${name}: through the host, at once and for good`, now.every((w) => w[0] === 'relay') && lines.every((l) => l.length === 1 && /^Call: through the host\./.test(l[0])), [now, lines]);
    else {
      ok(`${name}: directly, and it is said why`, now.every((w) => w[0] === 'mesh') && /^Directly between you: the host did not answer in time\./.test(now[0][1]) && /^Directly between you: somebody in the call goes directly\./.test(now[1][1]), now);
      ok(`${name}: the console has the facts, and names nobody`, lines[0].some((l) => /directly \(late\)/.test(l)) && !lines.flat().some((l) => /did:|neighbourhood:/.test(l)), lines);
      await n.page.locator('.call [data-do=more]').click();
      await n.page.locator('.call [data-do=devices]').click();
      await n.page.waitForTimeout(500);
      await n.shot('late');
    }
    ok(`${name}: no errors in the pages`, both.every((p) => !p.errors.length), both.map((p) => p.errors));
    await Promise.all(both.map((p) => p.page.context().close()));
  }
}

async function run({ who, when }, seen) {
  const name = `${who}-${when}`;
  const { nadia, dora } = outside;
  const place = await nadia.perspective.add(`Plan ${name}`);
  await place.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
  const uid = randomBytes(8).toString('hex');
  const lang = await nadia.languages.applyTemplateAndPublish(world.template, JSON.stringify(world.over === 'holochain' ? { uid, name: uid } : { SERVER_URL: world.linkUrl, UID: uid, name: uid }));
  const url = await nadia.neighbourhood.publishFromPerspective(place.uuid, lang.address, new Perspective([]));
  if (when === 'look') return onlyLooks(who, name, url);
  if (when === 'host') return byCall(name, url, place.uuid);
  if (when === 'slow') return slowly(name, url, place.uuid);
  if (['lobby', 'deaf', 'both'].includes(when)) return beside(who, when, name, url, place.uuid);
  const hers = await dora.neighbourhood.joinFromUrl(url);
  await poll(async () => (await (await dora.perspective.byUUID(hers.uuid)).shapes()).length >= shapes.length, 60_000);
  const [n, d, j] = await Promise.all([page('nadia', name), page('dora', name), page(who, name, { asks: when === 'asks' })]);
  await Promise.all([n.go(`${sourceOf(world.nadia, place.uuid)}|`), d.go(`${sourceOf(world.dora, hers.uuid)}|`)]);
  const button = (p, what, ms = 40_000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
  if (!(await button(n, 'Call'))) return ok(`${name}: the first can call`, false, await looks(n));
  await n.page.locator('.bar [data-call]').click();
  if (!(await button(d, 'Join'))) return ok(`${name}: the second is offered the call`, false, await looks(d));
  await d.page.locator('.bar [data-call]').click();
  const two = await poll(async () => (await tiles(n)).length === 1 && (await tiles(d)).length === 1, 40_000);
  // With what became of each line, for this is before anybody joins.
  if (!two) return ok(`${name}: two are in the call`, false, await Promise.all([n, d].map(async (p) => [(await looks(p)).note.slice(0, 60), ...(await p.page.evaluate(() => window.pcs.map((x) => x.was)))])));
  const room = (await looks(n)).in;

  // ---- the third joins the place, as people do: with the link, on the home ----

  const t0 = Date.now();
  const say = (what, more = '') => seen.push(`${((Date.now() - t0) / 1000).toFixed(1)} s ${what} ${more && JSON.stringify(more)}`);
  await j.page.evaluate(() => window.browser.home.light(undefined));
  await j.page.locator('.land-words [data-make="join"]').click();
  await j.page.locator('.land-ask :is(textarea, input)').first().fill(url);
  await j.page.keyboard.press('Enter');
  let mine;
  await poll(async () => (mine = (await outside[who].perspective.all()).find((p) => p.sharedUrl === url)), 40_000);
  say('its node has the place');
  const home = mine && `${sourceOf(world[who], mine.uuid)}|`;
  const there = Boolean(mine) && (await poll(async () => (await j.at()) === home, 20_000));
  ok(`${name}: the place is there, and one stands in it`, there, { at: await j.at(), home, all: (await outside[who].perspective.all()).filter((p) => p.sharedUrl === url).map((p) => p.uuid) });
  if (!there) return;
  say('stands in it', await looks(j));
  if (when === 'reload') { await j.page.waitForTimeout(3000); await j.page.reload(); await j.until((h) => window.browser?.plane.current === h, home, 30_000); say('loaded again', await looks(j)); }
  else await j.page.waitForTimeout((Number(when) || 0) * 1000);
  let last = '';
  const watching = setInterval(() => void looks(j).then((l) => { const now = JSON.stringify(l); if (now !== last) (last = now), say('sees', l); }, () => {}), 250);
  // Whatever stands on it: a person presses what is there.
  const pressed = await j.until(() => { const b = document.querySelector('.bar [data-call]'); return b?.checkVisibility() && !b.disabled; }, null, TRIO);
  if (pressed) { say('presses', await j.page.locator('.bar [data-call]').innerText()); await j.page.locator('.bar [data-call]').click().catch((e) => say('could not press', e.message.split('\n')[0])); }
  const t1 = Date.now();
  const say1 = async (what, f, ms) => { const yes = await poll(f, Math.max(500, ms - (Date.now() - t1))); say(`${yes ? 'yes' : 'NO'}: ${what}`); return yes; };
  // Told that the place is still on its way, a person presses again when there is a call to join.
  const went = () => window.browser.calls.on || document.querySelector('.lobby[open]');
  ok(`${name}: a press leads into a call, or it is said why not yet`, await j.until(() => window.browser.calls.on || document.querySelector('.lobby[open]') || /Call: (Waiting for what is in this space|[^\n]*has not come to your node yet)/.test(document.body.innerText), null, 6000), await looks(j));
  if (!(await j.page.evaluate(went)) && (await button(j, 'Join', TRIO))) { say('presses again'); await j.page.locator('.bar [data-call]').click(); }
  if (when === 'asks') await j.page.locator('.lobby [data-lobby=yes]').click({ timeout: 20_000 }).catch(() => say('no lobby'));
  const into = await say1('is in the call of the others', async () => (await looks(j)).in === room, TRIO);
  const online = await say1('the node of the second says that they are online', async () => (await (await dora.perspective.byUUID(hers.uuid)).getNeighbourhoodProxy().onlineAgents()).some((a) => a.did === dids[who]), TRIO);
  const record = await say1('the record has them', async () => JSON.stringify((await (await dora.perspective.byUUID(hers.uuid)).get({ source: room })).map((l) => l.data.target)).includes(dids[who]), TRIO);
  if (when === 'asks') {
    ok(`${name}: one is told that the browser waits for an answer`, await j.until(() => /allow the microphone and camera/.test(document.querySelector('.call')?.innerText ?? ''), null, 5000), await looks(j));
    await j.shot('asks');
    await j.page.evaluate(() => window.allow());
  }
  const all = await say1('all three see each other', async () => (await Promise.all([n, d, j].map(tiles))).every((t) => t.length === 2), TRIO);
  clearInterval(watching);
  const saw = Object.fromEntries((await Promise.all([n, d, j].map(tiles))).map((t, i) => [['nadia', 'dora', who][i], t.map(nameOf)]));
  ok(`${name}: they get into the call that runs`, into, { ...(await looks(j)), room });
  ok(`${name}: the node of the second says that they are online`, online);
  ok(`${name}: the call has them on its list`, record);
  ok(`${name}: all three see each other`, all, saw);
  let heard;
  ok(`${name}: and hear each other, on every line`, await poll(async () => (heard = await Promise.all([n, d, j].map(lines))).every((h) => h === 2), 15_000), heard);
  ok(`${name}: no errors in the pages`, [n, d, j].every((p) => !p.errors.length), [n, d, j].map((p) => p.errors));
  await Promise.all([n, d, j].map((p) => p.shot('end')));
  if (process.env.WATCH || !all) console.log(seen.map((s) => `     ${name} ${s}`).join('\n'));
  await Promise.all([n, d, j].map((p) => p.page.context().close()));
}
await Promise.all(cases.map((c) => { const seen = []; return run(c, seen).catch((e) => (ok(`${c.who}-${c.when}: the check goes through`, false, String(e).split('\n')[0]), console.log(seen.map((s) => `     ${c.who}-${c.when} ${s}`).join('\n')))); }));
await browser.close();
end();
