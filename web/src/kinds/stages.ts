/**
 * Flows that follow a field. Where a thing stands in one is read from the thing: the field (`BY`) has the last word, then whether other fields
 * have something in them, and then what somebody said in the run of the flow, for what no field can say. So the field and the flow can not say
 * two different things, also where another program writes only the field.
 *
 *   FLOW ( NAME Build, FOR Wish, BY light,
 *     STATE ( NAME ready, AT small ), STATE ( NAME "being built", AT small, WITH who ), STATE ( NAME "to check", AT small, SAID ), STATE ( NAME true, AT green ),
 *     TRANSITION ( NAME "take it", FROM ready, TO "being built", SETS ( FIELD who, ME ) ),
 *     TRANSITION ( NAME "ready to check", FROM "being built", TO "to check", ASKS "Show it" ),
 *     TRANSITION ( NAME "it is true", FROM "to check", TO true, OTHER who, SETS ( FIELD light, VALUE green ) ) )
 *
 * `AT` a value of the field, more than one can be said, and "" is that it says nothing. `WITH` a field that has something in it. `SAID` only the run
 * knows it. `SETS` what a step writes in the same act. `OTHER` not by who said it last, nor by who is in that field. `WAY` a way out of the flow.
 * `PERSON` only people say it, and a model does not suggest it. `BELOW` what the parts of a thing have to be for this state: at least so many of these values (`IS`), and none of those (`NOT`).
 *
 * What of this AD4M has no word for is one link of ours at the flow (`FLOW_READS`). Nothing here knows a kind by its name.
 */
import type { Flow, Run } from './shapes';
import { part, textOf, type Tree } from '../engine/tree';

export interface Below { field: string; least: number; /** What a part can be, and what none of them may be. One at another value takes no part. */ is: string[]; not: string[]; /** What a thing is instead when its parts are not like that. */ else?: string; /** And what it can be when it has none. */ alone?: string }
export interface Stage { at: string[]; with?: string; said?: boolean; /** Only a person says it: a model does not even suggest it. */ person?: boolean; below?: Below }
/** `sets`: by field, what is written. `ME` is whoever takes the step. */
export interface Move { sets?: Record<string, string>; /** Not by who said it last; with a name also not by who is in that field. */ other?: string | true; /** Words that go with it, and what is asked for. */ asks?: string }
export interface Way { name: string; from: string; sets: Record<string, string> }
export interface Reads { by: string; states: Record<string, Stage>; /** By where it begins and its name, as `keyOf` writes it. */ steps: Record<string, Move>; ways: Way[] }
export const ME = '@me';
export const keyOf = (from: string, name: string): string => `${from}>${name}`;

const all = (t: Tree, w: string): Tree[] => t[3].filter((c) => c[0] === w);
const setsIn = (t: Tree): Record<string, string> => Object.fromEntries(all(t, 'SETS').map((s) => [textOf(s, 'FIELD') ?? '', part(s, 'ME') ? ME : (textOf(s, 'VALUE') ?? '')]));
const text = (v: unknown): v is string => typeof v === 'string' && v.length <= 200;
const texts = (v: unknown): v is Record<string, string> => Boolean(v) && typeof v === 'object' && !Array.isArray(v) && Object.values(v as object).every(text);

