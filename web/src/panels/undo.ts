/**
 * What I did last in a place, taken back step by step, and done again. It stands between the hands and the places: whatever a hand sends
 * is written down here with what was there before. Only what was sent from this page is here, and only since it was opened.
 *
 * Before a step is taken back it is looked whether what it left is still there. When somebody has changed that since, it stays, and that
 * is said. No kind is known here: a step is one of the few things a `CAN` offers (make, edit, put, take, delete, a step, a place, a yes).
 */
import { offered, type Went } from '../engine/can';
import { SPOTS } from '../map/spots';
import { HEAD, part, textOf, type Tree } from '../engine/tree';

/** So long a delete can be taken back, and is said. */
export const DELETED = 10_000;
/** So many steps are kept of each place. */
const MOST = 200;
/** What was just sent is not to be read at once: so long it is waited for, as long as all is as if it had not been sent; and for a new thing. */
const [READ, UNSENT, ARRIVES] = [2500, 10_000, 10_000];

export interface UndoHost {
  open(source: string, address: string, ask?: Tree): Tree | null;
  send(source: string, address: string, action: string, values: Record<string, unknown>): Tree;
  answerTo(source: string, receipt: Tree): Promise<Went | undefined>;
  /** What a thing is called, the names of its fields, and what a field is for. */
  name(source: string, address: string): string;
  fields(source: string, address: string): string[];
  field(source: string, address: string, field: string): { label: string; is?: 'name' | 'who' | 'choice'; word(value: string): string };
  /** So many things hang on it. */
  hangs(source: string, address: string): number;
  /** Something can be taken back, or not any more. */
  changed(): void;
  /** A thing was deleted: said for as long as it can be taken back. */
  deleted(source: string, step: Step): void;
  now?(): number;
}

interface Act {
  address: string; name: string; kind: string; values: Record<string, unknown>;
  before: Record<string, unknown>;
  /** What was made. */
  id: string;
  /** What it was like when it was made, or kept. */
  as?: string;
}
export interface Step { title: string; source: string; acts: Act[]; /** Whether it was done at all. */ sure: Promise<boolean>; /** Only until then. */ until?: number; /** Whoever shows it hears that it was taken back, or done again. */ heard?: (way: 'undo' | 'redo') => void }
/** How a step went: it was taken back or done again, or why not. */
export interface How { title: string; no?: string }

/** The same value, however it is written: nothing, an empty text and an empty list are one, and a list has no order. */
export const plain = (v: unknown): string => {
  const list = (Array.isArray(v) ? v : [v]).filter((x) => x !== undefined && x !== null && x !== '').map(String);
  return JSON.stringify(list.sort());
};
/** What a field of a thing holds: a value, those of a list, or what it refers to. */
export function held(t: Tree, field: string): unknown {
  const f = t[3].find((c) => c[0] === field || (c[0] === 'GROUP' && textOf(c, 'NAME') === field));
  return !f ? undefined : f[0] === 'GROUP' ? f[3].filter((r) => r[0] === 'REF').map((r) => r[1]) : (f[1] ?? f[3].map((v) => v[1]));
}
const stateOf = (t: Tree, flow: string): string => { const run = t[3].find((r) => r[0] === 'RUN' && textOf(r, 'FLOW') === flow); return (run && textOf(run, 'STATE')) ?? ''; };
const wait = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, ms));
const KINDS = ['edit', 'create', 'add', 'put', 'take', 'delete', 'step', 'place', 'judge'];

export class Undo {
  private done = new Map<string, Step[]>();
  private back = new Map<string, Step[]>();
  /** Several sendings that are one step. `waits`: all that is sent while it is there belongs to it, and is waited for. */
  private bundle?: Step & { waits?: Promise<unknown>[] };
  private title?: string;
  private turn: Promise<unknown> = Promise.resolve();
  /** When I sent something last: only so long after that it can still be on its way here. */
  private sent = new Map<string, number>();
  private late = (source: string, ms = READ): boolean => this.now() < (this.sent.get(source) ?? -Infinity) + ms;
  constructor(private host: UndoHost) {}
  private now = (): number => (this.host.now ?? Date.now)();
  private of = (all: Map<string, Step[]>, source: string): Step[] => all.get(source) ?? all.set(source, []).get(source)!;

