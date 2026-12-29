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
export interface Step { processor: string; step: string; by: string; bases: string[]; detail: string }
export type State = 'off' | 'waiting' | 'working' | 'slow' | 'found' | 'nothing' | 'failed';
export interface Finder {
  overlays(): Promise<Mark[]>;
  judge(base: string, keep: boolean): Promise<void>;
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
export const HEARD = ['spoken', 'typed', 'corrected'];
/** So long without an answer is said. */
export const SLOW = 3 * 60_000;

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
const wordsOf = (text: string): Set<string> => new Set((text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 2 && !SMALL.has(w)).map((w) => (w.length > 4 ? w.replace(/(ing|ed|es|s)$/, '') : w)));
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

/** A thing somebody spoke of by its name. A name of one word is said too easily. */
export const named = (title: string, lines: Said[]): boolean => wordsOf(title).size > 1 && saidOf(title, lines).length > 0;

export interface Air {
  finder: Finder;
  links(q: { source?: string; predicate?: string; target?: string }): Promise<Triple[]>;
  lines(call: string): Promise<Said[]>;
  form(): TalkForm;
  /** What is in the space already of the kinds a call is read for. */
  others(call: string): Promise<{ id: string; title: string }[]>;
  /** Those of these records that are called by nothing but the key of a person: the model took a speaker for a thing. */
  keysOnly(ids: string[]): Promise<string[]>;
  /** An existing record was meant: it belongs to this call too. */
  recognise(call: string, base: string): Promise<unknown>;
  me: string;
  changed(call?: string): void;
  now?(): number;
}
interface One { on: boolean; /** The kinds it is read for. */ seeks: string[]; lines: Said[]; behind: number; items: string[]; runs: Map<string, Set<string>>; step?: Step & { at: number }; lacks: string; stale: boolean; busy?: Promise<void>; known: boolean }

export class Found {
  private calls = new Map<string, One>();
  marks = new Map<string, Mark>();
  private stale = true;
  private busy?: Promise<void>;
  private timer?: ReturnType<typeof setInterval>;
  constructor(private air: Air) {}
  private now = (): number => (this.air.now ?? Date.now)();

  /** The mark over a record. Asked for the first time, all of the space are read. */
  mark(id: string): Mark | undefined {
    if (this.stale && !this.busy) this.read();
    return this.marks.get(id);
  }
  /** What a model made and nobody has kept yet, as it is now. */
  suggested = async (): Promise<Set<string>> => new Set((await this.air.finder.overlays()).filter((m) => m.kind === 'create').map((m) => m.base));
  private read(): void {
    this.stale = false;
    this.busy = this.air.finder.overlays().then((list) => {
      const now = new Map(list.map((m) => [m.base, m]));
      const other = JSON.stringify([...now]) !== JSON.stringify([...this.marks]);
      this.marks = now;
      if (other) this.air.changed();
    }, (e) => console.warn('suggestions', e)).finally(() => { this.busy = undefined; if (this.stale) this.read(); });
  }

  at(call: string): { state: State; on: boolean; known: boolean; behind: number; lines: number; items: string[]; /** What is new, and how many changes to what was there are suggested: those are never kept all at once. */ open: string[]; changes: number; by: string; detail: string; lacks: string } {
    let one = this.calls.get(call);
    if (!one) this.calls.set(call, (one = { on: false, seeks: [], lines: [], behind: 0, items: [], runs: new Map(), lacks: '', stale: true, known: false }));
    if (one.stale && !one.busy) this.look(call, one);
    if (this.stale && !this.busy) this.read();
    const { step } = one;
    const late = step && this.now() - step.at > SLOW;
    const how = !one.on ? 'off' : !step ? 'waiting' : ['claimed', 'gatheringTranscript', 'runningInterpretation', 'llmRequestSent', 'llmResponseReceived', 'toolCall', 'toolResult'].includes(step.step) ? (late ? 'slow' : 'working') : step.step === 'processed' ? (step.bases.length ? 'found' : 'nothing') : ['failed', 'shapesMissing', 'abandoned'].includes(step.step) ? 'failed' : 'waiting';
    // Updates of records that were there before belong to this call by the run that made them.
    const updates = [...this.marks.values()].filter((m) => m.run && one!.runs.has(m.run)).map((m) => m.base);
    const items = [...new Set([...one.items, ...updates])];
    return { state: how, on: one.on, known: one.known, behind: one.behind, lines: one.lines.length, items, open: items.filter((i) => this.marks.get(i)?.kind === 'create'), changes: items.filter((i) => this.marks.get(i)?.kind === 'update').length, by: step?.by ?? '', detail: step?.detail ?? '', lacks: one.on ? one.lacks : '' };
  }
  /** How much was said about a thing in the calls that are known here, and by whom first. */
  said(id: string, title: string): { n: number; by: string } | undefined {
    for (const one of this.calls.values()) {
      const run = this.marks.get(id)?.run;
      if (!one.items.includes(id) && !(run && one.runs.has(run))) continue;
      const about = saidOf(title, one.lines);
      if (about.length) return { n: about.length, by: about[0].by };
    }
    return undefined;
  }

