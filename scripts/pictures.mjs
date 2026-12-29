/**
 * The pictures of the README, from the page as it is served, 1440x900, into `docs/img`. The places and the people are made up. The faces in
 * the call are drawn, and what is “said” is written by this script: no speech model runs for it.
 *
 *   FIVE=1 AD4M_WORLD=… node scripts/people-world.mjs start; AD4M_WORLD=… node scripts/world-readme.mjs spring ground questions own
 *   AD4M_WORLD=… PORT=… node scripts/pictures.mjs [folder] [home map tree dna call talk empty]       a new world each time
 */
import { mkdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import { Ad4mClient, launch, person, poll, sourceOf } from './lib.mjs';
process.env.WAYS = 'one';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const [out = path.resolve(import.meta.dirname, '../docs/img'), ...only] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const wants = (...names) => !only.length || names.some((n) => only.includes(n));
const { spring, ground, dids } = world;
const NAMES = ['mira', 'yuki', 'tomas', 'lev', 'noor'].filter((n) => world[n]);
const enc = (id) => id.replace(/[%|@~#/]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);
const level = (n, place = spring) => `${sourceOf(world[n], place[n])}|`;
const thing = (n, title) => `${level(n)}${enc(spring.states[title])}`;
const browser = await launch();
const errors = [];

/** Somebody with a drawn face in place of a camera. */
async function come(n) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'], locale: 'en-GB' });
  await context.addInitScript((hue) => {
    const real = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
    navigator.mediaDevices.getUserMedia = async (c) => {
      const s = await real(c);
      if (!s.getVideoTracks().length) return s;
      const e = Object.assign(document.createElement('canvas'), { width: 640, height: 360 });
      const g = e.getContext('2d');
      let t = 0;
      const draw = () => {
        t++;
        const back = g.createLinearGradient(0, 0, 640, 360);
        back.addColorStop(0, `hsl(${hue} 35% 40%)`); back.addColorStop(1, `hsl(${hue + 40} 40% 20%)`);
        g.fillStyle = back; g.fillRect(0, 0, 640, 360);
        const x = 320 + Math.sin(t / 9) * 6;
        g.fillStyle = `hsl(${hue + 180} 35% 45%)`; g.beginPath(); g.ellipse(x, 375, 150, 125, 0, 0, 7); g.fill();
        g.fillStyle = 'hsl(26 40% 58%)'; g.beginPath(); g.ellipse(x, 165, 68, 82, 0, 0, 7); g.fill();
        g.fillStyle = `hsl(${(hue * 3) % 60} 30% ${16 + (hue % 30)}%)`; g.beginPath(); g.ellipse(x, 118, 78, 56, 0, Math.PI, 0); g.fill();
        g.fillStyle = '#222'; for (const d of [-26, 26]) { g.beginPath(); g.arc(x + d, 165, 6, 0, 7); g.fill(); }
        g.strokeStyle = '#7a3b2e'; g.lineWidth = 5; g.beginPath(); g.arc(x, 188, 24, 0.3, Math.PI - 0.3); g.stroke();
      };
      draw(); setInterval(draw, 66);
      for (const v of s.getVideoTracks()) s.removeTrack(v), v.stop();
      s.addTrack(e.captureStream(15).getVideoTracks()[0]);
      return s;
    };
  }, NAMES.indexOf(n) * 72 + 130);
  const p = await person(context, { ...world[n], shut: true, strip: true });
  p.errors.push = (...e) => errors.push(...e);
  return p;
}
const take = async (p, name) => {
  await p.page.mouse.move(720, 895);
  await p.page.waitForTimeout(400);
  const file = `${out}/${name}.jpg`;
  await p.page.screenshot({ path: file, type: 'jpeg', quality: 90 });
  console.log(`${file} ${Math.round(statSync(file).size / 1000)} kB`);
};
const all = (p, n) => p.until((x) => window.browser.world.map(window.browser.plane.current)?.things.length >= x, n, 25000);
const look = (p, n, title) => p.page.evaluate((i) => window.browser.map.show(i), thing(n, title));

const mira = await come('mira');
if (wants('home')) {
  await mira.page.waitForTimeout(2500);
  await take(mira, 'home');
}
if (wants('empty')) {
  await mira.go(level('mira', ground));
  await mira.page.waitForSelector('.emptyplace:not([hidden]) .card');
  await mira.settle(900);
  await take(mira, 'empty');
}
if (wants('map', 'tree', 'dna', 'call', 'talk')) {
  await mira.go(level('mira'));
  await all(mira, 21);
  await mira.settle(1500);
}
if (wants('map')) {
  await mira.page.evaluate((i) => window.browser.map.choose(i), thing('mira', 'The soil along the wall is loose'));
  await mira.settle(1500);
  await take(mira, 'map');
  await mira.page.keyboard.press('Escape');
  await mira.settle(600);
}
if (wants('tree')) {
  await mira.page.locator('.map-legend .place button', { hasText: 'Tree' }).click();
  await mira.settle(1800);
  await take(mira, 'tree');
  await mira.page.locator('.map-legend .place button', { hasText: 'Round' }).click();
  await mira.settle(1500);
}
if (wants('dna')) {
  await mira.page.locator('.bar [data-dna]').click();
  await mira.settle(1500);
  await mira.page.evaluate(() => document.activeElement?.blur());
  await take(mira, 'dna');
  await mira.page.keyboard.press('Escape');
  await mira.settle(1200);
}
if (wants('call', 'talk')) {
  const others = await Promise.all(NAMES.slice(1).map(async (n) => { const p = await come(n); await p.go(level(n)); return [n, p]; }));
  const enter = async (p, word) => { await p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), word, 25000); await p.page.locator('.bar [data-call]').click(); };
  await enter(mira, 'Call');
  for (const [, p] of others) await enter(p, 'Join');
  const many = await poll(() => mira.page.evaluate((k) => [...document.querySelectorAll(':is(.call, .call-people) figure')].filter((f) => 'seen' in f.dataset && f.querySelector('video').videoWidth).length === k, NAMES.length), 45000);
  if (!many) console.log('not everybody is seen in the call');
  const at = { yuki: 'The rain barrel has no leak', tomas: 'The hinges are new', lev: 'The mower starts', noor: 'The swing holds two' };
  await Promise.all(others.map(([n, p]) => look(p, n, at[n])));
  await mira.page.evaluate(() => window.browser.plane.look(undefined));
  await mira.settle(2500);
  if (wants('call')) await take(mira, 'call');
  if (wants('talk')) {
    const call = await mira.page.evaluate(() => window.browser.calls.where.id);
    const says = [['mira', 'Shall we go through what is still red?'], ['yuki', 'The barrel. I looked at it on Saturday, the tap at the bottom is broken.'], ['tomas', 'I have a tap like that at home.'], ['yuki', 'Then nobody has to carry cans in July.'], ['noor', 'The children asked for a second swing.'], ['mira', 'I put it on the map, under their corner.'], ['lev', 'The mower starts again, by the way.']];
    let i = 0;
    for (const [n, text] of says) {
      const p = await new Ad4mClient(world[n].url, world[n].admin).perspective.byUUID(spring[n]);
      await p.mutate([{ op: 'create', class: 'we://TextBlock', id: `said://${i++}`, values: { text, source: 'spoken' }, parent: { id: call, relation: 'children', model: 'we://CollectionBlock' } }]);
      await mira.page.waitForTimeout(150);
    }
    await mira.page.locator('.bar [data-talk]').click();
    await mira.page.locator('.ask-tabs [data-tab=transcript]').click();
    await mira.page.evaluate(() => { window.browser.ask.grow('large'); document.activeElement?.blur(); });
    await mira.until((k) => document.querySelectorAll(':is(.west, .ask-body) > .side [data-lines=said] [data-line]').length >= k, says.length, 15000);
    await mira.settle(1800);
    await take(mira, 'talk');
  }
  for (const [, p] of others) await p.page.locator('.call [data-leave]').click();
  await mira.page.locator('.call [data-leave]').click();
}
console.log('errors on the pages:', errors.length, errors.slice(0, 3), 'people:', Object.keys(dids).length);
await browser.close();
process.exit(errors.length ? 1 : 0);
