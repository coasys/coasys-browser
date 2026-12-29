/**
 * Who made a place renames it from its page, and the other person sees it. Who joined has no field.
 * Two hosts and a link server, all thrown away, on 127.0.0.1 only. The page is the one `scripts/serve.sh` is serving (`PORT`).
 *
 *   AD4M_TOOLS  folder of the built `ad4m-executor`
 *   AD4M_LINKS  the built link server, `…/link-server/dist/index.js`
 *   LINK_BUNDLE the built server link language, `…/server-link-language/build/bundle.js`
 *   AD4M_WORLD  a folder outside the repo
 *   AD4M_PORT   the first of five ports, 14570 when it is not given
 *
 *   PORT=… AD4M_TOOLS=… AD4M_LINKS=… LINK_BUNDLE=… AD4M_WORLD=… node scripts/check-rename.mjs [folder for pictures]
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes, randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Ad4mClient, counter, launch, person, poll, sourceOf } from './lib.mjs';
import { shape, TALK } from './shapes.mjs';

const { Literal, Perspective } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const { AD4M_TOOLS: tools, AD4M_LINKS: LINKS, LINK_BUNDLE: BUNDLE, AD4M_WORLD: worlds } = process.env;
if (!tools || !LINKS || !BUNDLE || !worlds) throw new Error('AD4M_TOOLS, AD4M_LINKS, LINK_BUNDLE and AD4M_WORLD are needed, see the head of this file');
const BIN = `${tools}/ad4m-executor`;
// Five ports: two for each host, one for the link server.
const A_PORT = Number(process.env.AD4M_PORT ?? 14570);
const B_PORT = A_PORT + 2;
const LINK_PORT = A_PORT + 4;
const dir = `${worlds}/run-${process.pid}`;
const shots = process.argv[2];
const { ok, end } = counter();
const quiet = (v) => String(v ?? '').replace(/token=[^\s&"']+/gi, 'token=…').replace(/eyJ[A-Za-z0-9._-]{20,}/g, '…').slice(0, 500);

if (!existsSync(BIN) || !existsSync(LINKS) || !existsSync(BUNDLE)) throw new Error('the throwaway host or the link server is not where this check expects it');
for (const port of [A_PORT, A_PORT + 1, B_PORT, B_PORT + 1, LINK_PORT]) {
  const tcp = execFileSync('ss', ['-H', '-ltn', `sport = :${port}`], { encoding: 'utf8' });
  const udp = execFileSync('ss', ['-H', '-lun', `sport = :${port}`], { encoding: 'utf8' });
  if (tcp.trim() || udp.trim()) throw new Error(`port ${port} is in use`);
}

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58 = (bytes) => { let n = BigInt(`0x${bytes.toString('hex')}`); let out = ''; for (; n; n /= 58n) out = BASE58[Number(n % 58n)] + out; return out; };
const bundled = (text) => `Qmz${base58(Buffer.concat([Buffer.from([1, 0, 0x12, 0x20]), createHash('sha256').update(text, 'utf8').digest()]))}`;
function share(data) {
  const seed = JSON.parse(readFileSync(path.join(data, 'mainnet_seed.seed'), 'utf8'));
  for (const [address, what] of [[bundled(seed.languageLanguageBundle), 'languages'], [seed.neighbourhoodLanguage, 'neighbourhoods'], [seed.agentLanguage, 'profiles']]) {
    const shared = path.join(dir, 'shared', what);
    mkdirSync(shared, { recursive: true });
    const at = path.join(data, 'ad4m', 'languages', address);
    mkdirSync(at, { recursive: true });
    writeFileSync(path.join(at, 'settings.json'), JSON.stringify({ storagePath: shared }));
  }
}
const taken = (port) => { const out = execFileSync('ss', ['-H', '-ltn', `sport = :${port}`], { encoding: 'utf8' }); return out.trim().length > 0; };
function stopOurs() {
  for (const pid of readdirSync('/proc')) {
    if (!/^\d+$/.test(pid)) continue;
    let cmd = '';
    try { cmd = readFileSync(`/proc/${pid}/cmdline`, 'utf8'); } catch { continue; }
    if (cmd.includes(dir)) { try { process.kill(Number(pid), 'SIGTERM'); } catch { /* already gone */ } }
  }
}

