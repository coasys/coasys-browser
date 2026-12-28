/**
 * The edges of a call: who goes while one is being set up, what the row and the chat say of one, its name, the keys in it, coming
 * back to it, and beginning one where nothing was yet. Over `people-world.mjs`, `world-coasys.mjs` and `world-talk.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-calllife.mjs [folder for pictures] [gone]
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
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
async function calling(who, more = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] });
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
const logOut = (p) => p.page.evaluate(() => document.querySelector('.ad4m button[name=leave]').click());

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

for (const [name, run] of Object.entries({ gone })) if (!only || only === name) await run();
await browser.close();
end();