/** What a `FLOW` says of it, in words or as it was kept. */
export function readsIn(t: Tree): Reads | undefined {
  const kept = textOf(t, 'READS');
  if (kept) return readsOf(kept);
  const by = textOf(t, 'BY');
  if (!by) return undefined;
  const states = Object.fromEntries(all(t, 'STATE').map((s): [string, Stage] => {
    const b = part(s, 'BELOW');
    return [textOf(s, 'NAME') ?? '', {
      at: all(s, 'AT').map((a) => String(a[1] ?? '')), ...(textOf(s, 'WITH') ? { with: textOf(s, 'WITH') } : {}), ...(part(s, 'SAID') ? { said: true } : {}), ...(part(s, 'PERSON') ? { person: true } : {}),
      ...(b ? { below: { field: textOf(b, 'FIELD') ?? '', least: Number(part(b, 'LEAST')?.[1] ?? 1), is: all(b, 'IS').map((x) => String(x[1] ?? '')), not: all(b, 'NOT').map((x) => String(x[1] ?? '')), ...(textOf(b, 'ELSE') ? { else: textOf(b, 'ELSE') } : {}), ...(textOf(b, 'ALONE') ? { alone: textOf(b, 'ALONE') } : {}) } } : {}),
    }];
  }));
  const steps = Object.fromEntries([...all(t, 'TRANSITION'), ...all(t, 'STEP')].flatMap((s): [string, Move][] => {
    const [sets, other] = [setsIn(s), part(s, 'OTHER')];
    const move: Move = { ...(Object.keys(sets).length ? { sets } : {}), ...(other ? { other: other[1] ? String(other[1]) : true } : {}), ...(textOf(s, 'ASKS') ? { asks: textOf(s, 'ASKS') } : {}) };
    return Object.keys(move).length ? [[keyOf(textOf(s, 'FROM') ?? '', textOf(s, 'NAME') ?? ''), move]] : [];
  }));
  return { by, states, steps, ways: all(t, 'WAY').map((w) => ({ name: textOf(w, 'NAME') ?? '', from: textOf(w, 'FROM') ?? '', sets: setsIn(w) })) };
}
/** As it is kept beside a flow. Somebody else may have written anything there: what is not whole is as if it were not there. */
export function readsOf(kept: string | undefined): Reads | undefined {
  try {
    const r = JSON.parse(kept ?? '') as Reads;
    const good = text(r.by) && r.by && r.states && typeof r.states === 'object'
      && Object.values(r.states).every((s) => Array.isArray(s.at) && s.at.every(text) && (s.with === undefined || text(s.with)) && (!s.below || (text(s.below.field) && Number.isFinite(s.below.least) && [s.below.is, s.below.not].every((l) => Array.isArray(l) && l.every(text)))))
      && Object.values(r.steps ?? {}).every((m) => (!m.sets || texts(m.sets)) && (m.asks === undefined || text(m.asks)) && (m.other === undefined || m.other === true || text(m.other)))
      && (r.ways ?? []).every((w) => text(w.name) && text(w.from) && texts(w.sets));
    return good ? { by: r.by, states: r.states, steps: r.steps ?? {}, ways: r.ways ?? [] } : undefined;
  } catch {
    return undefined;
  }
}

export interface Now { /** What stands in the field. */ value: string; /** Whether another field has something in it. */ has(field: string): boolean }
/**
 * At which state a thing is. Nothing when the field says it takes no part. What somebody said in the run counts as long as the field fits it and
 * was not written later: a field that is written by hand is newer than any word. A run that is further than the field allows was moved by somebody who
 * could not write the field, or did not: then it is at the last word that fits.
 */
export function placed(f: Pick<Flow, 'states' | 'reads'>, now: Now, run?: Pick<Run, 'state' | 'at' | 'since'>): string | undefined {
  const r = f.reads!;
  const fits = f.states.map((s, i) => ({ name: s.name, i, is: r.states[s.name] })).filter(({ is }) => is?.at.includes(now.value) && (!is.with || now.has(is.with)));
  const said = run?.state === undefined || (run.since && run.at && run.at <= run.since) ? -1 : f.states.findIndex((s) => s.name === run.state);
  return (fits.filter((s) => s.is!.said && s.i <= said).at(-1) ?? fits.filter((s) => !s.is!.said).at(-1))?.name;
}
/** Whether this step is said in the run: one that leads to what only the run knows, or away from it. The others are only written in the thing. */
export const inRun = (r: Reads, from: string, to: string): boolean => Boolean(r.states[from]?.said || r.states[to]?.said);
/** From where a run is to where a thing is seen to be: the shortest way, without the state it is at. Nothing when none leads there. */
export function wayTo(f: Pick<Flow, 'steps'>, from: string, to: string): string[] | undefined {
  const came = new Map<string, string | undefined>([[from, undefined]]);
  for (const s of came.keys()) for (const t of f.steps) if (t.from === s && !came.has(t.to)) came.set(t.to, s);
  if (!came.has(to)) return undefined;
  const out: string[] = [];
  for (let s: string | undefined = to; s !== undefined && s !== from; s = came.get(s)) out.unshift(s);
  return out;
}

