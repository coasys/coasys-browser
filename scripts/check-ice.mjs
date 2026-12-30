/**
 * One's own servers in the settings of a call: from the sentence that finds no way, over the form and the try, to a call that
 * goes through the relay, with the node of neither knowing of it. Her network lets nothing through directly; at the end his
 * does neither. Over `people-world.mjs`, whose nodes have no relay. Without the relay running it is red.
 *
 *   TURN=turn:127.0.0.1:… TURN_NAME=… TURN_PASSWORD=… AD4M_WORLD=… PORT=4179 node scripts/check-ice.mjs [folder for pictures]
 *
 * The relay has to give its places at an address that is not 127.0.0.1.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import path from 'node:path';
import { choose, counter, launch, person, sourceOf } from './lib.mjs';
const dir = process.env.AD4M_WORLD;
const world = JSON.parse(readFileSync(`${dir}/world.json`, 'utf8'));
const { TURN, TURN_NAME, TURN_PASSWORD } = process.env;
const { ok, end } = counter();
const { dids, garden } = world;
const browser = await launch();
const open = async (who, closed, more = {}) => {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, permissions: ['camera', 'microphone'] });
  await context.addInitScript((shut) => { window.pcs = []; const R = window.RTCPeerConnection; window.RTCPeerConnection = class extends R { constructor(c = {}, ...a) { super(shut ? { ...c, iceTransportPolicy: 'relay' } : c, ...a); window.pcs.push(this); } }; }, closed);
  const p = await person(context, { ...world[who], shots: process.argv[2], name: `${who}-`, shut: true, ...more });
  p.said = [];
  p.page.on('console', (m) => p.said.push(m.text()));
  return p;
};
const at = { mira: `${sourceOf(world.mira, garden.uuid)}|`, yuki: `${sourceOf(world.yuki, garden.yuki)}|` };
const button = (p, what) => p.until((w) => document.querySelector('.bar [data-call]')?.textContent.trim().startsWith(w), what, 40000);
const ice = (p, what) => p.page.locator(`:is(.call, .lobby) [data-ice=${what}]`);
const box = (p) => p.page.locator(':is(.call, .lobby) .ice');
const says = (p, what, ms = 15000) => p.until((w) => new RegExp(w).test(document.querySelector(':is(.call, .lobby) .ice').innerText), what, ms);
const give = async (p, address, name, password) => { await ice(p, 'address').fill(address); await ice(p, 'name').fill(name); await ice(p, 'password').fill(password); await ice(p, 'save').click(); };
const comes = (p) => p.page.evaluate(async () => { const now = async () => { let [a, v] = [0, 0]; for (const pc of window.pcs) if (pc.connectionState !== 'closed') for (const r of (await pc.getStats()).values()) if (r.type === 'inbound-rtp') r.kind === 'audio' ? (a += r.packetsReceived) : (v += r.framesReceived); return [a, v]; }; const x = await now(); await new Promise((r) => setTimeout(r, 2500)); const y = await now(); return { sound: y[0] - x[0], picture: y[1] - x[1] }; });
const flows = (all) => all.every((x) => x.sound > 50 && x.picture > 5);
const seen = (p, did) => p.until((d) => { const f = [...document.querySelectorAll('.call figure')].find((x) => x.dataset.did === d && !('own' in x.dataset)); return Boolean(f && 'seen' in f.dataset && f.querySelector('video').videoWidth); }, did, 25000);
/** Which kinds of places the pair in use goes over, of all lines that are there. */
const over = (p) => p.page.evaluate(async () => { const out = []; for (const pc of window.pcs) if (pc.connectionState === 'connected') { const all = await pc.getStats(); for (const r of all.values()) if (r.type === 'transport' && r.selectedCandidatePairId) { const pair = all.get(r.selectedCandidatePairId); out.push([all.get(pair.localCandidateId).candidateType, all.get(pair.remoteCandidateId).candidateType]); } } return out; });
const urls = (p) => p.page.evaluate(() => window.pcs.find((pc) => pc.connectionState === 'connected').getConfiguration().iceServers.flatMap((s) => s.urls));
const inside = (p) => p.page.evaluate(() => { const c = document.querySelector(':is(.call:not([hidden]), .lobby)').getBoundingClientRect(); return c.left >= 0 && c.right <= innerWidth && c.top >= 0 && c.bottom <= innerHeight && [...document.querySelectorAll(':is(.call, .lobby) .ice :is(input, button, p, summary)')].filter((e) => e.getClientRects().length).every((e) => { const r = e.getBoundingClientRect(); return r.left >= c.left - 1 && r.right <= c.right + 1; }) && document.documentElement.scrollWidth <= innerWidth; });

