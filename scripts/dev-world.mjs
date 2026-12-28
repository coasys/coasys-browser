/**
 * Two throwaway nodes in the universe `development`, over its own network and Holochain: Mira shares a space with the
 * shapes of the Coasys app, Yuki joins it by its link. What `check-calls.mjs` needs, without the users and the relay.
 *
 * `BY` names the link language: that of the link server is the first, `perspectiveDiffSync` is the one over Holochain.
 *
 *   AD4M_WORLD=<empty folder> AD4M_TOOLS=… AD4M_PORT=… node scripts/dev-world.mjs start | stop
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Ad4mClient, poll } from './lib.mjs';
const { SHACLShape, Perspective, Literal } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const dir = process.env.AD4M_WORLD;
const file = path.join(dir, 'world.json');
const startOf = (pid) => (existsSync(`/proc/${pid}/stat`) ? readFileSync(`/proc/${pid}/stat`, 'utf8').split(') ')[1].split(' ')[19] : undefined);
if (process.argv[2] === 'stop') {
  for (const [pid, since] of JSON.parse(readFileSync(file, 'utf8')).pids) if (startOf(pid) === since) process.kill(pid, 'SIGTERM');
  process.exit(0);
}
const first = Number(process.env.AD4M_PORT ?? 15700);
const world = { pids: [] };
const t0 = Date.now();
const after = (what) => console.log(`${String(Math.round((Date.now() - t0) / 1000)).padStart(4)} s  ${what}`);
async function node(name, port) {
  const data = path.join(dir, name);
  mkdirSync(data, { recursive: true });
  const admin = randomBytes(24).toString('hex');
  const env = { ...process.env, HOME: data, XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_UNIVERSE: 'development', RUST_LOG: 'info', AD4M_ADMIN_CREDENTIAL: admin };
  for (const k of ['AD4M_PORT', 'AD4M_WORLD', 'AD4M_TOOLS']) delete env[k];
  const bin = `${process.env.AD4M_TOOLS}/ad4m-executor`;
  execFileSync(bin, ['init', '--data-path', data, '--universe', 'development'], { env, stdio: 'ignore' });
  const out = openSync(path.join(dir, `${name}.log`), 'w', 0o600);
  const child = spawn(bin, ['run', '--app-data-path', data, '--port', String(port), '--hc-admin-port', String(port + 1), '--hc-app-port', String(port + 2), '--run-dapp-server', 'false', '--run-holochain', 'true', '--enable-mcp', 'false', '--localhost', 'true', '--sfu-udp-port', String(port + 3)], { cwd: dir, env, stdio: ['ignore', out, out], detached: true });
  child.unref();
  world.pids.push([child.pid, startOf(child.pid)]);
  writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
  if (!(await poll(() => child.exitCode !== null || readFileSync(path.join(dir, `${name}.log`), 'utf8').includes('API server starting on'), 300_000)) || child.exitCode !== null) throw new Error(`${name} did not start, see ${dir}/${name}.log`);
  const url = `http://127.0.0.1:${port}`;
  const client = new Ad4mClient(url, admin);
  await client.agent.generate('throwaway');
  after(`${name} is there`);
  return { url, admin, client };
}
const [one, two] = [await node('one', first), await node('two', first + 10)];
const may = (domain, can) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'Coasys Browser', appDesc: 'Test', appDomain: 'browser.coasys.org', capabilities: [may('agent', ['READ']), may('expression', ['READ']), may('perspective', ['READ', 'SUBSCRIBE', 'CREATE', 'UPDATE', 'DELETE']), may('neighbourhood', ['READ', 'CREATE', 'UPDATE']), may('artificial intelligence', ['READ', 'TRANSCRIBE'])] };
const token = async (c) => { const requestId = await c.agent.requestCapability(auth); return c.agent.generateJwt(requestId, await c.agent.permitCapability(JSON.stringify({ requestId, auth }))); };
for (const [c, name] of [[one.client, 'Mira Okafor'], [two.client, 'Yuki Tanaka']]) await c.agent.mutatePublicPerspective({ additions: [{ source: 'we://profile', predicate: 'we://first_name', target: Literal.from(name).toUrl() }], removals: [] }).catch((e) => console.log('no profile', String(e).slice(0, 160)));
after('names');
const { shapes } = JSON.parse(readFileSync(new URL('../web/src/ad4m/coasys.json', import.meta.url), 'utf8'));
const p = await one.client.perspective.add('Dev test, throwaway');
await p.registerShapes(shapes.map((s) => SHACLShape.fromJSON(s)));
const template = (await one.client.runtime.knownLinkLanguageTemplates()).find((t) => !process.env.BY || t.name === process.env.BY);
for (const t of await one.client.runtime.knownLinkLanguageTemplates()) console.log('      template', JSON.stringify({ ...t, author: undefined }).slice(0, 420));
const lang = await one.client.languages.applyTemplateAndPublish(template.address, JSON.stringify(Object.fromEntries([...(template.possibleTemplateParams ?? ['uid']).filter((k) => /^uid$/i.test(k)).map((k) => [k, randomBytes(16).toString('hex')]), ['name', 'dev-test']])));
after('a link language of its own');
const url = await one.client.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
after('shared');
const joined = await two.client.neighbourhood.joinFromUrl(url);
after('joined by the link at the other node');
const there = await poll(async () => (await (await two.client.perspective.all()).find((x) => x.uuid === joined.uuid)?.shapes().catch(() => []))?.length >= shapes.length, 300_000);
after(`its shapes are at the other node: ${there}`);
const did = async (c) => (await c.agent.me()).did;
Object.assign(world, { dids: { mira: await did(one.client), yuki: await did(two.client) }, team: { url, uuid: p.uuid, yuki: joined.uuid },
  mira: { url: one.url, admin: one.admin, token: await token(one.client) }, yuki: { url: two.url, admin: two.admin, token: await token(two.client) } });
writeFileSync(file, JSON.stringify(world), { mode: 0o600 });
process.exit(there ? 0 : 1);
