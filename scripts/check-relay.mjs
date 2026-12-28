/**
 * A relay for calls, set up on the page of the node by one of two people: from the sentence in a call that finds no way, over
 * the form and the try, to a call that goes through it. The other one has none. Over `people-world.mjs` with SETTINGS=1.
 *
 *   TURN=<address of a throwaway relay> TURN_NAME=… TURN_PASSWORD=… TURN_SHARED=… AD4M_WORLD=… PORT=4179 node scripts/check-relay.mjs [folder for pictures]
 *
 * TURN_SHARED: the word from which it takes names made for a while. The relay has to give its places at an address that is not 127.0.0.1.
 */
import { spawn } from 'node:child_process';
import { openSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
const dir = process.env.AD4M_WORLD;
const world = JSON.parse(readFileSync(`${dir}/world.json`, 'utf8'));
const { TURN, TURN_NAME, TURN_PASSWORD, TURN_SHARED } = process.env;
const { ok, end } = counter();
const { dids, garden } = world;
const browser = await launch();
/** `closed`: her network lets nothing through directly. */
const open = async (who, closed, token) => {
  const context = await browser.newContext({ viewport: { width: 1500, height: 950 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript((shut) => { window.pcs = []; const R = window.RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor(c = {}, ...a) { super(shut ? { ...c, iceTransportPolicy: 'relay' } : c, ...a); window.pcs.push(this); } }; }, closed);
  return person(context, { ...world[who], ...(token ? { token } : {}), shots: process.argv[2], name: `${who}-`, shut: true });
};
const at = { mira: `${sourceOf(world.mira, garden.uuid)}|`, yuki: `${sourceOf(world.yuki, garden.yuki)}|` };
const offered = (p, what, ms = 40000) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, ms);
const meet = async (m, y) => { await m.go(at.mira); await y.go(at.yuki); await offered(m, 'Call'); await m.page.locator('.bar [data-call]').click(); await offered(y, 'Join'); await y.page.locator('.bar [data-call]').click(); };
const leave = async (...all) => { for (const p of all) await p.page.locator('.call [data-leave]').click(); };
const comes = (p) => p.page.evaluate(async () => { const now = async () => { let [a, v] = [0, 0]; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp') r.kind === 'audio' ? (a += r.packetsReceived) : (v += r.framesReceived); return [a, v]; }; const x = await now(); await new Promise((r) => setTimeout(r, 2500)); const y = await now(); return { sound: y[0] - x[0], picture: y[1] - x[1] }; });

// ---- no way, and the way out of it ----
let mira = await open('mira', true, world.mira.admin);
let yuki = await open('yuki', false);
await meet(mira, yuki);
ok('without a relay the call says that there is no way, and that one is enough', await mira.until(() => /No way to Yuki.*your node has no relay.*A relay at one of you is enough/s.test(document.querySelector('.call').innerText), null, 60000), await mira.page.locator('.call').innerText());
ok('who may set one up is offered it', /Set up a relay/.test(await mira.page.locator('.call').innerText()));
ok('and who may not, is not', !/relay$/m.test(await yuki.page.locator('.call [data-do=relay]').allInnerTexts().then((t) => t.join())), await yuki.page.locator('.call').innerText());
await mira.shot('95-no-way');
await mira.page.locator('.call [data-do=relay]').click();
await mira.settle(900);
const sheet = () => mira.page.locator('.frame.current .sheet main').innerText();
ok('that leads to the page of it', /Relay for calls/i.test(await sheet()) && /Add a relay/.test(await sheet()), await sheet());
await leave(mira, yuki);

// ---- the form ----
const secrets = [TURN_PASSWORD, TURN_SHARED, 'a-wrong-one'];
const field = '.frame.current .sheet .edit :is(input, textarea)';
/** One field after the other, as the form asks them. */
const add = async (address, name, password) => {
  await mira.page.locator('.frame.current .sheet main [data-act="Add a relay"]').first().click();
  await mira.page.waitForSelector(field);
  const kinds = [];
  for (const value of [address, name, password]) {
    const all = mira.page.locator(field);
    const n = (await all.count()) > 1 ? kinds.length : 0;
    kinds.push(await all.nth(n).evaluate((e) => e.type));
    await all.nth(n).fill(value);
    if ((await all.count()) === 1) await mira.page.keyboard.press('Enter'), await mira.page.waitForTimeout(250);
  }
  if (await mira.page.locator(field).count()) await mira.page.keyboard.press('Enter');
  return kinds;
};
const says = (what, ms = 15000) => mira.until((w) => new RegExp(w).test(document.querySelector('.frame.current .sheet main').innerText), what, ms);
const act = async (label, yes) => { await mira.page.locator(`.frame.current .sheet main [data-act="${label}"]`).first().click(); if (yes) await mira.page.locator('.frame.current .sheet .edit button, .edit button').filter({ hasText: yes }).first().click(); };
const kinds = await add(TURN, TURN_NAME, 'a-wrong-one');
ok('address, name and password are asked for, the password as a secret', /^(text|textarea),(text|textarea),password$/.test(kinds.join()), kinds);
ok('it is saved, and says that the node has to start again', await says('When the node starts again'), await sheet());
await mira.shot('96-the-relay');
await act('Try the relay');
ok('a wrong password is said in words', await says('did not take the name or the password'), await sheet());
await add(TURN, TURN_NAME, TURN_PASSWORD);
await says('Saved');
await mira.page.waitForTimeout(500);
await act('Try the relay');
ok('the right one, for the same address: it works', await says('It works: it took the name and the password, and a test went through it'), await sheet());
await mira.shot('97-it-works');
const file = () => JSON.parse(readFileSync(path.join(dir, 'one/settings.json'), 'utf8')).sfu_ice_servers ?? [];
ok('there is one of it, in the settings of the node', file().length === 1 && file()[0].credential === TURN_PASSWORD, file().length);
await act('Remove', 'Remove');
ok('it can be taken away', await poll(async () => file().length === 0, 8000));
await mira.page.waitForTimeout(600);
await add(TURN, '', TURN_SHARED);
ok('with a password alone the node makes the names', await says('makes a name and a password from it for each person'), await sheet());
await act('Try the relay');
ok('and that works too', await says('It works: it took the name and the password'), await sheet());

// ---- the password ----
const inPage = await mira.page.evaluate((words) => { const { engine } = window.browser; const src = window.browser.world.node.split('|')[0]; const all = [document.documentElement.outerHTML, JSON.stringify({ ...localStorage }), JSON.stringify({ ...sessionStorage }), ...['', 'Relay', 'Settings', 'Settings/-'].map((a) => engine.open(src, a) ?? '')]; return words.filter((w) => all.some((t) => t.includes(w))); }, secrets);
ok('no password is on the page, in what it keeps, or in a tree', inPage.length === 0, inPage);
const sent = mira.wire.filter((w) => secrets.some((s) => JSON.stringify(w.params ?? {}).includes(s)));
ok('each went to the node, and with nothing else than the settings', sent.length >= 3 && sent.every((w) => w.type === 'runtime.setConfig'), sent.map((w) => w.type));
const logs = readdirSync(dir, { recursive: true }).map((f) => path.join(dir, String(f))).filter((f) => /\.log/.test(f) && statSync(f).isFile());
ok(`and in none of the ${logs.length} logs`, logs.length > 1 && !logs.some((f) => secrets.some((s) => readFileSync(f, 'utf8').includes(s))));

// ---- the node starts again, and the call goes through ----
const [pid] = world.pids.find(([p]) => { try { return readFileSync(`/proc/${p}/cmdline`, 'utf8').includes(path.join(dir, 'one')); } catch { return false; } });
for (const p of [mira, yuki]) await p.page.close();
process.kill(pid, 'SIGTERM');
await poll(async () => { try { process.kill(pid, 0); return !/^State:\s+[RSD]/m.test(readFileSync(`/proc/${pid}/status`, 'utf8')); } catch { return true; } }, 30000);
const { bin, args, env, log } = world.starts.one;
const out = openSync(`${log}.2`, 'w', 0o600);
const child = spawn(bin, args, { cwd: dir, env, stdio: ['ignore', out, out], detached: true });
child.unref();
world.pids.push([child.pid, readFileSync(`/proc/${child.pid}/stat`, 'utf8').split(') ')[1].split(' ')[19]]);
writeFileSync(`${dir}/world.json`, JSON.stringify(world), { mode: 0o600 });
await poll(async () => readFileSync(`${log}.2`, 'utf8').includes('API server starting on'), 120000);
await fetch(`${world.mira.url}/`).catch(() => {});
await new Promise((r) => setTimeout(r, 1500));
const { Ad4mClient } = await import('./lib.mjs');
await new Ad4mClient(world.mira.url, world.mira.admin).agent.unlock('throwaway', true).catch(() => {});
mira = await open('mira', true);
yuki = await open('yuki', false);
await meet(mira, yuki);
const seen = (p, did) => p.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d && !('own' in x.dataset)); return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }, did, 40000);
ok('she can not be reached directly, he has no relay: with hers both see each other', (await seen(mira, dids.yuki)) && (await seen(yuki, dids.mira)), [await mira.page.locator('.call').innerText(), await mira.page.evaluate(() => window.pcs.map((p) => [p.connectionState, p.getConfiguration().iceServers?.map((s) => s.urls)]))]);
const [a, b] = await Promise.all([comes(mira), comes(yuki)]);
ok('sound and picture, both ways', [a, b].every((x) => x.sound > 50 && x.picture > 5), [a, b]);
const his = await yuki.page.evaluate(() => window.pcs.flatMap((p) => p.getConfiguration().iceServers ?? []).flatMap((s) => s.urls));
ok('he really has none', his.length > 0 && his.every((u) => /^stun:/.test(u)), his);
await mira.shot('98-over-the-relay');
await leave(mira, yuki);
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
await browser.close();
end();
