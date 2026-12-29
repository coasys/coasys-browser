/**
 * What a language model finds in what is said in a call, over AD4M's auto-processor, in the words of We: the same processor
 * for the same call, so that both apps switch the same one. The executor makes a real record of what it finds and lays a
 * mark over it; to keep it takes the mark away, to skip it takes the record away. Which lines were read stands in the runs,
 * which everybody has, so how far it is behind is counted and not guessed.
 */
import type { TalkForm } from './we';

export interface Said { id: string; by: string; text: string; at: string }
export interface Mark { base: string; kind: 'create' | 'update'; run?: string; /** By predicate. */ values: [string, unknown][] }
export interface Triple { source: string; predicate: string; target: string }
/** One thing the executor tells while it works, of its own work or of another node's. */
export interface Step { processor: string; step: string; by: string; bases: string[]; detail: string; /** The lines it is about, by their sums. */ items?: string[] }
export type State = 'off' | 'waiting' | 'working' | 'slow' | 'found' | 'nothing' | 'failed';
export interface Finder {
  overlays(): Promise<Mark[]>;
  /** `path`: only this one field of it. */
  judge(base: string, keep: boolean, path?: string): Promise<void>;
  start(config: object): Promise<unknown>;
  stop(processor: string): Promise<unknown>;
  /** Why this node can not do it itself, or nothing. */
  lacks(): Promise<string>;
}

const SOURCE = 'we://text_source';
const RDF = 'http://www.w3.org/1999/02/22-rdf-syntax-ns#';
export const CHILD = 'ad4m://has_child';
export const EXTRACTED = 'we://extracted';
/**
 * The kind a thing is of. As long as nobody kept it, the node says of it that it is a suggestion too, and which of the two is
 * known first is chance: a suggestion hidden as one of those was drawn as a task.
 */
export const ownKind = <S extends { name: string; cls: string }>(shapes: S[], of?: string[]): S | undefined => shapes.find((s) => s.cls !== 'ad4m://InterpretationOverlay' && (of?.includes(s.name) || of?.includes(s.cls)));
export const RECOGNISED = 'we://recognised';
/** Somebody took a kept thing back from the place: it is in its call, for all. */
export const ONLY = 'coasys://only_in_call';
const CLASS = 'ad4m://interpretation_class';
const PROCESSOR = 'ad4m://interp/processor';
const SOURCES = 'ad4m://interp/sources';
/** Somebody did not want it: its words, at the call it was found in. It does not come again there. */
export const SKIPPED = 'coasys://skipped_in_call';
/** At a call: whether nothing comes of what the model answers. Only the node that asks it knows, and it tells nobody. */
export const NOTHING = 'coasys://no_good_answer';
/** At the space: the kinds nobody wants to have suggested here, and with a `+` those that are wanted, as a list. */
export const QUIET = 'coasys://not_suggested';
export const HEARD = ['spoken', 'typed', 'corrected'];
/** So long without an answer is said. */
export const SLOW = 3 * 60_000;
/** After an answer of the model so long nothing comes of it, and it was no good: the node does not say so. */
export const NO_GOOD = 6000;
/** So long after a line of a call came the rest of it may still be on its way. */
const LATELY = 10_000;
const UNREAD = 'the answer of the language model could not be read';
const SILENT = 'the language model did not answer';