  // ---- writing down ----

  /** The way for all that a hand sends. */
  send = (source: string, address: string, action: string, values: Record<string, unknown>): Tree => {
    const act = this.read(source, address, action, values);
    // Now, and not after: what is deleted has no name any more.
    const title = act && (this.title ?? this.call(source, act));
    const answer = this.host.send(source, address, action, values);
    if (!act || !title || answer[0] !== 'RECEIPT') return answer;
    this.sent.set(source, this.now());
    const into = this.bundle?.source === source ? this.bundle : undefined;
    if (into?.waits) {
      act.id = String(answer[1] ?? act.address);
      into.waits.push(this.host.answerTo(source, answer).then((how) => { if (how?.state === 'done') into.acts.push(act); }));
      return answer;
    }
    this.settle(source, title, act, answer);
    return answer;
  };
  answerTo = (source: string, receipt: Tree): Promise<Went | undefined> => this.host.answerTo(source, receipt);
  /** What is sent in here is called this. */
  called<T>(title: string, run: () => T): T {
    const was = this.title;
    this.title = title;
    try { return run(); } finally { this.title = was; }
  }
  /** One thing of several that are one step: why it could not be done, or nothing. */
  async does(source: string, address: string, action: string, values: Record<string, unknown> = {}): Promise<string> {
    const into = this.bundle?.source === source ? this.bundle : undefined;
    const act = into && this.read(source, address, action, values);
    const answer = this.host.send(source, address, action, values);
    const how = await this.host.answerTo(source, answer);
    if (how?.state !== 'done') return how?.text ?? 'No answer';
    this.sent.set(source, this.now());
    if (into && act) (act.id = String(answer[1] ?? '')), into.acts.push(act);
    return '';
  }
  /** All that `does` sends while this runs is one step. When a part of it can not be done, what was done of it is taken back at once. */
  async together(title: string, source: string, run: () => Promise<string>, heard?: Step['heard'], /** Also what is sent by a hand while it runs. */ all = false): Promise<string> {
    const step: Step & { waits?: Promise<unknown>[] } = { ...(all ? { waits: [] } : {}), title, source, acts: [], sure: Promise.resolve(true), ...(heard ? { heard } : {}) };
    const was = this.bundle;
    this.bundle = step;
    const no = await run().catch((e: unknown) => String((e as Error)?.message ?? e));
    await Promise.all(step.waits ?? []);
    this.bundle = was;
    if (no) { for (const act of [...step.acts].reverse()) await this.undone(source, act); return no; }
    if (!step.acts.length) return '';
    // What came of it is looked at while whoever did it goes on. Only who takes it back waits for that.
    const lands = step.acts.filter((act) => act.kind === 'judge' || this.makes(act));
    if (lands.length) step.sure = (async () => { for (const act of lands) await this.lands(source, act); return true; })();
    this.push(step);
    return '';
  }

