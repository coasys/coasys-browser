/** The engine on the page: loads the wasm, holds the trees, and runs one session per mounted view. */
import { createSignal } from 'solid-js';
import { createComponent, render } from 'solid-js/web';

import { Answers } from './asked';
import { asAct, confirmFor, outcome, type Went } from './can';
import { Drawn, type Patch, View } from './renderer';
import { words } from '../kinds/names';
import { type PageSource, part, textOf, type Tree } from './tree';
import { weFunction } from './we-functions';
import init, { Engine } from '../wasm/engine_wasm.js';

export { page, part, textOf } from './tree';
import { askPart, askPerson, briefly, type Choice, lastOf, type Question, say as sayIt, tellRun, together, Trust } from './trust';

export type { PageSource, Tree } from './tree';

export let engine: Engine;

export interface EngineStats { flushes: number; ms: number; worst: number; applyMs: number; nodes: number; evals: number }

/** What a handler asked for that nothing here does. The bar says so. */
export const refused = new Set<(what: string) => void>();
const say = (what: string) => refused.forEach((f) => f(what));
const unknown = new Set<string>();

let starting: Promise<void> | undefined;
/** Loads the wasm once. A second call, from host mode, waits for the same engine. */
export async function start(): Promise<void> {
  if (starting) return starting;
  starting = (async () => {
    await init();
    engine = new Engine((name: string, args: string): string | null => {
      const fn = weFunction(name);
      if (!fn) {
        if (!unknown.has(name)) console.info(`function ${name}: not in this host`);
        unknown.add(name);
        return null;
      }
      try {
        return JSON.stringify(fn(JSON.parse(args)) ?? null);
      } catch (e) {
        console.warn(`function ${name}`, e);
        return null;
      }
    });
  })();
  try {
    await starting;
  } catch (e) {
    starting = undefined;
    throw e;
  }
}

/** Views are known by their text. Those that come with the browser are trusted, any other one is asked about (`trust.ts`). */
export const trust = new Trust(typeof localStorage === 'undefined' ? undefined : localStorage, (source) => open(source, ''));
export function addView(name: string, text: string, own: boolean): number {
  const nodes = engine.addView(name, text);
  trust.view(name, text, own);
  return nodes;
}
/** The words on what was pressed last: the view's own, to be shown beside what the action is. */
let pressed = { text: '', at: 0 };
const textOn = (e: Event): string => {
  for (const x of e.composedPath()) {
    const text = x instanceof HTMLElement && /^(we-)?(button|link|a|menu-item)$/i.test(x.tagName) ? (x.innerText || x.getAttribute('label') || x.getAttribute('aria-label') || '').trim() : '';
    if (text) return text;
  }
  return '';
};
if (typeof document !== 'undefined') document.addEventListener('click', (e) => (pressed = { text: textOn(e), at: performance.now() }), true);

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

/** One question at a time, and no view changes while it is open. */
let line: Promise<unknown> = Promise.resolve();
const inLine = (ask: () => Promise<Choice>): Promise<Choice> => {
  const answer = line.then(async () => { hold(true); try { return await ask(); } finally { hold(false); } });
  line = answer.catch(() => {});
  return answer;
};
export const asking = (q: Question): Promise<Choice> => inLine(() => askPerson(q));

/** What was said about the parts of the views that are drawn now, by view and source. */
const answers = new Map<string, Answers>();
function answersOf(view: string, source: string): Answers {
  const key = JSON.stringify([view, source]);
  let of = answers.get(key);
  if (!of) answers.set(key, (of = new Answers({
    mayShow: (name) => trust.mayShow(view, source, name),
    show: (wish) => trust.show(view, source, wish),
    refused: (name, now) => trust.refused(view, source, name, now),
    ask: (wish) => inLine(() => askPart(view, wish)),
    onRevoke: (f) => trust.onRevoke(f),
  }, () => void answers.delete(key))));
  return of;
}

interface EffectJson { call: number; profile: string; name: string; args: unknown[] }

export class Session {
  readonly drawn = new Drawn();
  readonly stats: EngineStats = { flushes: 0, ms: 0, worst: 0, applyMs: 0, nodes: 0, evals: 0 };
  private id: number;
  private live = false;
  /** The same, for what is drawn over the page and goes when nobody looks at the view. */
  readonly looked = createSignal(false);
  private first = true;
  private queued = false;
  /** The questions that were not answered whole: shape, how many came, of how many. */
  onShort?: (list: [string, number, number][]) => void;
  /** Something of the view took too much to work out, and was left out. */
  onLimit?: (is: boolean) => void;
  private limited = false;
  private short = '[]';
  /** Its element is gone, and it stays for what it sent: the steps after an answer are still run. */
  private left?: () => void;

