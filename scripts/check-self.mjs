/**
 * Me, changed by myself: the picture, the name and the line about me, by two people at two nodes, and by a guest with the right to
 * change them and one without. What is written, what stays as it was, what the other one sees, and that nothing of the photo's own
 * words is kept. Over `people-world.mjs`.
 *
 *   PORT=… AD4M_WORLD=… [LONG=1] node scripts/check-self.mjs [folder for pictures]
 *
 * A host keeps the profiles of other hosts for five minutes. LONG=1 waits for that.
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person, poll, sourceOf, toMe } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const browser = await launch();
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
/** What the page asks for at the door, now and before it asked for the right to change oneself. */
const asks = (agent) => [may('agent', agent), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE'])];
const [mira, tomas, yuki] = ['mira', 'tomas', 'yuki'].map((n) => new Ad4mClient(world[n].url, world[n].admin));
async function grant(client, capabilities) {
  const auth = { appName: 'check', appDesc: 'check', appDomain: 'check.localhost', capabilities };
  const requestId = await client.agent.requestCapability(auth);
  return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
}
const [NOW, BEFORE] = [asks(['READ', 'UPDATE']), asks(['READ'])];
const how = (size) => ({ viewport: size === 'phone' ? { width: 390, height: 844 } : { width: 1440, height: 900 }, colorScheme: 'dark', permissions: ['camera', 'clipboard-read', 'clipboard-write'] });
const open = async (n, token, size) => person(await browser.newContext(how(size)), { url: world[n].url, token, one: true, shut: true, strip: true, shots: process.argv[2], name: `${n}-` });
/** Me, from my face at home. */
const toSelf = async (p) => { await p.go(); await toMe(p.page); await p.until(() => document.querySelector('.me-page[open] [data-change=name], .me-page[open] .me-may'), null, 20000); await p.page.waitForTimeout(400); };
const change = async (p, what) => p.page.locator(`.me-page [data-change=${what}]`).click();
const writes = async (p, what, text) => { await change(p, what); await p.page.locator('.me-page .me-field').fill(text); await p.page.keyboard.press('Enter'); return p.until(() => !document.querySelector('.me-page .me-field'), null, 30000); };
const said = async (c) => (await c.agent.me()).perspective?.links ?? [];
const word = async (c, p) => (await said(c)).filter((l) => l.data.predicate === p).map((l) => decodeURIComponent(l.data.target.replace(/^literal:(\/\/)?string:/, '')));

// ---- one with the right: name, line and picture, at one node ----
const extra = { source: 'ad4m://self', predicate: 'test://keeps', target: 'literal:string:me' };
await mira.agent.mutatePublicPerspective({ additions: [extra, { source: world.dids.mira, predicate: 'ad4m://agent_kind', target: 'ad4m://human' }], removals: [] });
/** Writes a name past the page, as it is before and after this check. */
const isCalled = async (first, last) => mira.agent.mutatePublicPerspective({ additions: [['first_name', first], ['last_name', last]].map(([k, v]) => ({ source: 'we://profile', predicate: `we://${k}`, target: `literal:string:${v}` })), removals: (await said(mira)).filter((l) => /(first|last)_name$/.test(l.data.predicate)) });
await isCalled('Mira', 'Okafor');
const before = await said(mira);
const m = await open('mira', await grant(mira, NOW));
await toSelf(m);
const ways = await m.page.locator('.me-page [data-way]').allInnerTexts();
ok('from Me one goes one deeper in the same layer, and nowhere else', ways.map((w) => w.split('\n')[0]).join() === 'Sign-in and recovery,Your profile, field by field' && (await m.at()) === 'home', ways);
await m.shot('1-me');
await change(m, 'name');
ok('a press on “Change” beside the name, and it is written there, with what it was', (await m.page.locator('.me-field').inputValue()) === 'Mira Okafor' && (await m.page.evaluate(() => document.activeElement?.className)) === 'me-field', await m.page.locator('.me-field').inputValue());
await m.shot('2-name');
await m.page.keyboard.press('Escape');
ok('Esc ends the writing and not the page', (await m.page.locator('.me-field').count()) === 0 && (await m.page.evaluate(() => window.browser.me.opened)));
ok('a new name is taken', await writes(m, 'name', 'Mira of the Roof'), await m.page.locator('.me-page').innerText());
ok('and stands there at once', (await m.page.locator('.me-page h1').innerText()) === 'Mira of the Roof');
ok('a last name stays one', (await word(mira, 'we://first_name')).join() === 'Mira' && (await word(mira, 'we://last_name')).join() === 'of the Roof', [await word(mira, 'we://first_name'), await word(mira, 'we://last_name')]);
ok('the line about me too', await writes(m, 'about', 'Mends roofs, grows beans.') && (await word(mira, 'we://bio')).join() === 'Mends roofs, grows beans.', await word(mira, 'we://bio'));
const after = await said(mira);
const same = (l) => after.some((x) => x.timestamp === l.timestamp && x.proof.signature === l.proof.signature && JSON.stringify(x.data) === JSON.stringify(l.data));
const others = before.filter((l) => !/first_name|last_name|bio/.test(l.data.predicate));
ok('only these links are others: the rest stands as it was, with who signed it and when', others.length >= 3 && others.every(same), [others.length, others.filter((l) => !same(l)).map((l) => l.data)]);

// ---- the picture: a photo with a place in it, larger than it may be ----
const photo = await m.page.evaluate(() => {
  const e = document.createElement('canvas'); [e.width, e.height] = [2400, 1600];
  const g = e.getContext('2d'); g.fillStyle = '#c33'; g.fillRect(0, 0, 2400, 1600); g.fillStyle = '#2a8'; g.beginPath(); g.arc(1200, 800, 500, 0, 7); g.fill();
  for (let i = 0; i < 9000; i++) { g.fillStyle = `hsl(${(i * 47) % 360} 60% 50% / .4)`; g.fillRect((i * 7919) % 2400, (i * 104729) % 1600, 22, 22); }
  return e.toDataURL('image/jpeg', 0.95).split(',')[1];
});
// What a camera writes into its photos, right after the first two bytes.
const bare = Buffer.from(photo, 'base64');
const exif = Buffer.from('Exif\0\0GPS 52.5200 N 13.4050 E SECRETCAM', 'latin1');
const marked = Buffer.concat([bare.subarray(0, 2), Buffer.from([0xff, 0xe1, 0, exif.length + 2]), exif, bare.subarray(2)]);
await change(m, 'picture');
await m.shot('3-choose');
await m.page.locator('.me-choose input[type=file]').setInputFiles({ name: 'notes.txt', mimeType: 'text/plain', buffer: Buffer.from('no picture') });
ok('what is no picture is said to be none', await m.until(() => /could not be read as a picture/.test(document.querySelector('.me-note')?.textContent ?? '')));
await m.page.locator('.me-choose input[type=file]').setInputFiles({ name: 'roof.jpg', mimeType: 'image/jpeg', buffer: marked });
await m.page.locator('div.me-cut').waitFor();
const sees = () => m.page.evaluate(() => { const c = document.querySelector('.me-cut canvas'); return c.toDataURL().length + c.toDataURL().slice(3000, 3200); });
const whole = await sees();
await m.page.locator('.me-choose input[type=range]').fill('1.8');
const closer = await sees();
await m.page.locator('div.me-cut').focus();
await m.page.keyboard.press('ArrowRight');
ok('it is made larger and moved under the round window', whole !== closer && closer !== (await sees()));
await m.shot('4-cut');
await m.page.locator('.me-choose button', { hasText: 'Use this picture' }).click();
ok('“Use this picture” takes it', await m.until(() => /^data:image/.test(document.querySelector('.me-face img')?.src ?? ''), null, 40000), await m.page.locator('.me-page').innerText());
const kept = async (c) => { const at = (await word(c, 'we://profile_image'))[0]; if (!at || at.startsWith('data:')) return at; const d = (await c.expression.get(at)).data; const it = typeof d === 'string' ? JSON.parse(d) : d; return it.data_base64; };
const uri = await kept(mira);
const bytes = Buffer.from(uri.split(',')[1], 'base64');
const size = await m.page.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); return [i.naturalWidth, i.naturalHeight]; }, uri);
ok('it is small, square and new: webp or jpeg, at most 512 points and 150 KB', /^data:image\/(webp|jpeg)/.test(uri) && size[0] <= 512 && size[0] === size[1] && bytes.length <= 150_000, [uri.slice(0, 22), size, bytes.length]);
ok('and nothing the camera wrote is in it', marked.includes('SECRETCAM') && !bytes.includes('SECRETCAM') && !bytes.includes('GPS') && !bytes.includes('Exif'));
await m.shot('5-new');
await m.page.keyboard.press('Escape');
ok('Esc closes Me, and one is where one was', (await m.page.evaluate(() => !window.browser.me.opened && window.browser.plane.current)) === 'home');
ok('my face on the line has it', await poll(() => m.page.evaluate(() => /data:image/.test(document.querySelector('.my-me .my-face').style.backgroundImage) && document.querySelector('.my-me .my-words b').textContent === 'Mira of the Roof'), 8000), await m.page.locator('.my-me').innerText());