const filled = (t: Tree, field: string): boolean => t[3].some((c) => (c[0] === field && (c[1] !== null ? c[1] !== '' : c[3].length > 0)) || (c[0] === 'GROUP' && textOf(c, 'NAME') === field && c[3].some((x) => x[0] === 'REF')));
/** Where a thing is in each flow of its kind. In one that follows a field it may be nowhere, and then it is not named. `begins`: also said of one nobody has moved. */
export function standingIn(flows: Flow[], kind: string, t: Tree, runs: Run[], begins = true): Run[] {
  return flows.filter((f) => f.of.includes(kind) && f.states.length).flatMap((f): Run[] => {
    const run = runs.find((r) => r.flow === f.name);
    if (!f.reads) return run ? [run] : begins ? [{ flow: f.name, state: f.states[0]!.name }] : [];
    const state = placed(f, { value: textOf(t, f.reads.by) ?? '', has: (field) => filled(t, field) }, run);
    if (state === undefined) return [];
    // Who said it, and with which words, goes along only while it is that what counts.
    return [f.reads.states[state]?.said && run ? { flow: f.name, state, votes: run.votes, by: run.by, at: run.at, says: run.says } : { flow: f.name, state }];
  });
}

/** The values of the field that no model may suggest. */
export const byPerson = (flows: Pick<Flow, 'reads'>[]): string[] => flows.flatMap((f) => Object.values(f.reads?.states ?? {}).flatMap((s) => (s.person ? s.at : [])));

// ---- whether the parts of a thing are what its state says ----

export type Lack = { is: 'alone' } | { is: 'few'; has: number } | { is: 'part'; part: number };
/**
 * Of each thing at a state that says something of its parts, whether that holds, down to the ends: a part that is at such a state itself holds only when
 * its own parts do. One that comes back to itself has no end, and does not. `parts`: by its number, which it has.
 */
export function lacks(n: number, value: (i: number) => string, parts: (i: number) => number[], b: Below, at: string[]): (Lack | undefined)[] {
  const out: (Lack | undefined)[] = Array.from({ length: n }, () => undefined);
  const state = new Uint8Array(n);
  /** All below it: those that lead on first. Without a call in a call, for a chain can be long. */
  for (let top = 0; top < n; top++) {
    if (state[top] || !at.includes(value(top))) continue;
    const way: { i: number; of: number[]; k: number }[] = [];
    const enter = (i: number): void => { state[i] = 1; way.push({ i, of: [...new Set(parts(i))].filter((p) => p !== i && (b.is.includes(value(p)) || b.not.includes(value(p)))), k: 0 }); };
    enter(top);
    while (way.length) {
      const now = way.at(-1)!;
      const { i, of } = now;
      if (!now.k) out[i] = of.length === 0 ? { is: 'alone' } : of.length < b.least ? { is: 'few', has: of.length } : undefined;
      if (now.k < of.length) {
        const p = of[now.k++]!;
        if (b.not.includes(value(p))) out[i] ??= { is: 'part', part: p };
        else if (at.includes(value(p))) {
          if (!state[p]) { enter(p); now.k--; } else if (state[p] === 1 || out[p]) out[i] ??= { is: 'part', part: p };
        }
        continue;
      }
      state[i] = 2;
      way.pop();
    }
  }
  return out;
}
