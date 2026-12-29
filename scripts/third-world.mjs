/**
 * A throwaway world for `check-third.mjs`: a host with two guests and two people with a node of their own, and one link language
 * between them. No place yet: the check makes one for each case, so that its language is new to whoever joins.
 *
 *   host    the main agent of the first executor, who is in no call
 *   nadia   a guest of it, who makes the places
 *   jonas   another guest of it, who comes later
 *   dora    the main agent of the second executor
 *   juri    the main agent of the third one, who comes later too
 *
 *   AD4M_WORLD   an empty folder, outside the repo
 *   AD4M_TOOLS   folder of the built `ad4m-executor`, `identity-store` and `examples/holder`
 *   OVER         `links` with AD4M_LINKS (the built link server) and LINK_BUNDLE, or `holochain` with PDIFF (the built bundle of
 *                perspective-diff-sync) and BOOTSTRAP (the built `kitsune2-bootstrap-srv`, which is the relay too: without one two
 *                nodes do not meet). Nothing outside this computer is asked
 *   AD4M_PORT    the first of fourteen ports
 *
 *   node scripts/third-world.mjs start | stop
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Ad4mClient, poll } from './lib.mjs';
const { AD4M_WORLD: dir, AD4M_TOOLS: tools, AD4M_LINKS: links, LINK_BUNDLE, PDIFF, BOOTSTRAP, OVER = 'links' } = process.env;
const file = path.join(dir, 'world.json');
const startOf = (pid) => (existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')[19] : undefined);
if (process.argv[2] === 'stop') {
  // Only what this script started: a pid can be another process by now, its start time then is another too.
  const mine = () => JSON.parse(readFileSync(file, 'utf8')).pids.filter(([pid, since]) => startOf(pid) === since);
  for (const [pid] of mine()) process.kill(pid, 'SIGTERM');
  // Till they let go of their ports. One that is busy with Holochain takes its time.
  if (!(await poll(() => !mine().length, 15_000))) for (const [pid] of mine()) process.kill(pid, 'SIGKILL');
  process.exit(0);
}
const holo = OVER === 'holochain';
const bundle = holo ? PDIFF : LINK_BUNDLE;
const first = Number(process.env.AD4M_PORT);
if (!dir || !tools || !bundle || !first || (holo ? !BOOTSTRAP : !links)) throw new Error('see the head of this file for what is needed');
if (existsSync(path.join(dir, 'one'))) throw new Error(`${dir} is not empty`);
mkdirSync(path.join(dir, 'store'), { recursive: true });
const world = { over: OVER, pids: [] };
const save = () => writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const started = (child) => { child.unref(); world.pids.push([child.pid, startOf(child.pid)]); save(); return child; };
const log = (name) => openSync(path.join(dir, `${name}.log`), 'w', 0o600);
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58 = (bytes) => { let n = BigInt(`0x${bytes.toString('hex')}`); let out = ''; for (; n; n /= 58n) out = B58[Number(n % 58n)] + out; return out; };
const bundled = (text) => `Qmz${base58(Buffer.concat([Buffer.from([1, 0, 0x12, 0x20]), createHash('sha256').update(text, 'utf8').digest()]))}`;

async function executor(name, port, ids, args = []) {
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const admin = randomBytes(24).toString('hex');
  const env = { PATH: process.env.PATH, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: admin, ...ids };
  const bin = `${tools}/ad4m-executor`;
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  // Languages, neighbourhoods and profiles are files that all of them read.
  const seed = JSON.parse(readFileSync(path.join(data, 'mainnet_seed.seed'), 'utf8'));
  for (const [address, what] of [[bundled(seed.languageLanguageBundle), 'languages'], [seed.neighbourhoodLanguage, 'neighbourhoods'], [seed.agentLanguage, 'profiles']]) {
    mkdirSync(path.join(dir, 'shared', what), { recursive: true });
    mkdirSync(path.join(data, 'ad4m', 'languages', address), { recursive: true });
    writeFileSync(path.join(data, 'ad4m', 'languages', address, 'settings.json'), JSON.stringify({ storagePath: path.join(dir, 'shared', what) }));
  }
  const out = log(name);
  const chain = holo ? ['--connect-holochain', 'false', '--hc-use-bootstrap', 'true', '--hc-use-mdns', 'false', '--hc-use-proxy', 'true', '--hc-bootstrap-url', world.linkUrl, '--hc-proxy-url', world.linkUrl, '--hc-relay-url', world.linkUrl, '--hc-admin-port', String(port + 2), '--hc-app-port', String(port + 3)] : [];
  const child = started(spawn(bin, ['run', '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', String(holo), ...chain, '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(port + 1), ...args], { cwd: dir, env, stdio: ['ignore', out, out], detached: true }));
  if (!(await poll(() => child.exitCode !== null || readFileSync(path.join(dir, `${name}.log`), 'utf8').includes('API server starting on'), 120_000)) || child.exitCode !== null) throw new Error(`${name} did not start, see ${dir}/${name}.log`);
  const url = `http://127.0.0.1:${port}`;
  const client = new Ad4mClient(url, admin);
  await client.agent.generate('throwaway');
  return { url, admin, client };
}
/** One call by its name: the client of the page has not all of them. */
async function call(x, type, params = {}, token = x.admin) {
  const ws = new WebSocket(`${x.url.replace('http', 'ws')}/api/v1/ws${token ? `?token=${token}` : ''}`);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error(`${type}: no line`)); });
  const answer = await new Promise((ok) => { ws.onmessage = (m) => { const a = JSON.parse(m.data); if (a.id === '1') ok(a); }; ws.send(JSON.stringify({ id: '1', type, params })); });
  ws.close();
  if (answer.error) throw new Error(`${type}: ${answer.error.message}`);
  return answer.result;
}