/** The names We gives them (`runtime.ts`, `interpretationAdapter.ts`): another name would be a second one for the same call. */
export const watchOf = (call: string): string => `we-call-${call.replace(/[^a-zA-Z0-9]+/g, '-')}`;
const nodeOf = (watch: string): string => `ad4m://autoprocessor/${watch}`;
const prefixOf = (call: string): string => `we://interpreted/${encodeURIComponent(call)}/`;
/** The lines of a call, as the executor asks for them. For We's shapes it is We's own question, word for word: another text would be another processor. */
export function scopeOf(call: string, f: TalkForm): string {
  const said = `  ?r <${RDF}reifies> <<( ?m <${f.text.path}> ?text )>> .
  ?r <ad4m://ontology/author> ?speaker .
  ?r <ad4m://ontology/timestamp> ?timestamp .
}
ORDER BY ?timestamp`;
  const from = f.to.held ? `  { <${call}> <${f.to.path}> ?m . }
  UNION
  { <${call}> <${f.to.path}> ?line . ?line <we://thread> ?m . }` : `  ?m <${f.to.path}> <${call}> .`;
  return `SELECT ?speaker ?text ?timestamp WHERE {
${from}
  ?m <${f.type[0]}> <${f.type[1]}> .
${f.source ? `  ?m <${f.source}> ?source .
  FILTER(?source IN (${HEARD.map((s) => `"${s}"`).join(', ')}))
` : ''}  ?m <${f.text.path}> ?text .
${said}`;
}
/** `parent`: where We files what it finds. In another space it stands by itself, and the call knows of it. */
export const configOf = (call: string, parent: string | undefined, classes: string[], f: TalkForm): object => ({
  processorId: watchOf(call), sourceScopeQuery: scopeOf(call, f), basePrefix: prefixOf(call), interpretationClasses: classes,
  // Nothing is read while the last line is younger than this, however long somebody has waited: people who talk with each other pause no longer.
  debounceMs: 3_000, batchMin: 3, batchMax: 100, maxWaitMs: 120_000, claimTtlMs: 600_000, emitDebugEvents: true,
  mintScopes: [...(parent ? [{ id: parent, predicate: CHILD }] : []), { id: call, predicate: EXTRACTED }],
});

const SMALL = new Set('about after again also and are because been before but can could does done for from had has have her him his how into its just let more must need needs not now our out she should some that the their them then there they this to was were what when which who will with would you your'.split(' '));
export const wordsOf = (text: string): Set<string> => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w)));
/**
 * The lines that speak of a thing: those with half of the words of its name, two at least when it has as many. The model
 * says only which lines it was given at once. So this is counted here, by words, and says no more than that.
 */
export function saidOf(title: string, lines: Said[]): Said[] {
  const name = wordsOf(title);
  if (!name.size) return [];
  const needs = Math.max(Math.min(2, name.size), Math.ceil(name.size / 2));
  return lines.filter((l) => { const has = wordsOf(l.text); return [...name].filter((w) => has.has(w)).length >= needs; });
}

/** Two sentences that say the same, as far as words can tell. */
export function alike(a: string, b: string): boolean {
  const [x, y] = [wordsOf(a), wordsOf(b)];
  if (x.size < 2 || y.size < 2) return a.trim().toLowerCase() === b.trim().toLowerCase();
  const both = [...x].filter((w) => y.has(w)).length;
  return both / (x.size + y.size - both) >= 0.75;
}
/** What a small model gives when it only writes down what it heard: more than one sentence. The name of a thing is one. */
export const copied = (title: string): boolean => /[.!?…]\s+\p{Lu}/u.test(title.trim());
/**
 * The line a sentence was most likely taken from: the one that has most of its words, of those that were read. What somebody said in two
 * lines, one right after the other, counts together. Of two that have as many the later one. It is a guess, and shown as one.
 */
