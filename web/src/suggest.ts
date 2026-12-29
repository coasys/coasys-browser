/**
 * What a model found in a call and nobody has decided about: which of these are shown, in which order, who probably said each, and where
 * it would stand. All of it is worked out from what everybody has, so everybody in the call sees the same, also who comes later.
 *
 * No kind is named here. What hangs on what is said by the kinds, as the map reads it.
 */
import { wordsOf } from './ad4m/found';
import type { Description } from './describe';
import { coded, type Drawing, split } from './levels';
import { titleOf } from './names';
import { part, textOf, type Tree } from './tree';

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
    const to = kind(r.kind)?.fields.find((f) => f.name === r.field)?.of;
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
}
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
      const up = no === undefined ? undefined : { id: all!.things[no]!.id, name: all!.things[no]!.name };
      const change = mark[1] === 'update' ? mark[3].filter((x) => x[0] === 'CHANGE').map((x) => textOf(x, 'TO') ?? '').join(' · ') : undefined;
      if (change === '') return [];
      return [{ id, address, source, call, name: titleOf(t), kind, label: d?.label ?? kind, first: d?.first ?? 99, run: textOf(mark, 'RUN_OF') ?? '', made: textOf(t, 'AT') ?? '', by: textOf(mark, 'BY') ?? '', said: textOf(mark, 'SAID_AT') ?? '', line: textOf(mark, 'LINE') ?? '', up, own: Boolean(up && m?.ties.includes(split(up.id).address)), hangs: (all?.rels ?? []).some((r) => !r.down ? r.kind === kind : [kind, '', undefined].includes(this.kind(source)(r.kind)?.fields.find((f) => f.name === r.field)?.of)), ...(change ? { change } : {}) }];
    }));
  }
  /** What was there already and is spoken of in a call: when it was, the last time. Nothing while that is not known. */
  again(source: string, call: string): Map<string, string> | undefined {
    const at = part(this.world.open(source, call) ?? ['', null, false, []], 'FOUND')?.[1];
    const found = at && this.world.open(source, String(at));
    return found && !part(found, 'PENDING') ? new Map(found[3].filter((c) => c[0] === 'AGAIN').map((c) => [`${source}|${coded(String(c[1]))}`, textOf(c, 'AT') ?? ''])) : undefined;
  }
  private takes = (s: Suggestion) => (kind: string): boolean => Boolean(tieOf(this.world.allOf(s.source)?.rels, this.kind(s.source), s.kind, kind));
  /** Where one could stand: two for one press, or all, to choose from by name. */
  places(s: Suggestion, many = 2): { id: string; name: string }[] {
    const all = this.world.allOf(s.source);
    return all ? placesFor(s, all, this.takes(s), this.kindOf, many) : [];
  }
  /** It hangs on that one from now on, for everybody. Why it does not, or nothing. */
  async place(s: Suggestion, up: string): Promise<string> {
    const { source, address } = s;
    const all = this.world.allOf(source);
    const to = split(up).address;
    const tie = tieOf(all?.rels, this.kind(source), s.kind, this.kindOf(up));
    if (!tie) return 'It can not stand there';
    const before = all!.maybe?.find((m) => m.id === s.id)?.ties.filter((t) => t !== to) ?? [];
    const no = tie.down ? await this.world.does(source, to, `${tie.field}.put`, { [tie.field]: address }) : await this.world.does(source, address, 'edit', { [tie.field]: to });
    if (no) return no;
    // It named that one as if it were below it: now it is the other way round.
    for (const old of all!.maybe?.find((m) => m.id === s.id)?.turned ?? []) {
      const was = tieOf(all?.rels, this.kind(source), this.kindOf(`${source}|${coded(old)}`), s.kind);
      if (was?.down) await this.world.does(source, address, `${was.field}.take`, { [was.field]: old });
    }
    // Where it was before it is not any more.
    for (const old of before) {
      const was = tieOf(all?.rels, this.kind(source), s.kind, this.kindOf(`${source}|${coded(old)}`));
      if (was?.down) await this.world.does(source, old, `${was.field}.take`, { [was.field]: address });
    }
    return '';
  }
  /** Other words for it. */
  async word(s: Suggestion, text: string): Promise<string> {
    const t = this.world.open(s.source, s.address);
    const field = t?.[3].find((f) => typeof f[1] === 'string' && !f[2] && f[1] === s.name && !['BY', 'AT', 'OF'].includes(f[0]))?.[0];
    return field ? this.world.does(s.source, s.address, 'edit', { [field]: text }) : 'Its words can not be changed here';
  }
  async keep(s: Suggestion): Promise<string> {
    // It stands there only by another one nobody has kept: then it hangs there itself.
    if (s.up && !s.own && !s.change) { const no = await this.place(s, s.up.id); if (no) return no; }
    return this.world.does(s.source, s.address, 'keep');
  }
  skip = (s: Suggestion): Promise<string> => this.world.does(s.source, s.address, 'skip');
}
