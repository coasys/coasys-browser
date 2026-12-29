/**
 * A picture of a call in full screen, and what is said when the pointer rests on one: on the map and in the window of the call, of
 * a camera and of a shared screen, one's own and another's. Over `people-world.mjs` and `world-coasys.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-full.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { counter, inCall, launch, person, sourceOf } from './lib.mjs';
process.env.WAYS = 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const shots = process.argv[2];
const { ok, end } = counter();
const { dids, team } = world;
const at = { mira: sourceOf(world.mira, team.uuid), yuki: sourceOf(world.yuki, team.yuki) };
const browser = await launch();
/** A camera that shows a ring at its middle and a frame at its edge, and a screen of another shape that does the same. */
const come = async (who, hue) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript((h) => {
    const drawn = (w, t) => {
      const e = Object.assign(document.createElement('canvas'), { width: w, height: t });
      const g = e.getContext('2d');
      const draw = () => { g.fillStyle = `hsl(${h} 30% 32%)`; g.fillRect(0, 0, w, t); g.strokeStyle = '#fff'; g.lineWidth = 8; g.strokeRect(4, 4, w - 8, t - 8); g.beginPath(); g.arc(w / 2, t / 2, t / 4, 0, 7); g.stroke(); };
      draw(); setInterval(draw, 66);
      return e.captureStream(15).getVideoTracks()[0];
    };
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await real(c);
      if (!s.getVideoTracks().length) return s;
      for (const v of s.getVideoTracks()) s.removeTrack(v), v.stop();
      s.addTrack(drawn(320, 180));
      return s;
    };
    navigator.mediaDevices.getDisplayMedia = async () => new MediaStream([drawn(400, 300)]);
  }, hue);
  const p = await person(context, { ...world[who], shots, name: `${who}-`, shut: true, strip: true });
  await p.go(`${at[who]}|`);
  return p;
};
const enter = async (p, what) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, 25000); await p.page.locator('.bar [data-call]').click(); };
const [mira, yuki] = await Promise.all([come('mira', 150), come('yuki', 280)]);
const { page } = mira;
await enter(mira, 'Call');
await enter(yuki, 'Join');
const sees = (p, did, screen = false) => p.until(([d, s]) => { const f = [...document.querySelectorAll(':is(.call, .call-people) figure')].find((e) => e.dataset.did === d); return f && 'seen' in f.dataset && 'screen' in f.dataset === s && f.querySelector('video').videoWidth > 0; }, [did, screen], 25000);
ok('two are in a call, and see each other', (await sees(mira, dids.yuki)) && (await sees(yuki, dids.mira)));

const figure = (did) => page.locator(`:is(.call, .call-people) figure[data-did="${did}"]`);
/** What the browser says when the pointer rests in the middle of somebody's picture. */
const hint = async (did) => figure(did).locator('.pic').evaluate((pic) => { const r = pic.getBoundingClientRect(); return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)?.closest('[title]')?.title ?? ''; });
/** How the picture and the video in it stand in full screen. */
const stands = () => page.evaluate(() => {
  const pic = document.fullscreenElement;
  if (!pic) return { full: false };
  const video = pic.querySelector('video');
  const box = (e) => { const r = e.getBoundingClientRect(); return [r.x, r.y, r.width, r.height].map(Math.round); };
  const s = getComputedStyle(pic);
  const hit = [[2, 2], [innerWidth - 3, 2], [2, innerHeight - 3], [innerWidth - 3, innerHeight - 3], [innerWidth / 2, innerHeight / 2]].every(([x, y]) => pic.contains(document.elementFromPoint(x, y)));
  return { full: true, screen: [0, 0, innerWidth, innerHeight], pic: box(pic), video: box(video), shown: getComputedStyle(video).display !== 'none', fit: getComputedStyle(video).objectFit, round: s.borderRadius, hit, plays: !video.paused && video.videoWidth > 0 };
});
/** The whole screen, centre on centre, and all of the video. */
const whole = (s) => s.full && String(s.pic) === String(s.screen) && String(s.video) === String(s.screen) && s.shown && s.fit === 'contain' && s.round === '0px' && s.hit && s.plays;
const full = async (name, did) => {
  await figure(did).locator('.pic').hover();
  await figure(did).locator('.big').click();
  await page.waitForFunction(() => document.fullscreenElement, null, { timeout: 5000 });
  await page.waitForTimeout(700);
  const s = await stands();
  ok(`${name}: in full screen it covers the screen, centre on centre, and all of it is seen`, whole(s), JSON.stringify(s));
  await mira.shot(name.replace(/\W+/g, '-'));
  return s;
};
const leave = async () => { await page.evaluate(() => document.exitFullscreen()); await page.waitForFunction(() => !document.fullscreenElement); await page.waitForTimeout(400); };
const named = async (where, did, name) => { const h = await hint(did); ok(`${where}: the pointer on a picture says who it is`, h.includes(name) && !/did:key:\S{30}/.test(h), h); };

