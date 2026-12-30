/**
 * The modules of a perspective: what is installed, and what happens in each. AD4M has no modules yet, so one is the set its kinds came with
 * (`groupsOf`), and what nobody brought is made here. All of it is read from what the perspective says; nothing here knows one by name.
 */
import { type DnaFacts, type DnaGroup, type DnaKind, groupsOf, type KindSet } from './dna-map';
import type { Dna, Real } from '../river/river';
import { type Bringing, factsIn } from './dna';
import { flowWords } from '../kinds/names';
import { node as n, textOf, type Tree } from '../engine/tree';

/** What is really there in each flow, by its name and the state (`living` in `dna-page.ts`). */
export type Living = Map<string, Record<string, { n: number; some: Real[] }>>;
/** The flows with some of what is in them. */
export const withLife = (dna: Dna, life: Living, few: number): Dna => ({ ...dna, flows: dna.flows.map((f) => { const h = life.get(f.name); return h ? { ...f, here: Object.fromEntries(Object.entries(h).map(([s, x]) => [s, { n: x.n, some: x.some.slice(0, few) }])) } : f; }) });
export interface Module extends DnaGroup { /** A few words, for its card. */ says: string; /** The whole sentence, for who opened it. */ whole?: string; /** What its set could still bring, when not all of it is here. */ set?: KindSet; dna: Dna }

/** So far apart two colours have to be on the wheel, for two rivers beside each other to be two. */
const APART = 38;
const far = (a: number, b: number): number => { const d = Math.abs(a - b) % 360; return Math.min(d, 360 - d); };
/** The colour nearest to `hue` that is far enough from all in `had`, or as far as can be. */
export function apart(hue: number, had: number[]): number {
  const free = (h: number) => Math.min(360, ...had.map((x) => far(h, x)));
  if (free(hue) >= APART) return hue;
  let best = hue;
  for (let by = 2; by <= 180; by += 2) for (const h of [(hue + by) % 360, (hue - by + 360) % 360]) {
    if (free(h) >= APART) return h;
    if (free(h) > free(best)) best = h;
  }
  return best;
}
/** The colour of every kind on this page. Kinds of one module keep their distance to each other; two modules whose waters look alike are moved apart. */
export function huesOf(groups: DnaGroup[]): Map<string, number> {
  const out = new Map<string, number>();
  const had: number[] = [];
  for (const g of groups) {
    const main = g.kinds.find((k) => k.flows.length) ?? g.kinds[0];
    if (!main) continue;
    const own = main.colour ?? g.hue ?? 277;
    // Built in kinds are never a river of their own beside the others.
    const now = g.builtIn ? own : apart(own, had);
    if (!g.builtIn) had.push(now);
    const by = now - own;
    for (const k of g.kinds) out.set(k.name, ((k.colour ?? own) + by + 360) % 360);
  }
  return out;
}
/** Only what one can see here: a field that points at a kind of another module says so where one opens the kind. */
export function dnaIn(kinds: DnaKind[], hues: Map<string, number>): Dna {
  const here = new Set(kinds.map((k) => k.name));
  return {
    kinds: kinds.map((k) => ({ name: k.name, label: k.label, hue: hues.get(k.name) ?? 277, relations: (k.points ?? []).filter((p) => !p.of || here.has(p.of)).map((p) => ({ name: p.label, ...(p.of ? { to: p.of } : {}), many: p.many })) })),
    flows: kinds.flatMap((k) => k.flows.map((f) => ({
      name: f.name, of: k.name, whatFor: f.whatFor, says: f.whole?.says, many: f.whole?.many, states: f.states ?? [],
      ...(f.whole?.gives ? { gives: f.whole.gives.filter((g) => here.has(g)) } : {}),
      steps: (f.whole?.steps ?? []).map((s) => ({ name: s.name, from: s.from, to: s.to, needs: s.needs })),
    }))),
  };
}
const list = (l: string[]): string => l.map((x, i) => (i ? (i === l.length - 1 ? ' and ' : ', ') : '') + x).join('');
const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
export function modulesOf(facts: DnaFacts, sets: KindSet[]): { modules: Module[]; hues: Map<string, number> } {
  const groups = groupsOf(facts, sets);
  const hues = huesOf(groups);
  return { hues, modules: groups.map((g) => {
    const set = sets.find((s) => s.key === g.key);
    const said = g.kinds.flatMap((k) => k.flows).find((f) => f.whole?.says)?.whole?.says;
    const whole = set?.bundle && textOf(set.bundle, 'WHAT_FOR');
    return { ...g, set, whole, dna: dnaIn(g.kinds, hues), says: (set?.bundle && textOf(set.bundle, 'SAYS')) ?? said ?? whole ?? upper(list(g.kinds.slice(0, 4).map((k) => k.label))) };
  }) };
}
/**
 * What the set of a module says of its flows by now and the place does not know: it was taken before that was written down. Only statements beside a
 * flow that is there, so nothing that is made changes, and what somebody here said themselves stays.
 */
export function saysMore(m: Module): Tree[] {
  // AD4M does not offer a flow that names its kind in the old way for any thing, whoever brought it.
  const old = m.kinds.flatMap((k) => k.flows.filter((f) => f.whole?.old).map((f) => n('FLOW', null, n('NAME', f.name), n('FOR', k.name), n('MEND'))));
  return [...old, ...(m.set?.bundle?.[3] ?? []).filter((c) => c[0] === 'FLOW').flatMap((f) => {
    const [name, of] = [textOf(f, 'NAME')!, textOf(f, 'FOR')!];
    const here = m.kinds.find((k) => k.name === of)?.flows.find((x) => x.name === name)?.whole;
    const said = factsIn(f);
    if (!here) return [];
    const gives = here.gives ? undefined : said.gives?.every((g) => m.kinds.some((k) => k.name === g)) ? said.gives : undefined;
    const more = [...(gives ?? []).map((g) => n('GIVES', g)), ...(said.many && !here.many ? [n('MANY', said.many)] : []), ...(said.says && !here.says ? [n('SAYS', said.says)] : []), ...(said.reads && !here.reads ? [n('READS', JSON.stringify(said.reads))] : [])];
    return more.length ? [n('FLOW', null, n('NAME', name), n('FOR', of), ...more)] : [];
  })];
}
/** What the set of a module has by now and the place does not: in words, for the button that brings it. */
export function newIn(m: Module, b: Bringing): string {
  const list_ = [...b.flows.map((f) => flowWords(textOf(f, 'NAME') ?? '').toLowerCase()), ...b.more.flatMap((x) => x.fields.flatMap((f) => f.add.map((a) => a.label.replace(/[,:(].*$/, '')))), ...b.add.map((k) => textOf(k, 'LABEL') ?? textOf(k, 'NAME') ?? '')];
  return m.set && list_.length ? list(list_.map((x) => `“${x}”`)) : '';
}
/** The module a kind is in. */
export const moduleOf = (modules: Module[], kind: string): Module | undefined => modules.find((m) => m.kinds.some((k) => k.name === kind));
