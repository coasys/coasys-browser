/**
 * Names, invitations and calls between separate people, over the world of `people-world.mjs`: Mira, Tomas and
 * Lev are agents of one executor, Yuki is on another one, and a link server carries links and signals between the two.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-people.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, inCall, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, garden, shed } = world;
const short = (did) => `${did.slice(0, 12)}…${did.slice(-6)}`;
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const PEOPLE = 'people:';
const outside = Object.fromEntries(['mira', 'tomas', 'yuki'].map((n) => [n, new Ad4mClient(world[n].url, world[n].admin)]));
// The one map for all, as everybody has it.
process.env.WAYS ??= 'one';
const browser = await launch();
const wide = () => browser.newContext({ viewport: { width: 1600, height: 900 }, permissions: ['camera', 'microphone', 'clipboard-read', 'clipboard-write'] });
const at = { mira: sourceOf(world.mira, garden.uuid), tomas: sourceOf(world.tomas, garden.tomas), lev: sourceOf(world.lev, garden.lev), yuki: sourceOf(world.yuki, garden.yuki) };
const M = at.mira;
const lines = (p) => p.page.evaluate(() => [...document.querySelectorAll('.side [data-lines] [data-by]')].map((b) => ({ who: b.innerText.trim(), did: b.dataset.by, title: b.getAttribute('title') ?? b.title, face: Boolean(b.querySelector('we-avatar')?.image) })));

const mira = await person(await wide(), { ...world.mira, shots, name: 'mira-' });
const tomas = await person(await wide(), { ...world.tomas, shots, name: 'tomas-' });
const yuki = await person(await wide(), { ...world.yuki, shots, name: 'yuki-' });
const all = { mira, tomas, yuki };

// ---- names ----

for (const [n, p] of Object.entries(all)) await p.go(`${at[n]}|`);
await tomas.say('I have the long ladder.');
await yuki.say('I am bringing the plants on Saturday.');
const said = (n) => mira.until((d) => [...document.querySelectorAll('.side [data-by]')].some((b) => b.dataset.by === d && b.innerText.trim() && !/^did:/.test(b.innerText.trim())), dids[n], 15000);
ok('a line of another agent of this executor has the name they gave themselves', (await said('tomas')) && (await lines(mira)).find((l) => l.did === dids.tomas).who === 'Tomas', await lines(mira));
ok('and one from another executor too', (await said('yuki')) && (await lines(mira)).find((l) => l.did === dids.yuki).who === 'Yuki Tanaka', await lines(mira));
ok('my own are “You”', (await lines(mira)).find((l) => l.did === dids.mira).who === 'You');
ok('the DID is in the title of each', (await lines(mira)).every((l) => l.title === l.did), await lines(mira));
await mira.settle();
await mira.shot('20-names-in-chat');
// The files of the local universe stay on the executor they were made on, so Yuki has no picture here.
ok('with their picture, from the file language', await mira.until((d) => d.every((i) => /^data:image\//.test([...document.querySelectorAll('.side [data-by]')].find((b) => b.dataset.by === i)?.querySelector('we-avatar').image ?? '')), [dids.mira, dids.tomas]), await lines(mira));
ok('a name is asked for once', mira.wire.filter((w) => /agent\.byD/.test(w.type)).flatMap((w) => w.params.dids ?? [w.params.did]).filter((d) => d === dids.tomas).length === 1, mira.wire.filter((w) => /agent\.byD/.test(w.type)));

// ---- records ----

await mira.go(`${M}|`, `${M}|Topic`, `${M}|${enc('work://hedge')}`);
const person_ = (did) => `${M}|${enc(did)}`;
/** Who made what is chosen, as the panel beside the map says it. */
const maker = (p) => p.page.evaluate(() => { const b = document.querySelector('.inspector [data-by]'); return b && { name: b.textContent, did: b.dataset.by, picture: b.parentElement.querySelector('img')?.src.slice(0, 11), drawn: Boolean(b.parentElement.querySelector('img')?.naturalWidth) }; });
await mira.until(() => document.querySelector('.inspector [data-by]')?.parentElement.querySelector('img')?.naturalWidth);
const by = await maker(mira);
ok('who wrote a record stands beside it, with their picture', /^you$/i.test(by?.name ?? '') && by.did === dids.mira && by.picture === 'data:image/' && by.drawn, by);
await yuki.go(`${at.yuki}|`, `${at.yuki}|Topic`, `${at.yuki}|${enc('work://hedge')}`);
ok('for somebody else it is the name', await yuki.until((d) => { const b = document.querySelector('.inspector [data-by]'); return b?.dataset.by === d && b.textContent === 'Mira Okafor'; }, dids.mira), await maker(yuki));
await yuki.shot('21-by-in-a-record');
await yuki.page.locator('.inspector [data-by]').click();
await yuki.settle();
const cardOf = (p) => p.page.evaluate(() => { const c = document.querySelector('.who-card'); const title = c?.querySelector('h2')?.textContent ?? ''; return { title, key: /did:/.test(c?.textContent ?? '') }; });
ok('and a press on it shows their profile', (await cardOf(yuki)).title === 'Mira Okafor' && !(await cardOf(yuki)).key && (await yuki.at()) !== `${at.yuki}|${enc(dids.mira)}`, await cardOf(yuki));

