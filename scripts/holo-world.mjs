/**
 * Two throwaway executors that run Holochain, with one perspective shared over it. No server outside this computer is asked: there is no
 * bootstrap, the relay named is a closed port of 127.0.0.1, and each is told of the other by hand (`runtime.addHcAgentInfos`).
 *
 *   AD4M_WORLD=<empty folder> AD4M_TOOLS=<folder of ad4m-executor> PDIFF=<…/p-diff-sync/build/bundle.js> AD4M_PORT=<first of ten> node scripts/holo-world.mjs start | stop
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { Ad4mClient, poll } from './lib.mjs';
const { AD4M_WORLD: dir, AD4M_TOOLS: tools, PDIFF: bundle } = process.env;
const file = path.join(dir, 'world.json');
const startOf = (pid) => (existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')[19] : undefined);
if (process.argv[2] === 'stop') {
  for (const [pid, since] of JSON.parse(readFileSync(file, 'utf8')).pids) if (startOf(pid) === since) process.kill(pid, 'SIGTERM');
  process.exit(0);
}
const first = Number(process.env.AD4M_PORT);
const world = { pids: [] };
const save = () => writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58 = (bytes) => { let n = BigInt(`0x${bytes.toString('hex')}`); let out = ''; for (; n; n /= 58n) out = B58[Number(n % 58n)] + out; return out; };
const bundled = (text) => `Qmz${base58(Buffer.concat([Buffer.from([1, 0, 0x12, 0x20]), createHash('sha256').update(text, 'utf8').digest()]))}`;
async function executor(name, port) {
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const admin = randomBytes(24).toString('hex');
  const env = { PATH: process.env.PATH, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: admin, AD4M_IDENTITY_STORE_URL: 'http://127.0.0.1:9' };
  const bin = `${tools}/ad4m-executor`;
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
  const seed = JSON.parse(readFileSync(path.join(data, 'mainnet_seed.seed'), 'utf8'));
  for (const [address, what] of [[bundled(seed.languageLanguageBundle), 'languages'], [seed.neighbourhoodLanguage, 'neighbourhoods'], [seed.agentLanguage, 'profiles']]) {
    mkdirSync(path.join(dir, 'shared', what), { recursive: true });
    const at = path.join(data, 'ad4m', 'languages', address);
    mkdirSync(at, { recursive: true });
    writeFileSync(path.join(at, 'settings.json'), JSON.stringify({ storagePath: path.join(dir, 'shared', what) }));
  }
  const log = path.join(dir, `${name}.log`);
  const out = openSync(log, 'w', 0o600);
  const child = spawn(bin, ['run', '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'true', '--connect-holochain', 'false', '--hc-use-bootstrap', 'false', '--hc-use-mdns', 'false', '--hc-use-proxy', 'false', '--hc-bootstrap-url', 'http://127.0.0.1:9', '--hc-relay-url', 'http://127.0.0.1:9', '--hc-admin-port', String(port + 2), '--hc-app-port', String(port + 3), '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(port + 1)], { cwd: dir, env, stdio: ['ignore', out, out], detached: true });
  child.unref();
  world.pids.push([child.pid, startOf(child.pid)]);
  save();
  if (!(await poll(() => child.exitCode !== null || readFileSync(log, 'utf8').includes('API server starting on'), 120_000)) || child.exitCode !== null) throw new Error(`${name} did not start, see ${log}`);
  const client = new Ad4mClient(`http://127.0.0.1:${port}`, admin);
  await client.agent.generate('throwaway');
  return { url: `http://127.0.0.1:${port}`, admin, client };
}
mkdirSync(dir, { recursive: true });
const [one, two] = await Promise.all([executor('one', first), executor('two', first + 5)]);
/** One call by its name: the client of the page has not all of them. */
const call = (x, type, params) => new Promise((ok, no) => { const ws = new WebSocket(`${x.url.replace('http', 'ws')}/api/v1/ws?token=${x.admin}`); ws.onopen = () => ws.send(JSON.stringify({ id: '1', type, params })); ws.onerror = () => no(new Error(type)); ws.onmessage = (m) => { const a = JSON.parse(m.data); if (a.id === '1') ws.close(), a.error ? no(new Error(`${type}: ${a.error.message}`)) : ok(a.result); }; });
const introduce = async () => { const infos = await Promise.all([one, two].map((x) => x.client.runtime.hcAgentInfos())); await call(two, 'runtime.addHcAgentInfos', { agentInfos: infos[0] }); await call(one, 'runtime.addHcAgentInfos', { agentInfos: infos[1] }); return infos.map((i) => i.length); };
const { Perspective } = await import(new URL('../web/node_modules/@coasys/ad4m/lib/index.js', import.meta.url));
const made = await one.client.languages.publish(bundle, { name: 'perspective-diff-sync', description: 'Holochain based', possibleTemplateParams: ['uid', 'name'], sourceCodeLink: '' });
const p = await one.client.perspective.add('Harbour choir');
await p.addLinks([{ source: 'ad4m://self', predicate: 'work://marker', target: 'literal:string:first' }]);
const lang = await one.client.languages.applyTemplateAndPublish(made.address, JSON.stringify({ uid: randomBytes(8).toString('hex'), name: 'Harbour choir links' }));
const url = await one.client.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
Object.assign(world, { mira: { url: one.url, admin: one.admin, uuid: p.uuid }, shared: url });
save();
console.log('shared', url, await introduce());
const joined = await two.client.neighbourhood.joinFromUrl(url);
Object.assign(world, { yuki: { url: two.url, admin: two.admin, uuid: joined.uuid } });
save();
console.log('introduced', await introduce());
const got = await poll(async () => (await two.client.perspective.queryLinks(joined.uuid, { predicate: 'work://marker' })).length > 0, 60_000);
console.log(`the second one has what the first one wrote: ${got}`);
process.exit(0);
