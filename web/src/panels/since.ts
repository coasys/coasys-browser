/**
 * What is new in a place since one was last there, on this device. The place itself says who said what and when (`SINCE` at its
 * source); here is only kept when one left it, and how far one had seen what each person said.
 *
 * Clocks differ. A statement has the time of the clock of who made it, so it is held against the last one of the same person that was
 * there when one left, and not against this device's clock. Of somebody who had said nothing lately: against the latest of anybody.
 */
import { part, textOf, type Tree } from '../engine/tree';

/** The address a source answers with what was said from a time on: the time comes after it. */
export const SINCE = 'since:';
/** Shorter than this, nothing is said. */
export const AWAY = 30 * 60_000;
/** So far may the clock of somebody be from this one, of whom nothing was seen lately. */
export const SKEW = 15 * 60_000;
/** So far back before one left is asked for: somebody's clock may be behind, or their statements came late. */
export const BACK = 24 * 60 * 60_000;
/** So long after one came what arrives still counts: a node that was away gets it little by little. */
export const SETTLE = 90_000;

/** What is kept of a place: when one was last in it, and of each person the latest of what they said there. */
export interface Kept { at: string; by: Record<string, string> }
export const keptOf = (text: string | null): Kept | undefined => {
  try {
    const k = JSON.parse(text ?? '') as Kept;
    return typeof k?.at === 'string' && !Number.isNaN(Date.parse(k.at)) && k.by && typeof k.by === 'object' ? k : undefined;
  } catch {
    return undefined;
  }
};
/** One comes into a place. `base`: what new is held against, when one was away long enough for that. `from`: what to ask for. */
export function arrive(kept: Kept | undefined, now: number): { base?: Kept; from: string } {
  const left = kept ? Date.parse(kept.at) : now;
  // Also by the latest that was seen: a clock of this device that is days ahead would ask for nothing.
  const seen = Math.max(...Object.values(kept?.by ?? {}).map((t) => Date.parse(t)).filter((t) => !Number.isNaN(t)));
  return { ...(kept && now - left >= AWAY ? { base: kept } : {}), from: new Date(Math.min(left, now, seen > 0 ? seen : now) - BACK).toISOString() };
}

export interface Change { id: string; name: string; to?: string; by: string; at: string }
export interface Done { id: string; by: string; at: string }
export interface Reading { marks: Record<string, string>; changes: Change[]; steps: Done[]; moves: Done[]; said: Done[]; calls: (Done & { start: string; end: string })[] }
export function readingOf(t: Tree): Reading {
  const out: Reading = { marks: {}, changes: [], steps: [], moves: [], said: [], calls: [] };
  for (const c of t[3]) {
    const [id, by, at] = [String(c[1] ?? ''), textOf(c, 'BY') ?? '', textOf(c, 'AT') ?? ''];
    if (c[0] === 'MARK') out.marks[id] = at;
    else if (c[0] === 'CHANGE') out.changes.push({ id, name: textOf(c, 'NAME') ?? '', ...(part(c, 'TO') ? { to: String(part(c, 'TO')![1]) } : {}), by, at });
    else if (c[0] === 'STEP') out.steps.push({ id, by, at });
    else if (c[0] === 'MOVE') out.moves.push({ id, by, at });
    else if (c[0] === 'SAID') out.said.push({ id, by, at });
    else if (c[0] === 'CALL') out.calls.push({ id, by, at, start: textOf(c, 'START') ?? at, end: textOf(c, 'END') ?? at });
  }
  return out;
}
/** The later of both, of each person. */
export function joined(a: Record<string, string>, b: Record<string, string>): Record<string, string> {
  const out = { ...a };
  for (const [who, at] of Object.entries(b)) if (!out[who] || Date.parse(at) > Date.parse(out[who]!)) out[who] = at;
  return out;
}
/** Whether something somebody said is new to me: not mine, and later than what I had seen of theirs. */
export function isNew(base: Kept, me: string, by: string | undefined, at: string | undefined): boolean {
  if (!by || by === me || !at) return false;
  const seen = base.by[by];
  if (seen) return Date.parse(at) > Date.parse(seen);
  // All I had seen is at or before the latest there was of anybody. This clock can be wrong by more than that.
  const latest = Math.max(...Object.values(base.by).map((t) => Date.parse(t)));
  return Date.parse(at) > Math.min(Date.parse(base.at), latest > 0 ? latest : Infinity) - SKEW;
}