// ---- the group, and one of them ----

const group = `${M}|${enc(PEOPLE)}`;
await mira.go(`${M}|`);
await mira.settle();
await mira.shot('22-space-with-people');
/** The parts of the list of a space, as they are drawn. */
const parts = async (p) => { await p.page.locator('.viewswitch [data-way=list]').click(); await p.until(() => document.querySelectorAll('.list-part .list-row').length > 0); await p.settle(500); return p.page.locator('.list-part').evaluateAll((l) => l.map((e) => e.getAttribute('aria-label'))); };
const listed = await parts(mira);
ok('a shared space has a part “People” in its list, with everybody in it', listed.includes('People') && (await mira.page.locator('.list-part[aria-label="People"] .list-row').count()) === 4, listed);
await mira.shot('22-people-in-the-list');
await mira.page.locator('.viewswitch [data-way=map]').click();
await mira.settle();
await mira.go(`${M}|`, group);
ok('everybody in it, me first', (await mira.circles(group)).map((c) => c.name).join() === 'You,Lev,Tomas,Yuki Tanaka', await mira.circles(group).then((l) => l.map((c) => c.name)));
await mira.settle(900);
await mira.shot('23-people');
await mira.go(`${M}|`, group, person_(dids.yuki));
ok('a person has a page, with the whole DID', (await mira.circles(person_(dids.yuki))).some((c) => c.kind === 'DID' && c.name === dids.yuki), await mira.circles(person_(dids.yuki)));
await mira.settle();
await mira.shot('24-a-person');
await mira.page.locator('.rim button', { hasText: 'Copy the DID' }).click();
await mira.page.locator('.over .edit button', { hasText: 'Copy' }).click();
ok('it can be copied', await poll(() => mira.page.evaluate(() => navigator.clipboard.readText()).then((t) => t === dids.yuki)));
await mira.go(`${M}|`);
await mira.page.locator('.side [data-by]', { hasText: 'Tomas' }).first().click();
await mira.settle();
ok('a press on a name in the chat shows their profile', (await cardOf(mira)).title === 'Tomas' && !(await cardOf(mira)).key, await cardOf(mira));

// ---- the same name ----

