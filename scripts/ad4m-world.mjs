/**
 * A throwaway AD4M executor with test spaces, for the check and the measurement. Local universe, no
 * network, its own data folder, on 127.0.0.1.
 *
 *   AD4M_EXECUTOR=/path/to/ad4m-executor AD4M_WORLD=/empty/folder node scripts/ad4m-world.mjs start
 *   AD4M_WORLD=… node scripts/ad4m-world.mjs stop
 *
 * `start` writes `world.json` into the folder: the address, the admin credential this script writes test
 * data with, and a token that may only read. The page gets the second one. `stop` ends the executor this
 * script started, by its pid.
 */
import { execFileSync, spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, mkdirSync, openSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

const { Ad4mClient, Perspective, SHACLShape } = createRequire(new URL('../web/package.json', import.meta.url))('@coasys/ad4m');
const dir = process.env.AD4M_WORLD;
if (!dir) throw new Error('AD4M_WORLD names the folder for the throwaway executor');
const file = path.join(dir, 'world.json');
const port = Number(process.env.AD4M_PORT ?? 14180);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

if (process.argv[2] === 'stop') {
  const { pid } = JSON.parse(readFileSync(file, 'utf8'));
  // Only the process this script started: its command line names our folder.
  if (existsSync(`/proc/${pid}`) && readFileSync(`/proc/${pid}/cmdline`, 'utf8').includes(dir)) process.kill(pid, 'SIGTERM');
  process.exit(0);
}

// ---- the executor ----

const bin = process.env.AD4M_EXECUTOR;
if (!bin) throw new Error('AD4M_EXECUTOR names a built ad4m-executor');
const data = path.join(dir, 'data');
if (existsSync(data)) throw new Error(`${data} exists: take an empty folder`);
mkdirSync(data, { recursive: true });
const env = { ...process.env, HOME: dir, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(dir, 'xdg'), AD4M_ADMIN_CREDENTIAL: randomBytes(24).toString('hex') };
execFileSync(bin, ['init', '--data-path', data, '--universe', 'local'], { env, stdio: 'ignore' });
// A config file, so that the node's settings can be written. Without the flag they can only be read.
writeFileSync(path.join(dir, 'config.json'), JSON.stringify({ local_ai_autostart: false, mcp_port: 14999 }), { mode: 0o600 });
const log = openSync(path.join(dir, 'executor.log'), 'w', 0o600);
const child = spawn(bin, ['run', '--config', path.join(dir, 'config.json'), '--app-data-path', data, '--port', String(port), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', 'false', '--sfu-bind-addr', '127.0.0.1', '--log-dir', path.join(dir, 'log')], { env, stdio: ['ignore', log, log], detached: true });
child.unref();
const url = `http://127.0.0.1:${port}`;
writeFileSync(file, JSON.stringify({ url, pid: child.pid }), { mode: 0o600 });
for (let i = 0; ; i++) {
  if (child.exitCode !== null || i > 3000) throw new Error(`the executor did not start, see ${dir}/executor.log`);
  // Its own log file, so that the page can show it.
  const own = path.join(dir, 'log', 'executor-0.log');
  if ([path.join(dir, 'executor.log'), own].some((f) => existsSync(f) && readFileSync(f, 'utf8').includes('API server starting on'))) break;
  await wait(100);
}
const client = new Ad4mClient(url, env.AD4M_ADMIN_CREDENTIAL);
await client.agent.generate('throwaway');
const me = (await client.agent.me()).did;

// ---- shapes ----

const XSD = 'http://www.w3.org/2001/XMLSchema#';
/** `fields`: name → type. A type that is a class name is one reference, `[Class]` many. */
function shape(ns, name, fields) {
  const properties = [{ path: `${ns}type`, name: 'type', has_value: `${ns}${name.toLowerCase()}`, min_count: 1, max_count: 1 }];
  for (const [field, type] of Object.entries(fields)) {
    const p = { path: `${ns}${field}`, name: field };
    const one = { action: 'setSingleTarget', source: 'this', predicate: p.path, target: 'value' };
    const link = (action) => [{ ...one, action }];
    if (Array.isArray(type)) properties.push({ ...p, node_kind: 'IRI', relation_kind: 'hasMany', target_class_name: type[0], adder: link('addLink'), remover: link('removeLink') });
    else if (/^[A-Z]/.test(type)) properties.push({ ...p, node_kind: 'IRI', relation_kind: 'hasOne', target_class_name: type, max_count: 1, adder: link('addLink'), remover: link('removeLink') });
    else if (type === 'texts') properties.push({ ...p, datatype: `${XSD}string`, collection: true, writable: true, adder: link('addLink'), remover: link('removeLink') });
    else properties.push({ ...p, datatype: `${XSD}${type}`, max_count: 1, writable: true, setter: [one] });
  }
  const flag = { source: 'this', predicate: `${ns}type`, target: `${ns}${name.toLowerCase()}` };
  return SHACLShape.fromJSON({ target_class: `${ns}${name}`, properties, constructor_actions: [{ action: 'addLink', ...flag }], destructor_actions: [{ action: 'removeLink', ...flag }] });
}
async function fill(space, ops) {
  for (let i = 0; i < ops.length; i += 100) await space.mutate(ops.slice(i, i + 100), { returns: { kind: 'none' } });
}
const create = (cls, id, values) => ({ op: 'create', class: cls, id, values });

// ---- spaces ----

/** The Tool Library's sample content, so that a ported template finds the shapes it is for. */
async function tools() {
  const ns = 'tool://';
  const space = await client.perspective.add('Elm Road Tools (AD4M)');
  await space.registerShapes([
    shape(ns, 'ImageBlock', { src: 'string', altText: 'string' }),
    shape(ns, 'Item', { name: 'string', category: 'string', condition: 'string', owner: 'string', description: 'string', photo: 'ImageBlock' }),
    shape(ns, 'Loan', { status: 'string', borrower: 'string', dueDate: 'string', note: 'string', item: 'Item' }),
  ]);
  const ops = [];
  let shapeName = '';
  let at;
  const read = (v) => (v.startsWith('"') ? JSON.parse(v) : v.startsWith('<') ? ns + v.slice(1, -1) : v === 'did:preview:me' ? me : v);
  for (const line of readFileSync(new URL('../trees/data/tool-library.tree', import.meta.url), 'utf8').split('\n')) {
    const [, pad, word, value] = /^( *)(\S+) ?(.*)$/.exec(line) ?? [];
    if (word === 'OF') shapeName = value;
    else if (word === 'RECORD') ops.push((at = create(shapeName, ns + value, {})));
    else if (pad?.length === 6 && !['BY', 'AT'].includes(word)) at.values[word] = read(value);
  }
  await fill(space, ops);
  return { uuid: space.uuid, records: ops.length };
}

/** Polls with several hundred votes, for the view that is FOR a shape. */
async function circle() {
  const ns = 'circle://';
  const space = await client.perspective.add('Tuesday Circle (AD4M)');
  await space.registerShapes([
    shape(ns, 'Poll', { question: 'string', status: 'string' }),
    shape(ns, 'Vote', { poll: 'Poll', by: 'string', answer: 'string' }),
  ]);
  const ask = ['Shall we meet outside next week?', 'Is seven o’clock too early?', 'Do we keep the shared kitty?', 'Who brings the soup, in turn?'];
  const ops = ask.map((question, i) => create('Poll', `${ns}poll-${i}`, { question, status: i === 2 ? 'closed' : 'open' }));
  for (let i = 0; i < 240; i++) ops.push(create('Vote', `${ns}vote-${i}`, { poll: `${ns}poll-${i % 4}`, by: `did:test:member${i % 60}`, answer: ['yes', 'yes', 'no', 'not sure'][(i * 7) % 4] }));
  await fill(space, ops);
  return { uuid: space.uuid, records: ops.length };
}

/** A neighbourhood with many shapes: numbers, truth values, lists, one and many references, a reference that leads nowhere. */
async function river() {
  const ns = 'river://';
  const space = await client.perspective.add('River Watch');
  const extra = Array.from({ length: 6 }, (_, i) => shape(ns, `Extra${'ABCDEF'[i]}`, { title: 'string' }));
  await space.registerShapes([
    shape(ns, 'Place', { name: 'string', km: 'decimal', bathing: 'boolean' }),
    shape(ns, 'Person', { name: 'string', did: 'string', places: ['Place'] }),
    shape(ns, 'Observation', { title: 'string', level: 'decimal', clear: 'boolean', note: 'string', tags: 'texts', place: 'Place', seenBy: ['Person'] }),
    ...extra,
  ]);
  const places = ['Weir', 'Old mill', 'Stone bridge', 'Island', 'Boat house', 'Spring', 'Ford', 'Harbour'];
  const people = ['Mira', 'Tomas', 'Yuki', 'Lev', 'Asha', 'Joe', 'Kofi', 'Priya', 'Noor', 'Emil'];
  const ops = [
    ...places.map((name, i) => create('Place', `${ns}place-${i}`, { name, km: i * 3.5, bathing: i % 3 === 0 })),
    ...people.map((name, i) => create('Person', `${ns}person-${i}`, { name, did: `did:test:${name.toLowerCase()}`, places: [`${ns}place-${i % 8}`, `${ns}place-${(i + 3) % 8}`] })),
  ];
  for (let i = 0; i < 400; i++) {
    ops.push(create('Observation', `${ns}observation-${i}`, {
      title: `${['Heron', 'Otter', 'Foam', 'Low water', 'Kingfisher'][i % 5]} ${i + 1}`,
      level: Math.round(80 + 40 * Math.sin(i / 9)) / 100,
      clear: i % 4 !== 0,
      note: 'Seen from the "left" bank.\nWind from the west, <2 m/s>.',
      tags: ['morning', `week ${1 + (i % 52)}`],
      place: i === 7 ? `${ns}place@far#side/.x|~1` : `${ns}place-${i % 8}`,
      seenBy: [`${ns}person-${i % 10}`, `${ns}person-${(i * 3 + 1) % 10}`].filter((p, j, all) => all.indexOf(p) === j),
    }));
  }
  await fill(space, ops);
  // Its own link language on the local universe: nobody else can be there.
  const templates = await client.runtime.knownLinkLanguageTemplates();
  const lang = await client.languages.applyTemplateAndPublish(templates[0].address, JSON.stringify({ uid: randomBytes(8).toString('hex'), name: 'river' }));
  const shared = await client.neighbourhood.publishFromPerspective(space.uuid, lang.address, new Perspective([]));
  return { uuid: space.uuid, records: ops.length, shared };
}

/** Only with AD4M_BIG=n: forty shapes with n records each, to see what a level costs in a big space. */
async function big(each) {
  const ns = 'big://';
  const names = Array.from({ length: 40 }, (_, i) => `Kind${i}`);
  const space = await client.perspective.add('Big archive');
  await space.registerShapes(names.map((name, i) => shape(ns, name, { [`title${i}`]: 'string', [`note${i}`]: 'string', [`next${i}`]: names[(i + 1) % 40] })));
  const ops = names.flatMap((name, i) => Array.from({ length: each }, (_, j) => create(name, `${ns}${name}/${j}`, { [`title${i}`]: `Entry ${j}`, [`note${i}`]: 'Some words about it. '.repeat(6), [`next${i}`]: `${ns}${names[(i + 1) % 40]}/${j}` })));
  await fill(space, ops);
  return { uuid: space.uuid, records: ops.length };
}

const t0 = Date.now();
const spaces = { tools: await tools(), circle: await circle(), river: await river() };
if (process.env.AD4M_BIG) spaces.big = await big(Number(process.env.AD4M_BIG));
spaces.empty = { uuid: (await client.perspective.add('Empty notebook')).uuid, records: 0 };

// ---- a token that may only read ----

const read = (domain, can = ['READ']) => ({ with: { domain, pointers: ['*'] }, can });
const auth = { appName: 'Coasys Browser', appDesc: 'Shows this agent’s spaces, read only', appDomain: 'browser.coasys.org', capabilities: [read('agent'), read('perspective', ['READ', 'SUBSCRIBE'])] };
const requestId = await client.agent.requestCapability(auth);
const code = await client.agent.permitCapability(JSON.stringify({ requestId, auth }));
const token = await client.agent.generateJwt(requestId, code);
writeFileSync(file, JSON.stringify({ url, pid: child.pid, admin: env.AD4M_ADMIN_CREDENTIAL, token, me, spaces }), { mode: 0o600 });
console.log(`${url}, pid ${child.pid}, ${Object.values(spaces).reduce((n, s) => n + s.records, 0)} records in ${Date.now() - t0} ms`);
client.close();
process.exit(0);
