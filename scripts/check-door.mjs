/**
 * The door, end to end but for the page of coasys.id: its address is answered by this script, with a page
 * that speaks Connect's messages and signs with the identity of a throwaway node (`identity-world.mjs`).
 * The executor, its check of the statement, the one-time code and the session are the real ones.
 *
 *   AD4M_TOOLS=… AD4M_SITE=… AD4M_WORLD=/empty/folder PORT=4179 node scripts/check-door.mjs [folder for pictures]
 */
import { base, counter, launch, person, poll, sourceOf, toMe, toSettings } from './lib.mjs';
import { identityWorld } from './identity-world.mjs';
const { ok, end } = counter();
const id = await identityWorld();
/** The question who is asking. */
const SESSION = 'user.currentSession';
const { world } = id;
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const asked = [];
let agrees = true;
await context.exposeBinding('sign', async ({ page }, m, origin) => {
  asked.push({ ...m, origin, at: page.url() });
  if (!agrees) return { type: 'denied', state: m.state, reason: 'You said no' };
  return id.answer(m, origin);
});
/** Nothing leaves this machine: coasys.id is this page. */
let mute = false;
await context.route('https://dev.coasys.id/**', (route) => {
  if (mute) return route.fulfill({ contentType: 'text/html', body: `<h1>This page is not known here</h1><script>opener.postMessage({ type: 'ready' }, '*')</script>` });
  const url = new URL(route.request().url());
  route.fulfill({ contentType: 'text/html', body: `<title>Connect</title><h1>${url.searchParams.get('appId')}</h1><script>
    const back = new URLSearchParams(location.search).get('return');
    if (back) { const q = Object.fromEntries(new URLSearchParams(location.search)); sign({ type: 'connect', app: { appId: q.appId, name: q.name, description: q.description }, capabilities: JSON.parse(q.capabilities), host: q.host, state: q.state, codeChallenge: q.codeChallenge }, new URL(back).origin).then((a) => location.assign(back + '#coasys-connect=' + encodeURIComponent(JSON.stringify(a)))); }
    else { addEventListener('message', async (e) => opener.postMessage(await sign(e.data, e.origin), e.origin)); opener.postMessage({ type: 'ready' }, '*'); }
  </script>` });
});
// Everything has to stay here, the icons too.
const foreign = [];
context.on('request', (r) => { if (!/^(http:\/\/127\.0\.0\.1|https:\/\/dev\.coasys\.id\/connect|data:|blob:)/.test(r.url())) foreign.push(r.url()); });
const cans = (a) => a.capabilities.map((c) => `${c.with.domain}:${c.can.join('+')}`).join(' ');

