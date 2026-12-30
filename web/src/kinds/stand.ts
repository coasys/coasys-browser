/**
 * How a thing stands, as the kind itself says it: the state it has in its flow, or the one of a few words a field of it can have. Each of
 * these has a colour. What has others below it takes its own from them, and a person says it only where nothing is below.
 *
 * No word of any kind is known here. The only words read are those for colours: a field that says “red” is drawn red.
 */
import type { Description, Field } from './describe';
import { TINTS, type Tint } from '../appearance/look';
import { BANDS, NONE } from '../map/map';

/** Beside the six of the places one more, that only a word has: a leaf, where one stops dividing. It is no green, for that says that something is there already. */
export type Hue = Tint | 'leaf';
export const HUES: Hue[] = [...TINTS, 'leaf'];
/** One of the words a thing can stand at. `counts`: it says how far something is, and what is above it goes by it. */
export interface Mark { /** Beside its colour it has a sign, for who does not tell two colours apart. */ sign?: 'leaf'; word: string; /** The value in the field; empty where nothing is said yet. */ value?: string; /** The colour of a place it has. Without one it is a word of a flow, and has the colour of its band. */ tint?: Hue | ''; counts: boolean }

/** What every map has: the six of the flows. */
export const FLOWS: Mark[] = BANDS.map((word) => ({ word, counts: true }));

/** The words for colours, and which of the six of the theme is that. */
const COLOURS: Record<string, Hue> = { leaf: 'leaf', green: 'moss', lime: 'moss', yellow: 'gold', gold: 'gold', orange: 'clay', amber: 'clay', brown: 'clay', red: 'rose', pink: 'rose', magenta: 'rose', purple: 'lilac', violet: 'lilac', blue: 'water', cyan: 'water', teal: 'water' };
/** The three of a light at a road say how far something is. Another colour beside them says something else. */
const LIGHT: Hue[] = ['moss', 'gold', 'clay', 'rose', 'leaf'];
const colourOf = (o: { value: string; label: string }): Hue | undefined => [o.value, o.label].flatMap((t) => t.toLowerCase().match(/[a-z]+/g) ?? []).map((w) => COLOURS[w]).find(Boolean);
/** So few are a choice one can see at a glance. */
const MOST = 7;

/** Whether the words of a field are colours: then that is what it is for. */
const coloured = (f: Field): boolean => f.options.filter(colourOf).length * 2 > f.options.length && f.options.filter(colourOf).length > 1;
/** The field that says how a thing of this kind stands: where no flow does. One whose words are colours is meant for it. */
export function choiceOf(d: Description | undefined): Field | undefined {
  if (!d) return undefined;
  // A flow that follows a field leaves it the last word (`stages.ts`).
  if (d.flows.length) { const by = d.flows[0]!.reads?.by; return by && d.flows.every((f) => f.reads?.by === by) ? d.fields.find((f) => f.name === by && f.options.length > 0) : undefined; }
  const few = d.fields.filter((f) => !f.many && !f.secret && f.options.length > 1 && f.options.length <= MOST);
  return few.find(coloured) ?? few.find((f) => f.column) ?? few.find((f) => f.required) ?? few[0];
}
/** What a field can say, each with its colour, in the order the kind has them; and last that it says nothing. */
export function marksOf(f: Field): Mark[] {
  const own = coloured(f);
  const light = own && f.options.filter((o) => LIGHT.includes(colourOf(o)!)).length > 1;
  return [...f.options.map((o): Mark => {
    // No colour word: a neutral dot. Red, yellow and green are never handed out by the order of the words.
    const tint = own ? colourOf(o) ?? '' : '';
    return { word: o.label, value: o.value, tint, counts: !light || LIGHT.includes(tint as Hue), ...(tint === 'leaf' ? { sign: 'leaf' as const } : {}) };
  }), { word: `${f.label} not set`, value: '', tint: '', counts: true }];
}
/** The colour of a mark, for a page (`map.css`). */
export const cssOf = (m: Mark | undefined, band: number): string => (m?.tint ? `var(--is-${m.tint})` : m?.tint === '' ? 'var(--map-not)' : `var(--map-${['not', 'way', 'yes', 'held', 'done', 'none'][band] ?? 'none'})`);

export interface Sums { /** Of each: how many at it or below it stand at each mark. */ sums: Int32Array; /** Whether a thing takes it from what is below it. */ worked: Uint8Array }
/**
 * Of each thing how all below it stands. One that has something below that says how it stands is not asked itself: a goal is not green
 * because somebody once said so. `mark`: at which of `of` marks each is, `order`: each before what hangs on it.
 */
export function sumUp(mark: ArrayLike<number>, by: ArrayLike<number>, order: number[], of: number): Sums {
  const n = mark.length;
  const [sums, worked, says] = [new Int32Array(n * of), new Uint8Array(n), new Uint8Array(n)];
  for (let q = order.length - 1; q >= 0; q--) {
    const i = order[q]!;
    const m = mark[i]!;
    // Below it are all done already. A thing that says nothing is counted as that.
    if (m >= 0 && (m === NONE || !says[i])) sums[i * of + m]!++;
    if (says[i] && m >= 0 && m !== NONE) worked[i] = 1;
    if (m >= 0 && m !== NONE) says[i] = 1;
    const p = by[i]!;
    if (p < 0) continue;
    if (says[i]) says[p] = 1;
    for (let b = 0; b < of; b++) sums[p * of + b]! += sums[i * of + b]!;
  }
  return { sums, worked };
}
/** What a ring shows of these: nothing of what does not count, and that some say nothing only where all do. */
export function ringOf(sum: ArrayLike<number>, marks: Mark[]): number[] {
  const said = marks.some((m, b) => b !== NONE && m.counts && sum[b]);
  return marks.map((m, b) => (!m.counts || (said && b === NONE) || (!said && b !== NONE) ? 0 : sum[b]!));
}
/** The one mark all below a thing stand at, when it is one: only then a person is asked whether the thing is that too. */
export function agreed(sum: ArrayLike<number>, marks: Mark[]): number | undefined {
  const all = ringOf(sum, marks).flatMap((n, b) => (n && b !== NONE ? [b] : []));
  return all.length === 1 ? all[0] : undefined;
}
