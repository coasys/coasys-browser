/**
 * A throwaway world for the bot check: an identity store, a link server, and hosts on 127.0.0.1.
 * Ports stay in 19200–19299. Folders stay under /tmp/botof-worlds. Adapted from the rehearsal
 * world (identity store, holder, one key log for a person and a bot). Nothing here is run from
 * the rehearsal folder.
 *
 *   AD4M_EXECUTOR        this box's executor. Default: the staging.31 AppImage binary
 *   AD4M_IDENTITY_STORE  the identity-store binary. Its database is under /tmp, not beside the binary
 *   AD4M_LINKS           link-server dist/index.js
 *   AD4M_HOLDER          examples/holder, the stand-in for the desktop app
 *   LINK_BUNDLE          the built server link language
 */
import { execFileSync, spawn } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, mkdirSync, mkdtempSync, openSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';

const require = createRequire(new URL('../web/package.json', import.meta.url));
const { Ad4mClient, Literal, Perspective } = require('@coasys/ad4m');

export const BIN = process.env.AD4M_EXECUTOR ?? '/tmp/ids25-app/squashfs-root/resources/ad4m-executor';
export const STORE_BIN = process.env.AD4M_IDENTITY_STORE ?? '/mnt/hdd/work/target-rv2455/debug/identity-store';
export const LINKS = process.env.AD4M_LINKS ?? '/home/marvin/ci-light-4/link-server/dist/index.js';
export const HOLDER = process.env.AD4M_HOLDER ?? '/home/marvin/ci-light-4/target/release/examples/holder';
export const BUNDLE = process.env.LINK_BUNDLE ?? '/home/marvin/ci-light-4/bootstrap-languages/server-link-language/build/bundle.js';

/** Every port this world binds. Executor, store and link server, all inside the allowed range. */
export const PORTS = {
  store: 19204,
  links: 19205,
  mira: { api: 19220, hcAdmin: 19221, hcApp: 19222, sfu: 19223, tls: 19224 },
  eve: { api: 19230, hcAdmin: 19231, hcApp: 19232, sfu: 19233, tls: 19234 },
  bot: { api: 19240, hcAdmin: 19241, hcApp: 19242, sfu: 19243, tls: 19244 },
};

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export const poll = async (f, ms, every = 200) => {
  for (const t = Date.now(); Date.now() - t < ms; await wait(every)) {
    const v = await Promise.resolve().then(f).catch(() => undefined);
    if (v) return v;
  }
  return undefined;
};

const B58 = '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';
const base58 = (b) => { let n = BigInt(`0x${b.toString('hex')}`), o = ''; for (; n; n /= 58n) o = B58[Number(n % 58n)] + o; return o; };
const bundled = (t) => `Qmz${base58(Buffer.concat([Buffer.from([1, 0, 0x12, 0x20]), createHash('sha256').update(t, 'utf8').digest()]))}`;

function assertRange() {
  const ports = [PORTS.store, PORTS.links, ...Object.values(PORTS.mira), ...Object.values(PORTS.eve), ...Object.values(PORTS.bot)];
  for (const p of ports) {
    if (p < 19200 || p > 19299) throw new Error(`port ${p} is outside 19200-19299`);
    if (p >= 16900 && p <= 16999) throw new Error(`port ${p} is in the rehearsal range 16900-16999`);
  }
  if (new Set(ports).size !== ports.length) throw new Error('two of the world ports are the same');
}

const need = (file, what) => { if (!existsSync(file)) throw new Error(`MISSING: ${what} is not at ${file}`); };

/** Last lines of a log, with a store key cut out. */
const tail = (file) => {
  try { return readFileSync(file, 'utf8').slice(-500).replace(/store-key \S+/g, 'store-key …'); } catch { return ''; }
};

/**
 * Start the store, the link server, and the helpers that make a person or a bot.
 * `stop` ends every process this started. The folder stays when `keep` is set.
 */