const p = await person(context, { url: world.url, shots: process.argv[2] });
await p.page.evaluate(() => document.querySelector('.ad4m .open').click());
await p.shot('18-door');
ok('the door asks for no address, no code and no token', (await p.page.locator('.ad4m input').count()) === 0);
agrees = false;
await p.page.locator('.ad4m button[name=read]').click();
ok('who says no there is told here', await p.until(() => document.querySelector('.ad4m output').textContent === 'You said no'), await p.page.locator('.ad4m output').textContent());
// It refuses this page and says so in its own window only.
mute = true;
await p.page.locator('.ad4m button[name=read]').click();
ok('a window that refuses this page: after a while it is said here what may be wrong, with the address', await p.until((o) => { const t = document.querySelector('.ad4m output').textContent; return /does not know this page/.test(t) && t.includes(o); }, base, 25000), await p.page.locator('.ad4m output').textContent());
await p.shot('18-refused');
await p.page.locator('.ad4m button[name=stop]').click();
ok('and one can stop waiting', await p.until(() => /Stopped/.test(document.querySelector('.ad4m output').textContent) && !document.querySelector('.ad4m').hasAttribute('data-busy')), await p.page.locator('.ad4m output').textContent());
mute = false;
agrees = true;
await p.page.locator('.ad4m button[name=read]').click();
const inside = () => p.until(() => window.node?.caller && window.browser.world.node.endsWith('/node|'), null, 15000);
ok('to look only: connected', await inside(), await p.page.locator('.ad4m output').textContent());
ok('it asked for reading and nothing else', cans(asked.at(-1)) === 'agent:READ expression:READ perspective:READ+SUBSCRIBE', asked.at(-1));
const circle = `${sourceOf(world, world.spaces.circle.uuid)}|`;
await p.settle();
await p.go(circle, `${circle}Poll`);
ok('nothing can be written with it', !(await p.circles(`${circle}Poll`)).some((c) => c.tone) && /read-only/.test(await p.act(sourceOf(world, world.spaces.circle.uuid), 'EMIT ( CREATE Poll ( question "x" ) )')));
const token = () => p.page.evaluate(() => window.node?.rpc.token);
const readToken = await token();
await p.go();
// The host has said a Coasys ID and the keys of it: then a press on my face leads to all that is known of me.
await p.page.waitForFunction(() => /Your Coasys ID/.test(document.querySelector('dialog.me-page').textContent), null, { timeout: 8000 }).catch(() => {});
await toMe(p.page);
const mePageSays = await p.page.evaluate(() => { const d = document.querySelector('dialog.me-page'); return { open: d.open, text: d.innerText }; });
ok('my face leads to the page of me, with the Coasys ID, a device and its history', mePageSays.open && /Your Coasys ID\s+(\w{4} ){5}/.test(mePageSays.text) && /This host|A device/.test(mePageSays.text) && /\bHistory\b/.test(mePageSays.text) && !/Your key log/.test(mePageSays.text), mePageSays);
if (process.argv[2]) await p.page.screenshot({ path: `${process.argv[2]}/me.png` });
await p.page.keyboard.press('Escape');
await toSettings(p.page, 'connection');
await p.page.locator('.ad4m button[name=leave]').click();
await p.page.locator('dialog.logout button[name=go]').click();
ok('logging out leaves the test data', await p.until(() => window.browser?.world.links('home').length === 1 && !document.querySelector('.ad4m').hasAttribute('data-busy') && !window.node && sessionStorage.length === 0));
const dead = async (t) => { const ws = new WebSocket(`${world.url.replace('http', 'ws')}/api/v1/ws?token=${t}`); return new Promise((r) => { ws.onclose = ws.onerror = () => r(true); ws.onopen = () => ws.send(JSON.stringify({ id: '1', type: 'perspective.all', params: {} })); ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id === '1') r(Boolean(d.error)); }; setTimeout(() => r(false), 3000); }); };
ok('and ends the session at the executor', await poll(() => dead(readToken)));

