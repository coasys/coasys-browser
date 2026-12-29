/**
 * The people of a call on the map: with the window away each one's live picture stands at the thing they look at, moves there when
 * they go elsewhere, waits at the edge when that is not in the window, and goes back into the window, all with one and the same
 * picture and without a gap in the sound. With two people and with five, at two nodes. Packets that arrive are counted.
 *
 *   FIVE=1 AD4M_WORLD=… node scripts/people-world.mjs start
 *   AD4M_WORLD=… PORT=4179 node scripts/check-onmap.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, inCall, launch, person, poll, sourceOf } from './lib.mjs';
process.env.WAYS = 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, garden } = world;
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const names = ['mira', 'yuki', 'tomas', 'lev', ...(world.noor ? ['noor'] : [])];
const at = Object.fromEntries(names.map((n) => [n, sourceOf(world[n], n === 'mira' ? garden.uuid : garden[n])]));
const thing = (n, id) => `${at[n]}|${enc(id)}`;

// Things to look at.
const outside = new Ad4mClient(world.mira.url, world.mira.admin);
const bed = (i) => `work://bed-${i}`;
if ((await outside.perspective.modelQuery(garden.uuid, 'work://Topic', '{}')).instances.length < 10)
  await outside.perspective.mutate(garden.uuid, Array.from({ length: 14 }, (_, i) => ({ op: 'create', class: 'Topic', id: bed(i), values: { title: `Bed ${i}: ${['beans and peas', 'old roses', 'the compost', 'lavender', 'a pond'][i % 5]}` } })));

const browser = await launch();
/** One's own picture in one's own colour, and all lines to the others in `pcs`. */
const come = async (n, how = {}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], ...how });
  await context.addInitScript((hue) => {
    window.pcs = [];
    const Real = window.RTCPeerConnection;
    window.RTCPeerConnection = class extends Real { constructor(...a) { super(...a); window.pcs.push(this); } };
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await real(c);
      if (!s.getVideoTracks().length) return s;
      const e = document.createElement('canvas');
      [e.width, e.height] = [320, 180];
      const g = e.getContext('2d');
      let t = 0;
      const draw = () => { t++; g.fillStyle = `hsl(${hue} 30% 32%)`; g.fillRect(0, 0, 320, 180); g.fillStyle = `hsl(${hue} 55% 68%)`; g.beginPath(); g.arc(160 + Math.sin(t / 9) * 5, 80, 36, 0, 7); g.fill(); g.beginPath(); g.ellipse(160, 185, 76, 62, 0, 0, 7); g.fill(); };
      draw(); setInterval(draw, 66);
      for (const v of s.getVideoTracks()) s.removeTrack(v), v.stop();
      s.addTrack(e.captureStream(15).getVideoTracks()[0]);
      return s;
    };
  }, names.indexOf(n) * 72 + 130);
  const p = await person(context, { ...world[n], shots, name: `${n}-`, shut: true, strip: true });
  await p.go(`${at[n]}|`);
  return p;
};
const arrived = (p) => p.page.evaluate(async () => { const n = { audio: 0, video: 0 }; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp') n[r.kind] += r.packetsReceived; return n; });
const comes = async (p, ms = 1000) => { const a = await arrived(p); await p.page.waitForTimeout(ms); const b = await arrived(p); return { audio: b.audio - a.audio, video: b.video - a.video }; };
const enter = async (p, what) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, 25000); await p.page.locator('.bar [data-call]').click(); };
/** Where the picture of somebody is, and where the thing is. */
const stands = (p, did, id) => p.page.evaluate(([d, i]) => {
  const f = [...document.querySelectorAll('.call-people figure')].find((e) => e.dataset.did === d);
  const g = window.browser.map.ground();
  const q = i === undefined ? undefined : g.seat(i);
  if (!f) return { on: false };
  const r = f.querySelector('.pic').getBoundingClientRect();
  return { on: true, at: [...window.browser.callers.people].find(([k]) => k === f.dataset.tile)?.[1].key, near: f.dataset.near, edge: 'edge' in f.dataset, x: r.x + r.width / 2, y: r.y + r.height / 2, w: r.width, h: r.height, box: [r.x, r.y, r.right, r.bottom], thing: q && { x: q.x, y: q.y, box: [q.x - q.w / 2, q.y - q.h / 2, q.x + q.w / 2, q.y + q.h / 2] }, plays: !f.querySelector('video').paused && f.querySelector('video').videoWidth > 0, name: f.querySelector('figcaption').textContent };
}, [did, id]);
const gap = (s) => s.thing ? Math.hypot(Math.max(s.thing.box[0] - s.box[2], s.box[0] - s.thing.box[2], 0), Math.max(s.thing.box[1] - s.box[3], s.box[1] - s.thing.box[3], 0)) : Infinity;
const over = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 1;
const atThing = (p, did, id, ms = 6000) => poll(async () => { const s = await stands(p, did, id); return s.on && s.at === id && !s.edge && gap(s) < 230 && !over(s.box, s.thing.box); }, ms);
/** Somebody looks at a thing: they go there on their map. */
const look = (p, n, id) => p.page.evaluate((i) => { window.browser.map.show(i); }, thing(n, id));
/** The same picture as before: marked, never made again, never stopped. */
const mark = (p) => p.page.evaluate(() => { window.stops = 0; for (const v of document.querySelectorAll(':is(.call, .call-people) :is(video, audio)')) { v.marked = true; for (const e of ['pause', 'emptied', 'abort']) v.addEventListener(e, () => window.stops++); } });
const same = (p, n) => p.page.evaluate((k) => { const all = [...document.querySelectorAll(':is(.call, .call-people) figure video')]; return all.length === k && all.every((v) => v.marked && !v.paused) && [...document.querySelectorAll('.call audio')].every((a) => a.marked && !a.paused) && window.stops === 0; }, n);

