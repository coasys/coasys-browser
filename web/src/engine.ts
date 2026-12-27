/** The engine on the page: loads the wasm, holds the trees, and runs one session per mounted view. */
import { getFunction } from '@we/expressions';
import { catalogFunctions } from '@we-src/functions';

import { createComponent, render } from 'solid-js/web';

import { confirmFor } from './can';
import { Drawn, type Patch, View } from './renderer';
import init, { Engine } from './wasm/engine_wasm.js';

export let engine: Engine;

export interface EngineStats { flushes: number; ms: number; worst: number; applyMs: number; nodes: number; evals: number }

/** What a handler asked for that nothing here does. The bar says so. */
export const refused = new Set<(what: string) => void>();
const say = (what: string) => refused.forEach((f) => f(what));
const unknown = new Set<string>();

export async function start(): Promise<void> {
  await init();
  engine = new Engine((name: string, args: string): string | null => {
    // We's own library and host functions, imported and not copied.
    const catalog = catalogFunctions[name] as ((o: unknown) => unknown) | undefined;
    const fn = catalog ? { impl: ([o]: unknown[]) => catalog(o ?? {}) } : getFunction(name);
    if (!fn) {
      if (!unknown.has(name)) console.info(`function ${name}: not in this host`);
      unknown.add(name);
      return null;
    }
    try {
      return JSON.stringify(fn.impl(JSON.parse(args), { context: {} } as never) ?? null);
    } catch (e) {
      console.warn(`function ${name}`, e);
      return null;
    }
  });
}

/** Functions a view asked for that no one answered. */
export const missingFunctions = (): string[] => [...unknown];

/** Views that have something to look at. */
let due: Session[] = [];
let held = false;
function work(): void {
  const now = due;
  due = [];
  for (const s of now) s.look();
}
/** While the camera moves no view changes. After that they catch up, one per frame. */
export function hold(on: boolean): void {
  held = on;
  const next = () => {
    if (held) return;
    due.shift()?.look();
    if (due.length) requestAnimationFrame(next);
  };
  if (!on && due.length) requestAnimationFrame(next);
}

interface EffectJson { call: number; profile: string; name: string; args: unknown[] }

export class Session {
  readonly drawn = new Drawn();
  readonly stats: EngineStats = { flushes: 0, ms: 0, worst: 0, applyMs: 0, nodes: 0, evals: 0 };
  private id: number;
  private live = false;
  private first = true;
  private queued = false;

  constructor(readonly view: string, readonly source: string, host: string, path: string, private calls: Record<string, (...args: any[]) => unknown> = {}) {
    this.id = engine.mount(view, source, host, path);
  }

  provide(name: string, value: unknown): void {
    engine.provide(this.id, name, JSON.stringify(value ?? null));
    this.poke();
  }

  /** A paused session keeps its place and takes no time. */
  setLive(live: boolean): void {
    this.live = live;
    if (live) this.flush();
  }

  /** Something may have changed: look once, soon. */
  poke = (): void => {
    if (!this.live || this.queued) return;
    this.queued = true;
    due.push(this);
    if (!held && due.length === 1) queueMicrotask(work);
  };
  look(): void {
    this.queued = false;
    if (this.live) this.flush();
  }

  flush(): void {
    const t0 = performance.now();
    const patches = engine.flush(this.id);
    const t1 = performance.now();
    if (!patches) return;
    this.drawn.apply(JSON.parse(patches) as Patch[]);
    const s = this.stats;
    [s.nodes, , s.evals] = engine.stats(this.id);
    // The first one draws everything; it is not a change.
    if (this.first) this.first = false;
    else {
      s.flushes++;
      s.ms += t1 - t0;
      s.worst = Math.max(s.worst, t1 - t0);
      s.applyMs += performance.now() - t1;
    }
  }

  fire = (handler: number, event: unknown): void => {
    this.effects(engine.fire(this.id, handler, JSON.stringify(event ?? null)));
    pokeAll(this.source);
    this.flush();
  };

  private effects(json: string): void {
    for (const e of JSON.parse(json) as EffectJson[]) {
      const name = `${e.profile}.${e.name}`;
      const run = this.calls[name];
      let ok = false;
      let result: unknown = null;
      if (run) {
        result = run(...e.args) ?? null;
        ok = true;
      } else say(e.profile === 'source' ? String(e.args[0]) : `${name}: not in the prototype`);
      if (e.call) this.effects(engine.answered(this.id, e.call, ok, JSON.stringify(result)));
    }
  }