const literal = (v) => `literal:string:${encodeURIComponent(v)}`;
const rename = async (who, first, last) => {
  const old = (await outside[who].agent.me()).perspective.links.filter((l) => /first_name|last_name/.test(l.data.predicate));
  await outside[who].agent.mutatePublicPerspective({ additions: [['first_name', first], ['last_name', last]].filter(([, v]) => v).map(([k, v]) => ({ source: 'we://profile', predicate: `we://${k}`, target: literal(v) })), removals: old });
};
/** The executor tells only the agent itself of a new profile: the others see it when they come again, or after five minutes. */
const again = async () => { await mira.page.reload(); await mira.until((i) => window.browser?.world.links('home').some((l) => l.child === i), `${M}|`, 20000); await mira.settle(700); };
await rename('tomas', 'Yuki', 'Tanaka');
await again();
await mira.go(`${M}|`, group);
ok('two who give themselves the same name are both shown with their DID', await mira.until(([g, a, b]) => { const n = window.browser.world.links(g).map((l) => window.browser.world.label(l.child).name); return n.includes(`Yuki Tanaka · ${a}`) && n.includes(`Yuki Tanaka · ${b}`); }, [group, short(dids.tomas), short(dids.yuki)], 10000), await mira.circles(group).then((l) => l.map((c) => c.name)));
await mira.settle();
await mira.shot('25-the-same-name');
await mira.go(`${M}|`);
ok('in the chat too', (await lines(mira)).filter((l) => l.did !== dids.mira).every((l) => l.who === `Yuki Tanaka · ${short(l.did)}`), await lines(mira));
await rename('tomas', 'Tomas', '');
await again();
await mira.go(`${M}|`);
ok('and when one has another name again it stands alone', await mira.until((d) => [...document.querySelectorAll('.side [data-by]')].some((b) => b.dataset.by === d && b.innerText.trim() === 'Tomas'), dids.tomas), await lines(mira));

// ---- a link to invite with ----

await mira.page.locator('.bar [data-invite]').click();
await mira.page.waitForTimeout(200);
await mira.shot('26-invite');
const invite = `https://app.coasys.app/#${new URLSearchParams({ to: garden.url })}`;
ok('the link to the app is shown whole', (await mira.page.locator('.bar-ask input').inputValue()) === invite, await mira.page.locator('.bar-ask input').inputValue());
await mira.page.locator('.bar-ask button', { hasText: 'Copy' }).click();
ok('and copied, and nothing is sent for it', (await poll(() => mira.page.evaluate(() => navigator.clipboard.readText()).then((t) => t === invite))) && /Copied.*led into this place/.test(await mira.page.locator('.bar-ask .note').innerText()));
ok('then the box shuts by itself', await poll(async () => !(await mira.page.locator('.bar-ask').count()), 4000));
const own = await outside.mira.perspective.add('Mine alone');
await mira.until((i) => window.browser.world.links('home').some((l) => l.child === i), `${sourceOf(world.mira, own.uuid)}|`);
await mira.go(`${sourceOf(world.mira, own.uuid)}|`);
ok('a space of one’s own has neither people nor an invitation', !(await mira.circles(`${sourceOf(world.mira, own.uuid)}|`)).some((c) => c.name === 'People') && (await mira.page.locator('.rim button, .bar [data-invite]').count()) === 0);
const reader = await person(await wide(), { url: world.mira.url, token: world.mira.read });
await reader.go(`${M}|`);
const seen_ = await reader.until((g) => window.browser.world.map(g)?.things.some((x) => x.name === 'Plant the hedge'), `${M}|`);
const forReader = await parts(reader);
ok('who may only look sees the names, and no list of the people: that session may not ask who is in it', seen_ && forReader.length > 0 && !forReader.includes('People'), [seen_, forReader]);
await reader.page.locator('.viewswitch [data-way=map]').click();
await reader.settle();
await reader.go(`${M}|`, `${M}|Topic`, `${M}|${enc('work://hedge')}`);
ok('and nothing it sends is a write', reader.wire.every((w) => !/mutate|setOnline|send/.test(w.type)), reader.wire.map((w) => w.type));
await reader.page.close();

// ---- a call between two executors ----

/** Every connection the page makes, so that what arrives can be counted where it arrives. */
const calling = async (who) => {
  const context = await wide();
  await context.addInitScript(() => {
    const pcs = (window.pcs = []);
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); pcs.push(this); } };
  });
  return person(context, { ...world[who], shots, name: `${who}-` });
};
/**
 * What came in within two seconds, over all open connections: packets of sound, frames of pictures. Packets say nothing of a
 * picture: for some seconds after one ends the browser sends old ones again and empty ones, to measure the line.
 */