  private makes = (act: Act): boolean => act.kind === 'create' || act.kind === 'add';
  /** What is about to be sent, with what is there now. Nothing for what is no step: a word in a talk, a kind that is brought in. */
  private read(source: string, address: string, action: string, values: Record<string, unknown>): Act | undefined {
    const root = this.host.open(source, '')?.[0];
    if (root !== 'NEIGHBOURHOOD' && root !== 'PERSPECTIVE') return undefined;
    const spots = address === SPOTS;
    // What may be done there, and of a record what it says: no records of a group are asked for.
    const t = this.host.open(source, address, address ? HEAD : undefined);
    const offer = t && offered(t).find((a) => a.name === action);
    if (!t || !offer || !KINDS.includes(offer.kind) || (offer.kind === 'place' && !spots) || (offer.kind === 'judge' && action !== 'keep')) return undefined;
    // What the place says of itself is no thing, and a secret is not to be read again. A call is not taken back by a key.
    if (offer.params.some((p) => p.secret) || (offer.kind === 'edit' && t[0] !== 'RECORD') || (offer.kind === 'create' && action === 'call')) return undefined;
    const act: Act = { address, name: action, kind: offer.kind, values, before: {}, id: address };
    if (offer.kind === 'edit') for (const f of Object.keys(values)) act.before[f] = held(t, f);
    if (offer.kind === 'put' || offer.kind === 'take') {
      const [field, value] = Object.entries(values)[0] ?? [''];
      // It is so already: nothing is done by it.
      if (this.has(t, field, value) === (offer.kind === 'put')) return undefined;
    }
    if (offer.kind === 'step') { const flow = action.slice(0, action.lastIndexOf('.')); act.before = { flow, state: stateOf(t, flow) }; }
    if (spots) act.before = this.spots(t, String(values.in), String(values.inside ?? ''), values.node as string[]);
    return act;
  }
  private has = (t: Tree, field: string, value: unknown): boolean => [held(t, field)].flat().map(String).includes(String(value));
  /** Where these are put now, by their address. */
  private spots = (t: Tree, how: string, inside: string, nodes: string[]): Record<string, unknown> => Object.fromEntries(nodes.map((id) => {
    const s = t[3].find((x) => x[0] === 'SPOT' && x[1] === id && textOf(x, 'IN') === how && (textOf(x, 'INSIDE') ?? '') === inside);
    return [id, s ? [Number(part(s, 'X')?.[1]), Number(part(s, 'Y')?.[1])] : undefined];
  }));
  private call(source: string, act: Act): string {
    const { host } = this;
    const name = host.name(source, act.address);
    if (act.kind === 'delete') return `${name} deleted`;
    if (act.kind === 'judge') return `${name} kept`;
    if (act.kind === 'step') return `${name}: ${act.name.slice(act.name.lastIndexOf('.') + 1)}`;
    if (act.kind === 'edit') {
      const [field, ...more] = Object.keys(act.values);
      if (field === undefined || more.length) return `${name} changed`;
      const { label, is, word } = host.field(source, act.address, field);
      const value = plain(act.values[field]) === '[]' ? '' : String(act.values[field]);
      if (is === 'name') return `${value || name} renamed`;
      if (is === 'who') return value ? `${name} taken by ${word(value)}` : `${name} taken by nobody`;
      if (is === 'choice') return value ? `${name} set to ${word(value)}` : `${name}: ${label} taken off`;
      return `${name}: ${label} changed`;
    }
    if (act.kind === 'put' || act.kind === 'take') return `${name}: ${host.field(source, act.address, Object.keys(act.values)[0]!).label} changed`;
    const words = Object.values(act.values).find((v) => typeof v === 'string' && v);
    return `${typeof words === 'string' ? words : 'It'} made`;
  }

  private settle(source: string, title: string, act: Act, answer: Tree): void {
    act.id = String(answer[1] ?? act.address);
    const step: Step = { title, source, acts: [act], sure: Promise.resolve(true) };
    step.sure = this.host.answerTo(source, answer).then((how) => {
      const done = how?.state === 'done';
      if (!done) this.drop(step);
      else if (act.kind === 'delete') {
        step.until = this.now() + DELETED;
        setTimeout(() => this.drop(step), DELETED + 50);
        this.host.deleted(source, step);
      } else if (this.makes(act) || act.kind === 'judge') void this.lands(source, act).then((can) => can || this.drop(step));
      return done;
    });
    this.push(step);
  }
  private push(step: Step): void {
    const list = this.of(this.done, step.source);
    list.push(step);
    if (list.length > MOST) list.shift();
    // Something new was done: what was taken back before is not done again after it.
    this.back.delete(step.source);
    this.host.changed();
  }
  private drop(step: Step): void {
    for (const all of [this.done, this.back]) { const list = all.get(step.source); if (list?.includes(step)) all.set(step.source, list.filter((s) => s !== step)), this.host.changed(); }
  }
  /** What a thing holds, in one line: another line is another thing. */
  private look(source: string, address: string): string | undefined {
    const t = this.host.open(source, address);
    if (t?.[0] !== 'RECORD' || part(t, 'PENDING')) return undefined;
    return JSON.stringify([...this.host.fields(source, address).map((f) => [f, plain(held(t, f))]).filter(([, v]) => v !== '[]'), ...t[3].filter((r) => r[0] === 'RUN').map((r) => textOf(r, 'STATE'))]);
  }
  /** What was made is there after a moment: then it is looked at, to know later whether it is still the same. False when nobody may take it away. */
  private async lands(source: string, act: Act): Promise<boolean> {
    for (const until = this.now() + ARRIVES; this.now() < until; await wait(120)) {
      const t = this.host.open(source, act.id);
      // As the node has it, and not as I see it already.
      if (!t || part(t, 'PENDING') || part(t, 'SENDING') || !offered(t).length) continue;
      if (act.kind === 'judge' && part(t, 'SUGGESTED')) continue;
      act.as = this.look(source, act.id);
      // A yes is worked in by the node bit by bit: it is as it will be once nothing has changed for a while.
      if (act.kind === 'judge') for (let same = 0; same < 8 && this.now() < until; ) { await wait(120); const now = this.look(source, act.id); same = now === act.as ? same + 1 : 0; act.as = now ?? act.as; }
      return act.kind === 'judge' || offered(t).some((a) => a.kind === 'delete');
    }
    return true;
  }

