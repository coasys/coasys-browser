/**
 * Calls in a space with the shapes of the Coasys app, between two executors, over `people-world.mjs` and `world-coasys.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-calls.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, team, shed } = world;
const browser = await launch();
const calling = async (who, more = {}) => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript(() => { const pcs = (window.pcs = []); const Real = window.RTCPeerConnection; window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); pcs.push(this); } }; });
  return person(context, { ...world[who], shots, name: `${who}-`, shut: true, ...more });
};
const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const calls = async () => (await outside.perspective.modelQuery(team.uuid, 'we://CollectionBlock', JSON.stringify({ order: [['timestamp', 'DESC']] }))).instances;
const before = (await calls()).length;
const offered = (p, what, ms = 20000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
const sees = (p, did, ms = 25000) => p.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d && !('own' in x.dataset)); return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }, did, ms);
const comes = (p) => p.page.evaluate(async () => { const now = async () => { let n = 0; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp' && r.kind === 'audio') n += r.packetsReceived; return n; }; const a = await now(); await new Promise((r) => setTimeout(r, 2000)); return (await now()) - a; });

const mira = await calling('mira', { lobby: true });
const yuki = await calling('yuki');
await mira.go(`${at.mira}|`);
await yuki.go(`${at.yuki}|`);
ok('a space of the Coasys app offers a call', await offered(mira, 'Call'), await mira.call());
await mira.page.locator('.bar [data-call]').click();
await mira.page.waitForSelector('.lobby[open]');
ok('before it one sees oneself, and picks the devices', await mira.until(() => document.querySelector('.lobby video').videoWidth > 0 && document.querySelectorAll('.lobby select')[1]?.options.length === 3));
ok('and the closed line names the servers', (await mira.page.locator('.lobby .ice summary').innerText()) === 'STUN and TURN servers');
ok('and that one is heard', await mira.until(() => parseFloat(document.querySelector('.lobby .level i').style.scale) > 0.05));
await mira.page.waitForTimeout(1200);
await mira.shot('50-before-a-call');
await mira.page.locator('.lobby [data-lobby=no]').click();
ok('“Not now” calls nobody', !(await mira.page.evaluate(() => window.browser.calls.where)) && (await calls()).length === before);
await offered(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await mira.page.locator('.lobby [data-flip=camera]').click();
await mira.until(() => !document.querySelector('.lobby .self').hasAttribute('data-on'));
await mira.page.locator('.lobby [data-lobby=yes]').click();
ok('somebody at another node is offered to join', await offered(yuki, 'Join · 1'), await yuki.call());
ok('the camera is off as chosen before', await mira.until(() => document.querySelector('.call [data-camera]')?.dataset.camera === 'off'));
await mira.page.locator('.call [data-do=camera]').click();
await yuki.page.locator('.bar [data-call]').click();
const t0 = Date.now();
ok('both see each other', (await sees(mira, dids.yuki)) && (await sees(yuki, dids.mira)));
console.log(`     after ${Date.now() - t0} ms`);
ok('and hear each other', (await comes(mira)) > 50 && (await comes(yuki)) > 50);
const newest = async () => { const id = await mira.page.evaluate(() => window.browser.calls.where.id); return (await calls()).find((c) => c.id === id); };
const record = await newest();
ok('the call is a record as the Coasys app writes one', record.kind === 'call' && record.mode === 'feed' && (await poll(async () => (await newest()).participants.length === 2, 10000)), record);

for (const [size, button] of [['large', 'larger'], ['middle', 'smaller'], ['small', 'smaller']]) {
  await mira.page.locator(`.call [data-do=${button}]`).click();
  await mira.until((s) => document.querySelector('.call').dataset.size === s, size);
  await mira.page.waitForTimeout(300);
  await mira.shot(`51-call-${size}`);
}
ok('it can be a small row', await mira.page.evaluate(() => { const r = document.querySelector('.call').getBoundingClientRect(); return document.querySelector('.call').dataset.size === 'small' && r.height <= 72; }), await mira.page.evaluate(() => document.querySelector('.call').getBoundingClientRect().height));
ok('under the row nothing of the space is hidden: “Invite” can be pressed', await mira.page.evaluate(() => { const b = [...document.querySelectorAll('.rim button')].find((e) => e.textContent === 'Invite'); if (!b) return false; const r = b.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) === b; }));
await mira.go(`${at.mira}|`, `${at.mira}|Topic`);
ok('it goes on while one moves around', (await comes(mira)) > 50 && (await mira.page.locator('.call').isVisible()));
await mira.go();
ok('also outside of the space', (await comes(yuki)) > 50);

// a line that breaks
await mira.page.evaluate(() => { for (const pc of window.pcs) pc.close(); });
const cut = Date.now();
ok('a broken line is made again by itself', await poll(async () => (await comes(yuki)) > 50 && (await comes(mira)) > 50, 60000));
console.log(`     after ${Math.round((Date.now() - cut) / 1000)} s`);
await yuki.page.context().setOffline(true);
await yuki.page.waitForTimeout(3000);
await yuki.page.context().setOffline(false);
await yuki.page.evaluate(() => window.browser.calls.again());
ok('and by hand', await poll(async () => (await comes(mira)) > 50 && (await comes(yuki)) > 50, 60000));
await yuki.page.locator('.call [data-leave]').click();
await mira.page.locator('.call [data-leave]').click();
await mira.go(`${at.mira}|`);
ok('when all left a new one can begin', await offered(mira, 'Call', 40000), await mira.call());
// Both at the same moment.
await Promise.all([mira, yuki].map((p) => p.page.evaluate(() => localStorage.setItem('call-check', 'no'))));
await offered(yuki, 'Call');
await Promise.all([mira, yuki].map((p) => p.page.locator('.bar [data-call]').click()));
ok('two who press “Call” at the same moment meet in one', (await sees(mira, dids.yuki)) && (await sees(yuki, dids.mira)));
await Promise.all([mira, yuki].map((p) => p.page.locator('.call [data-leave]').click()));
ok('and a call that everybody left is not offered any more, at once', (await offered(mira, 'Call', 1500)) && (await offered(yuki, 'Call', 1500)), [await mira.call(), await yuki.call()]);
// A page loaded again in the middle of a call.
await offered(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
await sees(mira, dids.yuki);
await yuki.page.reload();
await yuki.until(() => window.browser?.world.node.endsWith('/node|'), null, 20000);
await yuki.settle(700);
await yuki.go(`${at.yuki}|`);
ok('who loads the page again is offered the same call', await offered(yuki, 'Join'), await yuki.call());
await yuki.page.locator('.bar [data-call]').click();
ok('and is back in it, once', (await sees(yuki, dids.mira)) && (await sees(mira, dids.yuki)) && (await mira.until(() => document.querySelectorAll('.call figure').length === 2, null, 40000)) && (await comes(mira)) > 50 && (await comes(yuki)) > 50, await mira.page.evaluate(() => [...document.querySelectorAll('.call figure')].map((f) => f.innerText)));
await Promise.all([mira, yuki].map((p) => p.page.locator('.call [data-leave]').click()));
await Promise.all([mira, yuki].map((p) => offered(p, 'Call')));
const count = (await calls()).length;
await mira.page.evaluate(() => localStorage.setItem('call-check', 'no'));
await mira.page.locator('.bar [data-call]').click();
if (await mira.page.locator('.lobby[open]').count()) await mira.page.locator('.lobby [data-lobby=yes]').click();
await offered(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
ok('and the new one holds, as another record', (await sees(mira, dids.yuki)) && (await sees(yuki, dids.mira)) && (await comes(mira)) > 50 && (await calls()).length === count + 1);
for (const p of [mira, yuki]) await p.page.locator('.call [data-leave]').click();
await mira.page.close();

// everybody at one node: by its relay
if (shed) {
const [m, l] = [await calling('mira'), await calling('lev')];
const s = { m: sourceOf(world.mira, shed.uuid), l: sourceOf(world.lev, shed.lev) };
await m.go(`${s.m}|`);
await l.go(`${s.l}|`);
await offered(m, 'Call');
await m.page.locator('.bar [data-call]').click();
await offered(l, 'Join');
await l.page.locator('.bar [data-call]').click();
ok('two at one node: the media goes by its relay', await poll(async () => m.wire.some((w) => w.type === 'sfu.callJoin') && l.wire.some((w) => w.type === 'sfu.callJoin'), 15000), [m.wire.filter((w) => /sfu/.test(w.type)).map((w) => w.type), await m.call()]);
ok('and both see each other', (await sees(m, dids.lev)) && (await sees(l, dids.mira)), await m.call());
ok('and hear each other', (await comes(m)) > 50 && (await comes(l)) > 50);
await m.page.locator('.call [data-leave]').click();
await l.page.locator('.call [data-leave]').click();
ok('no mistakes on these pages', [m, l].every((p) => !p.errors.length), [m, l].map((p) => p.errors));
}
ok('no mistakes on the pages', [mira, yuki].every((p) => !p.errors.length), [mira, yuki].map((p) => p.errors));
await browser.close();
end();