const comes = async (p, ms = 2000) => {
  const now = () => p.page.evaluate(async () => { const sum = { audio: 0, video: 0, width: 0 }; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp') { sum[r.kind] += r.kind === 'video' ? r.framesReceived : r.packetsReceived; if (r.kind === 'video') sum.width = r.frameWidth ?? sum.width; } return sum; });
  const a = await now();
  await p.page.waitForTimeout(ms);
  const b = await now();
  return { audio: b.audio - a.audio, video: b.video - a.video, width: b.width };
};
const tiles = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call figure')].map((f) => ({ text: f.querySelector('figcaption').textContent, did: f.dataset.did, own: 'own' in f.dataset, seen: 'seen' in f.dataset, muted: 'muted' in f.dataset, screen: 'screen' in f.dataset, speaks: 'speaks' in f.dataset, face: f.querySelector('.face').style.backgroundImage.slice(0, 16) })));
const tile = async (p, did) => (await tiles(p)).find((t) => t.did === did && !t.own);
const seesOther = (p, did, ms = 20000) => p.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d && !('own' in x.dataset)); return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }, did, ms);
const press = (p, what) => inCall(p.page, what);
const label = (p) => p.call().then((c) => c.button?.label);
const calls = async () => (await outside.mira.perspective.modelQuery(garden.uuid, 'work://Call', '{}')).instances;
const names = (p) => p.page.locator('.call [data-who]').innerText();

for (const p of Object.values(all)) await p.page.close();
const [one, two] = [await calling('mira'), await calling('yuki')];
await one.go(`${M}|`);
await two.go(`${at.yuki}|`);
ok('a call is offered, by signals', await one.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call' && /signals/.test(calls.why); }), await one.call());
await one.page.locator('.bar [data-call]').click();
ok('somebody on another executor is offered to join', await two.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Join · 1'; }, null, 20000), await two.call());
await two.page.locator('.bar [data-call]').click();
let t0 = Date.now();
ok('the two see each other, over two executors', (await seesOther(one, dids.yuki)) && (await seesOther(two, dids.mira)), [await tiles(one), await tiles(two)]);
console.log(`     after ${Date.now() - t0} ms`);
ok('each tile has the name of who it is', (await tile(one, dids.yuki)).text === 'Yuki Tanaka' && (await tile(two, dids.mira)).text === 'Mira Okafor', [await tiles(one), await tiles(two)]);
const full = await comes(two);
ok('sound and picture arrive', full.audio > 50 && full.video > 5, full);
ok('who is heard is marked as speaking', await two.until((d) => [...document.querySelectorAll('.call figure[data-speaks]')].some((f) => f.dataset.did === d), dids.mira), await tiles(two));
await one.settle();
await one.shot('30-call');
await two.shot('30-call');

await press(one, 'mic');
ok('muted is shown', await one.until(() => document.querySelector('.call [data-mic]').dataset.mic === 'muted'));
await one.page.waitForTimeout(400);
const muted = await comes(two);
ok('and is so: not one packet of sound arrives at the other side, while the picture goes on', muted.audio === 0 && muted.video > 5, muted);
ok('the other side sees that, and nobody speaks there', await two.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d); return 'muted' in f.dataset && !('speaks' in f.dataset); }, dids.mira), await tiles(two));
await two.shot('31-the-other-is-muted');
await press(one, 'mic');
await one.until(() => document.querySelector('.call [data-mic]').dataset.mic === 'on');
await one.page.waitForTimeout(400);
const loud = await comes(two);
ok('not muted any more: it arrives again', loud.audio > 50, loud);
const used = () => one.page.evaluate(() => { const s = document.querySelector('.call [data-choose=useMic]'); return s ? { value: s.value, options: s.options.map((o) => o.value) } : null; });
await one.page.locator('.call [data-do=more]').click();
await one.page.locator('.call [data-do=devices]').click();
await one.page.waitForSelector('.call [data-choose=useMic]');
const before = await used();
const other = before?.options.find((o) => o !== before.value);
await one.page.evaluate((o) => document.querySelector('.call [data-choose=useMic]').dispatchEvent(new CustomEvent('change', { detail: o })), other);
ok('another microphone can be chosen', Boolean(other) && (await poll(async () => (await used()).value === other)), [before, await used()]);
await one.page.locator('.call [data-do=done]').click();
ok('and is what the other side hears', (await comes(two)).audio > 50);