/** What of the words, the cards and the browser somebody's picture lies on. A card of which only a rim shows is none. */
const covers = (p) => p.page.evaluate(() => [...document.querySelectorAll('.call-people figure')].flatMap((e) => { const f = e.querySelector('.pic').getBoundingClientRect(); return window.browser.map.ground().solids().filter((s) => s.heavy >= 3.5 && Math.min(s.box[3], window.browser.map.ground().free()[3]) - s.box[1] > 40 | s.box[3] - s.box[1] <= 40 && Math.min(s.box[2], f.right) - Math.max(s.box[0], f.x) > 3 && Math.min(s.box[3], f.bottom) - Math.max(s.box[1], f.y) > 3).map((s) => [e.querySelector('figcaption').textContent, ...s.box.map(Math.round), s.heavy]); }));

// ---- two ----
const [mira, yuki] = await Promise.all([come('mira'), come('yuki')]);
const M = (id) => id;
await enter(mira, 'Call');
await enter(yuki, 'Join');
const both = await Promise.all([[mira, dids.yuki], [yuki, dids.mira]].map(([p, d]) => p.until((x) => { const f = [...document.querySelectorAll(':is(.call, .call-people) figure')].find((e) => e.dataset.did === x); return f && 'seen' in f.dataset && f.querySelector('video').videoWidth > 0; }, d, 25000)));
ok('two are in a call, and see each other', both.every(Boolean));
ok('the row stays, and in it a face of each', (await mira.page.locator('.call[data-size=small] .stand').count()) === 2 && await mira.page.locator('.call [data-leave]').isVisible(), await mira.page.locator('.call').innerHTML().then((t) => t.slice(0, 300)));
await mark(mira);
const box = await mira.page.evaluate(() => { const m = window.browser.map.ground().whole(); return m && [m.x, m.y]; });
const whole = await stands(mira, dids.yuki);
ok('who looks at the whole stands at its middle', whole.on && !whole.edge && whole.plays, [whole, box]);
await mira.shot('1-both-at-the-whole');

await look(yuki, 'yuki', bed(3));
ok('one goes to a thing, and her picture goes to that thing on the other map, beside it', await atThing(mira, dids.yuki, bed(3)), await stands(mira, dids.yuki, bed(3)));
await mira.page.waitForTimeout(700);
const first = await stands(mira, dids.yuki, bed(3));
await mira.shot('2-at-a-thing');
await look(yuki, 'yuki', bed(8));
// On the way: it is neither there nor here, and it is not gone.
const seenOnWay = [];
for (let i = 0; i < 60; i++) { const s = await stands(mira, dids.yuki, bed(8)); seenOnWay.push([Math.round(s.x), Math.round(s.y)]); if (s.on && s.at === bed(8) && gap(s) < 230 && Math.hypot(s.x - first.x, s.y - first.y) > 60 && i > 30) break; await mira.page.waitForTimeout(30); }
ok('to the next one it moves, and does not jump', new Set(seenOnWay.map(String)).size > 6 && await atThing(mira, dids.yuki, bed(8)), seenOnWay);
ok('it covers neither the thing nor any word', await (async () => { await mira.page.waitForTimeout(700); return (await covers(mira)).length; })() === 0, await covers(mira));

