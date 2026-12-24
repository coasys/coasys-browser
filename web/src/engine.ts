/** The engine on the page: loads the wasm, holds the trees, and runs one session per mounted view. */
import { getFunction } from '@we/expressions';

import { createComponent, render } from 'solid-js/web';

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
    const fn = getFunction(name);
    if (!fn) {
      if (!unknown.has(name)) console.info(`function ${name}: not in this host`);
      unknown.add(name);
      return null;
    }
    return JSON.stringify(fn.impl(JSON.parse(args), { context: {} } as never) ?? null);
  });
}

/** Functions a view asked for that no one answered. */
export const missingFunctions = (): string[] => [...unknown];

interface EffectJson { call: number; profile: string; name: string; args: unknown[] }

export class Session {
  readonly drawn = new Drawn();
  readonly stats: EngineStats = { flushes: 0, ms: 0, worst: 0, applyMs: 0, nodes: 0, evals: 0 };
  private id: number;
  private live = false;
  private first = true;
  private queued = false;

  constructor(view: string, private source: string, host: string, path: string, private calls: Record<string, (...args: any[]) => unknown> = {}) {
    this.id = engine.mount(view, source, host, path);
  }

  /** A paused session keeps its place and takes no time. */
  setLive(live: boolean): void {
    this.live = live;
    if (live) this.flush();
  }

  /** Something may have changed: look once, before the next frame. */
  poke = (): void => {
    if (!this.live || this.queued) return;
    this.queued = true;
    queueMicrotask(() => {
      this.queued = false;
      if (this.live) this.flush();
    });
  };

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
/** Every live session over a source looks for changes. */
export function pokeAll(source: string): void {
  for (const s of sessions.get(source) ?? []) s.poke();
}

export function mountView(el: HTMLElement, view: string, source: string, host: string, path: string, calls?: Record<string, (...args: any[]) => unknown>) {
  const session = new Session(view, source, host, path, calls);
  let of = sessions.get(source);
  if (!of) sessions.set(source, (of = new Set()));
  of.add(session);
  // Drawn once even for a preview: a preview is a session that has stopped looking.
  session.flush();
  const dispose = render(() => createComponent(View, { drawn: session.drawn, fire: session.fire }), el);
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