const lineOf = (child, what) => new Promise((ok, no) => { child.once('exit', () => no(new Error('it ended'))); readline.createInterface({ input: child.stdout }).on('line', (l) => { const m = l.match(what); if (m) ok(m); }); });
const store = started(spawn(`${tools}/identity-store`, ['serve'], { detached: true, stdio: ['ignore', 'pipe', log('store')], env: { ...process.env, IDENTITY_STORE_DB: `${dir}/store/s.sqlite`, IDENTITY_STORE_KEY: `${dir}/store/key`, IDENTITY_STORE_LISTEN: `127.0.0.1:${first + 12}`, POW_BITS: '8', IDENTITY_BURST: '100' } }));
const [, storeUrl, storeKey] = await lineOf(store, /listening on (\S+) store-key (\S+)/);
world.linkUrl = `http://127.0.0.1:${first + 13}`;
if (holo) {
  started(spawn(BOOTSTRAP, ['--listen', `127.0.0.1:${first + 13}`], { detached: true, cwd: dir, stdio: ['ignore', log('bootstrap'), log('bootstrap-errors')] }));
  if (!(await poll(() => fetch(`${world.linkUrl}/health`).then((r) => r.ok, () => false), 20_000))) throw new Error('the bootstrap server did not start');
} else {
  started(spawn(process.execPath, [links, '--port', String(first + 13), '--data', `${dir}/links`], { detached: true, cwd: dir, env: { ...process.env, AUTO_ADMIT: 'true' }, stdio: ['ignore', log('links'), log('links-errors')] }));
  if (!(await poll(() => fetch(`${world.linkUrl}/health`).then((r) => r.ok, () => false), 20_000))) throw new Error('the link server did not start');
}
const ids = { AD4M_IDENTITY_STORE_URL: storeUrl, AD4M_IDENTITY_STORE_KEYS: storeKey, AD4M_JOINS_PER_HOUR: '1000' };
const [one, two, three] = await Promise.all([executor('one', first, ids, ['--enable-multi-user', 'true']), executor('two', first + 4, ids), executor('three', first + 8, ids)]);