// sizes by distance
const sizes = await mira.page.evaluate(async ([d, i]) => {
  const { plane, map } = window.browser;
  const out = [];
  for (const by of [0.5, 1, 2.6]) { map.show(i); await new Promise((r) => setTimeout(r, 700)); plane.zoomBy(by); await new Promise((r) => setTimeout(r, 900)); const f = [...document.querySelectorAll('.call-people figure')].find((e) => e.dataset.did === d); out.push([f?.dataset.near, Math.round(map.ground().seat(i.split('|')[1] ? decodeURIComponent(i.split('|')[1]) : '')?.r ?? 0)]); }
  return out;
}, [dids.yuki, thing('mira', bed(8))]);
ok('nearer it is a window with the name', sizes.at(-1)[0] === 'window' && (await stands(mira, dids.yuki)).name === 'Yuki Tanaka', sizes);
await mira.shot('3-near-a-window');

// not in the window
await look(mira, 'mira', bed(1));
await mira.page.waitForTimeout(700);
await mira.page.evaluate(() => window.browser.plane.zoomBy(2.4));
await look(yuki, 'yuki', bed(13));
const away = await poll(async () => (await stands(mira, dids.yuki, bed(13))).edge, 5000);
await mira.page.waitForTimeout(1300);
const e = await stands(mira, dids.yuki, bed(13));
ok('a thing that is not in the window: she stands at the edge, in its direction', away && e.thing && Math.sign(e.x - 720) === Math.sign(e.thing.x - 720) && e.box[0] >= 0 && e.box[2] <= 1440 && e.box[3] <= 900, e);
ok('and there too nothing is covered', !(await covers(mira)).length, await covers(mira));
await mira.shot('4-at-the-edge');

// flying there, going along
await mira.page.locator(`.call .stand[data-who="${dids.yuki}"]`).click();
ok('a press on her face in the row flies to what she looks at', await atThing(mira, dids.yuki, bed(13), 5000), await stands(mira, dids.yuki, bed(13)));
await mira.page.waitForTimeout(900);
const bad = [];
for (const i of [0, 1, 3, 5, 9, 12, 13]) { await look(mira, 'mira', bed(i)); await mira.page.waitForTimeout(1350); bad.push(...(await covers(mira)).map((c) => [i, ...c])); }
ok('wherever I look, neither she nor I stand on a card, on words or on the browser', !bad.length, bad);
await mira.shot('5-flown-there');

// The colours beside a chosen thing stand where the pictures would. The things here go through no flow, so four dots are put there.
await mira.page.evaluate(() => window.browser.map.strip.add({ key: 'dots', make: () => Object.assign(document.createElement('span'), { style: 'display:block;width:120px;height:30px' }) }));
const chosen = [];
for (const i of [3, 8, 13]) {
  await look(yuki, 'yuki', bed(i));
  await look(mira, 'mira', bed(i));
  await mira.page.waitForTimeout(900);
  await mira.page.evaluate((id) => window.browser.map.choose(id), thing('mira', bed(i)));
  await mira.page.waitForTimeout(1600);
  chosen.push(await mira.page.evaluate(() => {
    const strip = document.querySelector('.map-strip');
    const s = strip && !strip.hidden ? strip.getBoundingClientRect() : undefined;
    // And the pictures are told of it: where they stand is not chosen by luck.
    const told = Boolean(s) && window.browser.map.ground().solids().some((q) => q.heavy >= 6 && Math.abs(q.box[0] - s.x) < 1 && Math.abs(q.box[1] - s.y) < 1);
    return { strip: Boolean(s), told, under: [...document.querySelectorAll('.call-people figure .pic')].map((e) => e.getBoundingClientRect()).filter((r) => s && Math.min(r.right, s.right) - Math.max(r.x, s.x) > 1 && Math.min(r.bottom, s.bottom) - Math.max(r.y, s.y) > 1).length };
  }));
}
ok('the colours beside a chosen thing lie on nobody’s picture', chosen.every((c) => c.strip && c.told && !c.under) && !(await covers(mira)).length, [chosen, await covers(mira)]);
await mira.shot('5-chosen');
await mira.page.keyboard.press('Escape');
await mira.page.locator(`.call .stand[data-who="${dids.yuki}"]`).click();
await mira.page.locator('.saying button', { hasText: 'Go along' }).click();
await look(yuki, 'yuki', bed(5));
const middle = (p, id) => p.page.evaluate((i) => { const q = window.browser.map.ground().seat(i); return q && Math.abs(q.x - innerWidth / 2) < 260 && Math.abs(q.y - innerHeight / 2) < 220; }, id);
ok('going along: where she goes I go', await poll(() => middle(mira, bed(5)), 6000), await stands(mira, dids.yuki, bed(5)));
await mira.shot('6-going-along');
await mira.page.mouse.move(400, 700);
await mira.page.mouse.wheel(0, 30);
ok('until I move myself', await poll(() => mira.page.evaluate(() => !window.browser.others.follows), 2000));
await look(yuki, 'yuki', bed(0));
await mira.page.waitForTimeout(1200);
ok('then I stay', !(await middle(mira, bed(0))) || (await middle(mira, bed(5))));

