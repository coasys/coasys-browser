/**
 * A model for writing that the person chose. The executor sets up the one it picks itself and has no call to name another;
 * but it runs whatever stands in its selection, from files that are in its store. So the program around it fetches the
 * chosen file from the executor's own list, checks its sum, and enters it there. All else is the executor's: the program
 * that runs models, the other models, starting, registering.
 */
import { createHash } from 'node:crypto';
import { createReadStream, createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { once } from 'node:events';

import { freeAt, size } from './care.js';
import { ask, line } from './line.js';

/** Left free on the disk after a download. */
const SPARE = 2e9;
/** So long without a byte, and a download has broken off. */
const IDLE = 60_000;

const read = (file) => { try { return JSON.parse(readFileSync(file, 'utf8')); } catch { return undefined; } };
const whole = (file, m) => existsSync(file) && statSync(file).size === m.size && (existsSync(`${file}.sha256`) ? readFileSync(`${file}.sha256`, 'utf8').trim() === m.sha256 : false);

/** One file, from where the last try ended. It gets its name only when all of it is there and right. */
export async function fetchFile({ url, sha256, size: all }, to, { get, signal, told }) {
  const part = `${to}.part`;
  mkdirSync(path.dirname(to), { recursive: true });
  let have = existsSync(part) ? statSync(part).size : 0;
  if (have > all) rmSync(part), (have = 0);
  let sum = createHash('sha256');
  if (have) for await (const c of createReadStream(part)) { signal.throwIfAborted(); sum.update(c); }
  if (have < all) {
    const quiet = new AbortController();
    let timer;
    const still = () => { clearTimeout(timer); timer = setTimeout(() => quiet.abort(new Error('timed out: nothing came for a minute')), IDLE); };
    still();
    try {
      const res = await get(url, { headers: have ? { Range: `bytes=${have}-` } : {}, signal: AbortSignal.any([signal, quiet.signal]) });
      if (!res.ok) throw new Error(`${new URL(url).host} answered ${res.status}`);
      if (have && res.status !== 206) (have = 0), (sum = createHash('sha256'));
      const out = createWriteStream(part, { flags: have ? 'a' : 'w', mode: 0o600 });
      const broken = once(out, 'error').then(([e]) => { throw e; });
      broken.catch(() => {});
      for await (const c of res.body) {
        still();
        sum.update(c);
        have += c.length;
        if (!out.write(c)) await Promise.race([once(out, 'drain'), broken]);
        told(have);
      }
      await Promise.race([new Promise((ok) => out.end(ok)), broken]);
    } finally {
      clearTimeout(timer);
    }
  }
  if (have !== all) throw new Error(`connection to ${new URL(url).host} reset: ${have} of ${all} bytes`);
  if (sum.digest('hex') !== sha256) {
    rmSync(part, { force: true });
    throw new Error('The file is another one than it should be, and was thrown away');
  }
  renameSync(part, to);
  writeFileSync(`${to}.sha256`, sha256);
}

export class Models {
  /** `phase`: '' | 'download' | 'start'. `problem` is why the last one ended. */
  now = { phase: '', id: '', done: 0, total: 0, problem: '' };
  #stop;
  #at = 0;
  /** `node` answers `{ access, folder }`, `get` fetches over the network as the window does. */
  constructor({ list, node, get, tell }) {
    Object.assign(this, { list, node, get, tell });
  }
  #set(more, always = true) {
    this.now = { ...this.now, ...more };
    if (!always && Date.now() - this.#at < 250) return;
    this.#at = Date.now();
    this.tell();
  }
  #selection = () => path.join(this.node.folder.data, 'local-ai', 'selection.json');
  /** What there is to choose from, and what is here of it. */
  choices(store) {
    const chosen = read(this.#selection())?.models?.find((m) => m.service === 'llm')?.modelId;
    return this.list.map(({ id, size, memory, licence, params, ...m }) => ({ id, size, memory, licence, params, here: Boolean(store) && whole(path.join(store, 'models', path.basename(new URL(m.url).pathname)), { size, sha256: m.sha256 }), on: chosen === id }));
  }
  stop() {
    this.#stop?.abort(new Error('stopped'));
  }
  /**
   * Fetches `id` and has the node run it, beside the models for `others` (`embeddings`, `stt`) and those that run already.
   * Without an `id` what is chosen stays.
   */
  async use(id, others = []) {
    if (this.now.phase) throw new Error('A model is being fetched already');
    const status = await ask(this.node.access, 'ai.localStatus');
    if (status.installing) throw new Error('The node is setting up models already');
    const had = read(this.#selection());
    const model = id ? this.list.find((m) => m.id === id) : this.list.find((m) => m.id === had?.models?.find((x) => x.service === 'llm')?.modelId);
    if (id && !model) throw new Error('This model is not in the list');
    const file = model && path.join(status.storageDir, 'models', path.basename(new URL(model.url).pathname));
    const missing = model && !whole(file, model) ? model.size - (existsSync(`${file}.part`) ? statSync(`${file}.part`).size : 0) : 0;
    if (missing && freeAt(this.node.folder.root) < missing + SPARE) throw new Error(`There is not enough room: ${size(missing + SPARE)} are needed, and ${size(freeAt(this.node.folder.root))} are free`);
    const signal = (this.#stop = new AbortController()).signal;
    this.#set({ phase: 'download', id: model?.id ?? '', done: 0, total: missing, problem: '' });
    void this.#work(model, file, missing, had, others, signal).then(() => this.#set({ phase: '', problem: '' }), (e) => this.#set({ phase: '', problem: signal.aborted ? '' : String(e.message ?? e) + (e.cause?.message ? `: ${e.cause.message}` : '') }));
  }
  async #work(model, file, missing, had, others, signal) {
    const rest = new Set([...(had?.models ?? []).map((m) => m.service).filter((s) => s !== 'llm'), ...others]);
    // The program that runs models comes with a model of the executor's own choice: the smallest, for searching.
    if (model && !had?.runtimes?.some((r) => r.provider === 'llama-server')) rest.add('embeddings');
    const more = [...rest].filter((s) => !had?.models?.some((m) => m.service === s));
    if (more.length) {
      const l = await line(this.node.access);
      try {
        const work = l.ask('ai.localInstall', { services: [...rest], start: false }, 0);
        const stop = () => void l.ask('request.cancel', { targetId: work.id }).answer.catch(() => {});
        signal.addEventListener('abort', stop);
        await work.answer;
      } finally {
        l.close();
      }
      signal.throwIfAborted();
      // It wrote its selection anew, without the one that was chosen here.
      this.#enter(had?.models?.find((m) => m.service === 'llm'));
    }
    if (model) {
      if (!whole(file, model)) {
        const before = model.size - missing;
        await fetchFile(model, file, { get: this.get, signal, told: (have) => this.#set({ done: have - before }, false) });
      }
      this.#enter({ service: 'llm', modelId: model.id, provider: 'llama-server', path: file, serverFlags: model.flags });
    }
    this.#set({ phase: 'start', done: missing });
    await ask(this.node.access, 'ai.localStop');
    const after = await ask(this.node.access, 'ai.localStart', {}, 600_000);
    const mine = after.models.find((m) => m.service === 'llm')?.model;
    // Whoever chooses one wants it used.
    if (model && mine) await ask(this.node.access, 'ai.setDefaultModel', { id: mine, modelType: 'LLM' });
  }
  /** The model for writing in the selection of the executor, in the place of the one that was there. */
  #enter(model) {
    const file = this.#selection();
    const now = read(file);
    if (!model || !now) return;
    now.models = [model, ...now.models.filter((m) => m.service !== 'llm')];
    for (const r of now.runtimes) if (r.provider === 'llama-server') r.services = [...new Set(['llm', ...r.services])];
    writeFileSync(`${file}.new`, JSON.stringify(now, null, 2), { mode: 0o600 });
    renameSync(`${file}.new`, file);
  }
}