  dispose(): void {
    engine.unmount(this.id);
  }
}

const sessions = new Map<string, Set<Session>>();
const watchers = new Map<string, Set<() => void>>();
/** Every live session over a source looks for changes, and so does whoever reads its trees itself. */
export function pokeAll(source: string): void {
  for (const s of sessions.get(source) ?? []) s.poke();
  for (const f of watchers.get(source) ?? []) f();
}
export function watch(source: string, look: () => void): () => void {
  let of = watchers.get(source);
  if (!of) watchers.set(source, (of = new Set()));
  of.add(look);
  return () => void of.delete(look);
}

/** One node of a data tree: symbol, value, whether the value is a reference, children. */
export type Tree = [string, string | number | boolean | null, boolean, Tree[]];

/** The port (`source.rs`) on this side: a source written for the page. It answers at once, and calls `pokeAll` when it has more. */
export interface PageSource {
  open(address: string, from?: number, many?: number): Tree | null;
  act(action: Tree): Tree;
  /** What changed since a number: `[next, [address, tree] or [address, null, shape]]`. */
  changes(since: number): [number, ([string, Tree] | [string, null, string])[]];
}
const ports = new Map<string, PageSource>();
export function addPort(name: string, source: PageSource): void {
  ports.set(name, source);
  engine.addPort(name, {
    open: (address: string, from?: number, many?: number) => {
      const tree = source.open(address, from, many);
      return tree ? JSON.stringify(tree) : undefined;
    },
    act: (action: string) => {
      const tree = JSON.parse(action) as Tree;
      // An action that says CONFIRM is asked about by the host, not by the view that sent it.
      const ask = confirmFor(tree, (address) => source.open(address));
      if (ask && !window.confirm(ask)) return JSON.stringify(['REFUSAL', null, false, [['KIND', 'cancelled', false, []], ['WHAT', 'Not sent', false, []]]]);
      return JSON.stringify(source.act(tree));
    },
    changes: (since: number) => JSON.stringify(source.changes(since)),
  } as never);
}
/**
 * An action the host itself was asked for, by a press on what it drew: it has asked for the confirmation
 * already. A view can not come this way; its actions go through the port above.
 */
export function send(source: string, address: string, action: string, values: Record<string, unknown>): Tree {
  const leaf = (symbol: string, value: Tree[1]): Tree => [symbol, value, false, []];
  const held = (v: unknown): Tree => (Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x as Tree[1]))] : leaf('VALUE', v as Tree[1]));
  const entries = Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), held(v)]]);
  const answer = ports.get(source)?.act(['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', action), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]]);
  pokeAll(source);
  return answer ?? ['REFUSAL', null, false, [leaf('KIND', 'not-supported'), leaf('WHAT', 'nothing here takes actions')]];
}
export function dropPort(name: string): void {
  ports.delete(name);
  engine.dropSource(name);
}

export const open = (source: string, address: string, from?: number, many?: number): Tree | null => {
  const port = ports.get(source);
  return port ? port.open(address, from, many) : (JSON.parse(engine.openJson(source, address, from, many) ?? 'null') as Tree | null);
};
export const part = (tree: Tree, symbol: string): Tree | undefined => tree[3].find((c) => c[0] === symbol);
export const textOf = (tree: Tree, symbol: string): string | undefined => {
  const v = part(tree, symbol)?.[1];
  return v === undefined || v === null ? undefined : String(v);
};

/** What each mounted view has cost since it was drawn first: for the measurement. */
export const engineCosts = (): Record<string, EngineStats> =>
  Object.fromEntries([...sessions.values()].flatMap((of) => [...of]).map((s, i) => [`${s.view}#${i}`, { ...s.stats }]));

export function mountView(el: HTMLElement, view: string, source: string, host: string, path: string, calls?: Record<string, (...args: any[]) => unknown>) {
  const session = new Session(view, source, host, path, calls);
  let of = sessions.get(source);
  if (!of) sessions.set(source, (of = new Set()));
  of.add(session);
  // Drawn once even for a preview: a preview is a session that has stopped looking.
  session.flush();
  const dispose = render(() => createComponent(View, { drawn: session.drawn, fire: session.fire, source }), el);
  return {
    session,
    setLive: (live: boolean) => session.setLive(live),
    dispose() {
      of.delete(session);
      dispose();
      session.dispose();
    },
  };
}