// at another level than I am
await yuki.go(`${at.yuki}|`, thing('yuki', bed(4)));
await mira.go(`${at.mira}|`);
ok('she goes into a thing: her picture stands at that thing', await atThing(mira, dids.yuki, bed(4)), await stands(mira, dids.yuki, bed(4)));
await yuki.go(`${at.yuki}|`);
await look(yuki, 'yuki', bed(9));
await mira.go(`${at.mira}|`, thing('mira', bed(1)));
ok('I am in a thing, and hers is not in there: she stands at the edge', await poll(async () => { const s = await stands(mira, dids.yuki, bed(9)); return s.on && (s.edge || s.at === bed(9)); }, 6000), [await mira.at(), await stands(mira, dids.yuki, bed(9))]);
await mira.page.waitForTimeout(700);
await mira.shot('6b-at-another-level');
await mira.page.locator(`.call .stand[data-who="${dids.yuki}"]`).click();
ok('and a press on her face leads out of there and to her thing', await atThing(mira, dids.yuki, bed(9), 8000), [await mira.at(), await stands(mira, dids.yuki, bed(9))]);

// the window and back, and the sound all the while
const t0 = await arrived(mira);
const began = Date.now();
let quiet = 0;
let last = t0.audio;
const ear = (async () => { while (Date.now() - began < 5200) { await new Promise((r) => setTimeout(r, 200)); const n = (await arrived(mira)).audio; quiet = Math.max(quiet, n > last ? 0 : quiet + 200); last = n; } })();
for (let i = 0; i < 3; i++) { await mira.page.locator('.call [data-do=smaller]').click(); await mira.page.waitForTimeout(700); if (!i) { ok('one press and all are in the window again', (await mira.page.locator('.call[data-size=middle] figure').count()) === 2 && (await mira.page.locator('.call-people figure').count()) === 0); await mira.shot('7-the-window-again'); } await mira.page.locator('.call [data-do=smaller]').click(); await mira.page.waitForTimeout(700); }
await ear;
const heard = (await arrived(mira)).audio - t0.audio;
ok('small and big and back, three times: the sound comes all the while', heard > 180 && quiet < 400, [heard, quiet]);
ok('each picture and each sound is the same one, and none ever stopped', await same(mira, 2), await mira.page.evaluate(() => [window.stops, document.querySelectorAll('figure video').length]));

// the list, the settings
await mira.page.locator('.bar [data-mode=list]').click();
ok('on the list they are in the row', await poll(async () => (await mira.page.locator('.call[data-size=small] .tiles figure').count()) === 2 && (await mira.page.locator('.call-people figure').count()) === 0, 4000));
await mira.page.waitForTimeout(700);
await mira.shot('8-on-the-list');
await mira.page.locator('.bar [data-mode=data], .bar [data-mode=map]').first().click();
ok('and back on the map', await poll(async () => (await mira.page.locator('.call-people figure').count()) === 2, 5000));

// hidden
await inCall(yuki.page, 'seen');
ok('who does not show where they look stands in the row, and is in the call', await poll(async () => (await mira.page.locator('.call .tiles figure').evaluateAll((l, d) => l.some((f) => f.dataset.did === d), dids.yuki)), 5000));
ok('and her own picture leaves her own map', (await yuki.page.locator('.call-people figure').evaluateAll((l, d) => l.filter((f) => f.dataset.did === d).length, dids.yuki)) === 0);
await inCall(yuki.page, 'seen');
ok('shown again she is back', await poll(async () => (await stands(mira, dids.yuki)).on, 5000));