// ---- the camera, and pasting ----
await toSelf(m);
await change(m, 'picture');
await m.page.locator('.me-choose button', { hasText: 'camera' }).click();
await m.until(() => document.querySelector('video.me-cut')?.videoWidth > 0);
await m.shot('6-camera');
await m.page.locator('.me-choose button', { hasText: 'Take the picture' }).click();
ok('a picture by the camera comes under the same window', await m.until(() => Boolean(document.querySelector('div.me-cut canvas'))));
await m.page.locator('.me-choose button', { hasText: 'Another one' }).click();
await m.page.evaluate(async () => { const e = document.createElement('canvas'); e.width = e.height = 64; const g = e.getContext('2d'); g.fillStyle = 'gold'; g.fillRect(0, 0, 64, 64); await navigator.clipboard.write([new ClipboardItem({ 'image/png': await new Promise((ok) => e.toBlob(ok)) })]); });
await m.page.locator('.me-choose button', { hasText: 'Paste' }).click();
ok('and so does one that is pasted', await m.until(() => Boolean(document.querySelector('div.me-cut canvas'))), await m.page.locator('.me-choose').innerText());
await m.page.locator('.me-choose button', { hasText: 'Another one' }).click();
await m.page.locator('.me-choose button', { hasText: 'Cancel' }).click();
ok('Cancel leaves the picture as it was', (await kept(mira)) === uri && (await m.page.locator('.me-face img').count()) === 1);
await m.page.goBack().catch(() => {});
ok('Back of the browser closes Me and nothing else', await poll(() => m.page.evaluate(() => !window.browser.me.opened && Boolean(window.node))));

