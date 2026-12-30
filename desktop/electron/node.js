/**
 * The node of this app: its own executor, on its own folder and port, from start to stop. Only a process that was started
 * here is ever stopped. We's `executorProcess.js` says how an executor ends and how it is asked to.
 */
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import net from 'node:net';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

import { keep } from './folder.js';
import { ask } from './line.js';
import { openExecutorLog } from './we/executorLog.js';
import { afterExecutorExit, crashBackoff, custodyCredentialLine, EXIT, outputClosed, outputTail, stopChild, waitForExecutorReady } from './we/executorProcess.js';
import { startCustody, superviseCustody } from './we/custodySidecar.js';
import { executorSpawnEnv } from './we/ipcSender.js';
import { opened, room } from './care.js';
import { meter } from './load.js';
import { pageOpener } from './pageOpener.js';
import { repin } from './repin.js';

/** How long a first start may spend making the node's folder. The same order as the wait for that first start to answer. */
export const INIT_TIMEOUT_MS = 600_000;
/** The most one pipe of that init may hold, as `spawnSync`'s `maxBuffer` did. */
const INIT_MAX_BUFFER = 1 << 24;

const free = (port) => new Promise((ok) => {
  const s = net.createServer();
  s.once('error', () => ok(false));
  s.listen(port, '127.0.0.1', () => s.close(() => ok(true)));
});
/** Away from 12000 to 13000, where other nodes are, and from the ports the system gives out by itself. */
const some = () => 20_000 + Math.floor(Math.random() * 10_000);

/** The environment of this app, without what is meant for another executor and without what the AppImage put there for itself. */
export function cleanEnv(env = process.env) {
  const mount = env.APPDIR;
  const out = {};
  for (const [k, v] of Object.entries(env)) {
    if (/^(AD4M_|COASYS_BROWSER_|ELECTRON_|APPDIR$|APPIMAGE$|ARGV0$|OWD$|RUST_LOG$)/.test(k)) continue;
    if (!mount || !v.includes(mount)) out[k] = v;
    else {
      const rest = v.split(':').filter((p) => p && !p.startsWith(mount)).join(':');
      if (rest) out[k] = rest;
    }
  }
  return out;
}

/** The spaces the node has, read from its database while it is off. Nothing when it can not be read, as after a crash in the middle of a write. */
export function spacesIn(file) {
  if (!existsSync(file)) return [];
  let db;
  try {
    db = new DatabaseSync(file, { readOnly: true });
    return db.prepare('SELECT uuid FROM perspective_handle').all().map((r) => r.uuid);
  } catch {
    return undefined;
  } finally {
    db?.close();
  }
}
/**
 * The node answers before it has opened its spaces, and tells nobody of the private ones that come later: a page that asked
 * too early would never show them. Answers those that did not open: when nothing more came for `quiet`, it goes on without.
 * With `any` it is not known which there are, and it waits for that quiet.
 */
export async function allOpen(spaces, list, quiet = 10_000, any = false) {
  let shut = spaces;
  let many = 0;
  for (let end = Date.now() + quiet; ; await new Promise((r) => setTimeout(r, 100))) {
    const open = new Set(await list());
    const now = spaces.filter((u) => !open.has(u));
    if (now.length < shut.length || open.size > many) end = Date.now() + quiet;
    [shut, many] = [now, open.size];
    if ((!any && !shut.length) || Date.now() > end) return shut;
  }
}

export class Node {
  /** `off` | `starting` | `running` | `stopping` | `failed`. `lines` are its last words when it ended by itself. */
  state = { phase: 'off', words: '', lines: [], first: false };
  #proc;
  /** The `init` child, while a first start is making the folder. Separate from the running node. */
  #initProc;
  #log;
  #tail = outputTail(40);
  #backoff = crashBackoff({ limit: 3 });
  #timer;
  #busy = Promise.resolve();
  #over = false;
  /** The keeper of the person's master key, beside the node while it runs (We's `custodySidecar.js`). */
  #custody;
  #pages;