export async function makeWorld() {
  assertRange();
  for (const [file, what] of [[BIN, 'ad4m-executor'], [STORE_BIN, 'identity-store'], [LINKS, 'link server'], [HOLDER, 'holder'], [BUNDLE, 'server link language bundle']]) need(file, what);
  mkdirSync('/tmp/botof-worlds', { recursive: true });
  const dir = mkdtempSync('/tmp/botof-worlds/botof-');
  const kids = [];
  const t0 = Date.now();
  const say = (s) => console.log(`${((Date.now() - t0) / 1000).toFixed(1).padStart(6)} s  ${s}`);
  const log = (n) => openSync(path.join(dir, `${n}.log`), 'w', 0o600);
  const start = (bin, args, env, stdio) => {
    const c = spawn('nice', ['-n', '19', bin, ...args], { cwd: dir, env: { ...process.env, ...env, AD4M_UNIVERSE: 'local' }, stdio });
    if (c.stdin) c.stdin.on('error', () => {});
    kids.push(c);
    return c;
  };
  const line = (c, re, errLog) => new Promise((ok, no) => {
    c.once('exit', () => no(new Error(`it ended\n${tail(errLog)}`)));
    readline.createInterface({ input: c.stdout }).on('line', (l) => { const m = l.match(re); if (m) ok(m); });
  });

  /** Languages, neighbourhoods and profiles, shared as files so each host sees the same names. */
  const share = (data) => {
    const seed = JSON.parse(readFileSync(path.join(data, 'mainnet_seed.seed'), 'utf8'));
    for (const [a, w] of [[bundled(seed.languageLanguageBundle), 'languages'], [seed.neighbourhoodLanguage, 'neighbourhoods'], [seed.agentLanguage, 'profiles']]) {
      const s = path.join(dir, 'shared', w), at = path.join(data, 'ad4m', 'languages', a);
      mkdirSync(s, { recursive: true }); mkdirSync(at, { recursive: true });
      writeFileSync(path.join(at, 'settings.json'), JSON.stringify({ storagePath: s }));
    }
  };

  mkdirSync(`${dir}/store`);
  const storeLog = path.join(dir, 'store.err');
  const store = start(STORE_BIN, ['serve'], {
    IDENTITY_STORE_DB: `${dir}/store/s.sqlite`, IDENTITY_STORE_KEY: `${dir}/store/key`,
    IDENTITY_STORE_LISTEN: `127.0.0.1:${PORTS.store}`, POW_BITS: '8', IDENTITY_BURST: '100',
  }, ['ignore', 'pipe', openSync(storeLog, 'w', 0o600)]);
  const [, storeUrl, storeKey] = await line(store, /listening on (\S+) store-key (\S+)/, storeLog);
  if (!storeUrl.startsWith('http://127.0.0.1:')) throw new Error(`the identity store is not on loopback: ${storeUrl}`);
  start(process.execPath, [LINKS, '--port', String(PORTS.links), '--data', `${dir}/links`], { AUTO_ADMIT: 'true' }, ['ignore', log('links'), log('links-err')]);
  const linkUrl = `http://127.0.0.1:${PORTS.links}`;
  if (!(await poll(() => fetch(`${linkUrl}/health`).then((r) => r.ok), 20_000, 100))) throw new Error(`no link server, see ${dir}/links-err.log\n${tail(path.join(dir, 'links-err.log'))}`);
  const ids = { AD4M_IDENTITY_STORE_URL: storeUrl, AD4M_IDENTITY_STORE_KEYS: storeKey, AD4M_JOINS_PER_HOUR: '1000' };

  const runArgs = (data, ports) => ['run', '--app-data-path', data, '--port', String(ports.api), '--hc-admin-port', String(ports.hcAdmin), '--hc-app-port', String(ports.hcApp), '--tls-port', String(ports.tls), '--language-language-only', 'false', '--run-dapp-server', 'false', '--run-holochain', 'false', '--enable-mcp', 'false', '--localhost', 'true', '--sfu-bind-addr', '127.0.0.1', '--sfu-udp-port', String(ports.sfu), '--watch-stdin', 'true', '--exit-with-parent', 'true'];

  /** A person: their own host, and a holder that stands for the desktop app (`connect`, `create`, `open`, `confirm`, `revoke`). */
  async function person(name, ports) {
    const data = path.join(dir, name);
    mkdirSync(data);
    const admin = randomBytes(24).toString('hex');
    const env = { ...ids, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: `${data}/xdg`, AD4M_ADMIN_CREDENTIAL: admin };
    execFileSync('nice', ['-n', '19', BIN, 'init', '--data-path', data, '--universe', 'local'], { env: { ...process.env, ...env }, stdio: 'ignore' });
    share(data);
    const out = log(name);
    const child = start(BIN, runArgs(data, ports), env, ['pipe', out, out]);
    const file = path.join(dir, `${name}.log`);
    if (!(await poll(() => child.exitCode !== null || readFileSync(file, 'utf8').includes('API server starting on'), 180_000, 100)) || child.exitCode !== null) throw new Error(`${name} did not start, see ${file}\n${tail(file)}`);
    const url = `http://127.0.0.1:${ports.api}`;
    const client = new Ad4mClient(url, admin);
    await client.agent.generate('throwaway');
    const holderErr = log(`${name}-holder`);
    const holder = start(HOLDER, [], {}, ['pipe', 'pipe', holderErr]);
    const answers = readline.createInterface({ input: holder.stdout })[Symbol.asyncIterator]();
    const ask = async (m) => {
      holder.stdin.write(`${JSON.stringify(m)}\n`);
      let timer;
      const next = await Promise.race([
        answers.next(),
        new Promise((_, no) => { timer = setTimeout(() => no(new Error(`holder ${name} gave no answer to ${m.cmd}`)), 60_000); }),
      ]).finally(() => clearTimeout(timer));
      if (!next.value) throw new Error(`holder ${name} closed on ${m.cmd}, see ${dir}/${name}-holder.log`);
      const a = JSON.parse(next.value);
      if (a?.error) throw new Error(String(a.error));
      return a;
    };
    await ask({ cmd: 'connect', url, token: admin });
    const { did } = await ask({ cmd: 'create' });
    await client.agent.mutatePublicPerspective({ additions: [{ source: 'we://profile', predicate: 'we://first_name', target: Literal.from(name).toUrl() }], removals: [] });
    say(`${name} has a host and an identity`);
    return { name, url, admin, client, ask, did, storeUrl };
  }

  /** A bot's host: its own key, in the same identity store, with no person until a claim. */
  async function bot(ports) {
    const home = path.join(dir, 'bot');
    const data = path.join(home, 'node');
    mkdirSync(data, { recursive: true });
    const admin = randomBytes(24).toString('hex');
    const env = { ...ids, HOME: data, AD4M_UNIVERSE: 'local', RUST_LOG: 'info', XDG_DATA_HOME: path.join(data, 'xdg'), AD4M_ADMIN_CREDENTIAL: admin };
    execFileSync('nice', ['-n', '19', BIN, 'init', '--data-path', data, '--universe', 'local'], { env: { ...process.env, ...env }, stdio: 'ignore' });
    share(data);
    const out = log('bot');
    const child = start(BIN, runArgs(data, ports), env, ['pipe', out, out]);
    const file = path.join(dir, 'bot.log');
    if (!(await poll(() => child.exitCode !== null || readFileSync(file, 'utf8').includes('API server starting on'), 180_000, 100)) || child.exitCode !== null) throw new Error(`the bot did not start, see ${file}\n${tail(file)}`);
    const url = `http://127.0.0.1:${ports.api}`;
    const client = new Ad4mClient(url, admin);
    await client.agent.generate('throwaway');
    const did = (await client.agent.me()).did;
    await client.agent.mutatePublicPerspective({ additions: [{ source: 'we://profile', predicate: 'we://first_name', target: Literal.from('Data').toUrl() }], removals: [] });
    say('Data the bot has a host and a key');
    return { name: 'Data', url, admin, client, did, data };
  }

  /** A shared place of `who`, after `prepare` has written its shapes. */
  async function place(who, prepare) {
    const p = await who.client.perspective.add('Garden');
    if (prepare) await prepare(p);
    const server = await who.client.languages.publish(BUNDLE, { name: 'server-link-language', description: '', possibleTemplateParams: ['SERVER_URL', 'UID'], sourceCodeLink: '' });
    const lang = await who.client.languages.applyTemplateAndPublish(server.address, JSON.stringify({ SERVER_URL: linkUrl, UID: randomBytes(8).toString('hex'), name: 'garden' }));
    const url = await who.client.neighbourhood.publishFromPerspective(p.uuid, lang.address, new Perspective([]));
    say('the garden is shared');
    return { uuid: p.uuid, url };
  }

  /** Record an operator on a host that is already running. The seed stays. */
  function operator(data, did) {
    execFileSync('nice', ['-n', '19', BIN, 'init', '--data-path', data, '--universe', 'local', '--operator', did], { stdio: 'ignore' });
  }

  let stopped = false;
  async function stop({ keep = false } = {}) {
    if (stopped) return;
    stopped = true;
    for (const c of kids) { try { c.stdin?.end(); } catch { /* already closed */ } try { c.kill('SIGTERM'); } catch { /* already gone */ } }
    await poll(() => kids.every((c) => c.exitCode !== null || c.signalCode !== null), 12_000, 100);
    for (const c of kids) if (c.exitCode === null && c.signalCode === null) { try { c.kill('SIGKILL'); } catch { /* already gone */ } }
    if (!keep) rmSync(dir, { recursive: true, force: true });
  }
  return { dir, say, linkUrl, person, bot, place, operator, stop, Ad4mClient, Literal };
}
