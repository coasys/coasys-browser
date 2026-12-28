/**
 * Which way a call goes when everybody is at one node: through it, directly when nobody gets to it, and over from one to the
 * other by the switch in the call. Over `people-world.mjs`; it makes a space of its own for the three people of the first executor.
 * Sound and picture are counted by the packets that arrive.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-ways.mjs [switch | shut]
 */
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
const { SHACLShape, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const { ok, end } = counter();
const { dids } = world;
const only = process.argv[2];
const of = Object.fromEntries(['mira', 'tomas', 'lev'].map((n) => [n, new Ad4mClient(world[n].url, world[n].admin)]));
const browser = await launch();

/** A space over signals with only people of one node in it. */
async function space() {
  const p = await of.tomas.perspective.add('One node');
  await p.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
  const lang = await of.tomas.languages.applyTemplateAndPublish(world.template, JSON.stringify({ SERVER_URL: world.linkUrl, UID: randomBytes(8).toString('hex'), name: 'One node' }));
  const url = await of.tomas.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  return { tomas: p.uuid, lev: (await of.lev.neighbourhood.joinFromUrl(url)).uuid, mira: (await of.mira.neighbourhood.joinFromUrl(url)).uuid };
}
/** `cut`: the node's address for sound and pictures can not be reached from this page. Only the line to a node sends its picture in several sizes. */
async function come(who, at, cut = false) {
  const context = await browser.newContext({ viewport: { width: 1500, height: 900 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript((shut) => {
    const without = (t) => t.replace(/a=candidate:.*?(\r\n|\\r\\n)/g, '');
    const Real = window.RTCPeerConnection;
    window.pcs = [];
    window.RTCPeerConnection = class extends Real {
      constructor(...a) { super(...a); window.pcs.push(this); }
      addTransceiver(kind, o) { if (shut && o?.sendEncodings?.length > 1) { this.cut = true; this.setConfiguration({ ...this.getConfiguration(), iceTransportPolicy: 'relay' }); } return super.addTransceiver(kind, o); }
      setRemoteDescription(d) { return super.setRemoteDescription(this.cut ? { type: d.type, sdp: without(d.sdp) } : d); }
    };
  }, cut);
  const p = await person(context, { ...world[who], shut: true });
  await p.go(`${sourceOf(world[who], at[who])}|`);
  return p;
}
const enter = async (p, what) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, 20000); await p.page.locator('.bar [data-call]').click(); };
const press = (p, what) => p.page.locator(`.call [data-do=${what}]`).click();
const comes = (p) => p.page.evaluate(async () => { const now = async () => { const n = { audio: 0, video: 0 }; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp') n[r.kind] += r.packetsReceived; return n; }; const a = await now(); await new Promise((r) => setTimeout(r, 1000)); const b = await now(); return { audio: b.audio - a.audio, video: b.video - a.video }; });
const tile = (p, did) => p.page.evaluate((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d && !('own' in x.dataset)); return f && { seen: 'seen' in f.dataset && f.querySelector('video').videoWidth > 0, muted: 'muted' in f.dataset }; }, did);
/** Each sees every other one, and packets of both come in. */
const all = (ps) => poll(async () => (await Promise.all(Object.entries(ps).map(async ([n, p]) => { const c = await comes(p); return c.audio > 25 && c.video > 5 && (await Promise.all(Object.keys(ps).filter((x) => x !== n).map((x) => tile(p, dids[x])))).every((t) => t?.seen); }))).every(Boolean), 25000);
const way = (p) => p.page.evaluate(() => [document.querySelector('.call [data-via]')?.dataset.via, document.querySelector('.call [data-way]')?.innerText]);
const go = async (ps, to) => (await Promise.all(Object.values(ps).map((p) => p.until((w) => document.querySelector('.call [data-via]')?.dataset.via === w, to, 15000)))).every(Boolean);

async function switched() {
  const at = await space();
  const [tomas, lev, mira] = await Promise.all(['tomas', 'lev', 'mira'].map((w) => come(w, at)));
  const two = { tomas, lev };
  const three = { tomas, lev, mira };
  await enter(tomas, 'Call');
  await enter(lev, 'Join');
  ok('two at one node that can be reached: through the node', (await go(two, 'node')) && (await all(two)), await way(tomas));
  await press(lev, 'camera');
  await press(tomas, 'mic');
  await poll(async () => (await tile(tomas, dids.lev))?.seen === false && (await tile(lev, dids.tomas))?.muted, 5000);
  await press(tomas, 'via');
  ok('one switches it off: both go directly', await go(two, 'direct'), [await way(tomas), await way(lev)]);
  ok('with microphone and camera as they were', await poll(async () => { const [x, y] = [await tile(tomas, dids.lev), await tile(lev, dids.tomas)]; const [a, b] = [await comes(tomas), await comes(lev)]; return x && y && !x.seen && y.seen && y.muted && a.audio > 25 && a.video < 3 && b.audio < 3 && b.video > 5; }, 20000), [await tile(tomas, dids.lev), await tile(lev, dids.tomas)]);
  await press(lev, 'camera');
  await press(tomas, 'mic');
  await enter(mira, 'Join');
  ok('who joins goes the same way, also the first agent of the node', (await go(three, 'direct')) && (await all(three)), await way(mira));
  await press(mira, 'via');
  ok('one switches it on: all three through the node', (await go(three, 'node')) && (await all(three)));
  await Promise.all([press(tomas, 'via'), press(lev, 'via')]);
  ok('two switch it off at once', (await go(three, 'direct')) && (await all(three)));
  await Promise.all([press(tomas, 'via'), press(lev, 'via')]);
  ok('and on', (await go(three, 'node')) && (await all(three)));
  ok('no mistakes on these pages', Object.values(three).every((p) => !p.errors.length), Object.values(three).map((p) => p.errors));
}
async function shut() {
  const at = await space();
  const [tomas, lev] = [await come('tomas', at, true), await come('lev', at)];
  const two = { tomas, lev };
  await enter(tomas, 'Call');
  await enter(lev, 'Join');
  ok('one gets nothing through the node: both go directly by themselves', (await go(two, 'direct')) && (await all(two)), [await way(tomas), await way(lev)]);
  ok('and it is said why', /came through this node/.test((await way(tomas))[1]), await way(tomas));
  await press(tomas, 'via');
  await tomas.page.waitForTimeout(300);
  ok('switched on there it says that it stays direct', /stays direct/.test((await way(tomas))[1]) && (await all(two)), await way(tomas));
  ok('no mistakes on these pages either', [tomas, lev].every((p) => !p.errors.length), [tomas, lev].map((p) => p.errors));
}
await Promise.all([only !== 'shut' && switched(), only !== 'switch' && shut()]);
await browser.close();
end();
