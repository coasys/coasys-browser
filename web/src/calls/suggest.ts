/**
 * What a model found in a call and nobody has decided about: which of these are shown, in which order, who probably said each, and where
 * it would stand. All of it is worked out from what everybody has, so everybody in the call sees the same, also who comes later.
 *
 * No kind is named here. What hangs on what is said by the kinds, as the map reads it.
 */
import { saidOf, wordsOf } from '../ad4m/found';
import type { Lines } from '../map/below';
import type { Description } from '../kinds/describe';
import { coded, type Drawing, split } from '../workspace/levels';
import { titleOf } from '../kinds/names';
import { part, textOf, type Tree } from '../engine/tree';

/** So many are shown at once. The others wait. */
export const MOST = 3;

export interface Suggestion {
  /** As the page calls it, and as the place does. */
  id: string; address: string; source: string; call: string;
  name: string; kind: string; label: string;
  /** The kind says that it goes before others: the lowest first. */
  first: number;
  /** Which reading it comes from, and when it was made. */
  run: string; made: string;
  /** Who most likely said it, when, and in which words. Empty where nobody can say. */
  by: string; said: string; line: string;
  /** The thing it would hang on, and whether it hangs there by itself and not by another suggestion. */
  up?: { id: string; name: string }; own: boolean;
  /** Nobody said that it hangs there: it speaks of that one by its name. */
  guess?: boolean;
  /** Whether a thing of its kind can hang on anything here. */
  hangs: boolean;
  /** It is a change of a thing that is there, in words. */
  change?: string;
}

/** Those with a place before those without; of these the newest reading; in it what its kind puts first, and then what was said last. */
export function ordered(list: Suggestion[]): Suggestion[] {
  const read = new Map<string, string>();
  const run = (s: Suggestion): string => s.run || s.made;
  for (const s of list) if ((read.get(run(s)) ?? '') < s.made) read.set(run(s), s.made);
  const stands = (s: Suggestion): number => (s.change ? 2 : s.up || !s.hangs ? 0 : 1);
  const down = (a: string, b: string): number => (a < b ? 1 : a > b ? -1 : 0);
  return [...list].sort((a, b) => stands(a) - stands(b) || down(read.get(run(a))!, read.get(run(b))!) || down(run(a), run(b)) || a.first - b.first || down(a.said, b.said) || down(b.address, a.address));
}
/** For going through them: what I probably said comes first. */
export const asked = (list: Suggestion[], me: string | undefined): Suggestion[] => { const all = ordered(list); return [...all.filter((s) => s.by && s.by === me), ...all.filter((s) => !s.by || s.by !== me)]; };

type Kind = (name: string) => Description | undefined;
/** By which field a thing of a kind hangs on one of another. `down`: the upper one names it. */
export function tieOf(rels: Drawing['rels'], kind: Kind, child: string, up: string): { field: string; down: boolean } | undefined {
  return (rels ?? []).find((r) => {
    if (r.kind !== (r.down ? up : child)) return false;
    const f = kind(r.kind)?.fields.find((x) => x.name === r.field);
    // What only the node writes, as out of which call a thing came, is no way to hang it somewhere.
    if (f?.fixed) return false;
    const to = f?.of;
    return !to || to === (r.down ? child : up);
  });
}
/** Two places for one that has none: those that have most words in common with it and with what was said; and where that is nothing, the ones with most below them. */
export function placesFor(s: Suggestion, all: Drawing, takes: (kind: string) => boolean, kindOf: (id: string) => string, many = 2): { id: string; name: string }[] {
  const of = wordsOf(`${s.name} ${s.line}`);
  return all.things.map((t, i) => ({ t, i, n: [...wordsOf(t.name)].filter((w) => of.has(w)).length / Math.sqrt(Math.max(1, wordsOf(t.name).size)) }))
    .filter(({ t, i }) => i !== all.heap && takes(kindOf(t.id)))
    .sort((a, b) => b.n - a.n || all.below[b.i]! - all.below[a.i]! || a.i - b.i).slice(0, many).map(({ t }) => ({ id: t.id, name: t.name }));
}