/** A thing of the map, as far as this needs it. */
export interface Thing { address: string; by?: string; at?: string; /** The word its field says it stands at. */ word?: { value: string; label: string }; /** By which field it says that, and by which who has it. */ choice?: string; who?: string; /** Where it is in its flow. */ state?: string }
/** One number of the line, and what it goes through. */
export interface Part { key: string; text: string; /** The things, by address. */ things: string[]; /** It is in the talk, and not on the map. */ talk?: boolean }

/** “is true”, where a word for a colour says “green, it is true”; else “became yellow”. */
const stands = (word: { value: string; label: string }): string => {
  const is = /, it is (.+)$/.exec(word.label)?.[1];
  return is ? `is ${is}` : `became ${word.value}`;
};
const many = (n: number, one: string): string => `${n} ${one}${n === 1 ? '' : 's'}`;
/**
 * The numbers of the line. Each thing is counted once: as new, or else as what it became, or else as taken, moved or changed.
 * `follows`: the fields by which a thing names those below it. `late`: whether a time still counts.
 */
export function tally(r: Reading, base: Kept, me: string, things: Thing[], follows: ReadonlySet<string>, counts: (at: string) => boolean = () => true): Part[] {
  const news = (by: string | undefined, at: string | undefined): boolean => isNew(base, me, by, at) && counts(at!);
  const known = new Map(things.map((t) => [t.address, t]));
  const fresh = new Set(things.filter((t) => news(t.by, t.at)).map((t) => t.address));
  const became = new Map<string, Set<string>>();
  const [taken, moved, changed] = [new Set<string>(), new Set<string>(), new Set<string>()];
  const stand = (id: string, how: string): void => void (became.get(how) ?? became.set(how, new Set()).get(how)!).add(id);
  for (const c of r.changes) {
    if (!news(c.by, c.at)) continue;
    const t = known.get(c.id);
    if (!t) continue;
    if (c.to !== undefined) {
      // What something names below it went there; of another tie nothing is said, but of who has it.
      if (c.name === t.who) taken.add(c.id);
      else if (follows.has(c.name) && known.has(c.to)) moved.add(c.to);
    } else if (c.name === t.choice && t.word?.value) stand(c.id, stands(t.word));
    else if (c.name === t.who) taken.add(c.id);
    else changed.add(c.id);
  }
  for (const s of r.steps) if (news(s.by, s.at) && known.get(s.id)?.state) stand(s.id, `became ${known.get(s.id)!.state}`);
  for (const m of r.moves) if (news(m.by, m.at) && known.has(m.id)) moved.add(m.id);
  const counted = new Set(fresh);
  /** Those not counted yet: from now on they are. */
  const take = (set: Set<string>): string[] => { const out = [...set].filter((a) => !counted.has(a)); for (const a of out) counted.add(a); return out; };
  const out: Part[] = [];
  const add = (key: string, list: string[], text: (n: number) => string): void => void (list.length && out.push({ key, things: list, text: text(list.length) }));
  add('new', [...fresh], (n) => `${n} new`);
  // What became true is said after what became something on the way.
  for (const [how, set] of [...became].sort(([a], [b]) => Number(a.startsWith('is ')) - Number(b.startsWith('is ')) || a.localeCompare(b))) add(how, take(set), (n) => `${n} ${how}`);
  add('taken', take(taken), (n) => `${n} taken`);
  add('moved', take(moved), (n) => `${n} moved`);
  add('changed', take(changed), (n) => `${n} changed`);
  const said = r.said.filter((s) => news(s.by, s.at)).length;
  if (said) out.push({ key: 'said', things: [], talk: true, text: many(said, 'message') });
  const calls = r.calls.filter((c) => news(c.by, c.at));
  if (calls.length) {
    const minutes = calls.reduce((n, c) => n + Math.max(0, Math.round((Date.parse(c.end) - Date.parse(c.start)) / 60_000)), 0);
    out.push({ key: 'calls', things: [], talk: true, text: `${calls.length === 1 ? 'a call' : `${calls.length} calls`}${minutes ? ` of ${minutes} min` : ''}` });
  }
  return out;
}

/** “Since yesterday 18:20”, as it is said at `now`. */
export function sinceWhen(at: string, now: number): string {
  const [then, today] = [new Date(at), new Date(now)];
  const day = (d: Date): number => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(today) - day(then)) / 86_400_000);
  const time = then.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
  const which = days <= 0 ? '' : days === 1 ? 'yesterday ' : days < 7 ? `${then.toLocaleDateString('en-GB', { weekday: 'long' })} ` : `${then.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} `;
  return `Since ${which}${time}`;
}
