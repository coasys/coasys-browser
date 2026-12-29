/**
 * A throwaway world of three people, for names, invitations and calls: two executors on 127.0.0.1 and a link
 * server between them, all with their own data in one folder.
 *
 *   Mira    the main agent of the first executor
 *   Tomas   a user of the first executor, with a key of his own
 *   Lev     another one
 *   Yuki    the main agent of the second executor
 *
 * Two spaces: `garden` over the link server, which carries signals and reaches the second executor, and `shed`
 * over the local link language, which carries none. Everybody is in `garden`, Mira, Tomas and Lev are in `shed`.
 *
 *   AD4M_WORLD   an empty folder, outside the repo
 *   AD4M_TOOLS   folder of the built `ad4m-executor`, `identity-store` and `examples/holder`
 *   AD4M_LINKS   the built link server, `…/link-server/dist/index.js`
 *   LINK_BUNDLE  the built server link language, `…/server-link-language/build/bundle.js`
 *   ICE          when it is given: the servers between callers the first executor names, as `--sfu-ice-servers` takes them
 *   SETTINGS     when it is given: each executor has a file for its settings
 *   MCP          when it is given: the executors answer over MCP too, on the ports from the eleventh on
 *   AD4M_PORT    the first of eight ports, 14580 when it is not given; of ten with FIVE
 *   FIVE         when it is given: a fifth person, Noor, a user of the first executor too
 *
 *   node scripts/people-world.mjs start | stop
 *
 * A user of an executor is made as a host has them: a person with an executor of their own joins by a key. That
 * person's executor is the second one here, so Yuki and Tomas are the same key holder and two agents. Lev's is stopped
 * once he is in.
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Ad4mClient, poll } from './lib.mjs';
import { CALL, shape, TALK } from './shapes.mjs';

const dir = process.env.AD4M_WORLD;
if (!dir) throw new Error('AD4M_WORLD names the folder for the throwaway world');
const file = path.join(dir, 'world.json');
/** When a process started, in the kernel's ticks. */
const startOf = (pid) => (existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')[19] : undefined);

if (process.argv[2] === 'stop') {
  // Only what this script started: a pid can be another process by now, its start time then is another too.
  for (const [pid, since] of JSON.parse(readFileSync(file, 'utf8')).pids) if (startOf(pid) === since) process.kill(pid, 'SIGTERM');
  process.exit(0);
}

const { AD4M_TOOLS: tools, AD4M_LINKS: links, LINK_BUNDLE: bundle } = process.env;
if (!tools || !links || !bundle) throw new Error('AD4M_TOOLS, AD4M_LINKS and LINK_BUNDLE are needed, see the head of this file');
if (existsSync(path.join(dir, 'one'))) throw new Error(`${dir} is not empty`);
const first = Number(process.env.AD4M_PORT ?? 14580);
const world = { pids: [] };
const save = () => writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const started = (child) => { child.unref(); world.pids.push([child.pid, startOf(child.pid)]); save(); return child; };
const log = (name) => openSync(path.join(dir, `${name}.log`), 'w', 0o600);

// ---- what the executors share: languages, neighbourhoods and profiles, as files ----

const BASE58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
function base58(bytes) {
  let n = BigInt(`0x${bytes.toString('hex')}`);
  let out = '';
  for (; n; n /= 58n) out = BASE58[Number(n % 58n)] + out;
  return out;
}
/** The address the executor gives the language language of its seed. */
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

async function executor(name, port, more, args = []) {
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const admin = randomBytes(24).toString('hex');
  const env = { ...process.env, ...more, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: admin };
  for (const k of ['AD4M_PORT', 'AD4M_WORLD', 'AD4M_TOOLS', 'AD4M_LINKS']) delete env[k];
  const bin = `${tools}/ad4m-executor`;
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  share(data);
  const out = log(name);
  // A node with a file for its settings, as the program has one: for `check-relay.mjs`, which starts it again itself.
  if (process.env.SETTINGS) writeFileSync(path.join(data, 'settings.json'), '{}', { mode: 0o600 }), args = [...args, '--config', path.join(data, 'settings.json')];
  const how = ['run', '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', process.env.MCP ? 'true' : 'false', ...(process.env.MCP ? ['--mcp-port', String(first + 10 + (port - first) / 2)] : []), '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(port + 1), ...args];
  world.starts = { ...world.starts, [name]: { bin, args: how, env: Object.fromEntries(Object.entries(env).filter(([k]) => /^(AD4M|IDENTITY|HOME|XDG|RUST|PATH)/.test(k))), log: path.join(dir, `${name}.log`) } };
  const child = started(spawn(bin, how, { cwd: dir, env, stdio: ['ignore', out, out], detached: true }));
  if (!(await poll(() => child.exitCode !== null || readFileSync(path.join(dir, `${name}.log`), 'utf8').includes('API server starting on'), 300_000)) || child.exitCode !== null) throw new Error(`${name} did not start, see ${dir}/${name}.log`);
  const url = `http://127.0.0.1:${port}`;
  const client = new Ad4mClient(url, admin);
  await client.agent.generate('throwaway');
  return { url, admin, client, child };
}
/** One call of an executor by its name: the client of the page has not all of them. */
async function call(url, token, type, params = {}) {
  const ws = new WebSocket(`${url.replace('http', 'ws')}/api/v1/ws${token ? `?token=${token}` : ''}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error(`${type}: no line`)); });
  const answer = await new Promise((ok) => { ws.onmessage = (m) => { const a = JSON.parse(m.data); if (a.id === '1') ok(a); }; ws.send(JSON.stringify({ id: '1', type, params })); });
  ws.close();
  if (answer.error) throw new Error(`${type}: ${answer.error.message}`);
  return answer.result;
}

const line = (child, what) => new Promise((ok, no) => { child.once('exit', () => no(new Error('it ended'))); readline.createInterface({ input: child.stdout }).on('line', (l) => { const m = l.match(what); if (m) ok(m); }); });
mkdirSync(path.join(dir, 'store'), { recursive: true });
save();
const store = started(spawn(`${tools}/identity-store`, ['serve'], { detached: true, stdio: ['ignore', 'pipe', log('store')], env: { ...process.env, IDENTITY_STORE_DB: `${dir}/store/s.sqlite`, IDENTITY_STORE_KEY: `${dir}/store/key`, IDENTITY_STORE_LISTEN: `127.0.0.1:${first + 4}`, POW_BITS: '8', IDENTITY_BURST: '100' } }));
const [, storeUrl, storeKey] = await line(store, /listening on (\S+) store-key (\S+)/);
const linkUrl = `http://127.0.0.1:${first + 5}`;
started(spawn(process.execPath, [links, '--port', String(first + 5), '--data', `${dir}/links`], { detached: true, cwd: dir, env: { ...process.env, AUTO_ADMIT: 'true' }, stdio: ['ignore', log('links'), log('links-errors')] }));
if (!(await poll(() => fetch(`${linkUrl}/health`).then((r) => r.ok, () => false), 20_000))) throw new Error('the link server did not start');

const ids = { AD4M_IDENTITY_STORE_URL: storeUrl, AD4M_IDENTITY_STORE_KEYS: storeKey, AD4M_JOINS_PER_HOUR: '1000' };
const one = await executor('one', first, ids, ['--enable-multi-user', 'true', ...(process.env.ICE ? ['--sfu-ice-servers', process.env.ICE] : [])]);
const two = await executor('two', first + 2, ids);

// ---- a user of the first executor ----

await call(one.url, one.admin, 'host.setPolicy', { signup: 'anyone' });
/** The person of the executor `of` becomes a user of the first one. */
async function joins(of, name) {
  const holder = spawn(`${tools}/examples/holder`, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  const answers = readline.createInterface({ input: holder.stdout })[Symbol.asyncIterator]();
  const ask = async (m) => { holder.stdin.write(`${JSON.stringify(m)}\n`); const a = JSON.parse((await answers.next()).value); if (a?.error) throw new Error(a.error); return a; };
  await ask({ cmd: 'connect', url: of.url, token: of.admin });
  const { did } = await ask({ cmd: 'create' });
  const offer = await ask({ cmd: 'open', did, store: storeUrl });
  const { joinHandle } = await call(one.url, '', 'host.join', { didScid: did, offer: offer.offerString });
  await ask({ cmd: 'waitClaim' });
  await ask({ cmd: 'confirm', name, kind: 'server', keepMaster: false });
  if (!(await poll(async () => (await call(one.url, one.admin, 'host.joinStatus', { joinHandle })).state === 'active', 60_000))) throw new Error(`${name} could not join the executor`);
  holder.kill();
}
await joins(two, 'tomas');
const three = await executor('three', first + 6, ids);
await joins(three, 'lev');
const four = process.env.FIVE ? await executor('four', first + 8, ids) : undefined;
if (four) await joins(four, 'noor');

const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
/** What the page asks for at the door (`web/src/ad4m/door.ts`). */
const WRITE = [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('artificial intelligence', ['READ', 'CREATE', 'PROMPT', 'TRANSCRIBE'])];
const READ = [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE'])];
const app = (capabilities) => ({ appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities });
async function login(capabilities, of = two) {
  const c = await one.client.agent.sessionChallenge();
  const proof = await of.client.agent.signSessionStatement({ v: 1, purpose: 'login', executor: c.executor, audience: one.url, challenge: c.challenge, client: { kind: 'native' }, issuedAt: Math.floor(Date.now() / 1000) });
  return (await one.client.agent.loginWithKey(proof, app(capabilities))).token;
}
async function grant(client, capabilities) {
  const auth = app(capabilities);
  const requestId = await client.agent.requestCapability(auth);
  return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
}
const tomas = new Ad4mClient(one.url, await login([may('*', ['*'])]));
const levs = { admin: await login([may('*', ['*'])], three), token: await login(WRITE, three) };
const lev = new Ad4mClient(one.url, levs.admin);
three.client.close();
three.child.kill();
const noors = four && { admin: await login([may('*', ['*'])], four), token: await login(WRITE, four) };
const noor = noors && new Ad4mClient(one.url, noors.admin);
four?.client.close();
four?.child.kill();

// ---- who they say they are ----

const { Literal } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
/** A picture of one colour with a letter: small enough to stand in the profile itself. */
const face = (letter, colour) => `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" fill="${colour}"/><circle cx="32" cy="25" r="12" fill="#fff8"/><path d="M8 64a24 24 0 0 1 48 0" fill="#fff8"/><text x="32" y="31" font-family="sans-serif" font-size="16" font-weight="700" text-anchor="middle" fill="${colour}">${letter}</text></svg>`).toString('base64')}`;
export const says = (values) => Object.entries(values).map(([k, v]) => ({ source: 'we://profile', predicate: `we://${k}`, target: k === 'profile_image' ? v : Literal.from(v).toUrl() }));
const stored = async (client, name, uri) => client.expression.create(JSON.stringify({ data_base64: uri, name, file_type: 'image/svg+xml' }), 'file-storage').catch((e) => (console.log(`     no picture for ${name}: ${e.message}`), undefined));
for (const [client, first_name, last_name, colour, bio] of [[one.client, 'Mira', 'Okafor', '#3f7d58', 'Grows beans and mends fences.'], [tomas, 'Tomas', '', '#9a4f2c', 'Has the long ladder.'], [lev, 'Lev', '', '#7a4a8c', ''], [two.client, 'Yuki', 'Tanaka', '#3b5ba5', ''], ...(noor ? [[noor, 'Noor', '', '#a5613b', '']] : [])]) {
  const picture = await stored(client, first_name, face(first_name[0], colour));
  await client.agent.mutatePublicPerspective({ additions: says({ first_name, ...(last_name && { last_name }), ...(bio && { bio }), ...(picture && { profile_image: picture }) }), removals: [] });
}

// ---- the spaces ----

const topic = shape('Topic', { title: 'text!', notes: 'text' });
const shapes = [topic, shape('Call', { title: 'text', place: '>!', started: 'dateTime', ended: 'dateTime', present: '[>]' }, [CALL]), shape('Message', { text: 'text!', on: '>!' }, [TALK]), shape('Comment', { text: 'text!', topic: '>Topic!' }, [TALK])];
const { Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
async function space(name, template, params) {
  const p = await one.client.perspective.add(name);
  await p.registerShapes(shapes);
  await p.mutate([{ op: 'create', class: 'Topic', id: 'work://hedge', values: { title: 'Plant the hedge' } }, { op: 'create', class: 'Message', id: 'work://hello', values: { text: 'Good morning, everybody.', on: 'ad4m://self' } }]);
  const lang = await one.client.languages.applyTemplateAndPublish(template, JSON.stringify({ ...params, name }));
  const url = await one.client.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
  return { url, uuid: p.uuid };
}
const [local] = await one.client.runtime.knownLinkLanguageTemplates();
const server = await one.client.languages.publish(bundle, { name: 'server-link-language', description: '', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
const uid = () => randomBytes(8).toString('hex');
const garden = await space('Riverside garden', server.address, { SERVER_URL: linkUrl, UID: uid() });
const shed = await space('Tool shed', local.address, { uid: uid() });
await call(two.url, two.admin, 'agent.addTrustedAgents', { agents: [(await one.client.agent.me()).did] });
garden.tomas = (await tomas.neighbourhood.joinFromUrl(garden.url)).uuid;
garden.lev = (await lev.neighbourhood.joinFromUrl(garden.url)).uuid;
if (noor) garden.noor = (await noor.neighbourhood.joinFromUrl(garden.url)).uuid;
shed.lev = (await lev.neighbourhood.joinFromUrl(shed.url)).uuid;
shed.tomas = (await tomas.neighbourhood.joinFromUrl(shed.url)).uuid;
garden.yuki = (await two.client.neighbourhood.joinFromUrl(garden.url)).uuid;
const there = await poll(async () => (await two.client.perspective.all()).some((p) => p.uuid === garden.yuki) && (await two.client.perspective.modelQuery(garden.yuki, 'work://Topic', '{}').then((r) => r.instances.length === 1, () => false)), 60_000);

const dids = Object.fromEntries(await Promise.all([['mira', one.client], ['tomas', tomas], ['lev', lev], ['yuki', two.client], ...(noor ? [['noor', noor]] : [])].map(async ([n, c]) => [n, (await c.agent.me()).did])));
Object.assign(world, {
  linkUrl, template: server.address, dids, garden, shed,
  mira: { url: one.url, admin: one.admin, token: await grant(one.client, WRITE), read: await grant(one.client, READ) },
  tomas: { url: one.url, admin: await login([may('*', ['*'])]), token: await login(WRITE) },
  lev: { url: one.url, ...levs },
  yuki: { url: two.url, admin: two.admin, token: await grant(two.client, WRITE) },
  ...(noors ? { noor: { url: one.url, ...noors } } : {}),
});
save();
console.log(`${one.url} and ${two.url}, links over ${linkUrl}; the second executor has the space: ${there}`);
process.exit(there ? 0 : 1);