/** What is needed of the levels. */
export interface Asked {
  tree(id: string): Tree | null;
  about(source: string, address: string): Description | undefined;
  allOf(source: string): Drawing | undefined;
  open(source: string, address: string): Tree | null;
  does(source: string, address: string, action: string, values?: Record<string, unknown>): Promise<string>;
  /** What puts one thing below another where the kinds have nothing for these two; and how a place that has none gets it. */
  lines?(source: string): Lines | undefined;
  bring?(source: string): (() => Promise<string>) | undefined;
}
/** The one that is spoken of by its name in what is suggested, or in the line it was said in: by most of its words. */
export function meant(s: { name: string; line: string }, all: Drawing, takes: (id: string) => boolean): { id: string; name: string } | undefined {
  const text = [{ id: '', by: '', at: '', text: `${s.name} ${s.line}` }];
  const has = wordsOf(text[0]!.text);
  let [best, most] = [undefined as { id: string; name: string } | undefined, 0];
  for (const t of all.things) {
    if (!saidOf(t.name, text).length) continue;
    const n = [...wordsOf(t.name)].filter((w) => has.has(w)).length;
    if (n > most && takes(t.id)) (best = { id: t.id, name: t.name }), (most = n);
  }
  return best;
}
/** What a change makes of a field: of a choice the word for it. */
const wordOf = (d: Description | undefined, change: Tree): string => { const to = textOf(change, 'TO') ?? ''; return d?.fields.find((f) => f.name === textOf(change, 'NAME'))?.options.find((o) => o.value === to)?.label ?? to; };
export class Suggest {
  constructor(private world: Asked) {}
  private kind = (source: string): Kind => (name) => { const d = this.world.about(source, name); return d?.each ?? d; };
  private kindOf = (id: string): string => textOf(this.world.tree(id) ?? ['', null, false, []], 'OF') ?? '';