// ---- the other one, at another node, in the same perspective ----
const [y, l] = [await open('yuki', world.yuki.token), await open('lev', world.lev.token)];
await l.go(`${sourceOf(world.lev, world.garden.lev)}|`);
await y.go(`${sourceOf(world.yuki, world.garden.yuki)}|`);
await m.go(`${sourceOf(world.mira, world.garden.uuid)}|`);
const known = (p, did) => p.page.evaluate((d) => window.browser.world.known(d), did);
ok('the other one reads the new name', await poll(async () => (await known(l, world.dids.mira))?.name === 'Mira of the Roof' && /^Mira /.test((await known(y, world.dids.mira))?.name ?? ''), 20000), await known(y, world.dids.mira));
await m.page.evaluate(() => window.browser.me.open());
await m.page.waitForTimeout(800);
const t0 = Date.now();
await writes(m, 'name', 'Mira Hill');
ok('and a newer one while both are there, without loading the page again: at the same host at once', await poll(async () => (await known(l, world.dids.mira))?.name === 'Mira Hill', 15000), await known(l, world.dids.mira));
console.log(`     seen at the same host ${((Date.now() - t0) / 1000).toFixed(1)} s after Enter`);
const asked = () => y.wire.filter((w) => w.type === 'agent.byDid').length;
ok('at another host the page asks for it at once, and again while that host still has the old one', await poll(() => asked() > 0, 12000), y.wire.map((w) => w.type).slice(-9));
if (process.env.LONG) ok('and has it when that host has it', await poll(async () => (await known(y, world.dids.mira))?.name === 'Mira Hill', 360000), await known(y, world.dids.mira)), console.log(`     seen at another host ${((Date.now() - t0) / 1000).toFixed(1)} s after Enter`);
await m.page.keyboard.press('Escape');
ok('in the perspective I am in it stands at my face at once', await poll(() => m.page.evaluate((d) => window.browser.world.known(d)?.name, world.dids.mira).then((n) => n === 'Mira Hill'), 5000));

