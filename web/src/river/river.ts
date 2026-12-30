/**
 * A drawing out of what a place says about itself: its kinds, how they point at each other, and its flows. Nothing here knows a
 * kind or a set by name, and nothing here knows a page: the answer is numbers (`svg.ts` paints them).
 *
 * A flow is a stretch of water and its states are the sections of it. Where the facts do not say something it is worked out from the
 * relations, and marked `guess`. What does not make a good river is drawn in another way (`how`, and `why` says the reason).
 */
import { flowWords } from '../kinds/names';
export interface Relation { name: string; to?: string; many: boolean }
export interface Kind { name: string; label: string; hue: number; relations: Relation[] }
export interface Step { name: string; from: string; to: string; needs: number }
/** `gives` and `many` are the two facts that are said nowhere today. `says`: one sentence for people. */
export interface Flow { name: string; of: string; whatFor?: string; states: string[]; steps: Step[]; gives?: string[]; many?: 'in' | 'out' | 'both'; says?: string; /** What is really there, by the state it is in: how many, and some of them. */ here?: Record<string, { n: number; some: Real[] }> }
/** A thing of the space: what it is called, and the colour it has on the map. */
export interface Real { id: string; name: string; css: string }
export interface Dna { kinds: Kind[]; flows: Flow[] }

export interface Water { hue: number; /** How far along: further is brighter. */ far: number; /** 0 where it fades out. */ o: number }
export interface Edge { x: number; y: number; w: number; is: Water }
export interface Rib { flow?: string; from: Edge; to: Edge; guess?: boolean }
export interface Arm { d: string; flow?: string; hue: number; wide: number; arrow: boolean; guess?: boolean }
/** `kind`: what a press on it is about. */
export interface Dot { kind?: string; x: number; y: number; r: number; hue: number; look: 'full' | 'dim' | 'open' | 'who' | 'mini' }
/** `spot`: what it stands at, for a river that runs downwards. */
export interface Word { spot?: 'in' | 'out' | 'side' | 'state' | 'head'; kind?: string; flow?: string; x: number; y: number; text: string; size: number; at: 'start' | 'middle' | 'end'; look: 'name' | 'state' | 'kind' | 'faint'; most: number }
export interface Line { x1: number; y1: number; x2: number; y2: number; look: 'seam' | 'link' | 'step' }
/** A thing over the stretch it is in; without an `id` it says how many more there are. `at`: the middle of the stretch, `row`: which of them it is. */
export interface Thing { x: number; y: number; at: number; row: number; most: number; text: string; id?: string; css?: string }
export type How = 'river' | 'ring' | 'steps' | 'still';
export interface Piece { how: How; why: string; of: string[]; guesses: string[] }
/** `down`: it runs downwards. What is said of water is still from left to right then, and whoever paints it turns it. */
export interface Drawing { down?: boolean; w: number; h: number; ribs: Rib[]; arms: Arm[]; dots: Dot[]; words: Word[]; things: Thing[]; lines: Line[]; pieces: Piece[] }

const r1 = (n: number) => Math.round(n * 10) / 10;
export const wide = (text: string, size: number): number => text.length * size * 0.56;
const sum = (l: number[]) => l.reduce((a, b) => a + b, 0);
const empty = (): Drawing => ({ w: 0, h: 0, ribs: [], arms: [], dots: [], words: [], things: [], lines: [], pieces: [] });

// ---- one flow: its main way, and what leaves it ----
export interface Way {
  main: string[];
  /** States that are not on the main way, by the places on it they are reached from and lead back to. */
  sides: { name: string; from: number[]; back: number[] }[];
  /** Ways between places of the main way that are not from one to the next. */
  skips: [number, number][];
  backs: [number, number][];
  how: 'river' | 'ring' | 'steps';
  why: string;
}
const crossing = (l: [number, number][]) => { const s = l.map(([a, b]) => [Math.min(a, b), Math.max(a, b)] as const); return s.flatMap(([a, b], i) => s.slice(i + 1).filter(([c, d]) => (a < c && c < b && b < d) || (c < a && a < d && d < b))).length; };
export function wayOf(f: Flow): Way {
  const at = new Map(f.states.map((s, i) => [s, i]));
  const ways = new Map<string, [number, number]>();
  for (const s of f.steps) for (const from of s.from === '*' ? f.states : [s.from]) if (at.has(from) && at.has(s.to) && from !== s.to) ways.set(`${from}\n${s.to}`, [at.get(from)!, at.get(s.to)!]);
  const all = [...ways.values()];
  const out = f.states.map((_, i) => all.filter(([a]) => a === i).map(([, b]) => b));
  const into = f.states.map((_, i) => all.filter(([, b]) => b === i).length);
  const reach = f.states.map((_, i) => { const seen = new Set<number>(); const go = [i]; for (const x of go) for (const y of out[x]!) if (!seen.has(y)) { seen.add(y); go.push(y); } return seen; });
  // The longest way forward. A step goes back when it closes a circle and leads to a state that is said earlier: only there the
  // order counts. Of two as long: the one after which nothing more can happen, then the one whose end is said first.
  const best: (number[] | undefined)[] = [];
  const longest = (i: number): number[] => (best[i] ??= [i, ...(out[i]!.filter((j) => j > i || !reach[j]!.has(i)).map(longest).sort((a, b) => b.length - a.length || Number(!out[b.at(-1)!]!.length) - Number(!out[a.at(-1)!]!.length) || a.at(-1)! - b.at(-1)!)[0] ?? [])]);
  const main = f.states.length ? longest(0) : [];
  const place = new Map(main.map((s, i) => [s, i]));
  const here = all.filter(([a, b]) => place.has(a) && place.has(b)).map(([a, b]) => [place.get(a)!, place.get(b)!] as [number, number]);
  const sides = f.states.map((name, i) => ({ name, i })).filter(({ i }) => !place.has(i)).map(({ name, i }) => ({ name, from: all.filter(([a, b]) => b === i && place.has(a)).map(([a]) => place.get(a)!).sort((a, b) => a - b), back: out[i]!.filter((b) => place.has(b)).map((b) => place.get(b)!).sort((a, b) => a - b), far: all.some(([a, b]) => (a === i && !place.has(b)) || (b === i && !place.has(a))) }));
  const [skips, backs] = [here.filter(([a, b]) => b > a + 1), here.filter(([a, b]) => b < a)];
  const round = f.states.length > 1 && f.states.every((_, i) => out[i]!.length === 1 && into[i] === 1) && main.length === f.states.length;
  // Every arm below the water, also those to and from a state beside it, which stands behind the last section it is reached from.
  const below = [...backs, ...sides.flatMap((s) => { const at = (s.from.at(-1) ?? 0) + 0.5; return [...s.from, ...s.back].map((i) => [i, at] as [number, number]); })];
  const why = round ? 'every state has one way in and one way out, and the last leads to the first'
    : main.length < 2 ? 'no way leads on from its first state'
    : sides.some((s) => !s.from.length) ? 'a state is not reached from the main way'
    : sides.some((s) => s.far) ? 'a state beside the main way leads to another beside it'
    : sides.length > 2 ? `${sides.length} states beside the main way`
    : skips.length + backs.length > 4 ? `${skips.length + backs.length} ways that jump or go back`
    : crossing(skips) + crossing(below) > 1 ? 'its ways cross each other' : '';
  return { main: main.map((i) => f.states[i]!), sides, skips, backs, how: round ? 'ring' : why ? 'steps' : 'river', why: why || 'it has a main way, and little beside it' };
}