  private look(call: string, one: One): void {
    one.stale = false;
    one.busy = (async () => {
      const node = nodeOf(watchOf(call));
      const [classes, runs, found, seen, lines, lacks] = await Promise.all([
        this.air.links({ source: node, predicate: CLASS }), this.air.links({ predicate: PROCESSOR, target: node }),
        this.air.links({ source: call, predicate: EXTRACTED }), this.air.links({ source: call, predicate: RECOGNISED }),
        this.air.lines(call), this.air.finder.lacks().catch(() => ''),
      ]);
      const read = new Map<string, Set<string>>();
      await Promise.all(runs.map(async ({ source }) => read.set(source, one.runs.get(source)?.size ? one.runs.get(source)! : new Set((await this.air.links({ source, predicate: SOURCES })).map((l) => l.target)))));
      // The model tells what it made or changed. What was only spoken of is there already, and comes to the call too.
      const spoken = classes.length && lines.length ? (await this.air.others(call)).filter((o) => named(o.title, lines)).map((o) => o.id) : [];
      // A run names a line by a sum of who said what and when, and not by its record: so they are counted.
      const done = new Set([...read.values()].flatMap((s) => [...s]));
      Object.assign(one, { on: classes.length > 0, seeks: classes.map((c) => c.target), runs: read, lines, behind: Math.max(0, lines.length - done.size), items: [...new Set([...[...found, ...seen].map((l) => l.target), ...spoken])], lacks, known: true });
      if (one.on) this.timer ??= setInterval(this.tick, 10_000);
    })().catch((e) => { console.warn('what was found', e); setTimeout(() => (one.stale = true, this.air.changed(call)), 5000); }).finally(() => { one.busy = undefined; this.air.changed(call); });
  }
  /** Time alone makes it slow. */
  private tick = (): void => {
    let any = false;
    for (const [call, one] of this.calls) if (one.on && one.step) (any = true), this.air.changed(call);
    if (!any) clearInterval(this.timer), (this.timer = undefined);
  };

  /** Something in the space is another now. */
  heard(links: Triple[], all = false): void {
    const touches = (l: Triple) => l.predicate.startsWith('ad4m://interp');
    if (all || links.some(touches)) this.stale = true;
    const any = all || links.some((l) => touches(l) || l.predicate === SOURCE);
    for (const [call, one] of this.calls) if (any || links.some((l) => l.target === call || l.source === call && [CHILD, EXTRACTED, RECOGNISED].includes(l.predicate))) one.stale = true, this.air.changed(call);
    if (this.stale) this.air.changed();
  }
  step(s: Step): void {
    for (const [call, one] of this.calls) {
      if (watchOf(call) !== s.processor) continue;
      // Another node has it: what that one does comes by itself.
      if (['batchReady', 'backedOff', 'awaitingAuthor', 'notCandidate', 'emptyTranscript'].includes(s.step)) return;
      one.step = { ...s, at: this.now() };
      one.stale = true;
      this.stale = true;
      this.timer ??= setInterval(this.tick, 10_000);
      if (s.step === 'processed' && s.by === this.air.me) for (const base of s.bases) if (!base.startsWith(prefixOf(call)) && !one.items.includes(base)) void this.air.recognise(call, base).catch((e) => console.warn('recognised', e));
      if (s.step === 'processed' && s.by === this.air.me) void this.tidy(s.bases.filter((b) => b.startsWith(prefixOf(call))));
      this.air.changed(call);
    }
  }
  /** The people of a call are known. As a new thing, with a key for a name, nobody can want them: whose node made them takes them away. */
  private async tidy(made: string[]): Promise<void> {
    for (const id of made.length ? await this.air.keysOnly(made).catch(() => []) : []) await this.judge(id, false).catch((e) => console.warn('a suggestion', e));
  }
  async flip(call: string, on: boolean, parent: string | undefined, classes: string[]): Promise<void> {
    if (!on) await this.air.finder.stop(watchOf(call));
    else {
      // Registered twice it would look for the kinds of both: it is made anew (We does the same).
      if ((await this.air.links({ source: nodeOf(watchOf(call)), predicate: CLASS })).length) await this.air.finder.stop(watchOf(call));
      await this.air.finder.start(configOf(call, parent, classes, this.air.form()));
    }
    const one = this.calls.get(call);
    if (one) (one.stale = true), (one.step = undefined);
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
  async judge(base: string, keep: boolean): Promise<void> {
    await this.air.finder.judge(base, keep);
    this.marks.delete(base);
    if (!keep) for (const one of this.calls.values()) one.items = one.items.filter((i) => i !== base);
    this.stale = true;
    this.air.changed();
  }
  stop(): void {
    clearInterval(this.timer);
  }
}