// ---- no way ----
const mira = await open('mira', true, { strip: true });
let yuki = await open('yuki', false);
await mira.go(at.mira);
await yuki.go(at.yuki);
await button(mira, 'Call');
await mira.page.locator('.bar [data-call]').click();
await button(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
ok('without a relay the call says that there is no way, and where to give one', await mira.until(() => /No way to Yuki.*A relay at one of you is enough: give a TURN server under “STUN and TURN servers”/s.test(document.querySelector('.call').innerText), null, 60000), await mira.page.locator('.call').innerText());
const none = await Promise.all([comes(mira), comes(yuki)]);
ok('and nothing arrives', none.every((x) => !x.sound && !x.picture), none);
ok('in the row under the bar the part is not there before it is asked for', !(await box(mira).isVisible()));
await mira.shot('1-no-way');
await mira.page.locator('.call [data-do=servers]').click();
ok('the button under the sentence leads to the form', (await ice(mira, 'address').isVisible()) && (await ice(mira, 'password').getAttribute('type')) === 'password');
ok('it says where it is kept, and that one is enough', /this device only.*never/s.test(await box(mira).innerText()) && /at one of the two, is enough/.test(await box(mira).innerText()));

// ---- what is wrong is said ----
await give(mira, 'http://turn.example.org', TURN_NAME, TURN_PASSWORD);
ok('a wrong address is refused', await says(mira, 'This is no address of a server'), await box(mira).innerText());
await give(mira, TURN, TURN_NAME, '');
ok('a TURN server without a password too', await says(mira, 'asks for a name and a password'), await box(mira).innerText());
ok('and nothing of it is kept', await mira.page.evaluate(() => localStorage.getItem('own-ice-servers') === null));
await give(mira, TURN, TURN_NAME, 'a-wrong-one');
ok('saved, the call joins again by itself', await says(mira, 'Saved. The call has joined again', 30000), await box(mira).innerText());
await ice(mira, 'try').click();
ok('tried with a wrong password it says so', await says(mira, 'did not take the name or the password'), await box(mira).innerText());
await ice(mira, 'change').click();
ok('the password is not put into the page again', (await ice(mira, 'password').inputValue()) === '');
await give(mira, 'turn:127.0.0.1:9', TURN_NAME, TURN_PASSWORD);
await says(mira, 'Saved. The call has joined again', 30000);
await ice(mira, 'try').click();
ok('one that is not there: it did not answer', await says(mira, 'It did not answer'), await box(mira).innerText());

// ---- the right one ----
await ice(mira, 'change').click();
await ice(mira, 'address').fill(TURN);
await ice(mira, 'save').click();
ok('changed, with the password that was kept', await says(mira, 'Saved. The call has joined again', 30000), await box(mira).innerText());
await ice(mira, 'try').click();
ok('the right one works', await says(mira, 'It works: it took the name and the password, and a test went through it'), await box(mira).innerText());
const met = (await Promise.all([seen(mira, dids.yuki), seen(yuki, dids.mira)])).every(Boolean);
ok('she can not be reached directly, he has given nothing: both see each other', met, [await mira.page.locator('.call').innerText(), await yuki.page.locator('.call').innerText()]);
let come = await Promise.all([comes(mira), comes(yuki)]);
ok('sound and picture arrive, both ways', flows(come), come);
console.log('     arrived in 2.5 s:', JSON.stringify(come));
// Without it the rest says nothing.
if (!met) { await browser.close(); end(); }
const ways = await over(mira);
ok('over the relay', ways.length > 0 && ways.every(([a]) => a === 'relay'), ways);
ok('beside the public STUN, and he has only that', (await urls(mira)).some((u) => /^turn:/.test(u)) && (await urls(mira)).some((u) => /^stun:/.test(u)) && (await urls(yuki)).every((u) => /^stun:/.test(u)), [await urls(mira), await urls(yuki)]);
ok('the sentence is gone', !/No way/.test(await mira.page.locator('.call').innerText()));
await box(mira).scrollIntoViewIfNeeded();
await mira.shot('2-in-the-call');
ok('all of it is inside the window', await inside(mira));
await mira.page.setViewportSize({ width: 390, height: 844 });
await mira.page.waitForTimeout(500);
await ice(mira, 'change').click();
await box(mira).evaluate((e) => e.scrollIntoView({ block: 'start' }));
await mira.shot('3-in-the-call-phone');
ok('on a phone too', await inside(mira));
await ice(mira, 'cancel').click();
await mira.page.setViewportSize({ width: 1440, height: 900 });

// ---- before a call, and both behind such a network ----
await yuki.page.locator('.call [data-leave]').click();
await yuki.page.close();
yuki = await open('yuki', true, { lobby: true });
await yuki.go(at.yuki);
await button(yuki, 'Join');
await yuki.page.locator('.bar [data-call]').click();
ok('before a call the closed line names the servers', (await yuki.page.locator('.lobby .ice summary').innerText()) === 'STUN and TURN servers');
await yuki.page.locator('.lobby .ice summary').click();
await ice(yuki, 'add').click();
await yuki.shot('4-before-a-call');
ok('before a call it is inside its window', await inside(yuki));
await yuki.page.setViewportSize({ width: 390, height: 844 });
await yuki.shot('5-before-a-call-phone');
ok('on a phone too', await inside(yuki));
await yuki.page.setViewportSize({ width: 1440, height: 900 });
await give(yuki, TURN, TURN_NAME, TURN_PASSWORD);
ok('before a call it is saved, and nothing joins', await says(yuki, 'Saved\\.\\s'), await box(yuki).innerText());
await ice(yuki, 'try').click();
ok('and can be tried', await says(yuki, 'It works'), await box(yuki).innerText());
await choose(yuki.page, 'servers');
await yuki.page.locator('.layer[open] .sheet .ice [data-ice=try]').click();
ok('under This app it can be tried too', await yuki.until(() => /It works/.test(document.querySelector('.layer[open] .sheet .ice')?.innerText ?? ''), null, 20000), await yuki.page.locator('.layer[open] .sheet .ice').innerText());
await yuki.page.locator('.layer[open] .layer-x').click();
await yuki.page.locator('.lobby [data-lobby=yes]').click();
await yuki.page.locator('.call [data-do=more]').click();
await yuki.page.locator('.call [data-do=devices]').click();
ok('what was given before the call stands in it too', /STUN and TURN servers · 1 server of your own/.test(await yuki.page.locator('.call .ice summary').textContent()));
ok('both only over a relay, each with their own: both see each other', (await seen(mira, dids.yuki)) && (await seen(yuki, dids.mira)), [await mira.page.locator('.call').innerText(), await yuki.page.locator('.call').innerText()]);
come = await Promise.all([comes(mira), comes(yuki)]);
ok('sound and picture arrive, both ways', flows(come), come);
console.log('     arrived in 2.5 s:', JSON.stringify(come));

// ---- where it is ----
const words = [TURN_PASSWORD, 'a-wrong-one'];
for (const p of [mira, yuki]) {
  const kept = await p.page.evaluate((w) => ({ here: Object.keys(localStorage).filter((k) => w.some((x) => localStorage[k].includes(x))), page: w.some((x) => document.documentElement.outerHTML.includes(x) || JSON.stringify({ ...sessionStorage }).includes(x)) }), words);
  ok('the password is in one key of this device, and not on the page', kept.here.join() === 'own-ice-servers' && !kept.page, kept);
  ok('nothing of the server went to the node', p.wire.length > 10 && !p.wire.some((w) => [...words, TURN.replace(/^turn:/, '')].some((s) => JSON.stringify(w.params ?? {}).includes(s))), p.wire.length);
  ok('and nothing was printed', !p.said.some((t) => words.some((w) => t.includes(w))));
}
const logs = readdirSync(dir, { recursive: true }).map((f) => path.join(dir, String(f))).filter((f) => /\.log/.test(f) && statSync(f).isFile());
ok(`nor is it in one of the ${logs.length} logs of the nodes`, logs.length > 1 && !logs.some((f) => words.some((w) => readFileSync(f, 'utf8').includes(w))));
await ice(mira, 'remove').click();
ok('removed, it is gone from this device', await mira.page.evaluate(() => localStorage.getItem('own-ice-servers') === null));
for (const p of [mira, yuki]) await p.page.locator('.call [data-do=done]').click(), await p.page.locator('.call [data-leave]').click();
ok('no mistakes on the pages', !mira.errors.length && !yuki.errors.length, [mira.errors, yuki.errors]);
await browser.close();
end();