/** What is said of a flow: only the first sentence where all of it does not fit. */
const short = (f: Flow, most: number): string | undefined => { const t = f.says ?? f.whatFor; return t && wide(t, 14) > most ? t.split(/(?<=\.) /)[0] : t; };

// ---- which flows join, and what goes in and comes out ----
interface Group { kind: string; n: number; many: boolean; /** The stretch it comes from or goes to. */ link?: Stretch; guess?: string }
interface Stretch { flow: Flow; way: Way; ins: Group[]; outs: Group[]; tree: boolean; plain: boolean; layer: number; again: Stretch[]; y: number; up: number; down: number }
const LEAVES = 4;
function stretches(dna: Dna): Stretch[] {
  const kind = new Map(dna.kinds.map((k) => [k.name, k]));
  const list: Stretch[] = dna.flows.filter((f) => kind.has(f.of)).map((flow) => {
    const own = kind.get(flow.of)!;
    const said = Boolean(flow.gives?.length || flow.many);
    const self = own.relations.find((r) => r.to === own.name);
    // Nothing says what comes out: that a thing of this kind has several of its own below it is the only hint.
    const many = said ? flow.many : self?.many ? 'out' : undefined;
    const gives = (flow.gives?.filter((g) => kind.has(g)) ?? []);
    const outs = gives.length ? gives : [own.name];
    const tree = Boolean(self) && ((many === 'out' && outs.length === 1 && outs[0] === own.name) || many === 'in');
    const strands = (b: boolean, of: number) => (b ? (tree && of === 1 ? LEAVES : of > 1 ? 2 : 3) : 1);
    const guess = !said && many ? `“${flow.name}” is taken to divide, because ${own.label} has “${self!.name}”` : undefined;
    const [inn, out] = [many === 'in' || many === 'both', many === 'out' || many === 'both'];
    // Whoever points at this kind, has no flow of its own and is given by none feeds it, and so does what it points at itself.
    const feeders: Group[] = dna.kinds.filter((k) => k !== own && !dna.flows.some((f) => f.of === k.name) && !outs.includes(k.name) && !dna.flows.some((f) => f.gives?.includes(k.name))).flatMap((k) => {
      const [to, from] = [k.relations.find((r) => r.to === own.name), own.relations.find((r) => r.to === k.name)];
      return to || from ? [{ kind: k.name, n: to || from!.many ? 2 : 1, many: Boolean(to || from!.many), guess: `${k.label} goes into “${flow.name}”, because of “${(to ?? from)!.name}”` }] : [];
    }).slice(0, 4);
    return { flow, way: wayOf(flow), ins: [{ kind: own.name, n: strands(inn, 1), many: inn }, ...feeders], outs: outs.map((k) => ({ kind: k, n: strands(out, outs.length), many: out, guess: out ? guess : undefined })), tree, plain: false, layer: 0, again: [], y: 0, up: 0, down: 0 };
  });
  const reaches = (a: Stretch, b: Stretch): boolean => a === b || a.outs.some((o) => o.link && reaches(o.link, b));
  const join = (a: Stretch, o: Group, b: Stretch, i: Group, guess?: string) => {
    if (o.link || i.link) return;
    if (reaches(b, a)) { if (a.flow.of !== b.flow.of && !a.again.includes(b)) a.again.push(b); return; }
    o.link = b; i.link = a;
    if (guess) o.guess = i.guess = guess;
    if (o.many || o.n > i.n) i.n = o.n; else o.n = i.n = Math.max(1, o.n);
  };
  // Only what a flow says it gives joins it to another. What goes on being the same thing does not. Where one gives many, the one that takes many comes first.
  for (const a of list) if (a.flow.gives) for (const o of a.outs) for (const b of [...list].filter((b) => b !== a && b.flow.of === o.kind).sort((x, y) => Number(y.ins[0]!.many === o.many) - Number(x.ins[0]!.many === o.many))) join(a, o, b, b.ins[0]!);
  for (const b of list) for (const r of kind.get(b.flow.of)!.relations) {
    const a = list.find((s) => s.flow.of !== b.flow.of && s.flow.of === r.to && !s.flow.gives);
    if (a && !b.ins[0]!.link && !reaches(b, a)) join(a, a.outs[0]!, b, b.ins[0]!, `“${a.flow.name}” runs on into “${b.flow.name}”, because of “${r.name}”`);
  }
  return list;
}