export function lineOf(title: string, lines: Said[]): Said | undefined {
  const name = wordsOf(title);
  if (!name.size) return undefined;
  const has = lines.map((l) => wordsOf(l.text));
  const share = (...of: (Set<string> | undefined)[]): number => [...name].filter((w) => of.some((s) => s?.has(w))).length / name.size;
  let [best, most] = [undefined as Said | undefined, 0.34];
  lines.forEach((l, i) => {
    const one = share(has[i]);
    const two = lines[i + 1]?.by === l.by ? share(has[i], has[i + 1]) - 0.15 : 0;
    const now = Math.max(one, two);
    if (now >= most) (most = now), (best = l);
  });
  return best;
}
/** What the executor calls a line in a run: a sum of who said what and when. */
export async function turnOf(l: Said): Promise<string> {
  const sum = new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`${l.by}\0${l.text}\0${l.at}`)));
  return [...sum.slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** A thing somebody spoke of by its name. A name of one word is said too easily. */
export const named = (title: string, lines: Said[]): boolean => wordsOf(title).size > 1 && saidOf(title, lines).length > 0;

export interface Air {
  finder: Finder;
  links(q: { source?: string; predicate?: string; target?: string }): Promise<Triple[]>;
  lines(call: string): Promise<Said[]>;
  form(): TalkForm;
  /** What is in the space already of the kinds a call is read for. */
  others(call: string): Promise<{ id: string; title: string; at?: string }[]>;
  /** What these are called. */
  titles(ids: string[]): Promise<Map<string, string>>;
  /** Nobody is to see this sentence again in this call. */
  skipped(call: string, title: string): Promise<unknown>;
  /** Those of these records that are called by nothing but the key of a person: the model took a speaker for a thing. */
  keysOnly(ids: string[]): Promise<string[]>;
  /** Everybody in the call is to know whether something comes of the answers. */
  tells(call: string, bad: boolean): Promise<unknown>;
  /** Whether there is anything in it to decide about. */
  worth?(mark: Mark): boolean;
  /** An existing record was meant: it belongs to this call too. */
  recognise(call: string, base: string): Promise<unknown>;
  me: string;
  changed(call?: string): void;
  now?(): number;
}
interface One { on: boolean; /** The kinds it is read for. */ seeks: string[]; lines: Said[]; behind: number; items: string[]; runs: Map<string, Set<string>>; step?: Step & { at: number }; /** So many times in a row nothing came of a reading, and why. */ bad: number; why: string; /** Another node said so of its own. */ told: boolean; watch?: ReturnType<typeof setTimeout>; /** What each line is called in a run. */ turns: Map<string, string>; /** The sentences nobody wanted. */ no: string[]; /** What is there of the kinds it is read for, suggested or not. */ all: { id: string; title: string; at?: string }[]; /** By thing: when it was last spoken of, after it was there. */ again: Map<string, string>; lacks: string; /** When something of it came last. */ heard?: number; stale: boolean; busy?: Promise<void>; known: boolean }

export class Found {
  private calls = new Map<string, One>();
  marks = new Map<string, Mark>();
  /** How often they were asked for, and at which of these times something was decided: an answer that was on its way then still has it. */
  private turn = 0;
  private judged = new Map<string, number>();
  /** So often one after the other they could not be read. */
  private missed = 0;
  private stale = true;
  private busy?: Promise<void>;
  private timer?: ReturnType<typeof setInterval>;
  constructor(private air: Air) {}
  private now = (): number => (this.air.now ?? Date.now)();

  private again?: ReturnType<typeof setTimeout>;
  /** The mark over a record. Asked for the first time, all of the space are read. */
  mark(id: string): Mark | undefined {
    if (this.stale && !this.busy) this.read();
    return this.marks.get(id);
  }
  /** What a model made and nobody has kept yet, as it is now. */
  suggested = async (): Promise<Set<string>> => new Set((await this.air.finder.overlays()).filter((m) => m.kind === 'create').map((m) => m.base));
  private read(): void {
    this.stale = false;
    const turn = ++this.turn;
    this.busy = this.air.finder.overlays().then((list) => {
      this.missed = 0;
      const now = new Map(list.filter((m) => (this.judged.get(m.base) ?? 0) < turn).map((m) => [m.base, m]));
      this.judged.clear();
      const other = JSON.stringify([...now]) !== JSON.stringify([...this.marks]);
      this.marks = now;
      if (other) this.air.changed();
    }, (e) => {
      console.warn('suggestions', e);
      // Without another try what is decided meanwhile, here or elsewhere, would stand there as if nobody had.
      this.again = setTimeout(() => { this.stale = true; this.air.changed(); }, Math.min(30_000, 1000 * 2 ** this.missed++));
    }).finally(() => { this.busy = undefined; if (this.stale) this.read(); });
  }

  at(call: string): { state: State; on: boolean; known: boolean; behind: number; lines: number; items: string[]; /** Things that were there and are spoken of, with the time of the last line. */ again: [string, string][]; /** What is new, and how many changes to what was there are suggested: those are never kept all at once. */ open: string[]; changes: number; by: string; detail: string; lacks: string } {
    let one = this.calls.get(call);
    if (!one) this.calls.set(call, (one = { on: false, seeks: [], lines: [], behind: 0, items: [], runs: new Map(), bad: 0, why: '', told: false, turns: new Map(), no: [], all: [], again: new Map(), lacks: '', stale: true, known: false }));
    if (one.stale && !one.busy) this.look(call, one);
    if (this.stale && !this.busy) this.read();
    const { step } = one;
    const late = step && this.now() - step.at > SLOW;
    const how = !one.on ? 'off' : one.bad || one.told ? 'failed' : !step ? 'waiting' : ['claimed', 'gatheringTranscript', 'runningInterpretation', 'llmRequestSent', 'llmResponseReceived', 'toolCall', 'toolResult'].includes(step.step) ? (late ? 'slow' : 'working') : step.step === 'processed' ? (step.bases.length ? 'found' : 'nothing') : ['failed', 'shapesMissing', 'abandoned'].includes(step.step) ? 'failed' : 'waiting';
    // Updates of records that were there before belong to this call by the run that made them.
    const updates = [...this.marks.values()].filter((m) => m.run && one!.runs.has(m.run) && this.air.worth?.(m) !== false).map((m) => m.base);
    const items = [...new Set([...one.items, ...updates])];
    return { state: how, on: one.on, known: one.known, behind: one.behind, lines: one.lines.length, items, again: [...one.again], open: items.filter((i) => this.marks.get(i)?.kind === 'create'), changes: items.filter((i) => this.marks.get(i)?.kind === 'update').length, by: step?.by ?? '', detail: one.bad || one.told ? one.why || UNREAD : step?.detail ?? '', lacks: one.on ? one.lacks : '' };
  }
  /** How much was said about a thing in the calls that are known here, and who said it most likely and when. `at`: when it was made. */
  said(id: string, title: string, at = ''): { n: number; by: string; at: string; line: string; no: boolean } | undefined {
    for (const one of this.calls.values()) {
      const run = this.marks.get(id)?.run ?? '';
      if (!one.items.includes(id) && !(run && one.runs.has(run))) continue;
      const about = saidOf(title, one.lines);
      // Of those the model had before it. Where these can not be told by their sums: of all that were there when it was made.
      const read = one.runs.get(run);
      const its = read ? one.lines.filter((l) => read.has(one.turns.get(l.id) ?? '')) : [];
      const line = lineOf(title, its.length ? its : at ? one.lines.filter((l) => l.at <= at) : one.lines) ?? about[0];
      if (line || this.marks.has(id)) return { n: about.length, by: line?.by ?? '', at: line?.at ?? '', line: line?.text ?? '', no: this.idle(one, id, title) };
    }
    return undefined;
  }

  private look(call: string, one: One): void {
    one.stale = false;
    one.busy = (async () => {
      const node = nodeOf(watchOf(call));
      const [classes, runs, found, seen, lines, lacks, no, told] = await Promise.all([
        this.air.links({ source: node, predicate: CLASS }), this.air.links({ predicate: PROCESSOR, target: node }),
        this.air.links({ source: call, predicate: EXTRACTED }), this.air.links({ source: call, predicate: RECOGNISED }),
        this.air.lines(call), this.air.finder.lacks().catch(() => ''), this.air.links({ source: call, predicate: SKIPPED }), this.air.links({ source: call, predicate: NOTHING }),
      ]);
      const read = new Map<string, Set<string>>();
      await Promise.all(runs.map(async ({ source }) => read.set(source, one.runs.get(source)?.size ? one.runs.get(source)! : new Set((await this.air.links({ source, predicate: SOURCES })).map((l) => l.target)))));
      const turns = !read.size ? one.turns : new Map(await Promise.all(lines.map(async (l) => [l.id, one.turns.get(l.id) ?? (await turnOf(l))] as const)));
      // The model tells what it made or changed. What was only spoken of is there already, and comes to the call too.
      const all = classes.length && lines.length || found.length ? await this.air.others(call) : [];
      const there = classes.length ? all.filter((o) => named(o.title, lines)) : [];
      const spoken = there.map((o) => o.id);
      const again = new Map(there.flatMap((o) => { const last = saidOf(o.title, lines).filter((l) => !o.at || l.at > o.at).at(-1); return last ? [[o.id, last.at] as const] : []; }));
      // A run names a line by a sum of who said what and when, and not by its record: so they are counted.
      const done = new Set([...read.values()].flatMap((s) => [...s]));
      Object.assign(one, { on: classes.length > 0, seeks: classes.map((c) => c.target), runs: read, lines, turns, again, all, told: told.at(-1)?.target === 'yes', no: no.map((l) => l.target), behind: Math.max(0, lines.length - done.size), items: [...new Set([...[...found, ...seen].map((l) => l.target), ...spoken])], lacks, known: true });
      if (one.on) this.timer ??= setInterval(this.tick, 10_000);
    })().catch((e) => { console.warn('what was found', e); setTimeout(() => (one.stale = true, this.air.changed(call)), 5000); }).finally(() => { one.busy = undefined; this.air.changed(call); });
  }
  /** Time alone makes it slow. */
  private tick = (): void => {
    let any = false;
    for (const [call, one] of this.calls) if (one.on && one.step) (any = true), this.air.changed(call);
    if (!any) clearInterval(this.timer), (this.timer = undefined);
  };

  /** Something in the space is another now. Only the calls it is about are read again: a place has many, and each is eight questions. */
  heard(links: Triple[], all = false): void {
    const touches = (l: Triple) => l.predicate.startsWith('ad4m://interp');
    if (all || links.some(touches)) this.stale = true;
    // Whether somebody spoke a line can be told after the line itself. Then it is one of a call that goes on.
    const spoken = links.filter((l) => l.predicate === SOURCE);
    for (const [call, one] of this.calls) {
      const node = nodeOf(watchOf(call));
      const about = (l: Triple): boolean => l.target === call || (l.source === call && [CHILD, EXTRACTED, RECOGNISED, SKIPPED, NOTHING].includes(l.predicate))
        || (touches(l) && (l.source === node || l.target === node || one.runs.has(l.source) || one.runs.has(l.target) || one.items.includes(l.source)));
      const last = this.now() - (one.heard ?? -Infinity) < LATELY;
      const mine = links.some(about);
      if (mine) one.heard = this.now();
      if (all || mine || spoken.some((l) => one.on || last || one.lines.some((x) => x.id === l.source))) one.stale = true, this.air.changed(call);
    }
    if (this.stale) this.air.changed();
  }
  step(s: Step): void {
    for (const [call, one] of this.calls) {
      if (watchOf(call) !== s.processor) continue;
      // It asks once more, or begins anew, and had an answer already: that one was no good. It says so to nobody.
      const mine = s.by === this.air.me;
      const same = Boolean(one.step?.items?.some((i) => s.items?.includes(i)));
      if (mine ? s.step === 'batchReady' && (one.step?.step === 'llmResponseReceived' || same && ['runningInterpretation', 'llmRequestSent'].includes(one.step!.step)) : s.step === 'claimed' && one.step?.step === 'claimed' && one.step.by === s.by && this.now() - one.step.at > NO_GOOD) this.noGood(call, one);
      clearTimeout(one.watch);
      if (['processed', 'processedThere'].includes(s.step)) {
        if (mine && (one.bad || one.told)) void this.air.tells(call, false).catch((e) => console.warn('interpret', e));
        one.bad = 0;
        one.told = false;
      }
      if (s.step === 'llmResponseReceived') one.watch = setTimeout(() => this.noGood(call, one), NO_GOOD);
      // Another node has it: what that one does comes by itself.
      if (['batchReady', 'backedOff', 'awaitingAuthor', 'notCandidate', 'emptyTranscript'].includes(s.step)) return;
      one.step = { ...s, at: this.now() };
      one.stale = true;
      this.stale = true;
      this.timer ??= setInterval(this.tick, 10_000);
      if (s.step === 'processed' && s.by === this.air.me) for (const base of s.bases) if (!base.startsWith(prefixOf(call)) && !one.items.includes(base)) void this.air.recognise(call, base).catch((e) => console.warn('recognised', e));
      if (s.step === 'processed' && s.by === this.air.me) void this.tidy(call, s.bases.filter((b) => b.startsWith(prefixOf(call))));
      this.air.changed(call);
    }
  }
  private noGood(call: string, one: One): void {
    one.why = one.step?.step === 'llmResponseReceived' ? UNREAD : one.step?.by === this.air.me ? SILENT : '';
    if (!one.bad++ && one.step?.by === this.air.me) void this.air.tells(call, true).catch((e) => console.warn('interpret', e));
    this.air.changed(call);
  }
  /**
   * Nobody is to be asked about it: it was skipped, is only copied, or is there already, at least as long. The node that made it takes it
   * away when there is a page open at it (`tidy`); everybody else only does not show it.
   */
  private idle(one: One, id: string, title: string): boolean {
    const me = one.all.find((o) => o.id === id);
    const older = (o: { id: string; at?: string }): boolean => (o.at ?? '') < (me?.at ?? '') || ((o.at ?? '') === (me?.at ?? '') && o.id < id);
    return copied(title) || one.no.some((t) => alike(t, title)) || Boolean(me) && one.all.some((o) => o.id !== id && alike(o.title, title) && older(o));
  }
  /** The people of a call are known. As a new thing, with a key for a name, nobody can want them: whose node made them takes them away. */
  private async tidy(call: string, made: string[]): Promise<void> {
    if (!made.length) return;
    const [keys, names, others, no] = await Promise.all([this.air.keysOnly(made).catch((): string[] => []), this.air.titles(made).catch(() => new Map<string, string>()), this.air.others(call).catch(() => []), this.air.links({ source: call, predicate: SKIPPED }).catch(() => [])]);
    const before = others.filter((o) => !made.includes(o.id));
    // The same sentence in other words, one that is there or one nobody wanted: nobody is asked about it.
    const old: string[] = [...before.map((o) => o.title), ...no.map((l) => l.target)];
    for (const id of made) {
      const title = names.get(id) ?? '';
      const twice = Boolean(title) && old.some((t) => alike(t, title));
      if (keys.includes(id) || twice || copied(title)) await this.judge(id, false).catch((e) => console.warn('a suggestion', e));
      else old.push(title);
    }
  }
  async flip(call: string, on: boolean, parent: string | undefined, classes: string[]): Promise<void> {
    if (!on) await this.air.finder.stop(watchOf(call));
    else {
      // Registered twice it would look for the kinds of both: it is made anew (We does the same).
      if ((await this.air.links({ source: nodeOf(watchOf(call)), predicate: CLASS })).length) await this.air.finder.stop(watchOf(call));
      await this.air.finder.start(configOf(call, parent, classes, this.air.form()));
    }
    const one = this.calls.get(call);
    if (one?.bad || one?.told) await this.air.tells(call, false);
    if (one) (one.stale = true), (one.step = undefined), (one.bad = 0), clearTimeout(one.watch);
    this.air.changed(call);
  }
  /**
   * There are other kinds in the space now. A call that is being read goes on, and is read for these too: what was said before stays
   * read. Only whoever changed the kinds says so, or two would switch it at the same time.
   */
  async follow(sought: (call: string) => string[], flip: (call: string, classes: string[]) => Promise<unknown>): Promise<void> {
    for (const [call, one] of this.calls) {
      const now = sought(call);
      if (one.on && now.length && (now.length !== one.seeks.length || now.some((c) => !one.seeks.includes(c)))) await flip(call, now);
    }
  }
  /** One field of a change is not wanted. */
  drop = (base: string, path: string): Promise<void> => this.air.finder.judge(base, false, path);
  /** `title`: somebody does not want it, and it is not to come again in this call. */
  async judge(base: string, keep: boolean, title = ''): Promise<void> {
    const call = title && [...this.calls].find(([, one]) => one.items.includes(base))?.[0];
    if (call) await this.air.skipped(call, title);
    await this.air.finder.judge(base, keep);
    this.marks.delete(base);
    this.judged.set(base, this.turn);
    if (!keep) for (const one of this.calls.values()) one.items = one.items.filter((i) => i !== base);
    this.stale = true;
    this.air.changed();
  }
  stop(): void {
    clearTimeout(this.again);
    for (const one of this.calls.values()) clearTimeout(one.watch);
    clearInterval(this.timer);
  }
}