// ---- five ----
if (world.noor) {
  const more = await Promise.all(['tomas', 'lev', 'noor'].map((n) => come(n, n === 'noor' ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true } : {})));
  const all = { mira, yuki, tomas: more[0], lev: more[1], noor: more[2] };
  for (const p of more) await enter(p, 'Join');
  // A line to somebody at another node who was in a call a moment ago can take half a minute: the client makes it again by itself.
  ok('five are in it, and each has a picture of all', await poll(async () => (await Promise.all(Object.values(all).map((p) => p.page.evaluate(() => [...document.querySelectorAll(':is(.call, .call-people) figure')].filter((f) => 'seen' in f.dataset && f.querySelector('video').videoWidth).length)))).every((n) => n === 5), 45000), await Promise.all(Object.values(all).map((p) => p.page.evaluate(() => [...document.querySelectorAll(':is(.call, .call-people) figure')].map((f) => [f.dataset.did.slice(-4), 'seen' in f.dataset, f.querySelector('video').videoWidth])))));
  const to = { yuki: bed(2), tomas: bed(2), lev: bed(9), noor: bed(6) };
  await Promise.all(Object.entries(to).map(([n, id]) => look(all[n], n, id)));
  await mira.page.evaluate(() => { window.browser.hands?.choosing?.(); return window.browser.plane.look(undefined); });
  const placed = await poll(async () => (await Promise.all(Object.entries(to).map(async ([n, id]) => { const s = await stands(mira, dids[n], id); return s.on && s.at === id && !s.edge && gap(s) < 260; }))).every(Boolean), 8000);
  await mira.page.waitForTimeout(1100);
  const found = await Promise.all(Object.entries(to).map(async ([n, id]) => [n, await stands(mira, dids[n], id)]));
  ok('each of them stands at the thing they look at', placed, found.map(([n, s]) => [n, s.on, s.edge, Math.round(gap(s))]));
  const boxes = found.map(([, s]) => s.box);
  ok('two at one thing stand together, and nobody on anybody', !boxes.some((a, i) => boxes.some((b, j) => j > i && over(a, b))) && Math.hypot(found[0][1].x - found[1][1].x, found[0][1].y - found[1][1].y) < 170, boxes);
  ok('and nothing is covered by the five', !(await covers(mira)).length, await covers(mira));
  await mira.shot('9-five');
  await mira.page.locator('.call [data-do=smaller]').click();
  await mira.page.waitForTimeout(500);
  await mira.shot('9-five-window');
  await mira.page.locator('.call [data-do=larger]').click();
  await mira.page.waitForTimeout(500);
  await mira.shot('9-five-large');
  for (let i = 0; i < 2; i++) await mira.page.locator('.call [data-do=smaller]').first().click(), await mira.page.waitForTimeout(300);
  const flow = await Promise.all(Object.values(all).map((p) => comes(p)));
  ok('sound and pictures of the others arrive at each of the five', flow.every((c) => c.audio > 120 && c.video > 20), flow);
  // a phone
  const { noor } = all;
  const phone = await poll(async () => (await noor.page.locator('.call-people figure').count()) >= 4, 5000);
  const kept = await noor.page.evaluate(() => { const c = document.querySelector('.call').getBoundingClientRect(); return { row: c.height, left: c.x, right: c.right, out: [...document.querySelectorAll('.call-people .pic')].map((e) => e.getBoundingClientRect()).filter((r) => r.x < -1 || r.right > innerWidth + 1 || r.y < c.bottom - 6).length, wide: document.documentElement.scrollWidth }; });
  ok('on a phone: one row, and all of them inside of the window under it', phone && kept.row < 70 && kept.left >= 0 && kept.right <= 390 && kept.out === 0 && kept.wide <= 390, kept);
  await noor.shot('10-phone');
  await noor.page.locator('.call .stand:not([data-own])').first().click();
  await noor.page.waitForTimeout(1500);
  await noor.shot('10-phone-flown');
  ok('no mistakes on the pages of the others', more.every((p) => !p.errors.length), more.map((p) => p.errors));
  for (const p of more) await p.page.locator('.call [data-leave]').click();
}
await yuki.page.locator('.call [data-leave]').click();
ok('who leaves is not on the map any more', await poll(async () => (await mira.page.locator('.call-people figure').count()) <= 1, 8000));
await mira.page.locator('.call [data-leave]').click();
ok('and after the call nobody is', await poll(async () => (await mira.page.locator('.call-people > *').count()) === 0, 3000));
ok('no mistakes on the pages', [mira, yuki].every((p) => !p.errors.length), [mira.errors, yuki.errors]);
await browser.close();
end();