  constructor(readonly view: string, readonly source: string, host: string, path: string, private calls: Record<string, (...args: any[]) => unknown> = {}) {
    this.id = engine.mount(view, source, host, path, (action: string) => this.ask(JSON.parse(action) as Tree));
  }
  /** It is only looked at: nothing it asks for goes anywhere. */
  only = false;
  private asked = 0;
  /**
   * An action of a view. One that came with the browser sends it, unless the place wants it to be asked. Any other gets
   * a ticket now, and the answer when the person has said yes and it is done.
   */
  private ask(raw: Tree): string {
    if (this.only) return JSON.stringify(['REFUSAL', null, false, [['KIND', 'preview', false, []], ['WHAT', 'This is a preview: nothing was sent', false, []]]]);
    if (trust.own(this.view) && !confirmFor(asAct(raw), (address, ask) => open(this.source, address, ask))) return JSON.stringify(act(this.source, raw));
    const ticket = `asked-${++this.asked}`;
    const label = performance.now() - pressed.at < 1500 ? pressed.text : '';
    const at = (address: string) => open(this.source, address);
    void trust.may(this.view, label, raw, at, asking).then(async ({ yes, always, said }) => {
      const answer = yes ? act(this.source, raw) : (['REFUSAL', null, false, [['KIND', 'cancelled', false, []], ['WHAT', 'Not sent', false, []]]] as Tree);
      const how = await answerTo(this.source, answer);
      engine.tell(this.id, JSON.stringify(lastOf(ticket, how)));
      if (always && how?.state === 'done') tellRun(said, async () => {
        const gone = await answerTo(this.source, send(this.source, String(answer[1]), 'delete', {}));
        return gone?.state === 'done' ? 'Taken away again' : `Still there: ${gone?.text ?? 'no answer'}`;
      });
      pokeAll(this.source);
      this.flush();
    });
    return JSON.stringify(['RECEIPT', null, false, [['TICKET', ticket, false, []]]]);
  }
  /** What a press on a part of it would do, in the browser's words. */
  would(handler: number): string[] {
    return (JSON.parse(engine.wouldSend(this.id, handler)) as Tree[]).map((a) => sayIt(a, (address) => open(this.source, address)).sentence);
  }