await press(one, 'camera');
ok('camera off is shown', await one.until(() => document.querySelector('.call [data-camera]').dataset.camera === 'off'));
await one.page.waitForTimeout(400);
const dark = await comes(two);
ok('no picture arrives any more, the sound goes on', dark.video === 0 && dark.audio > 50, dark);
ok('the other side sees a face in place of a black picture', await two.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d); return f && !('seen' in f.dataset); }, dids.mira), await tiles(two));
await two.shot('32-camera-off');
await press(one, 'screen');
ok('the screen is shared, and called a screen there', await two.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d); return f && 'seen' in f.dataset && 'screen' in f.dataset && f.querySelector('video').videoWidth > 0; }, dids.mira, 10000), [await tiles(two), await one.page.locator('.call').innerText()]);
await one.shot('33-sharing');
await two.shot('33-sharing');
await press(one, 'screen');
ok('stopped, the camera stays off as it was before', await one.until(() => document.querySelector('.call [data-bar]').dataset.screen === 'off' && document.querySelector('.call [data-camera]').dataset.camera === 'off'));
// The last picture may still be on its way.
await one.page.waitForTimeout(1500);
const ended = await comes(two);
ok('and none arrives', ended.video === 0, ended);
await press(one, 'camera');
ok('the camera is on again', await seesOther(two, dids.mira), await tiles(two));

// ---- a machine that goes off ----

ok('who is there is known by signals, and nothing says otherwise', (await one.page.locator('.call [data-list]').count()) === 0 && /You, Yuki Tanaka/.test(await names(one)), await names(one));
const third = await calling('tomas');
await third.go(`${at.tomas}|`);
console.log(`     Tomas, a user of the executor whose main agent is Mira, is offered: ${await third.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label.startsWith('Join'); }, null, 8000)} ${JSON.stringify(await third.call())}`);
/** The page is gone at once, and says nothing. */
const crash = async (p) => { const c = await p.page.context().newCDPSession(p.page); await Promise.race([c.send('Page.crash').catch(() => {}), new Promise((r) => setTimeout(r, 1000))]); };
await crash(two);
t0 = Date.now();
ok('a page that dies without a word is not in the call any more after a short time', await one.until(() => !/Yuki/.test(document.querySelector('.call [data-who]').innerText), null, 60000), await names(one));
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);
ok('and has no tile', !(await tile(one, dids.yuki)), await tiles(one));
await crash(one);
t0 = Date.now();
ok('when all are gone that way the call is not offered any more', await third.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }, null, 60000), await third.call());

// ---- two that leave at once ----

const [a, b] = [await calling('mira'), await calling('yuki')];
await a.go(`${M}|`);
await b.go(`${at.yuki}|`);
await a.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }, null, 60000);
await a.page.locator('.bar [data-call]').click();
ok('a new call is another one', await poll(async () => (await calls()).length === 2, 10000), await calls());
await b.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label.startsWith('Join'); }, null, 20000);
await b.page.locator('.bar [data-call]').click();
await seesOther(a, dids.yuki);
await Promise.all([a.page.locator('.call [data-leave]').click(), b.page.locator('.call [data-leave]').click()]);
t0 = Date.now();
ok('two that leave at the same moment: the call is ended', await poll(async () => (await calls()).sort((x, y) => (x.started < y.started ? 1 : -1))[0].ended, 40000), await calls());
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);
for (const p of [a, b]) await p.page.close();

// ---- two users of one executor, in the space with signals ----