  // ---- taking back, and doing again ----

  /** What would be taken back now, and what would be done again. */
  top(source: string): Step | undefined { return this.of(this.done, source).findLast((s) => !s.until || s.until > this.now()); }
  next(source: string): Step | undefined { return this.of(this.back, source).at(-1); }

  /** `step`: not the last one, but this. */
  undo = (source: string, step?: Step): Promise<How | undefined> => this.inTurn(() => this.go(source, 'undo', step));
  redo = (source: string): Promise<How | undefined> => this.inTurn(() => this.go(source, 'redo'));
  private inTurn<T>(run: () => Promise<T>): Promise<T> {
    const mine = this.turn.then(run);
    this.turn = mine.catch(() => {});
    return mine;
  }
  private async go(source: string, way: 'undo' | 'redo', which?: Step): Promise<How | undefined> {
    const step = which ? (this.of(this.done, source).includes(which) ? which : undefined) : way === 'undo' ? this.top(source) : this.next(source);
    if (!step) return undefined;
    const { title } = step;
    if (!(await step.sure)) return which ? undefined : this.go(source, way);
    this.drop(step);
    const acts = way === 'undo' ? [...step.acts].reverse() : step.acts;
    // First all of it is looked at: a step is taken back whole or not at all.
    for (const act of acts) { const no = await this.free(source, act, way); if (no) return { title, no }; }
    for (const [i, act] of acts.entries()) {
      const no = way === 'undo' ? await this.undone(source, act) : await this.again(source, act);
      if (!no) continue;
      for (const had of acts.slice(0, i).reverse()) way === 'undo' ? await this.again(source, had) : await this.undone(source, had);
      return { title, no };
    }
    const to = this.of(way === 'undo' ? this.back : this.done, source);
    delete step.until;
    step.heard?.(way);
    to.push(step);
    this.host.changed();
    // A delete that was done again can be taken back as long as the first time.
    if (way === 'redo' && step.acts.some((a) => a.kind === 'delete')) (step.until = this.now() + DELETED), setTimeout(() => this.drop(step), DELETED + 50);
    return { title };
  }