/** A picture flies out of the row of the call to its place, through the row: what is asked of it is asked once it rests. */
const rests = async (did) => {
  let was = '';
  for (let i = 0; i < 40; i++) {
    const now = await figure(did).locator('.pic').evaluate((e) => { const q = e.getBoundingClientRect(); return [q.x, q.y, q.width, q.height].map(Math.round).join(); });
    if (now === was) return;
    was = now;
    await page.waitForTimeout(250);
  }
};

/** On the map, near enough to be a window: the others have the key for it there, one's own has none. */
const onMap = async (kind, screen) => {
  await page.waitForSelector('.call-people figure', { state: 'attached' });
  for (let i = 0; i < 6 && (await figure(dids.yuki).getAttribute('data-near')) !== 'window'; i++) { await page.evaluate(() => window.browser.plane.zoomBy(1.8)); await page.waitForTimeout(900); }
  await sees(mira, dids.yuki, screen);
  await rests(dids.yuki);
  const under = await page.evaluate(() => { const row = document.querySelector('.call[data-size=small]').getBoundingClientRect(); return [...document.querySelectorAll('.call-people figure > .pic')].map((e) => e.getBoundingClientRect()).filter((q) => q.width && Math.min(q.right, row.right) - Math.max(q.x, row.x) > 1 && Math.min(q.bottom, row.bottom) - Math.max(q.y, row.y) > 1).map((q) => Math.round(row.bottom - q.y)); });
  ok(`map, ${kind}: at rest no picture stands under the row of the call`, !under.length, under);
  await named(`map, ${kind}`, dids.yuki, 'Yuki');
  await full(`map, another’s ${kind}`, dids.yuki);
  if (!screen) {
    // Whoever walks away meanwhile becomes a face or a dot: the screen stays theirs.
    const far = await page.evaluate(() => { const f = document.fullscreenElement.parentElement; const was = f.dataset.near; const out = ['face', 'dot'].map((n) => { f.dataset.near = n; const pic = document.fullscreenElement; return [n, getComputedStyle(pic).borderRadius, getComputedStyle(pic.querySelector('video')).display]; }); f.dataset.near = was; return out; });
    ok('and stays so when they get far on the map meanwhile', far.every(([, r, d]) => r === '0px' && d !== 'none'), JSON.stringify(far));
  }
  await leave();
  const back = await figure(dids.yuki).locator('.pic').evaluate((e) => { const f = e.parentElement.getBoundingClientRect(); const r = e.getBoundingClientRect(); return [r.x + r.width / 2 - f.x, r.y + r.height / 2 - f.y, r.width]; });
  ok(`map, ${kind}: out of full screen it stands where it stood, about its point`, Math.abs(back[0]) < 1.5 && Math.abs(back[1]) < 1.5 && back[2] < 500, String(back));
};
const inWindow = async (kind, did, name, whose) => {
  await named(`window, ${whose} ${kind}`, did, name);
  await full(`window, ${whose} ${kind}`, did);
  await leave();
};
const size = async (s) => { for (let i = 0; i < 3 && (await page.locator('.call').getAttribute('data-size')) !== s; i++) await page.locator(`.call [data-do=${s === 'large' ? 'larger' : 'smaller'}]`).click(), await page.waitForTimeout(500); };

await size('small');
await onMap('camera', false);
await inCall(yuki.page, 'screen');
await onMap('screen', true);
await size('middle');
await inWindow('screen', dids.yuki, 'Yuki', 'another’s');
await inCall(yuki.page, 'screen');
await sees(mira, dids.yuki, false);
await inWindow('camera', dids.yuki, 'Yuki', 'another’s');
await inWindow('camera', dids.mira, 'yourself', 'my own');
await inCall(page, 'screen');
await sees(mira, dids.mira, true);
await inWindow('screen', dids.mira, 'yourself', 'my own');
await size('large');
await inWindow('screen', dids.mira, 'yourself', 'my own large');

// Somebody who has said no name: the short words of their key, and never all of it.
const key = `did:key:z6Mk${'h'.repeat(44)}`;
const hinted = await page.evaluate((d) => { const { tiles } = window.browser.calls; tiles.show([{ id: 'nameless', did: d, name: '' }]); return [...document.querySelectorAll(':is(.call, .call-people) [title]')].map((e) => e.title); }, key);
ok('without a name the pointer says a short form of the key', hinted.some((t) => t.startsWith('did:key:z6Mk') && t.includes('…')) && !hinted.some((t) => t.includes(key)), JSON.stringify(hinted));
for (const p of [mira, yuki]) ok('nothing went wrong on the page', !p.errors?.length, p.errors);
await end(browser);