// ---- the guests: each is made with the key of one of the other two nodes, and is somebody of their own ----

await call(one, 'host.setPolicy', { signup: 'anyone' });
async function joins(of, name) {
  const holder = spawn(`${tools}/examples/holder`, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  const answers = readline.createInterface({ input: holder.stdout })[Symbol.asyncIterator]();
  const ask = async (m) => { holder.stdin.write(`${JSON.stringify(m)}\n`); const a = JSON.parse((await answers.next()).value); if (a?.error) throw new Error(a.error); return a; };
  await ask({ cmd: 'connect', url: of.url, token: of.admin });
  const { did } = await ask({ cmd: 'create' });
  const offer = await ask({ cmd: 'open', did, store: storeUrl });
  const { joinHandle } = await call(one, 'host.join', { didScid: did, offer: offer.offerString }, '');
  await ask({ cmd: 'waitClaim' });
  await ask({ cmd: 'confirm', name, kind: 'server', keepMaster: false });
  if (!(await poll(async () => (await call(one, 'host.joinStatus', { joinHandle })).state === 'active', 60_000))) throw new Error(`${name} could not join the host`);
  holder.kill();
}
await joins(two, 'nadia');
await joins(three, 'jonas');

/** What the page asks for at the door, read from there. */
const asks = readFileSync(new URL('../web/src/ad4m/asks.ts', import.meta.url), 'utf8').replace(/^import.*$/m, 'const AI_BY_CONNECT = true;').replace(/export const ASK =/, 'return').replace(/\(domain: string, can: string\[\]\)/, '(domain, can)').replace(/\} satisfies [^;]+;|\} as const;/, '};');
const WRITE = new Function(asks)().write;
const app = (capabilities) => ({ appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities });
const ALL = [{ with: { domain: '*', pointers: ['*'] }, can: ['*'] }];
async function login(capabilities, of) {
  const c = await one.client.agent.sessionChallenge();
  const proof = await of.client.agent.signSessionStatement({ v: 1, purpose: 'login', executor: c.executor, audience: one.url, challenge: c.challenge, client: { kind: 'native' }, issuedAt: Math.floor(Date.now() / 1000) });
  return (await one.client.agent.loginWithKey(proof, app(capabilities))).token;
}
async function grant({ client }) {
  const auth = app(WRITE);
  const requestId = await client.agent.requestCapability(auth);
  return client.agent.generateJwt(requestId, await client.agent.permitCapability(JSON.stringify({ requestId, auth })));
}
const guest = async (of) => ({ url: one.url, admin: await login(ALL, of), token: await login(WRITE, of) });
const people = { nadia: await guest(two), jonas: await guest(three), dora: { url: two.url, admin: two.admin, token: await grant(two) }, juri: { url: three.url, admin: three.admin, token: await grant(three) } };
const { Literal } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
world.dids = {};
for (const [name, p] of Object.entries(people)) {
  const client = new Ad4mClient(p.url, p.admin);
  world.dids[name] = (await client.agent.me()).did;
  await client.agent.mutatePublicPerspective({ additions: [{ source: 'we://profile', predicate: 'we://first_name', target: Literal.from(name[0].toUpperCase() + name.slice(1)).toUrl() }], removals: [] });
}
const host = (await one.client.agent.me()).did;
const made = await one.client.languages.publish(bundle, holo ? { name: 'perspective-diff-sync', description: '', possibleTemplateParams: ['uid', 'name'], sourceCodeLink: '' } : { name: 'server-link-language', description: '', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
for (const x of [two, three]) await call(x, 'agent.addTrustedAgents', { agents: [host, world.dids.nadia] });
Object.assign(world, { template: made.address, ...people, host: { url: one.url, admin: one.admin } });

world.ready = true;
save();
console.log(`${one.url}, ${two.url} and ${three.url}, over ${holo ? 'Holochain by ' : ''}${world.linkUrl}`);
process.exit(0);