  /** Every button that is drawn now and what a press on it writes, each kind of button once: also those that write nothing. */
  presses(): { label: string; writes: string; empties: boolean }[] {
    const { cells } = this.drawn;
    const text = (id: number): string => { const c = cells.get(id); return !c ? '' : c.type === '#' ? c.text() : c.kids().map(text).join(' '); };
    const out = new Map<string, { label: string; writes: string; empties: boolean }>();
    for (const [id, c] of cells) for (const [event, handler] of Object.entries(c.on())) {
      if (!['click', 'change', 'submit'].includes(event)) continue;
      const label = (String(c.props().label ?? c.props().text ?? '') || text(id)).replace(/\s+/g, ' ').trim().slice(0, 60) || c.type.replace(/^.*#/, '');
      const acts = (JSON.parse(engine.wouldSend(this.id, handler)) as Tree[]).map((a) => briefly(a, (address) => open(this.source, address)));
      if (!out.has(label)) out.set(label, { label, writes: acts.map((a) => a.text).join(', then ') || 'writes nothing', empties: acts.some((a) => a.empties) });
    }
    return [...out.values()];
  }

  provide(name: string, value: unknown): void {
    engine.provide(this.id, name, JSON.stringify(value ?? null));
    this.poke();
  }

  /** A paused session keeps its place and takes no time. */
  setLive(live: boolean): void {
    this.live = live;
    this.looked[1](live);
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
    const steps = engine.settled(this.id);
    if (steps) this.effects(steps);
    if (this.left) return void (engine.waiting(this.id) || this.left());
    const t0 = performance.now();
    const patches = engine.flush(this.id);
    const t1 = performance.now();
    const short = engine.partial(this.id);
    if (short !== this.short) this.onShort?.(JSON.parse((this.short = short)) as [string, number, number][]);
    if (engine.limited(this.id) !== this.limited) this.onLimit?.((this.limited = !this.limited));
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
      } else say(this.only ? 'This is a preview: nothing was sent' : e.profile === 'source' ? String(e.args[0]) : `${name}: not in the prototype`);
      if (e.call) this.effects(engine.answered(this.id, e.call, ok, JSON.stringify(result)));
    }
  }

  /** `gone`: nobody needs to tell it of changes any more. */
  dispose(gone: () => void): void {
    this.left = () => {
      this.live = false;
      gone();
      engine.unmount(this.id);
    };
    this.setLive(true);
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

const ports = new Map<string, PageSource>();
export function addPort(name: string, source: PageSource): void {
  ports.set(name, source);
  engine.addPort(name, {
    open: (address: string, ask?: string) => {
      const tree = source.open(address, ask === undefined ? undefined : (JSON.parse(ask) as Tree));
      return tree ? JSON.stringify(tree) : undefined;
    },
    act: (action: string) => {
      const tree = asAct(JSON.parse(action) as Tree);
      // An action that says CONFIRM is asked about by the host, not by the view that sent it.
      const ask = confirmFor(tree, (address, ask) => source.open(address, ask));
      if (ask && !window.confirm(ask)) return JSON.stringify(['REFUSAL', null, false, [['KIND', 'cancelled', false, []], ['WHAT', 'Not sent', false, []]]]);
      return JSON.stringify(source.act(tree));
    },
    changes: (since: number) => JSON.stringify(source.changes(since)),
  } as never);
}
/** An action the person has said yes to, as it is: no other question is asked. */
function act(source: string, raw: Tree): Tree {
  const port = ports.get(source);
  const answer = port ? port.act(asAct(raw)) : (JSON.parse(engine.actJson(source, JSON.stringify(raw)) ?? 'null') as Tree | null);
  return answer ?? ['REFUSAL', null, false, [['WHAT', 'nothing here takes actions', false, []]]];
}
/**
 * An action the host itself was asked for, by a press on what it drew: it has asked for the confirmation
 * already. A view can not come this way; its actions go through the port above.
 */
export function send(source: string, address: string, action: string, values: Record<string, unknown>, until?: Promise<boolean>): Tree {
  const leaf = (symbol: string, value: Tree[1]): Tree => [symbol, value, false, []];
  const held = (v: unknown): Tree => (Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x as Tree[1]))] : leaf('VALUE', v as Tree[1]));
  const entries = Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), held(v)]]);
  const answer = ports.get(source)?.act(['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', action), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]], until && { until });
  pokeAll(source);
  return answer ?? ['REFUSAL', null, false, [leaf('KIND', 'not-supported'), leaf('WHAT', 'nothing here takes actions')]];
}
/** An action that takes a tree of its own and no values: a new kind. The browser's own hands only, after a yes. */
export function sendTree(source: string, address: string, action: string, tree: Tree): Tree {
  const answer = ports.get(source)?.act(treeAct(address, action, tree));
  pokeAll(source);
  return answer ?? ['REFUSAL', null, false, [['WHAT', 'nothing here takes actions', false, []]]];
}
export const treeAct = (address: string, action: string, tree: Tree): Tree => ['EMIT', null, false, [['OP', 'act', false, [['ARG', address, false, []], ['ARG', action, false, []], ['ARG', null, false, [tree]]]]]];
/** The same with values, as the question about it needs it. */
export const valuesAct = (address: string, action: string, values: Record<string, unknown>): Tree => treeAct(address, action, ['OBJECT', null, false, Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [['NAME', k, false, []], ['VALUE', v as Tree[1], false, []]]])]);
/** The question of the browser about something the person asked for on a page of the browser's own. */
export async function sure(source: string, raw: Tree): Promise<boolean> {
  return (await asking({ ...sayIt(raw, (a) => open(source, a)), view: '', label: '', raw, own: true, plain: true })) === 'do';
}
/** One question for several actions that somebody else wants at once. `by` says whose wish it is. All of them are shown. */
export async function sureAll(source: string, raws: Tree[], by: string): Promise<boolean> {
  const all = raws.map((r) => sayIt(r, (a) => open(source, a)));
  if (!all.length) return true;
  return (await asking({
    ...all[0], ...together(all, raws, (a) => open(source, a)),
    view: '', label: '', raw: raws.length === 1 ? raws[0] : ['EMIT', null, false, raws.flatMap((r) => r[3])], own: false, by,
  })) === 'do';
}
/** What a source can do beside its actions, for an undo and for the mark of a model. */
export const portOf = (source: string): PageSource | undefined => ports.get(source);

/**
 * How an action went that `send` got this answer for. A receipt with a ticket only says that it was sent:
 * this waits for the answer to that ticket. Undefined when the source goes before it answers.
 */