  /** All that wait in a call, in the order they are shown. */
  list(source: string, call: string): Suggestion[] {
    const at = part(this.world.open(source, call) ?? ['', null, false, []], 'FOUND')?.[1];
    const found = at && this.world.open(source, String(at));
    if (!found) return [];
    const all = this.world.allOf(source);
    const maybe = new Map((all?.maybe ?? []).map((m) => [m.id, m]));
    return ordered(found[3].filter((c) => c[0] === 'REF').flatMap((c): Suggestion[] => {
      const address = String(c[1]);
      const id = `${source}|${coded(address)}`;
      const t = this.world.open(source, address);
      const mark = t && t[0] === 'RECORD' ? part(t, 'SUGGESTED') : undefined;
      if (!t || !mark || part(t, 'PENDING')) return [];
      const kind = textOf(t, 'OF') ?? '';
      const d = this.kind(source)(kind);
      const m = maybe.get(id);
      const no = mark[1] === 'update' ? all?.at.get(id) : m && m.up >= 0 ? m.up : undefined;
      const change = mark[1] === 'update' ? mark[3].filter((x) => x[0] === 'CHANGE').map((x) => wordOf(d, x)).join(' · ') : undefined;
      const said = no === undefined ? undefined : { id: all!.things[no]!.id, name: all!.things[no]!.name };
      const guess = said || !all || change !== undefined ? undefined : this.meant(source, all, { id, kind, name: titleOf(t), line: textOf(mark, 'LINE') ?? '' });
      const up = said ?? guess;
      if (change === '') return [];
      return [{ id, address, source, call, name: titleOf(t), kind, label: d?.label ?? kind, first: d?.first ?? 99, run: textOf(mark, 'RUN_OF') ?? '', made: textOf(t, 'AT') ?? '', by: textOf(mark, 'BY') ?? '', said: textOf(mark, 'SAID_AT') ?? '', line: textOf(mark, 'LINE') ?? '', up, ...(guess ? { guess: true } : {}), own: Boolean(up && m?.ties.includes(split(up.id).address)), hangs: this.joins(source) || (all?.rels ?? []).some((r) => !r.down ? r.kind === kind : [kind, '', undefined].includes(this.kind(source)(r.kind)?.fields.find((f) => f.name === r.field)?.of)), ...(change ? { change } : {}) }];
    }));
  }
  /** What was there already and is spoken of in a call: when it was, the last time. Nothing while that is not known. */
  again(source: string, call: string): Map<string, string> | undefined {
    const at = part(this.world.open(source, call) ?? ['', null, false, []], 'FOUND')?.[1];
    const found = at && this.world.open(source, String(at));
    return found && !part(found, 'PENDING') ? new Map(found[3].filter((c) => c[0] === 'AGAIN').map((c) => [`${source}|${coded(String(c[1]))}`, textOf(c, 'AT') ?? ''])) : undefined;
  }
  /** Whether anything can go below anything here, or could, once the kind for that is brought in. */
  private joins = (source: string): boolean => Boolean(this.world.lines?.(source)?.make || this.world.bring?.(source));
  private takes = (s: Pick<Suggestion, 'source' | 'kind'>) => (kind: string): boolean => Boolean(kind && (tieOf(this.world.allOf(s.source)?.rels, this.kind(s.source), s.kind, kind) || this.joins(s.source)));
  /** For one map the same is not looked for twice: a place has hundreds of things, and this is asked with every change. */
  private found = new WeakMap<Drawing, Map<string, { id: string; name: string } | undefined>>();
  private meant(source: string, all: Drawing, s: { id: string; kind: string; name: string; line: string }): { id: string; name: string } | undefined {
    let had = this.found.get(all);
    if (!had) this.found.set(all, (had = new Map()));
    const key = JSON.stringify([s.id, s.name, s.line]);
    // Nothing is brought into a place for what is only guessed.
    if (!had.has(key)) had.set(key, meant(s, all, (id) => { const k = this.kindOf(id); return Boolean(k && (tieOf(all.rels, this.kind(source), s.kind, k) || this.world.lines?.(source)?.make)); }));
    return had.get(key);
  }
  /** Where one could stand: two for one press, or all, to choose from by name. */
  places(s: Suggestion, many = 2): { id: string; name: string }[] {
    const all = this.world.allOf(s.source);
    return all ? placesFor(s, all, this.takes(s), this.kindOf, many) : [];
  }
  /** It hangs on that one from now on, for everybody, or with no `up` on nothing. Why it does not, or nothing. */
  async place(s: Suggestion, up: string | undefined): Promise<string> {
    const { source, address } = s;
    const all = this.world.allOf(source);
    const to = up === undefined ? undefined : split(up).address;
    const m = all?.maybe?.find((x) => x.id === s.id);
    const before = m?.ties.filter((t) => t !== to) ?? [];
    const kind = this.kind(source);
    const does = this.world.does;
    if (up !== undefined && !m?.ties.includes(to!)) {
      const tie = tieOf(all?.rels, kind, s.kind, this.kindOf(up));
      if (tie) { const no = tie.down ? await does(source, to!, `${tie.field}.put`, { [tie.field]: address }) : await does(source, address, 'edit', { [tie.field]: to }); if (no) return no; }
      else {
        const bring = this.world.lines?.(source) ? undefined : this.world.bring?.(source);
        if (bring) {
          const no = await bring();
          if (no) return no;
          for (const until = Date.now() + 20_000; !this.world.lines?.(source)?.make && Date.now() < until; ) await new Promise((r) => setTimeout(r, 120));
        }
        const lines = this.world.lines?.(source);
        if (!lines?.make || !lines.how.below) return 'It can not stand there';
        const no = await does(source, lines.name, lines.make, lines.values(to!, address, lines.how.below));
        if (no) return no;
      }
    }
    // It named that one as if it were below it: now it is the other way round.
    for (const old of m?.turned ?? []) {
      const was = tieOf(all?.rels, kind, this.kindOf(`${source}|${coded(old)}`), s.kind);
      if (was?.down) await does(source, address, `${was.field}.take`, { [was.field]: old });
    }
    // Where it was before it is not any more.
    for (const old of before) {
      const line = m?.hung?.get(old);
      if (line) { const no = await does(source, line, 'delete'); if (no) return no; continue; }
      const was = tieOf(all?.rels, kind, s.kind, this.kindOf(`${source}|${coded(old)}`));
      if (was?.down) await does(source, old, `${was.field}.take`, { [was.field]: address });
      else if (was && to === undefined) await does(source, address, 'edit', { [was.field]: '' });
    }
    return '';
  }
  /** Other words for it. */
  async word(s: Suggestion, text: string): Promise<string> {
    const t = this.world.open(s.source, s.address);
    const field = t?.[3].find((f) => typeof f[1] === 'string' && !f[2] && f[1] === s.name && !['BY', 'AT', 'OF'].includes(f[0]))?.[0];
    return field ? this.world.does(s.source, s.address, 'edit', { [field]: text }) : 'Its words can not be changed here';
  }
  /** `there`: it was put where it goes just now, or is to stand by itself. */
  async keep(s: Suggestion, there = false): Promise<string> {
    // It stands there only by another one nobody has kept: then it hangs there itself.
    if (!there && s.up && !s.own && !s.change) { const no = await this.place(s, s.up.id); if (no) return no; }
    return this.world.does(s.source, s.address, 'keep');
  }
  async skip(s: Suggestion): Promise<string> {
    const lines = [...(this.world.allOf(s.source)?.maybe?.find((m) => m.id === s.id)?.hung?.values() ?? [])];
    const no = await this.world.does(s.source, s.address, 'skip');
    // What said where it goes says nothing any more.
    if (!no) for (const line of lines) await this.world.does(s.source, line, 'delete');
    return no;
  }
}