await p.page.evaluate(() => document.querySelector('.ad4m dialog').open || document.querySelector('.ad4m .open').click());
ok('who logged out is not offered the host again: the door asks as at first', !(await p.page.locator('.ad4m button[name=again]').isVisible()), await p.page.locator('.ad4m dialog').innerText());
await p.page.locator('.ad4m button[name=write]').click();
ok('to write too: connected', await inside(), await p.page.locator('.ad4m output').textContent());
ok('no name in it that the sign-in page refuses: with a space it takes only that of the AI', asked.every((a) => a.capabilities.every((c) => [c.with.domain, ...c.with.pointers, ...c.can].every((t) => t === 'artificial intelligence' || /^[\w.:/*-]{1,200}$/.test(t)))), asked.at(-1).capabilities);
ok('it asked for writing, and for what sharing a space needs', /perspective:READ\+SUBSCRIBE\+CREATE\+UPDATE\+DELETE neighbourhood:READ\+CREATE\+UPDATE language:READ\+CREATE runtime\.known_link_languages:READ/.test(cans(asked.at(-1))), cans(asked.at(-1)));
ok('the page signed for is this one', asked.at(-1).origin === base && asked.at(-1).app.appId === 'coasys-browser');
await p.settle();
await p.go(circle, `${circle}Poll`);
await p.tap(`${circle}Poll/+create`);
await p.type('Does the door work?');
ok('a record written with that session', await p.until((g) => window.browser.world.links(g).some((l) => window.browser.world.label(l.child).name === 'Does the door work?'), `${circle}Poll`));
ok('the token is in nothing that all tabs share or that outlives this one', (await p.page.evaluate(() => JSON.stringify([{ ...localStorage }, document.cookie]))).includes(await token()) === false);
const old = await token();
const role = await p.page.evaluate(() => window.node.caller.role);
console.log(`     asking as: ${role}`);
const rights = () => p.page.evaluate((s) => window.node.rpc.sent[s], SESSION);
let times = await rights();
await p.page.evaluate(() => window.door.renewNow());
ok('the session is renewed, and the open lines have the new token', (await poll(async () => (await token()) !== old)) && asked.at(-1).type === 'renew');
ok('and what it may do is asked again', await poll(async () => (await rights()) > times));
times = await rights();
await p.page.evaluate(() => window.node.rpc.cut());
await p.page.waitForTimeout(1500);
ok('also when the line is back', (await rights()) > times && (await p.page.evaluate(() => window.node.records.may('x').open)));
await p.tap(`${circle}Poll/+create`);
await p.type('And after a break?');
ok('a line that broke comes back with it', await p.until((g) => window.browser.world.links(g).some((l) => window.browser.world.label(l.child).name === 'And after a break?'), `${circle}Poll`));
await p.page.reload();
ok('after a reload one is still connected (`check-stay.mjs` has the rest)', await inside());
await toSettings(p.page, 'connection');
await p.page.locator('.ad4m button[name=leave]').click();
await p.page.locator('dialog.logout button[name=go]').click();
ok('until one disconnects', await p.until(() => window.browser?.world.links('home').length === 1 && !document.querySelector('.ad4m').hasAttribute('data-busy')));

// ---- no window may open: there and back in this one ----
await p.page.evaluate(() => { window.open = () => null; });
await p.page.evaluate(() => document.querySelector('.ad4m dialog').open || document.querySelector('.ad4m .open').click());
await p.page.locator('.ad4m button[name=write]').click();
ok('without a window it goes there and comes back connected', await inside(), [p.page.url(), await p.page.locator('.ad4m output').textContent().catch(() => '')]);
ok('and the sign-in page was told no host: who logged out chooses it anew', !asked.at(-1).host, asked.at(-1).host);
// ---- a sign-in that may not change who I am, and one that may: back at the same spot ----
await p.page.reload();
await inside();
await toSettings(p.page, 'connection');
await p.page.locator('.ad4m button[name=leave]').click();
await p.page.locator('dialog.logout button[name=go]').click();
await p.until(() => window.browser?.world.links('home').length === 1 && !document.querySelector('.ad4m').hasAttribute('data-busy'));
await p.page.evaluate(() => document.querySelector('.ad4m dialog').open || document.querySelector('.ad4m .open').click());
ok('the door says in one sentence what it asks for beside the perspectives', /Change your name and picture/.test(await p.page.locator('.ad4m dialog').textContent()));
await p.page.locator('.ad4m button[name=read]').click();
await inside();
await p.settle();
await p.go(circle);
await toMe(p.page);
await p.page.locator('[data-my=me]').click();
await p.page.locator('.me-page[open] .me-may button').waitFor({ timeout: 15000 });
const spot = await p.at();
await p.page.locator('.me-may button').click();
ok('“Sign in again to change this” asks for the right to write, at the same host', await poll(() => cans(asked.at(-1)).startsWith('agent:READ+UPDATE') && asked.at(-1).host === world.url, 15000), [cans(asked.at(-1)), asked.at(-1).host]);
ok('and comes back to the same spot, with the field open', await p.until(() => document.querySelector('.me-page')?.open && document.querySelector('.me-page .me-field') && !document.querySelector('.ad4m dialog').open, null, 30000) && await poll(async () => (await p.at()) === spot, 15000), [await p.at(), spot, await p.page.locator('.ad4m output').textContent()]);
if (process.argv[2]) await p.page.screenshot({ path: `${process.argv[2]}/me-again.png` });
await p.page.locator('.me-page .me-field').fill('Mira Door');
await p.page.keyboard.press('Enter');
ok('the name is taken now', await p.until(() => document.querySelector('.me-page h1')?.textContent === 'Mira Door' && !document.querySelector('.me-field'), null, 20000), await p.page.locator('.me-page').innerText());
await p.page.keyboard.press('Escape');
ok('with nothing left in the address', !(await p.page.evaluate(() => location.href)).includes('coasys-connect'));
ok('nothing but this machine was asked, icons aside', foreign.length === 0, foreign);
ok('no errors in the page', p.errors.length === 0, p.errors);
await browser.close();
await id.stop();
end();