// ---- the drawing of flows that hang together ----
/** `x` and `far`: where it does not begin with the others. */
interface Strand { y: number; w: number; hue: number; guess?: boolean; x?: number; far?: number }
const TITLE = 44;
/** How high one of the things over a stretch is. */
const ROW = 21;
/** How much is seen of what is only guessed. */
const PALE = 0.45;
const PITCH: Record<number, [pitch: number, w: number]> = { 1: [0, 76], 2: [96, 42], 3: [64, 32], 4: [66, 27] };
const pitch = (n: number): [number, number] => PITCH[n] ?? [Math.max(34, 230 / n), Math.max(14, 100 / n)];
const spread = (n: number, hues: number[], tree = false): Strand[] => { const [p, w] = tree && n === 2 ? [132, 44] : pitch(n); return Array.from({ length: n }, (_, i) => ({ y: (i - (n - 1) / 2) * p, w, hue: hues[i] ?? hues[0]! })); };
/** How many strands each section has: it divides at the end and joins at the beginning, as late and as early as it can. */
function counts(s: Stretch, sections: number): number[] {
  const [a, b] = [s.ins[0]!.many ? (s.tree ? LEAVES : 3) : 1, s.outs.some((o) => o.many) ? sum(s.outs.map((o) => o.n)) : 1];
  const half = (n: number, i: number) => (s.tree ? Math.max(1, Math.ceil(n / 2 ** i)) : i ? 1 : n);
  return Array.from({ length: sections }, (_, i) => Math.max(half(a, i), sections > 1 || a === 1 ? half(b, sections - 1 - i) : 1));
}
/** The strands before the first section: what is fed in stands above and below the kind the flow is about. */
function inStrands(s: Stretch, hue: (k: string) => number): (Strand & { group: Group })[] {
  const [own, ...feeders] = s.ins as [Group, ...Group[]];
  const mid = spread(own.n, [hue(own.kind)], s.tree).map((x) => ({ ...x, w: own.n === 1 && feeders.length ? 46 : x.w, group: own, guess: Boolean(own.link && own.guess) }));
  const edge = own.n > 1 ? pitch(own.n)[0] * (own.n - 1) / 2 + 46 : 62;
  const out: (Strand & { group: Group })[] = [...mid];
  const far = [edge, edge];
  feeders.forEach((g, i) => {
    const side = i % 2;
    far[side]! += i > 1 ? 34 : 6;
    for (let j = 0; j < g.n; j++) { out.push({ y: (side ? 1 : -1) * far[side]!, w: 17, hue: hue(g.kind), group: g, guess: true }); far[side]! += 38; }
  });
  return out.sort((x, y) => x.y - y.y);
}
const outStrands = (s: Stretch, hue: (k: string) => number): (Strand & { group: Group })[] => {
  const groups = s.outs.flatMap((g) => Array.from({ length: g.n }, () => g));
  return spread(groups.length, groups.map((g) => hue(g.kind))).map((x, i) => ({ ...x, group: groups[i]!, guess: Boolean(groups[i]!.guess) }));
};
/** Ribbons from strands at one place to those at the next. Where there are fewer, several share one, side by side. */
function between(a: Strand[], ax: number, af: number, b: Strand[], bx: number, bf: number, y = 0): Rib[] {
  const down = a.length <= b.length;
  const [few, many] = down ? [a, b] : [b, a];
  const parent = many.map((_, j) => Math.min(few.length - 1, Math.floor((j * few.length) / many.length)));
  const end = (v: Strand, x: number, far: number): Edge => ({ x: v.x ?? x, y: y + v.y, w: v.w, is: { hue: v.hue, far: v.far ?? far, o: v.guess ? PALE : 1 } });
  return many.map((m, j) => {
    const p = few[parent[j]!]!;
    const kin = many.filter((_, i) => parent[i] === parent[j]);
    const total = sum(kin.map((k) => k.w));
    const before = sum(kin.slice(0, kin.indexOf(m)).map((k) => k.w));
    const slot: Strand = { ...p, y: p.y - p.w / 2 + ((before + m.w / 2) / total) * p.w, w: (m.w / total) * p.w };
    const [s, e] = down ? [slot, m] : [m, slot];
    return { from: end(s, ax, af), to: end(e, bx, bf), ...(m.guess || p.guess ? { guess: true } : {}) };
  });
}