  /** `secret()` answers the passphrase, `tell` is called with every new state. */
  constructor({ folder, bin, empty, keeper, version, commit, universe, secret, tell, holochain = true, extra = {}, browse = () => {}, initTimeout = INIT_TIMEOUT_MS }) {
    Object.assign(this, { folder, bin, empty, keeper, executor: version, commit, universe, secret, tell, holochain, extra, browse, initTimeout });
  }
  #set(phase, words = '', lines = []) {
    this.state = { ...this.state, phase, words, lines };
    this.#log?.host('info', `${phase}${words ? `: ${words}` : ''}`);
    this.tell(this.state);
  }
  /** Start and stop come one after the other, however fast somebody presses. */
  #turn(work) {
    const now = this.#busy.then(work);
    this.#busy = now.catch(() => {});
    return now;
  }
  start = () => this.#turn(() => (this.#proc || this.#over ? undefined : this.#start()));
  stop = () => {
    // The turn waits for a start that is already under way. An init can take ten minutes, so kill it before that wait.
    this.#killInit();
    return this.#turn(async () => {
      clearTimeout(this.#timer);
      const proc = this.#proc;
      this.#proc = undefined;
      await this.#letGo();
      if (proc) {
        this.#set('stopping');
        await stopChild(proc);
      }
      this.#set('off');
      this.#log?.close();
      this.#log = undefined;
    });
  };
  restart = () => this.stop().then(this.start);
  /** The program ends. A start that is under way is not waited for. */
  async end() {
    this.#over = true;
    clearTimeout(this.#timer);
    this.#killInit();
    const proc = this.#proc;
    this.#proc = undefined;
    await this.#letGo();
    if (proc) await stopChild(proc);
    await this.stop();
  }

  #meter = meter();
  /** What it takes of this machine now. */
  load = () => (this.#proc ? this.#meter(this.#proc.pid, this.folder.root, this.since) : {});

  /** The keeper, while it answers. */
  custody = () => this.#custody?.current() ?? null;
  async #letGo() {
    const had = this.#custody;
    this.#custody = undefined;
    this.onKeeper?.(false);
    this.#pages?.close();
    this.#pages = undefined;
    await had?.stop();
  }
  /**
   * It gets a folder of its own, and no way to the keyring: We's development app keeps its keys there under the same
   * names. So a master key is always in a file here, sealed with the passphrase the person chose for it.
   */
  #keep(port, credential) {
    if (!existsSync(this.keeper)) return;
    const log = this.#log;
    const clean = cleanEnv();
    this.#pages?.close();
    this.#pages = pageOpener({ dir: path.join(this.folder.root, 'pages'), universe: this.universe, open: this.browse, env: clean, log: (l) => log?.host('warn', l) });
    const baseEnv = { ...clean, ...this.#pages.env, DBUS_SESSION_BUS_ADDRESS: 'disabled:' };
    this.#custody = superviseCustody({
      log: (l) => log?.host('warn', l),
      start: ({ onExit }) => startCustody({ binary: this.keeper, executorPort: port, universe: this.universe, credential, baseEnv, dir: this.folder.custody, log: (l) => log?.host('info', l), onExit }),
    });
    this.onKeeper?.(true);
  }

  async #start() {
    clearTimeout(this.#timer);
    const { data, config, logs, port: portFile, ai } = this.folder;
    this.#log?.close();
    mkdirSync(logs, { recursive: true, mode: 0o700 });
    this.#log = openExecutorLog(logs);
    this.#tail = outputTail(40);
    this.state.first = !existsSync(path.join(data, 'mainnet_seed.seed'));
    this.#set('starting', this.state.first ? 'Making a place for your node. This can take a few minutes on a slow computer.' : 'Starting your node');
    try {
      room(this.folder.root);
      const over = opened(this.folder, this.executor);
      const { passphrase } = this.secret();
      const env = { ...cleanEnv(), ...this.extra };
      if (over) this.#log?.host('info', over);
      if (this.state.first) {
        const init = await this.#init(data, env);
        for (const out of [init.stdout, init.stderr]) if (out) this.#log?.write(out), this.#tail.push(out);
        if (init.status !== 0) throw new Error(`Its folder could not be made: ${init.error?.message ?? `it ended with ${init.status ?? init.signal}`}`);
        // Its tables, with nothing in them, as this same executor makes them (`scripts/empty.mjs`): that is most of a first start.
        const base = path.join(data, 'ad4m_db.sqlite');
        if (existsSync(this.empty) && !existsSync(base)) copyFileSync(this.empty, base);
      }
      const pinned = repin(data, this.commit, this.universe);
      if (pinned) this.#log?.host('warn', pinned);
      if (this.state.first) this.#set('starting', 'Your node opens its database and the languages it speaks');
      // Once. From then on it is the node's, and written by its settings page. Nobody gets in without being asked for.
      if (!existsSync(config)) keep(config, { auto_permit_cap_requests: false, mcp_enabled: false, local_ai_dir: ai });
      // The same port as the last time, when it is free: what the browser keeps of a place goes by it.
      const spaces = spacesIn(path.join(data, 'ad4m_db.sqlite'));
      let port = existsSync(portFile) ? Number(readFileSync(portFile, 'utf8')) : some();
      for (let i = 0; ; i++) {
        if (this.#over) throw new Error('This program ends');
        if (i > 20) throw new Error('There is no free port');
        if (!(await free(port))) { port = some(); continue; }
        const code = await this.#run(port, env);
        if (code === undefined) break;
        if (code !== EXIT.PORT_TAKEN) throw new Error(ended(code, this.folder));
        port = some();
      }
      writeFileSync(portFile, String(port), { mode: 0o600 });
      const status = await ask(this.access, 'agent.status');
      if (!status.isInitialized) {
        this.#set('starting', 'Making your agent');
        await ask(this.access, 'agent.generate', { passphrase }, 120_000);
      } else if (!status.isUnlocked) {
        this.#set('starting', 'Unlocking your agent');
        await ask(this.access, 'agent.unlock', { passphrase, holochain: this.holochain }, 120_000);
      }
      if (!(await ask(this.access, 'agent.status')).isUnlocked) throw new Error('Your agent could not be unlocked');
      if (spaces?.length !== 0) {
        this.#set('starting', 'Opening your spaces');
        const shut = await allOpen(spaces ?? [], async () => (await ask(this.access, 'perspective.all')).map((p) => p.uuid), spaces ? 10_000 : 3000, !spaces);
        if (shut.length) this.#log?.host('warn', `the node did not open ${shut.length} of ${spaces.length} spaces: ${shut.join(', ')}`);
      }
      this.version = await ask(this.access, 'runtime.info').catch(() => undefined);
      this.#keep(new URL(this.access.url).port, this.keeperKey);
      this.since = Date.now();
      this.#set('running');
    } catch (e) {
      this.#killInit();
      const proc = this.#proc;
      this.#proc = undefined;
      await this.#letGo();
      if (proc) await stopChild(proc);
      this.#set('failed', e.message, this.#tail.lines());
      throw e;
    }
  }

  /** Stop an `init` that is still making the folder. It is its own process group, so its children go with it. */
  #killInit(proc = this.#initProc) {
    if (!proc || proc.exitCode !== null || proc.signalCode !== null) return;
    try { process.kill(-proc.pid, 'SIGKILL'); } catch { try { proc.kill('SIGKILL'); } catch { /* already gone */ } }
  }
  /**
   * Make the folder. Async, so the window keeps answering while it runs. The same arguments and environment as before,
   * and the same cap on each pipe. Past {@link INIT_TIMEOUT_MS} the child is killed and the start ends in `failed`,
   * with the last of what it printed.
   */
  #init(data, env) {
    const proc = spawn(this.bin, ['init', '--data-path', data, '--universe', this.universe], { env, detached: true, stdio: ['ignore', 'pipe', 'pipe'] });
    this.#initProc = proc;
    const bags = { stdout: [], stderr: [] };
    const size = { stdout: 0, stderr: 0 };
    let overflow = false;
    const take = (name) => (chunk) => {
      if (overflow) return;
      const buf = Buffer.from(chunk);
      const room = INIT_MAX_BUFFER - size[name];
      if (room <= 0) { overflow = true; this.#killInit(proc); return; }
      const slice = buf.length > room ? buf.subarray(0, room) : buf;
      bags[name].push(slice);
      size[name] += slice.length;
      if (slice.length < buf.length) { overflow = true; this.#killInit(proc); }
    };
    proc.stdout?.on('data', take('stdout'));
    proc.stderr?.on('data', take('stderr'));
    let timedOut = false;
    let timer;
    let late;
    return new Promise((resolve) => {
      let settled = false;
      const finish = (status, error, signal) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        clearTimeout(late);
        if (this.#initProc === proc) this.#initProc = undefined;
        // A killed init may already have written the seed. Left there, the next start skips init and the folder stays half made.
        if (signal || timedOut) rmSync(path.join(data, 'mainnet_seed.seed'), { force: true });
        resolve({ status, signal, error, stdout: Buffer.concat(bags.stdout).toString('utf8'), stderr: Buffer.concat(bags.stderr).toString('utf8') });
      };
      proc.on('error', (error) => finish(null, error, null));
      proc.on('close', (code, signal) => {
        const error = timedOut ? new Error('it took too long') : overflow ? Object.assign(new Error('stdout maxBuffer length exceeded'), { code: 'ERR_CHILD_PROCESS_STDIO_MAXBUFFER' }) : null;
        finish(timedOut ? null : code, error, signal);
      });
      timer = setTimeout(() => {
        timedOut = true;
        this.#killInit(proc);
        late = setTimeout(() => finish(null, new Error('it took too long'), 'SIGKILL'), 2_000);
      }, this.initTimeout);
    });
  }

  /** Nothing when it answers, or the code it ended with before. */
  async #run(port, env) {
    // Another one for every start. It is in the environment, which only this user can read, and not in the command line.
    this.keeperKey = randomBytes(32).toString('hex');
    this.access = { url: `http://127.0.0.1:${port}`, token: randomBytes(32).toString('hex') };
    this.tell(this.state);
    const { data, config, logs } = this.folder;
    // Holochain's own doors: the usual ones belong to whatever other node runs here.
    const doors = [];
    for (let i = 0; doors.length < 2 && i < 40; i++) { const p = some(); if (p !== port && !doors.includes(p) && (await free(p))) doors.push(p); }
    const args = ['run', '--port', String(port), '--hc-admin-port', String(doors[0]), '--hc-app-port', String(doors[1]), '--localhost', 'true', '--app-data-path', data, '--universe', this.universe, '--config', config, '--log-dir', path.join(logs, 'node'), '--watch-stdin', 'true', '--custody-channel', 'true', '--run-dapp-server', 'false', ...(this.holochain ? ['--connect-holochain', 'true'] : ['--run-holochain', 'false'])];
    const proc = (this.#proc = spawn(this.bin, args, { detached: true, stdio: ['pipe', 'pipe', 'pipe'], env: executorSpawnEnv(env, this.access.token), cwd: this.folder.root }));
    const at = Date.now();
    const [log, tail, done] = [this.#log, this.#tail, outputClosed(proc)];
    proc.stdin.on('error', () => {});
    proc.stdin.write(custodyCredentialLine(this.keeperKey, this.access.token));
    for (const out of [proc.stdout, proc.stderr]) out.on('data', (d) => (log?.write(d), tail.push(d)));
    let failed;
    proc.on('error', (e) => (failed = e));
    let up = false;
    proc.on('exit', (code, signal) => {
      // It can fall over in its last moment, after all was closed and it wrote how it ends: then that counts.
      const meant = signal && /Graceful shutdown complete, exiting with (\d+)/.exec(this.lines(4).join('\n'));
      if (meant) log?.host('warn', `the node's process ended with ${signal} after it had closed everything`), ([code, signal] = [Number(meant[1]), null]);
      const next = afterExecutorExit({ current: this.#proc === proc, quitting: false, appUp: up, startedAt: at, code, signal }, this.#backoff);
      if (signal) log?.host('warn', `the node's process ended with ${signal}`);
      if (['stopped', 'leave'].includes(next.action)) return;
      this.#proc = undefined;
      void this.#letGo();
      void done().then(() => {
        const again = next.action === 'restart';
        const words = code === EXIT.RESTART ? 'It starts again, as it was asked to' : next.action === 'done' ? 'Something stopped the node' : `${ended(code, this.folder, signal)}${again ? ' It is started again.' : ''}`;
        this.#set(again ? 'starting' : 'failed', words, code === EXIT.RESTART ? [] : this.#words());
        if (again && !this.#over) this.#timer = setTimeout(() => void this.start().catch(() => {}), next.delayMs ?? 0);
      });
    });
    const gone = () => failed || proc.exitCode !== null || proc.signalCode !== null;
    try {
      await waitForExecutorReady(port, { gone, interval: 100, timeoutMs: this.state.first ? 600_000 : 120_000 });
      up = true;
      return undefined;
    } catch (e) {
      if (failed) throw failed;
      if (!gone()) throw e;
      await done();
      this.#proc = undefined;
      return proc.exitCode ?? -1;
    }
  }
  /** The last it said: of its own log, and after it what came out of it when it ended. */
  #words = () => [...this.lines(30), ...this.#tail.lines().slice(-15)].slice(-40);

  /** The last lines of the log of this run, or of the last one. */
  lines(many) {
    const read = (f) => {
      try {
        const text = readFileSync(f, 'utf8');
        return text.slice(-400_000).split('\n').filter((l) => l.trim());
      } catch {
        return [];
      }
    };
    const own = read(path.join(this.folder.logs, 'node', 'executor-0.log'));
    // Both begin their lines with the time, so what this app did stands between what the node said.
    const host = read(path.join(this.folder.logs, 'ad4m.log')).filter((l) => /^\[[^\]]+ HOST/.test(l)).map((l) => l.replace(/^\[(\S+) HOST( \w+)?\]/, '$1$2 this app:'));
    return [...own, ...host].map((l, i) => [stamp(l), i, l]).sort((a, b) => (a[0] && b[0] ? (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : a[1] - b[1]) : a[1] - b[1])).slice(-many).map((x) => x[2]);
  }
}
const stamp = (l) => /\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?/.exec(l)?.[0] ?? '';

/** Why it ended, in words. */
function ended(code, folder, signal) {
  if (code === EXIT.CONFIG_REFUSED) return `The node does not take one of its settings. They are in ${folder.config}.`;
  if (code === EXIT.DATA_FOLDER_BUSY) return `Another program is using the data of this node, in ${folder.data}.`;
  return `The node ended by itself (${signal ?? `code ${code}`}).`;
}