const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const WRITE = [may('agent', ['READ', 'UPDATE']), may('expression', ['READ', 'CREATE']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('language', ['READ', 'CREATE']), may('runtime.known_link_languages', ['READ']), may('runtime.hosting', ['READ']), may('artificial intelligence', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'])];
const READ = [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])];
const app = (capabilities) => ({ appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities });
async function grant(client, capabilities) {
  const auth = app(capabilities);
  const requestId = await client.agent.requestCapability(auth);
  return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
}

mkdirSync(dir, { recursive: true });
const clients = [];
let browser;
const logOf = (name) => openSync(path.join(dir, `${name}.log`), 'w', 0o600);
async function executor(name, port) {
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const env = { ...process.env, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: randomBytes(24).toString('hex') };
  for (const k of ['PORT', 'AD4M_PORT', 'AD4M_WORLD', 'AD4M_TOOLS', 'AD4M_LINKS']) delete env[k];
  execFileSync(BIN, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  share(data);
  const child = spawn(BIN, ['run', '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(port + 1)], { cwd: dir, env, stdio: ['ignore', logOf(name), logOf(name)], detached: true });
  child.unref();
  const started = await poll(() => child.exitCode !== null || readFileSync(path.join(dir, `${name}.log`), 'utf8').includes('API server starting on'), 180_000);
  if (!started || child.exitCode !== null) throw new Error(`${name} did not start`);
  const client = new Ad4mClient(`http://127.0.0.1:${port}`, env.AD4M_ADMIN_CREDENTIAL);
  clients.push(client);
  await client.agent.generate('throwaway');
  return { url: `http://127.0.0.1:${port}`, client };
}

try {
  const linkLog = logOf('links');
  const link = spawn(process.execPath, [LINKS, '--port', String(LINK_PORT), '--data', path.join(dir, 'links')], { cwd: dir, env: { ...process.env, AUTO_ADMIT: 'true' }, stdio: ['ignore', linkLog, linkLog], detached: true });
  link.unref();
  const linkUrl = `http://127.0.0.1:${LINK_PORT}`;
  if (!(await poll(() => fetch(`${linkUrl}/health`).then((r) => r.ok, () => false), 20_000))) throw new Error('the link server did not start');
  const [a, b] = [await executor('a', A_PORT), await executor('b', B_PORT)];
  const [aDid, bDid] = [(await a.client.agent.me()).did, (await b.client.agent.me()).did];
  await a.client.runtime.addTrustedAgents([bDid]);
  await b.client.runtime.addTrustedAgents([aDid]);
  const published = await a.client.languages.publish(BUNDLE, { name: 'server-link-language', description: '', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
  const message = shape('Message', { text: 'text!', on: '>!' }, [TALK]);
  const say = (id, predicate, word) => ({ source: id, predicate, target: Literal.from(word).toUrl() });
  const make = async (name, shared) => {
    const p = await a.client.perspective.add(name);
    await p.registerShapes([message]);
    if (!shared) return { uuid: p.uuid, url: '' };
    const lang = await a.client.languages.applyTemplateAndPublish(published.address, JSON.stringify({ SERVER_URL: linkUrl, UID: randomBytes(8).toString('hex'), name }));
    const url = await a.client.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
    const id = `ad4m://obj/${randomUUID()}`;
    await a.client.perspective.addLinks(p.uuid, [{ source: id, predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' }, say(id, 'we://name', name), say(id, 'we://uuid', p.uuid), say(id, 'we://url', url.replace('neighbourhood://', ''))]);
    return { uuid: p.uuid, url };
  };

  const write = await grant(a.client, WRITE);
  const read = await grant(a.client, READ);
  const bWrite = await grant(b.client, WRITE);
  browser = await launch();
  const wide = { viewport: { width: 1440, height: 900 } };
  const open = async (who, token, view = wide) => person(await browser.newContext(view), { url: who.url, token, shots, name: '', shut: false });
  const ada = await open(a, write);
  const names = (p, source) => p.page.evaluate((s) => {
    const id = `${s}|`;
    return { label: window.browser.world.label(id).name, seen: window.browser.world.seen(id).name, bar: document.querySelector('.bar')?.innerText ?? '' };
  }, source);
  const dna = async (p, source) => {
    await p.go(`${source}|`);
    await p.page.evaluate((s) => window.browser.flip.open(s, { word: '' }), source);
    await p.page.locator('.flipside .dna-lead h1').waitFor({ timeout: 20000 });
    await p.settle(300);
  };
  const field = (p) => p.page.locator('.dna-rename input');
  const titled = async (p) => (await p.page.locator('.dna-lead h1').innerText()).replace(/\s+/g, ' ').trim();

  const shed = await make('Shed', false);
  const shedAt = sourceOf(a, shed.uuid);
  await ada.until((s) => window.browser.world.has(`${s}|`), shedAt, 20000);
  await dna(ada, shedAt);
  ok('who may write gets one field', await field(ada).waitFor({ timeout: 20000 }).then(() => true, () => false), await ada.page.locator('.dna-lead').innerText());
  await field(ada).fill('');
  await field(ada).press('Enter');
  const empty = await ada.until(() => document.querySelector('.dna-rename output')?.textContent === 'A place needs a name.', null, 4000);
  ok('an empty name is refused, and the name stays', empty && (await titled(ada)) === 'Shed', await ada.page.locator('.dna-rename output').innerText());
  await field(ada).fill('x'.repeat(61));
  await field(ada).press('Enter');
  const long = await ada.until(() => document.querySelector('.dna-rename output')?.textContent === 'A name is at most 60 characters.', null, 4000);
  ok('a name past 60 characters is refused', long && (await titled(ada)) === 'Shed');
  await field(ada).fill('  <b>Lantern</b>  ');
  await field(ada).press('Enter');
  await ada.until(() => document.querySelector('.dna-lead h1')?.textContent?.includes('<b>Lantern</b>'), null, 10000);
  const marked = await ada.page.evaluate(() => ({ text: document.querySelector('.dna-lead h1')?.textContent ?? '', tag: Boolean(document.querySelector('.dna-lead h1 b, .dna-lead h1 i')) }));
  ok('a name with marks is text, and shows at once', marked.text.includes('<b>Lantern</b>') && !marked.tag, marked);
  await field(ada).fill('Nope');
  await field(ada).press('Escape');
  ok('Esc puts the name back', (await field(ada).inputValue()) === '<b>Lantern</b>' && (await ada.page.locator('.dna-rename output').innerText()) === '');
  await field(ada).fill('Tool shed');
  await field(ada).press('Enter');
  await ada.until((s) => window.browser.world.label(`${s}|`).name === 'Tool shed', shedAt, 10000);
  const mine = await names(ada, shedAt);
  ok('a private place has the new name in the bar', mine.label === 'Tool shed' && mine.seen === 'Tool shed' && mine.bar.includes('Tool shed'), mine);
  const line = await ada.until(() => /Write to Tool shed/.test(document.querySelector('.askline textarea')?.placeholder ?? '') || [...document.querySelectorAll('.askline button')].some((b) => /Write to Tool shed/.test(b.title)), null, 8000);
  ok('the line says Write to the new name', line);
  await ada.page.evaluate(() => window.browser.mode('list'));
  const shedList = await ada.until((n) => document.querySelector('.frame.current .listing')?.getAttribute('aria-label') === `${n}, as a list`, 'Tool shed', 12000);
  ok('the list says the new name', shedList, shedList ? '' : await ada.page.evaluate(() => document.querySelector('.frame.current .listing')?.getAttribute('aria-label') ?? 'no list'));
  await ada.go();
  ok('home says the new name', await ada.until(() => [...document.querySelectorAll('.onland b')].some((el) => el.textContent === 'Tool shed'), null, 8000));
  const records = await a.client.perspective.queryLinks(shed.uuid, { predicate: 'http://www.w3.org/1999/02/22-rdf-syntax-ns#type', target: 'we://Space' });
  ok('a private place has no space record', records.length === 0, records.length);

  const looker = await person(await browser.newContext(wide), { url: a.url, token: read, name: 'look-' });
  await looker.until((s) => window.browser.world.has(`${s}|`), shedAt, 20000);
  await dna(looker, shedAt);
  await looker.until(() => (document.querySelector('.dna-lead')?.innerText ?? '').includes('You can look at this place'), null, 20000);
  const looked = await looker.page.evaluate(() => ({ field: document.querySelectorAll('.dna-rename input').length, text: document.querySelector('.dna-lead')?.innerText ?? '' }));
  ok('who may only look gets a sentence and no field', looked.field === 0 && looked.text.includes('You can look at this place. You can not change its name.'), quiet(looked.text));
  await looker.page.context().close();

  const garden = await make('Garden', true);
  const gardenAt = sourceOf(a, garden.uuid);
  const joined = await b.client.neighbourhood.joinFromUrl(garden.url);
  const there = sourceOf(b, joined.uuid);
  const yuki = await open(b, bWrite);
  ok('who joins finds the name', await yuki.until((s) => window.browser.world.has(`${s}|`) && window.browser.world.label(`${s}|`).name === 'Garden', there, 40000));
  await dna(yuki, there);
  await yuki.until(() => (document.querySelector('.dna-lead')?.innerText ?? '').includes('Only who made this place'), null, 20000);
  const theirs = await yuki.page.evaluate(() => ({ field: document.querySelectorAll('.dna-rename input').length, text: document.querySelector('.dna-lead')?.innerText ?? '' }));
  ok('who joined has no field, and one sentence', theirs.field === 0 && theirs.text.includes('Only who made this place can rename it.') && !theirs.text.includes('You can look at this place'), quiet(theirs.text));
  if (shots) {
    mkdirSync(shots, { recursive: true });
    await yuki.page.screenshot({ path: path.join(shots, 'joiner-dark-1440.png') });
    await yuki.page.evaluate(() => window.browser.look.choose('glow-light'));
    await yuki.settle(300);
    await yuki.page.screenshot({ path: path.join(shots, 'joiner-light-1440.png') });
  }
  await yuki.go(`${there}|`);
  await ada.until((s) => window.browser.world.has(`${s}|`), gardenAt, 20000);
  await dna(ada, gardenAt);
  await field(ada).fill('  Lantern commons  ');
  const began = Date.now();
  await field(ada).press('Enter');
  const adaSaw = await ada.until((s) => window.browser.world.label(`${s}|`).name === 'Lantern commons', gardenAt, 10000);
  const adaNow = await names(ada, gardenAt);
  ok('who renamed it sees the name at once', adaSaw && adaNow.label === 'Lantern commons' && adaNow.bar.includes('Lantern commons'), adaNow);
  const yukiSaw = await yuki.until((s) => window.browser.world.label(`${s}|`).name === 'Lantern commons', there, 15000);
  ok(`who joined sees it without a reload (${Date.now() - began} ms)`, yukiSaw && (await names(yuki, there)).bar.includes('Lantern commons'), await names(yuki, there));
  await yuki.page.evaluate(() => window.browser.mode('list'));
  const yukiList = await yuki.until((n) => document.querySelector('.frame.current .listing')?.getAttribute('aria-label') === `${n}, as a list`, 'Lantern commons', 12000);
  ok('and in their list', yukiList, yukiList ? '' : await yuki.page.evaluate(() => document.querySelector('.frame.current .listing')?.getAttribute('aria-label') ?? 'no list'));
  await yuki.go();
  ok('and at their home', await yuki.until(() => [...document.querySelectorAll('.onland b')].some((el) => el.textContent === 'Lantern commons'), null, 8000));
  const said = (await a.client.perspective.queryLinks(garden.uuid, { predicate: 'we://name' })).map((l) => String(Literal.fromUrl(l.data.target).get()));
  ok('the record holds the new name, and no older one', said.length === 1 && said[0] === 'Lantern commons', said);

  if (shots) {
    mkdirSync(shots, { recursive: true });
    await dna(ada, gardenAt);
    await ada.settle(400);
    const shoot = async (file) => ada.page.screenshot({ path: path.join(shots, file) });
    await shoot('dark-1440.png');
    await ada.page.evaluate(() => window.browser.look.choose('glow-light'));
    await ada.settle(300);
    await shoot('light-1440.png');
    await ada.page.setViewportSize({ width: 390, height: 844 });
    await ada.settle(400);
    await shoot('light-390.png');
    await ada.page.evaluate(() => window.browser.look.choose('glow-dark'));
    await ada.settle(300);
    await shoot('dark-390.png');
  }
  ok('no errors in either page', !ada.errors.length && !yuki.errors.length, [ada.errors.map(quiet), yuki.errors.map(quiet)]);
} catch (e) {
  ok('the check ran through', false, quiet(e?.stack || e?.message || e));
} finally {
  await browser?.close().catch(() => {});
  for (const c of clients) { try { c.close(); } catch { /* already shut */ } }
  stopOurs();
  await poll(() => !taken(A_PORT) && !taken(B_PORT) && !taken(LINK_PORT), 8000);
}
end();