const [t, l] = [await calling('tomas'), await calling('lev')];
await t.go(`${at.tomas}|`);
await l.go(`${at.lev}|`);
await t.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }, null, 60000);
await t.page.locator('.bar [data-call]').click();
await l.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Join · 1'; }, null, 20000);
await l.page.locator('.bar [data-call]').click();
ok('two users of one executor see each other, by signals', (await seesOther(t, dids.lev)) && (await seesOther(l, dids.tomas)), [await tiles(t), await tiles(l)]);
await press(l, 'mic');
await l.until(() => document.querySelector('.call [data-mic]').dataset.mic === 'muted');
await l.page.waitForTimeout(400);
const between = await comes(t);
ok('muted between them: not one packet of sound', between.audio === 0 && between.video > 5, between);
await crash(l);
t0 = Date.now();
ok('one whose page dies is gone here too, though the executor calls them online for ten minutes', await t.until(() => !/Lev/.test(document.querySelector('.call [data-who]').innerText), null, 60000), await names(t));
console.log(`     after ${Math.round((Date.now() - t0) / 1000)} s`);
await t.page.locator('.call [data-leave]').click();
ok('and who is left ends it by leaving', await poll(async () => (await calls()).sort((x, y) => (x.started < y.started ? 1 : -1))[0].ended, 40000), await calls());
// What AD4M does not tell: a user of an executor is not told that its main agent is online.
const m = await calling('mira');
await m.go(`${M}|`);
await m.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call'; }, null, 60000);
await m.page.locator('.bar [data-call]').click();
await m.until(() => document.querySelector('.call [data-mic]')?.dataset.mic === 'on');
await m.page.waitForTimeout(50000);
const seen = (await (await outside.tomas.perspective.byUUID(garden.tomas)).getNeighbourhoodProxy().onlineAgents()).map((x) => Object.keys(dids).find((n) => dids[n] === x.did));
console.log(`     online, as Tomas is told by the executor: ${seen.join()}`);
console.log(`     the main agent has been in a call for 50 s, and a user of the same executor is offered: ${JSON.stringify(await t.call())}`);
await m.page.locator('.call [data-leave]').click();
for (const p of [t, m]) await p.page.close();

// ---- a space without signals: two agents of one executor, over its relay ----

const S = `${sourceOf(world.mira, shed.uuid)}|`;
const c = await calling('mira');
await c.go(S);
await third.go(`${sourceOf(world.tomas, shed.tomas)}|`);
ok('there a call goes by the relay', await c.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Call' && calls.why === 'by relay'; }), await c.call());
await c.page.locator('.bar [data-call]').click();
await third.until(() => { const { calls, world, plane } = window.browser; return calls.button(world.at(plane.current))?.label === 'Join · 1'; });
await third.page.locator('.bar [data-call]').click();
ok('two people of one executor see each other', (await seesOther(c, dids.tomas)) && (await seesOther(third, dids.mira)), [await tiles(c), await tiles(third)]);
ok('by their names', (await tile(c, dids.tomas)).text === 'Tomas' && (await tile(third, dids.mira)).text === 'Mira Okafor', await tiles(c));
ok('and it says that the list can be wrong', /no signals/.test(await c.page.locator('.call [data-list]').innerText()));
await press(third, 'mic');
await third.until(() => document.querySelector('.call [data-mic]').dataset.mic === 'muted');
await third.page.waitForTimeout(400);
const relayed = await comes(c);
ok('muted over the relay: not one packet of sound arrives', relayed.audio === 0 && relayed.video > 5, relayed);
ok('and it is said', await c.until((d) => [...document.querySelectorAll('.call figure[data-muted]')].some((f) => f.dataset.did === d), dids.tomas), await tiles(c));
await c.settle();
await c.shot('34-over-the-relay');
await Promise.all([c.page.locator('.call [data-leave]').click(), third.page.locator('.call [data-leave]').click()]);
ok('two that leave at the same moment end it there too', await poll(async () => (await outside.mira.perspective.modelQuery(shed.uuid, 'work://Call', '{}')).instances.every((x) => x.ended && !x.present?.length), 20000), (await outside.mira.perspective.modelQuery(shed.uuid, 'work://Call', '{}')).instances);
Object.assign(all, { third, c, a, b, t, m });

ok('no errors in the pages', Object.values(all).every((p) => !p.errors.length), Object.values(all).map((p) => p.errors));
await browser.close();
for (const c of Object.values(outside)) c.close();
end();