function component(list: Stretch[], dna: Dna, down = false): { natural: number; draw: (w: number) => Drawing } {
  const kinds = new Map(dna.kinds.map((k) => [k.name, k]));
  const hue = (k: string) => kinds.get(k)!.hue;
  const deep = (s: Stretch): number => { const ups = s.ins.flatMap((i) => (i.link ? [i.link] : [])); return ups.length ? 1 + Math.max(...ups.map(deep)) : 0; };
  for (const s of list) s.layer = deep(s);
  const layers = Array.from({ length: Math.max(...list.map((s) => s.layer)) + 1 }, (_, l) => list.filter((s) => s.layer === l));
  /** A flow without a state is one section without a name. */
  const names = (s: Stretch) => (s.way.main.length ? s.way.main : ['']);
  const wordy = (s: Stretch) => Math.max(...names(s).map((n) => wide(n, 15))) + 20;
  /** The rows over a stretch: some things, and how many more. */
  const rowsOf = (s: Stretch, name: string): number => { const h = s.flow.here?.[name]; return h ? h.some.length + (h.n > h.some.length ? 1 : 0) : 0; };
  const most = (s: Stretch) => Math.max(0, ...names(s).map((n) => rowsOf(s, n)));
  const IN = 118;
  const OUT = 104;
  /** Its water comes from another kind, and nothing before it has said the name of its own. */
  const changes = (s: Stretch) => { const up = s.ins[0]!.link; return Boolean(up && !up.outs.some((o) => o.link === s && o.kind === s.flow.of)); };
  const cols = layers.map((l) => ({ in: l.some((s) => s.ins.some((i) => !i.link)) ? IN : 40, body: Math.max(...l.map((s) => names(s).length * Math.max(84, wordy(s), most(s) ? (down ? 34 + most(s) * 20 : 118) : 0))), out: l.some((s) => s.outs.some((o) => !o.link)) ? OUT : 60 }));
  const natural = sum(cols.map((c) => c.in + c.body + c.out));
  const draw = (w: number): Drawing => {
    const d = { ...empty(), w };
    const fixed = sum(cols.map((c) => c.in + c.out));
    const scale = (w - fixed) / sum(cols.map((c) => c.body));
    const xs: number[] = [];
    let x = 0;
    for (const c of cols) { xs.push(x); x += c.in + c.body * scale + c.out; }
    const shape = new Map(list.map((s) => {
      const n = names(s).length;
      const c = counts(s, n);
      const total = s.outs.reduce((a, o) => a + o.n, 0);
      const [ins, outs] = [inStrands(s, hue), outStrands(s, hue)];
      const mine = hue(s.flow.of);
      const mids = c.map((k, i) => spread(k, i === n - 1 && k === total ? outs.map((o) => o.hue) : [mine], s.tree).map((v) => ({ ...v, guess: k > 1 && s.outs.some((o) => o.guess && o.many) })));
      const S = (cols[s.layer]!.body * scale) / n;
      const top = Math.max(...[ins, ...mids, outs].flat().map((v) => v.w / 2 - v.y));
      const bottom = Math.max(...[ins, ...mids, outs].flat().map((v) => v.w / 2 + v.y));
      const inside = c.every((k) => k === 1);
      const need = wordy(s) - 14;
      const fits = need <= S;
      // A wide page draws one module narrower than the window and stretches the picture. The names shrink with the sections, and stay.
      const size = fits || down ? 15 : (15 * S) / Math.max(need, 1);
      const named = Boolean(fits || down || size >= 9);
      const calm = s.way.how === 'steps';
      const rise = calm || !s.way.skips.length ? 0 : 20 + 18 * s.way.skips.length;
      const fall = calm || !s.way.backs.length ? 0 : 26 + 18 * s.way.backs.length;
      const sides = calm ? 0 : s.way.sides.length;
      // Above: the arms that jump, the names of the states where they do not stand in the water, the name of the flow.
      const hasIn = s.ins.some((i) => !i.link || changes(s)) || s.outs.some((o) => !o.link);
      const lift = calm || down || !most(s) ? 0 : most(s) * ROW + 6;
      // Over what is fed in too: it comes to the water from above.
      const above = inside || !(fits || (!down && size >= 9)) ? 0 : fits ? 22 : Math.ceil(size) + 8;
      const over = Math.max(s.ins.length > 1 ? top : 0, inside ? 38 : top) + rise + above;
      s.up = Math.max(top + (hasIn ? 20 : 0), over + lift) + TITLE + 14;
      s.down = Math.max(bottom, 38) + fall + (sides ? 62 : 0) + 14;
      return [s, { n, ins, outs, mids, S, top, bottom, inside, fits, size, named, calm, rise, fall, lift, over }] as const;
    }));
    // Each stands where its water comes from, as far as there is room.
    const comes = (s: Stretch) => { const l = s.ins.flatMap((g) => (g.link ? shape.get(g.link)!.outs.filter((v) => v.group.link === s).map((v) => g.link!.y + v.y) : [])); return l.length ? sum(l) / l.length : undefined; };
    for (const l of layers) {
      let y = -Infinity;
      for (const s of [...l].sort((a, b) => (comes(a) ?? 1e4 + list.indexOf(a)) - (comes(b) ?? 1e4 + list.indexOf(b)))) { s.y = Math.max(comes(s) ?? 0, y + s.up); y = s.y + s.down; }
    }
    const top = Math.min(...list.map((s) => s.y - s.up));
    for (const s of list) s.y -= top;
    d.h = Math.max(...list.map((s) => s.y + s.down));
    for (const s of list) {
      const { n, ins, outs, mids, S, inside, fits, size, named, calm, top, rise, lift, over } = shape.get(s)!;
      const col = cols[s.layer]!;
      const X = xs[s.layer]! + col.in;
      const E = X + n * S;
      const far = (i: number) => 0.25 + (0.75 * (i + 1)) / n;
      const cut = Math.min(S * 0.3, 62);
      const y = s.y;
      // In
      const inX = xs[s.layer]!;
      const inE = inX + col.in - 28;
      const seen = new Set<Group>();
      for (const v of ins) {
        if (v.group.link) continue;
        const e = { y: y + v.y, w: v.w };
        const [o, g] = v.guess ? [PALE, { guess: true }] : [1, {}];
        d.ribs.push({ from: { ...e, x: inX, is: { hue: v.hue, far: 0.2, o: 0 } }, to: { ...e, x: inX + 40, is: { hue: v.hue, far: 0.2, o } }, ...g }, { from: { ...e, x: inX + 40, is: { hue: v.hue, far: 0.2, o } }, to: { ...e, x: inE, is: { hue: v.hue, far: 0.2, o } }, ...g });
        d.dots.push({ x: inX + 54, y: y + v.y, r: Math.min(24, v.w * 0.42), hue: v.hue, look: 'full', kind: v.group.kind });
        const [label, long] = [kinds.get(v.group.kind)!.label, wide(kinds.get(v.group.kind)!.label, 14) > 96];
        if (!seen.has(v.group)) d.words.push({ x: long ? inX + 6 : inX + 54, y: y + v.y - v.w / 2 - 7, text: label, size: 15, at: long ? 'start' : 'middle', look: 'kind', most: 170, kind: v.group.kind, spot: 'in' });
        seen.add(v.group);
      }
      // What comes from another stretch comes straight from its strands.
      const came = s.ins.flatMap((g) => (g.link ? shape.get(g.link)!.outs.filter((v) => v.group.link === s).map((v) => ({ ...v, y: v.y + g.link!.y - y, x: xs[g.link!.layer]! + cols[g.link!.layer]!.in + shape.get(g.link!)!.n * shape.get(g.link!)!.S + 20, far: 1 })) : []));
      d.ribs.push(...between([...came, ...ins.filter((v) => !v.group.link)].sort((a, b) => a.y - b.y), inE, 0.2, mids[0]!, X + cut, far(0), y));
      if (changes(s)) d.words.push({ x: X + 4, y: y + Math.min(...mids[0]!.map((v) => v.y - v.w / 2)) - 7, text: kinds.get(s.flow.of)!.label, size: 15, at: 'start', look: 'kind', most: S, kind: s.flow.of, spot: 'head' });
      // The sections
      mids.forEach((m, i) => {
        const a = X + i * S + cut;
        const b = X + (i + 1) * S - cut;
        d.ribs.push(...between(m, a, far(i), m, b, far(i), y));
        if (i < n - 1) d.ribs.push(...between(m, b, far(i), mids[i + 1]!, b + 2 * cut, far(i + 1), y));
        if (i) d.lines.push({ x1: X + i * S, x2: X + i * S, y1: y - (inside ? 38 : top + rise + 24) - (lift ? over - (inside ? 38 : top + rise + 24) + lift : 0), y2: y + (inside ? 38 : shape.get(s)!.bottom + 6), look: 'seam' });
        const real = calm ? undefined : s.flow.here?.[names(s)[i]!];
        if (real) {
          const list = [...real.some.map((t) => ({ text: t.name, id: t.id, css: t.css })), ...(real.n > real.some.length ? [{ text: real.some.length ? `+${real.n - real.some.length}` : String(real.n) }] : [])];
          list.forEach((t, j) => d.things.push({ ...t, x: X + i * S + 10, y: y - over - 9 - (list.length - 1 - j) * ROW, at: X + (i + 0.5) * S, row: j, most: S - 34 }));
        }
        const needs = i ? Math.max(1, ...s.flow.steps.filter((t) => t.to === names(s)[i] && t.from === names(s)[i - 1]).map((t) => t.needs)) : 1;
        if (needs > 1) for (let k = 0; k < Math.min(needs, 5); k++) d.dots.push({ x: X + i * S, y: y + (k - (Math.min(needs, 5) - 1) / 2) * 15, r: 5, hue: 0, look: 'who' });
        if (named) d.words.push({ x: X + (i + 0.5) * S, y: inside ? y + 5 : y - top - rise - 12, text: names(s)[i]!, size: fits || down ? 15 : Math.round(size * 10) / 10, at: 'middle', look: 'state', most: S, spot: 'state' });
      });
      // Out
      const outX = E + 20;
      d.ribs.push(...between(mids[n - 1]!, E - cut, 1, outs, outX, 1, y));
      const told = new Set<Group>();
      const same = s.outs.length === 1 && s.outs[0]!.kind === s.flow.of;
      const end = E + col.out;
      outs.forEach((v) => {
        const e = { y: y + v.y, w: v.w };
        const on = v.group.link;
        const g = v.guess ? { guess: true } : {};
        const o = v.guess ? PALE : 1;
        if (on) {
          if (!told.has(v.group) && !same) d.words.push({ x: outX + 14, y: y + v.y - v.w / 2 - 8, text: kinds.get(v.group.kind)!.label, size: 15, at: 'start', look: 'kind', most: col.out, kind: v.group.kind, spot: 'out' });
        } else {
          d.ribs.push({ from: { ...e, x: outX, is: { hue: v.hue, far: 1, o } }, to: { ...e, x: end - 40, is: { hue: v.hue, far: 1, o } }, ...g }, { from: { ...e, x: end - 40, is: { hue: v.hue, far: 1, o } }, to: { ...e, x: end, is: { hue: v.hue, far: 1, o: 0 } }, ...g });
          d.dots.push({ x: outX + 26, y: y + v.y, r: Math.min(26, v.w * 0.42), hue: v.hue, look: 'full', kind: v.group.kind });
          if (!told.has(v.group) && !same) d.words.push({ x: outX + 26, y: y + v.y - v.w / 2 - 7, text: kinds.get(v.group.kind)!.label, size: 15, at: 'middle', look: 'kind', most: col.out - 8, kind: v.group.kind, spot: 'out' });
        }
        told.add(v.group);
      });
      // The arms
      if (!calm) {
        const mid = (i: number) => X + (i + 0.5) * S;
        const edge = (i: number, side: 1 | -1) => y + side * Math.max(...mids[i]!.map((v) => side * v.y + v.w / 2));
        const h = hue(s.flow.of);
        const arc = ([a, b]: [number, number], side: 1 | -1, lane: number) => {
          const [xa, xb] = [mid(a) + (b > a ? 1 : -1) * S * 0.12, mid(b) - (b > a ? 1 : -1) * S * 0.12];
          const [ya, yb] = [edge(a, side), edge(b, side) + side * 5];
          const dip = side * (30 + 24 * lane);
          d.arms.push({ d: `M${r1(xa)},${r1(ya)} C${r1(xa)},${r1(ya + dip)} ${r1(xb)},${r1(yb + dip)} ${r1(xb)},${r1(yb)}`, hue: h, wide: 6, arrow: true });
        };
        const near = (l: [number, number][]) => [...l].sort((p, q) => Math.abs(p[0] - p[1]) - Math.abs(q[0] - q[1]));
        near(s.way.skips).forEach((a, i) => arc(a, -1, i));
        near(s.way.backs).forEach((a, i) => arc(a, 1, i));
        const low = y + Math.max(38, shape.get(s)!.bottom) + shape.get(s)!.fall + 34;
        s.way.sides.forEach((side, k) => {
          const last = side.from.at(-1)!;
          const px = Math.min(E - 30, X + (last + 1) * S + (s.way.sides.slice(0, k).some((o) => o.from.at(-1) === last) ? S * 0.75 : 0));
          for (const i of side.from) d.arms.push({ d: `M${r1(mid(i) + S * 0.14)},${r1(edge(i, 1))} C${r1(mid(i) + S * 0.14)},${r1(low)} ${r1(mid(i) + S * 0.3)},${r1(low)} ${r1(px)},${r1(low)}`, hue: h, wide: 9, arrow: false });
          for (const i of side.back) d.arms.push({ d: `M${r1(px)},${r1(low)} C${r1(px - S * 0.5)},${r1(low + 26)} ${r1(mid(i) - S * 0.2)},${r1(low + 14)} ${r1(mid(i) - S * 0.2)},${r1(edge(i, 1) + 5)}`, hue: h, wide: 4, arrow: true });
          d.dots.push({ x: px, y: low, r: 9, hue: h, look: 'dim' });
          d.words.push({ x: px + 16, y: low + 5, text: `${side.name}${s.flow.here?.[side.name]?.n ? `  ${s.flow.here[side.name]!.n}` : ''}`, size: 15, at: 'start', look: 'state', most: S, spot: 'side' });
        });
      }
      for (const b of s.again) {
        const t = shape.get(b)!;
        const [xa, xb, yb] = [end - 52, xs[b.layer]! + 54, d.h + 10];
        const [ya, yc] = [y + Math.max(...outs.map((v) => v.y + v.w / 2)), b.y + Math.max(...t.ins.map((v) => v.y + v.w / 2)) + 6];
        d.arms.push({ d: `M${r1(xa)},${r1(ya)} C${r1(xa)},${r1(yb)} ${r1(xa)},${r1(yb)} ${r1(xa - 90)},${r1(yb)} L${r1(xb + 90)},${r1(yb)} C${r1(xb)},${r1(yb)} ${r1(xb)},${r1(yb)} ${r1(xb)},${r1(yc)}`, hue: outs.at(-1)!.hue, wide: 6, arrow: true });
      }
      const ty = y - s.up + 20;
      const tx = s.layer ? X : inX + 6;
      const after = list.filter((o) => o.layer > s.layer).map((o) => xs[o.layer]! + cols[o.layer]!.in);
      const most = (after.length ? Math.min(...after) - 24 : w) - tx;
      d.words.push({ x: tx, y: ty, text: flowWords(s.flow.name), size: 18, at: 'start', look: 'name', most, flow: s.flow.name, spot: 'head' });
      const line = down ? s.flow.says ?? s.flow.whatFor : short(s.flow, most);
      if (line) d.words.push({ x: tx, y: ty + 21, text: line, size: 14, at: 'start', look: 'faint', most, spot: 'head' });
    }
    if (list.some((s) => s.again.length)) d.h += 20;
    d.pieces.push({ how: 'river', why: list.length > 1 ? 'the end of one is the beginning of the next' : list[0]!.way.why, of: list.map((s) => s.flow.name), guesses: [...new Set(list.flatMap((s) => [...s.ins, ...s.outs].flatMap((g) => (g.guess ? [g.guess] : []))))] });
    return d;
  };
  return { natural, draw };
}