  /** Whether what the step left (or what was there before it) is there now: `not yet` when it is as if it had not been sent. */
  private stands(source: string, act: Act, way: 'undo' | 'redo'): 'yes' | 'not yet' | 'other' {
    const t = this.host.open(source, act.address);
    if (!t) return 'other';
    const two = <T>(is: (want: T) => boolean, after: T, before: T): 'yes' | 'not yet' | 'other' => { const [want, else_] = way === 'undo' ? [after, before] : [before, after]; return is(want) ? 'yes' : is(else_) ? 'not yet' : 'other'; };
    if (act.kind === 'edit') return two((v: Record<string, unknown>) => Object.keys(act.values).every((f) => plain(held(t, f)) === plain(v[f])), act.values, act.before);
    if (act.kind === 'put' || act.kind === 'take') { const [f, v] = Object.entries(act.values)[0]!; return two((has: boolean) => this.has(t, f, v) === has, act.kind === 'put', act.kind !== 'put'); }
    if (act.kind === 'place') {
      const now = this.spots(t, String(act.values.in), String(act.values.inside ?? ''), act.values.node as string[]);
      const near = (a: unknown, b: unknown): boolean => (Array.isArray(a) && Array.isArray(b) ? a.every((v, i) => Math.abs(v - b[i]) < 1e-4) : a === b);
      const after = Object.fromEntries((act.values.node as string[]).map((id, i) => [id, (act.values.x as number[] | undefined)?.length ? [(act.values.x as number[])[i], (act.values.y as number[])[i]] : undefined]));
      return two((v: Record<string, unknown>) => Object.keys(after).every((id) => near(now[id], v[id])), after, act.before);
    }
    return 'yes';
  }
  /** Why a step can not be taken back or done again, or nothing. */
  private async free(source: string, act: Act, way: 'undo' | 'redo'): Promise<string> {
    const { host } = this;
    const name = host.name(source, act.id) || host.name(source, act.address);
    const other = `“${name}” was changed by somebody else since. It stays as it is.`;
    if ((this.makes(act) || act.kind === 'judge') && way === 'undo') {
      const now = host.open(source, act.id);
      if (!now) return 'It is not there any more.';
      if (this.makes(act) && host.hangs(source, act.id)) return `Something hangs on “${name}” since. It stays.`;
      // What was sent last may still be on its way here.
      while (act.as !== undefined && this.look(source, act.id) !== act.as && this.late(source)) await wait(120);
      return act.as !== undefined && this.look(source, act.id) !== act.as ? other : '';
    }
    if (this.makes(act)) return '';
    if (act.kind === 'delete') return way === 'redo' && !host.open(source, act.id) ? 'It is not there any more.' : '';
    if (act.kind === 'step') return way === 'undo' && !this.backwards(source, act) ? `Nothing leads back from there: “${name}” stays where it is.` : '';
    let how = this.stands(source, act, way);
    for (; how === 'not yet' && this.late(source, UNSENT); how = this.stands(source, act, way)) await wait(80);
    return how === 'yes' ? '' : !host.open(source, act.address) ? 'It is not there any more.' : other;
  }
  /** The step of the flow that leads back to where a thing was, when one alone can take it. */
  private backwards(source: string, act: Act): string | undefined {
    const t = this.host.open(source, act.address);
    return t ? (part(t, 'CAN')?.[3] ?? []).filter((a) => textOf(a, 'FLOW') === act.before.flow && textOf(a, 'TO') === act.before.state && Number(part(part(a, 'COUNTS') ?? a, 'NEEDS')?.[1] ?? 1) === 1).map((a) => textOf(a, 'NAME'))[0] : undefined;
  }
  private async run(source: string, address: string, action: string, values: Record<string, unknown> = {}): Promise<string> {
    const answer = this.host.send(source, address, action, values);
    const how = await this.host.answerTo(source, answer);
    this.sent.set(source, this.now());
    return how?.state === 'done' ? '' : (how?.text || 'No answer');
  }
  private undone(source: string, act: Act): Promise<string> {
    const [field, value] = Object.entries(act.values)[0] ?? [''];
    switch (act.kind) {
      case 'edit': return this.run(source, act.address, act.name, Object.fromEntries(Object.keys(act.values).map((f) => [f, act.before[f] ?? ''])));
      case 'create': case 'add': return this.run(source, act.id, 'delete');
      case 'delete': case 'judge': return this.run(source, act.id, 'back');
      case 'put': return this.run(source, act.address, `${field}.take`, { [field]: value });
      case 'take': return this.run(source, act.address, `${field}.put`, { [field]: value });
      case 'step': return this.run(source, act.address, this.backwards(source, act) ?? '');
      default: return this.placed(source, act, act.before);
    }
  }
  private again(source: string, act: Act): Promise<string> {
    if (this.makes(act)) return this.run(source, act.id, 'back');
    return this.run(source, act.address, act.name, act.values);
  }
  /** Each to where it was, and who was nowhere is let go. */
  private async placed(source: string, act: Act, to: Record<string, unknown>): Promise<string> {
    const { in: how, inside } = act.values;
    const at = { in: how, ...(inside ? { inside } : {}) };
    const some = Object.entries(to).filter((e): e is [string, [number, number]] => Array.isArray(e[1]));
    const none = Object.keys(to).filter((id) => !to[id]);
    const no = some.length ? await this.run(source, SPOTS, 'spots', { ...at, node: some.map(([id]) => id), x: some.map(([, p]) => p[0]), y: some.map(([, p]) => p[1]) }) : '';
    return no || (none.length ? this.run(source, SPOTS, 'spots', { ...at, node: none }) : '');
  }
}