export function answerTo(source: string, receipt: Tree): Promise<Went | undefined> {
  if (receipt[0] !== 'RECEIPT') return Promise.resolve(outcome(['LAST', null, false, [receipt]]));
  const ticket = textOf(receipt, 'TICKET');
  if (ticket === undefined) return Promise.resolve({ label: '', state: 'done', text: 'done' });
  return new Promise((done) => {
    // The answer comes later than the receipt, so the log of now is where to begin.
    let [since] = ports.get(source)?.changes(Infinity) ?? [0];
    const end = (how?: Went) => (stop(), done(how));
    const look = () => {
      const port = ports.get(source);
      if (!port) return end();
      const [next, list] = port.changes(since);
      since = next;
      for (const [, tree] of list) {
        if (tree?.[0] !== 'LAST' || textOf(tree, 'TICKET') !== ticket) continue;
        const how = outcome(tree);
        if (how.state !== 'sending') return end(how);
      }
    };
    const stop = watch(source, look);
  });
}
/** Who is around in a source: told apart from everything else. */
export const near = (source: string, look: () => void): (() => void) => ports.get(source)?.near?.(look) ?? (() => {});
/** An action the host itself makes many times, which no view waits for. */
export const tell = (source: string, address: string, action: string, values: Record<string, unknown>): void => {
  const leaf = (symbol: string, value: Tree[1]): Tree => [symbol, value, false, []];
  const entries = Object.entries(values).map(([k, v]): Tree => ['ENTRY', null, false, [leaf('NAME', k), Array.isArray(v) ? ['LIST', null, false, v.map((x) => leaf('VALUE', x as Tree[1]))] : leaf('VALUE', v as Tree[1])]]);
  ports.get(source)?.act(['EMIT', null, false, [['OP', 'act', false, [leaf('ARG', address), leaf('ARG', action), ['ARG', null, false, [['OBJECT', null, false, entries]]]]]]]);
};
/** SEAM(key-wait): the open place, and no other, is told to watch its key. */
export function watchKey(source: string, open: boolean): void {
  ports.get(source)?.watchKey?.(open);
}
export function dropPort(name: string): void {
  ports.delete(name);
  engine.dropSource(name);
  for (const f of watchers.get(name) ?? []) f();
}

export const open = (source: string, address: string, ask?: Tree): Tree | null => {
  const port = ports.get(source);
  return port ? port.open(address, ask) : (JSON.parse(engine.openJson(source, address, ask && JSON.stringify(ask)) ?? 'null') as Tree | null);
};
/** What each mounted view has cost since it was drawn first: for the measurement. */
export const engineCosts = (): Record<string, EngineStats> =>
  Object.fromEntries([...sessions.values()].flatMap((of) => [...of]).map((s, i) => [`${s.view}#${i}`, { ...s.stats }]));

export function mountView(el: HTMLElement, view: string, source: string, host: string, path: string, calls?: Record<string, (...args: any[]) => unknown>, broke: (why: string) => void = () => {}) {
  const session = new Session(view, source, host, path, calls);
  let of = sessions.get(source);
  if (!of) sessions.set(source, (of = new Set()));
  of.add(session);
  // A view may not know that there is more than it was given: then the host says it.
  const note = document.createElement('div');
  note.className = 'short';
  const said = ['', ''];
  const tell = (which: 0 | 1, text: string) => {
    said[which] = text;
    note.textContent = said.filter(Boolean).join('. ');
    if (note.textContent) el.append(note);
    else note.remove();
  };
  session.onLimit = (is) => tell(1, is ? 'Something here takes too much to work out, and was left out' : '');
  session.onShort = (list) => {
    tell(0, list.length ? `Not everything is looked at here: ${list.map(([shape, shown, total]) => `${shown.toLocaleString('en-GB')} of ${total.toLocaleString('en-GB')} ${words(shape)}`).join(', ')}` : '');
  };
  // Drawn once even for a preview: a preview is a session that has stopped looking.
  session.flush();
  const dispose = render(() => createComponent(View, { drawn: session.drawn, fire: session.fire, source, view, own: () => trust.own(view), tells: (h) => session.would(h), broke, box: el, live: session.looked[0], answers: answersOf(view, source) }), el);
  // Nothing at all came of it: nobody can tell that from a place with nothing in it.
  if (session.drawn.cells.size <= 1) broke('it draws nothing');
  return {
    session,
    setLive: (live: boolean) => session.setLive(live),
    dispose() {
      dispose();
      note.remove();
      session.dispose(() => of.delete(session));
    },
  };
}