// ---- the smallest picture: what a set does, in a few dots ----
/** `cols`: how many there are at each stop of its way. In a `still` one nothing moves: so many kinds, and which of them point at another. */
export type Sign = { how: 'river' | 'ring' | 'steps'; cols: number[]; hues: number[] } | { how: 'still'; hues: number[]; ties: [number, number][] };
export function signOf(dna: Dna): Sign {
  const hue = (k: string) => dna.kinds.find((x) => x.name === k)!.hue;
  const all = stretches(dna);
  if (!all.length) {
    const few = dna.kinds.slice(0, 3);
    return { how: 'still', hues: few.map((k) => k.hue), ties: few.flatMap((k, i) => few.flatMap((o, j) => (i < j && [...k.relations.filter((r) => r.to === o.name), ...o.relations.filter((r) => r.to === k.name)].length ? [[i, j] as [number, number]] : []))) };
  }
  // The longest line of flows that hang together, from where it begins.
  const from = (s: Stretch): Stretch[] => [s, ...(s.outs.flatMap((o) => (o.link ? [from(o.link)] : [])).sort((a, b) => b.length - a.length)[0] ?? [])];
  const line = all.filter((s) => !s.ins[0]!.link).map(from).sort((a, b) => b.length - a.length)[0] ?? [all[0]!];
  if (line.length === 1 && line[0]!.way.how !== 'river') { const s = line[0]!; const n = Math.min(4, Math.max(2, s.flow.states.length)); return { how: s.way.how, cols: Array.from({ length: n }, () => 1), hues: Array.from({ length: n }, () => hue(s.flow.of)) }; }
  const cols: number[] = [];
  const hues: number[] = [];
  line.forEach((s, l) => counts(s, Math.max(1, s.way.main.length)).forEach((n, i, l2) => {
    const last = l === line.length - 1 && i === l2.length - 1;
    // Where nothing divides every state is a stop; where it does, only what is another number than before.
    if (cols.length && cols.at(-1) === Math.min(3, n) && line.some((x) => counts(x, Math.max(1, x.way.main.length)).some((c) => c > 1))) return;
    cols.push(Math.min(3, n)); hues.push(hue(last ? s.outs[0]!.kind : s.flow.of));
  }));
  return cols.length > 5 ? { how: 'river', cols: [...cols.slice(0, 4), cols.at(-1)!], hues: [...hues.slice(0, 4), hues.at(-1)!] } : { how: 'river', cols, hues };
}