// ---- a guest of a host, with the right and without ----
/** As a guest signs in: by the key of their own device, which here is the one of the second node (`people-world.mjs`). */
const login = async (capabilities) => {
  const c = await mira.agent.sessionChallenge();
  const proof = await yuki.agent.signSessionStatement({ v: 1, purpose: 'login', executor: c.executor, audience: world.mira.url, challenge: c.challenge, client: { kind: 'native' }, issuedAt: Math.floor(Date.now() / 1000) });
  return (await mira.agent.loginWithKey(proof, { appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities })).token;
};
const [can, not] = [await login(NOW), await login(BEFORE)];
const g = await open('tomas', can, 'phone');
await toSelf(g);
ok('a guest with the right writes their own profile', await writes(g, 'about', 'Has the long ladder, and lends it.') && (await word(tomas, 'we://bio')).join() === 'Has the long ladder, and lends it.', await word(tomas, 'we://bio'));
ok('and not the one of the host', (await word(mira, 'we://bio')).join() === 'Mends roofs, grows beans.', await word(mira, 'we://bio'));
await g.shot('1-phone');
const wide = () => g.page.evaluate(() => { const d = document.querySelector('.me-page'); return d.scrollWidth - d.clientWidth; });
ok('on a phone nothing runs off the side', (await wide()) <= 1, await wide());
await g.page.keyboard.press('Escape');
const n = await open('tomas', not, 'phone');
await toSelf(n);
ok('who signed in without it is told, with the way to a new sign-in, and has no field', /This sign-in may not change your picture, your name/.test(await n.page.locator('.me-may').innerText()) && (await n.page.locator('.me-page [data-change]').count()) === 0, await n.page.locator('.me-page').innerText());
await n.shot('2-without');
await n.page.locator('.me-may button').click();
ok('a press leads to the sign-in', await n.until(() => document.querySelector('.ad4m dialog').open && !window.browser.me.opened));

// ---- the host says no ----
await m.page.evaluate(() => { const { world: w } = window.browser; const does = w.does; w.does = (s, a, act, v) => (act === 'edit' && 'name' in v ? Promise.resolve('Your host has no room left') : does(s, a, act, v)); window.browser.me.open(); });
await change(m, 'name');
await m.page.locator('.me-field').fill('Nobody');
await m.page.keyboard.press('Enter');
ok('a refusal is a sentence at the field, and what was written stays in it', await m.until(() => /It was not changed: Your host has no room left\./.test(document.querySelector('.me-write .me-note')?.textContent ?? '')) && (await m.page.locator('.me-field').inputValue()) === 'Nobody', await m.page.locator('.me-page').innerText());
await m.shot('7-refused');
const html = await m.page.content();
ok('no key, token or host word on the page', ![world.mira.admin, world.mira.token].some((s) => html.includes(s)) && !/\b(node|executor)\b/i.test(await m.page.locator('.me-page').innerText()));
await yuki.agent.me();
ok('no mistakes on the pages', ![m, y, l, g, n].some((p) => p.errors.length), [m, y, l, g, n].map((p) => p.errors));
// As it was, for the next check.
await isCalled('Mira', 'Okafor');
await mira.agent.mutatePublicPerspective({ additions: [], removals: (await said(mira)).filter((l) => l.data.predicate === 'test://keeps') });
await browser.close();
end();