// ---- what is no river ----
/** Where there is no room for the things themselves: how many are in a state. */
const withN = (f: Flow, state: string): string => { const n = f.here?.[state]?.n; return n ? `${state}  ${n}` : state; };
function ring(f: Flow, k: Kind): { natural: number; fixed: true; draw: (w: number) => Drawing } {
  const side = Math.max(...f.states.map((s) => wide(s, 15))) + 26;
  return { natural: 2 * (side + 100), fixed: true, draw: (w) => {
    const d = { ...empty(), w, h: TITLE + 262 };
    const [cx, cy, R, n] = [w / 2, TITLE + 142, 84, f.states.length];
    const on = (i: number, r = R): [number, number] => { const a = (i / n) * 2 * Math.PI - Math.PI / 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    f.states.forEach((s, i) => {
      const [[x1, y1], [x2, y2]] = [on(i + 0.14), on(i + 0.7)];
      d.arms.push({ d: `M${r1(x1)},${r1(y1)} A${R},${R} 0 ${0.56 / n > 0.5 ? 1 : 0} 1 ${r1(x2)},${r1(y2)}`, hue: k.hue, wide: 22, arrow: true });
      const [x, y] = on(i);
      d.dots.push({ x, y, r: i ? 11 : 15, hue: k.hue, look: 'full' });
      const [tx, ty] = on(i, R + 26);
      const c = (tx - cx) / R;
      d.words.push({ x: tx, y: ty + (Math.abs(c) < 0.25 ? (ty < cy ? 0 : 10) : 5), text: withN(f, s), size: 15, at: Math.abs(c) < 0.25 ? 'middle' : c > 0 ? 'start' : 'end', look: 'state', most: side });
    });
    d.words.push({ x: cx, y: cy + 5, text: k.label, size: 15, at: 'middle', look: 'kind', most: 110, kind: k.name }, { x: 6, y: 20, text: flowWords(f.name), size: 18, at: 'start', look: 'name', most: w - 40, flow: f.name });
    if (short(f, w - 40)) d.words.push({ x: 6, y: 41, text: short(f, w - 40)!, size: 14, at: 'start', look: 'faint', most: w - 40 });
    d.pieces.push({ how: 'ring', why: wayOf(f).why, of: [f.name], guesses: [] });
    return d;
  } };
}
/** Every state on one line in the order they are said, and every way as an arc: forward above, back below. It always works. */
function steps(f: Flow, k: Kind, gives: Kind[] = []): { natural: number; draw: (w: number) => Drawing } {
  const n = Math.max(1, f.states.length);
  const each = Math.max(96, ...f.states.map((s) => wide(s, 15) + 18));
  const [L, R] = [96, gives.length ? 110 : 20];
  return { natural: n * each + L + R, draw: (w) => {
    const d = { ...empty(), w };
    const S = (w - L - R) / n;
    const at = new Map(f.states.map((s, i) => [s, L + (i + 0.5) * S]));
    const list = [...new Map(f.steps.flatMap((s) => (s.from === '*' ? f.states : [s.from]).filter((x) => at.has(x) && at.has(s.to) && x !== s.to).map((x) => [`${x}\n${s.to}`, [f.states.indexOf(x), f.states.indexOf(s.to)] as const]))).values()];
    const high = (l: readonly (readonly [number, number])[]) => Math.max(0, ...l.map(([a, b]) => Math.abs(a - b)));
    const [fore, back] = [list.filter(([a, b]) => b > a + 1), list.filter(([a, b]) => b < a)];
    const dip = (j: number) => 16 + 17 * j;
    const y = TITLE + 26 + dip(high(fore)) * 0.75;
    d.h = y + 44 + dip(high(back)) * 0.75 + 14;
    d.lines.push(...list.filter(([a, b]) => b === a + 1).map(([a, b]) => ({ x1: at.get(f.states[a]!)! + 12, x2: at.get(f.states[b]!)! - 12, y1: y, y2: y, look: 'step' as const })));
    for (const [l, side] of [[fore, -1], [back, 1]] as const) for (const [a, b] of l) {
      const [xa, xb] = [at.get(f.states[a]!)! + (b > a ? 5 : -5), at.get(f.states[b]!)! - (b > a ? 5 : -5)];
      const y0 = side < 0 ? y - 13 : y + 39;
      const c = side * dip(Math.abs(a - b));
      d.arms.push({ d: `M${r1(xa)},${r1(y0)} C${r1(xa)},${r1(y0 + c)} ${r1(xb)},${r1(y0 + c)} ${r1(xb)},${r1(y0)}`, hue: k.hue, wide: 2.5, arrow: true });
    }
    f.states.forEach((s) => { d.dots.push({ x: at.get(s)!, y, r: 9, hue: k.hue, look: 'full' }); d.words.push({ x: at.get(s)!, y: y + 28, text: withN(f, s), size: 15, at: 'middle', look: 'state', most: S, spot: 'state' }); });
    d.words.push({ x: 6, y: 20, text: flowWords(f.name), size: 18, at: 'start', look: 'name', most: w - 40, flow: f.name, spot: 'head' });
    if (short(f, w - 40)) d.words.push({ x: 6, y: 41, text: short(f, w - 40)!, size: 14, at: 'start', look: 'faint', most: w - 40, spot: 'head' });
    for (const [o, x, i] of [[k, 48, 0] as const, ...gives.map((g, i) => [g, w - 50, i - (gives.length - 1) / 2] as const)]) { d.dots.push({ x, y: y + i * 62, r: 19, hue: o.hue, look: 'full', kind: o.name }); d.words.push({ x, y: y + i * 62 - 27, text: o.label, size: 15, at: 'middle', look: 'kind', most: 100, kind: o.name, spot: o === k ? 'in' : 'out' }); }
    d.pieces.push({ how: 'steps', why: wayOf(f).why, of: [f.name], guesses: [] });
    return d;
  } };
}
/** Kinds nothing happens to: a still disc each, and a thin line where one points at another. */
function still(list: Kind[]): { natural: number; draw: (w: number) => Drawing } {
  const has = new Set(list.map((k) => k.name));
  const next = (k: Kind) => k.relations.flatMap((r) => (r.to && r.to !== k.name && has.has(r.to) ? [list.find((o) => o.name === r.to)!] : []));
  const deep = (k: Kind, seen: Kind[] = []): number => (seen.includes(k) ? 0 : Math.max(0, ...next(k).map((o) => 1 + deep(o, [...seen, k]))));
  const most = Math.max(...list.map((k) => deep(k)));
  const cols = Array.from({ length: most + 1 }, (_, i) => list.filter((k) => deep(k) === most - i));
  const rows = Math.max(...cols.map((c) => c.length));
  /** Room for lines that go over a disc. */
  const LIFT = cols.length > 2 ? 26 : 0;
  const each = Math.max(132, ...list.map((k) => wide(k.label, 14) + 26));
  return { natural: cols.length * each + 20, draw: (w) => {
    const d = { ...empty(), w, h: rows * 92 + 24 + LIFT };
    const step = Math.min(210, (w - 20) / cols.length);
    const at = new Map<string, [number, number]>();
    cols.forEach((c, i) => c.forEach((k, j) => at.set(k.name, [(w - step * cols.length) / 2 + (i + 0.5) * step, 12 + LIFT + (j + 0.5 + (rows - c.length) / 2) * 92 - 8])));
    for (const k of list) {
      const [x, y] = at.get(k.name)!;
      for (const o of new Set(next(k))) { const [ox, oy] = at.get(o.name)!; const l = Math.hypot(ox - x, oy - y); if (Math.abs(oy - y) < 4 && l > step * 1.5) { d.arms.push({ d: `M${r1(x + 16)},${r1(y - 20)} C${r1(x + 50)},${r1(y - 52)} ${r1(ox - 50)},${r1(y - 52)} ${r1(ox - 16)},${r1(y - 20)}`, hue: k.hue, wide: 1.8, arrow: false }); continue; } const [ux, uy] = [(ox - x) / l, (oy - y) / l]; d.lines.push({ x1: x + ux * 28, y1: y + uy * 28, x2: ox - ux * 30, y2: oy - uy * 30, look: 'link' }); }
      // It has some of its own kind below it (small ones in it), or it points at anything at all.
const own = k.relations.some((r) => r.to === k.name);
      k.relations.filter((r) => !r.to && !r.many).slice(0, 2).forEach((_, i) => { const s = i ? 1 : -1; d.lines.push({ x1: x + s * 24, y1: y, x2: x + s * 40, y2: y, look: 'link' }); d.dots.push({ x: x + s * 49, y, r: 8, hue: k.hue, look: 'open' }); });
      d.dots.push({ x, y, r: 21, hue: k.hue, look: 'dim', kind: k.name });
      if (own) for (const [dx, dy] of [[0, -8], [-8, 7], [8, 7]] as const) { if (dy > 0) d.lines.push({ x1: x, y1: y - 8, x2: x + dx, y2: y + dy, look: 'link' }); d.dots.push({ x: x + dx, y: y + dy, r: 4, hue: k.hue, look: 'mini' }); }
      d.words.push({ x, y: y + 41, text: k.label, size: 15, at: 'middle', look: 'kind', most: Math.max(step, each), kind: k.name });
    }
    d.pieces.push({ how: 'still', why: 'no flow is about it, and it goes into none', of: list.map((k) => k.name), guesses: [] });
    return d;
  } };
}

// ---- a river that runs downwards, for a narrow window ----
/** Lines of so many letters, where a text is too long for one. */
const lines = (text: string, most: number): string[] => text.split(' ').reduce<string[]>((l, x) => (l.length && (l.at(-1) + x).length < most ? [...l.slice(0, -1), `${l.at(-1)} ${x}`] : [...l, x]), []);
/**
 * A drawing on its side: its beginning at the top, what was above the water at the right. The water is thinner, and every word stands beside
 * it, so that none has to fit into it. `w`: how wide there is room.
 */
function turned(d: Drawing, w: number): Drawing {
  const heads = d.words.filter((o) => o.spot === 'head');
  const first = heads.filter((o) => o.x < 100);
  // Only the water, its arms and its dots are as wide as it is.
  const tall = [...d.ribs.flatMap((r) => [r.from, r.to]).flatMap((e) => [e.y - e.w / 2, e.y + e.w / 2]), ...d.dots.flatMap((o) => [o.y - o.r, o.y + o.r]), ...d.arms.flatMap((a) => [...a.d.matchAll(/[MLC ](-?[\d.]+),(-?[\d.]+)/g)].map((m) => +m[2]!))];
  const [top, bottom] = [Math.min(...tall), Math.max(...tall)];
  const k = Math.min(0.72, (w * 0.5) / (bottom - top));
  const X = (y: number) => 14 + (bottom - y) * k;
  const right = X(top) + 18;
  const long = Math.floor((w - 6) / 7.6);
  let y0 = 0;
  const words: Word[] = first.sort((a, b) => a.y - b.y).flatMap((o) => (o.look === 'name' ? [{ ...o, x: 0, y: (y0 += 20), most: w }] : lines(o.text, long).map((text) => ({ ...o, text, x: 0, y: (y0 += 20), most: w }))));
  // The names of what goes in stand over the beginning of each, those of what comes out under its end.
  const start = y0 + (d.words.some((o) => o.spot === 'in') ? 34 : 12);
  const Y = (x: number) => start + x;
  /** The name of a stretch and the things in it stand around its middle. */
  const rowsAt = (x: number) => d.things.filter((t) => Math.abs(t.at - x) < 1).length;
  const near = (o: Word) => d.dots.filter((q) => q.kind === o.kind).sort((a, b) => Math.abs(a.x - o.x) + Math.abs(a.y - o.y) - Math.abs(b.x - o.x) - Math.abs(b.y - o.y))[0];
  const narrow = Math.floor((w - right) / 7.6);
  for (const o of d.words) {
    if (o.spot === 'state') words.push({ ...o, x: right, y: Y(o.x) + 5 - rowsAt(o.x) * 10, at: 'start', most: w - right });
    else if (o.spot === 'side') words.push({ ...o, x: Math.max(0, X(o.y - 5) - 12), y: Y(o.x - 16) + 28, at: 'start', most: w });
    else if (o.spot === 'in' || o.spot === 'out') { const at = near(o); const [x, half] = [X(at?.y ?? o.y), wide(o.text, o.size) / 2]; words.push({ ...o, x: Math.max(half, x), y: o.spot === 'in' ? start - 8 : Y(d.w) + 14, at: 'middle', most: 150 }); }
    else if (!first.includes(o)) { if (o.look === 'faint') lines(o.text, narrow).slice(0, 2).forEach((text, i) => words.push({ ...o, text, x: right, y: Y(o.x) - 26 + i * 18, most: w - right })); else if (o.look === 'name') words.push({ ...o, x: right, y: Y(o.x) - 46, most: w - right }); else words.push({ ...o, x: right, y: Y(o.x) - 68, most: w - right }); }
  }
  const edge = (e: Edge): Edge => ({ ...e, x: Y(e.x), y: X(e.y), w: e.w * k });
  return {
    things: d.things.map((t) => ({ ...t, x: right, y: Y(t.at) + 5 + 20 * (t.row + 1) - rowsAt(t.at) * 10, most: w - right - 22 })),
    down: true, w, h: Y(d.w) + (d.words.some((o) => o.spot === 'out') ? 24 : 4), pieces: d.pieces, words,
    ribs: d.ribs.map((r) => ({ ...r, from: edge(r.from), to: edge(r.to) })),
    dots: d.dots.map((o) => ({ ...o, x: X(o.y), y: Y(o.x), r: o.look === 'full' ? Math.max(8, o.r * 0.8) : o.r })),
    lines: d.lines.map((l) => ({ ...l, x1: X(l.y1), y1: Y(l.x1), x2: X(l.y2), y2: Y(l.x2) })),
    arms: d.arms.map((a) => ({ ...a, d: a.d.replace(/([MLC ])(-?[\d.]+),(-?[\d.]+)/g, (_, c: string, x: string, y: string) => `${c}${r1(X(+y))},${r1(Y(+x))}`) })),
  };
}

/** Moves a drawing to its place in the whole. */
function put(all: Drawing, d: Drawing, dx: number, dy: number): void {
  const m = (e: Edge): Edge => (all.down ? { ...e, x: e.x + dy, y: e.y + dx } : { ...e, x: e.x + dx, y: e.y + dy });
  all.ribs.push(...d.ribs.map((r) => ({ ...r, from: m(r.from), to: m(r.to) })));
  // The two sizes of a round arc stand right after its letter, so they are no places here.
  all.arms.push(...d.arms.map((a) => ({ ...a, d: a.d.replace(/([MLC ])(-?[\d.]+),(-?[\d.]+)/g, (_, c: string, x: string, y: string) => `${c}${r1(+x + dx)},${r1(+y + dy)}`) })));
  all.dots.push(...d.dots.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy })));
  all.words.push(...d.words.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy })));
  all.things.push(...d.things.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy, at: o.at + dx })));
  all.lines.push(...d.lines.map((l) => ({ ...l, x1: l.x1 + dx, x2: l.x2 + dx, y1: l.y1 + dy, y2: l.y2 + dy })));
  all.pieces.push(...d.pieces);
}
/** `down`: it runs downwards, one under the other, for a window that is too narrow for the names. */
export function riverOf(dna: Dna, w = 1360, down = false): Drawing {
  const all = stretches(dna);
  const linked = (s: Stretch) => [...s.ins, ...s.outs].some((g) => g.link) || s.again.length > 0;
  const items: { natural: number; draw: (w: number) => Drawing; calm: boolean; fixed?: boolean; turns?: boolean }[] = [];
  const kind = (n: string) => dna.kinds.find((k) => k.name === n)!;
  const done = new Set<Stretch>();
  const used = new Set<string>();
  for (const s of all) {
    if (done.has(s)) continue;
    const group = [s];
const touch = (a: Stretch, b: Stretch) => [...a.ins, ...a.outs].some((x) => x.link === b) || a.again.includes(b);
    for (const g of group) for (const o of all) if (!group.includes(o) && (touch(g, o) || touch(o, g))) group.push(o);
    const list = all.filter((x) => group.includes(x));
    for (const x of list) { done.add(x); used.add(x.flow.of); }
    if (list.length > 1 || s.way.how === 'river') { for (const x of list) for (const g of [...x.ins, ...x.outs]) used.add(g.kind); items.push({ ...component(list, dna, down), calm: false, turns: true }); }
    // One that is no river still has its place among the others as its main way, and stands whole beside it.
    for (const x of list) if (x.way.how !== 'river' && (x.way.how === 'steps' || !linked(x))) { const gives = x.way.how === 'steps' ? x.outs.filter((g) => g.kind !== x.flow.of).map((g) => kind(g.kind)) : []; gives.forEach((g) => used.add(g.name)); items.push({ ...(x.way.how === 'ring' ? ring(x.flow, kind(x.flow.of)) : steps(x.flow, kind(x.flow.of), gives)), calm: false, turns: x.way.how === 'steps' }); }
  }
  const rest = dna.kinds.filter((k) => !used.has(k.name));
  const seen = new Set<Kind>();
  for (const k of rest) {
    if (seen.has(k)) continue;
    const group = [k];
    for (const g of group) for (const o of rest) if (!group.includes(o) && [...g.relations.filter((r) => r.to === o.name), ...o.relations.filter((r) => r.to === g.name)].length) group.push(o);
    group.forEach((g) => seen.add(g));
    items.push({ ...still(rest.filter((r) => group.includes(r))), calm: true });
  }
  // Rows: as many as fit beside each other. Water takes the whole width, what is still keeps its size.
  const out: Drawing = { ...empty(), w, ...(down ? { down } : {}) };
  if (down) {
    for (const it of items) {
      const d = it.turns ? turned(it.draw(it.natural), w) : it.draw(Math.min(w, Math.max(it.fixed ? it.natural : 0, w)));
      if (out.h) out.h += 26;
      put(out, d, 0, out.h);
      out.h += d.h;
    }
    return out;
  }
  const GAP = 28;
  for (const calm of [false, true]) {
    const list = items.filter((i) => i.calm === calm);
    while (list.length) {
      const row = [list.shift()!];
      // The next that still fits, wherever it stands: a little narrower than it would like is no harm.
      for (let i; (i = list.findIndex((o) => (sum(row.map((r) => r.natural)) + o.natural) * (calm ? 1 : 0.95) + GAP * row.length <= w)) >= 0; ) row.push(...list.splice(i, 1));
      const fixed = sum(row.map((r) => (r.fixed ? r.natural : 0)));
      const room = w - GAP * (row.length - 1);
      const k = calm ? 1 : Math.min((room - fixed) / Math.max(1, sum(row.map((r) => (r.fixed ? 0 : r.natural)))), row.length > 1 || items.length > 6 ? 1.8 : 9);
      let x = 0;
      const made = row.map((r) => { const d = r.draw(Math.min(room, r.fixed ? r.natural : r.natural * k)); const at = x; x += d.w + GAP; return [d, at] as const; });
      if (out.h) out.h += calm ? 6 : 20;
      const high = Math.max(...made.map(([d]) => d.h));
      for (const [d, at] of made) put(out, d, at, out.h + (calm ? (high - d.h) / 2 : 0));
      out.h += high;
    }
  }
  return out;
}
