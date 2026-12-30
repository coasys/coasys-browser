/**
 * The social DNA of a place as facts: its kinds, how they move and what they point at, and its views; and which kinds came together. Read from what the place says (`DESCRIBE`, the `CAN`, the views at `views:`).
 * Nothing here knows a kind by a name of its own: a kind is built in only by its address
 * (`builtIn`). What is drawn from it is in `modules.ts` and `river/`.
 */
import { builtIn, ofTheChat } from '../kinds/builtin';
import { offered } from '../engine/can';
import { describe, type Flow, type Open } from '../kinds/describe';
import { bringing, type Bringing, keptIn, meansOf, ofBundle, VIEWS } from './dna';
import { HEAD, part, textOf, type Tree } from '../engine/tree';

export interface DnaKind {
  name: string;
  label: string;
  whatFor: string;
  cls: string;
  icon: string;
  fields: { name: string; of: string }[];
  flows: { name: string; whatFor: string; /** Its states, in the order they are said. */ states?: string[]; /** All that is said of it. */ whole?: Flow }[];
  /** Every field that points at something: at a kind, or at anything where it says none. */
  points?: { name: string; label: string; of: string; many: boolean }[];
  colour?: number;
  /** The words of each field that is a choice. */
  choices?: Record<string, { value: string; label: string }[]>;
  /** All that one of them has, in words. */
  has?: string[];
  /** How many there are here, as far as it is known. */
  count?: number;
  /** It came with the chat (`ofTheChat`). */
  said?: boolean;
}
export interface DnaViewFact {
  key: string;
  name: string;
  whatFor: string;
  fits: string[];
  gone: boolean;
}
export interface DnaFacts {
  title: string;
  whatFor: string;
  guessed: boolean;
  kinds: DnaKind[];
  views: DnaViewFact[];
  addKind: boolean;
  /** Why who is here can not change it. Nothing for who can. */
  shut?: string;
  /** The interfaces something here has: a bundle does not bring a second one of these. */
  means?: string[];
  /** What is known to be on its way into this place, in words. */
  waits?: string;
  /** Over what it is shared, in words. */
  over?: string;
}
/** What a view says it is for, from its text. The engine is not asked: reading must not install the view. */
export function fitsOf(body: string): string[] {
  const out: string[] = [];
  for (const line of body.split('\n')) {
    const m = /^ {0,2}FOR\s+"?([^"\s]+)"?\s*$/.exec(line);
    if (m?.[1]) out.push(m[1]);
  }
  return out;
}

/** What the map needs, from the port. Kinds the place lists come first. One it hides is added only when that kind is built in. */
export function factsOf(open: Open): DnaFacts | undefined {
  const place = describe(open, '');
  if (!place) return undefined;
  const seen = new Set<string>();
  const kinds: DnaKind[] = [];
  const space = open('');
  const groups = new Map((space?.[3] ?? []).filter((g) => g[0] === 'GROUP').map((g) => [textOf(g, 'NAME') ?? '', g]));
  const countOf = (name: string): number | undefined => { const c = part(groups.get(name) ?? open(name, HEAD) ?? ['', null, false, []], 'COUNT')?.[1]; return typeof c === 'number' ? c : undefined; };
  const take = (name: string, had: { label: string; whatFor: string; cls: string; icon: string; colour?: number; said?: boolean }): void => {
    if (!name || seen.has(name)) return;
    seen.add(name);
    const d = describe(open, name);
    const each = d?.each ?? (d?.kind === 'RECORD' ? d : undefined);
    kinds.push({
      name,
      label: each?.label || had.label || name,
      whatFor: each?.whatFor || had.whatFor,
      cls: each?.cls || had.cls,
      icon: each?.icon || had.icon,
      fields: (each?.fields ?? []).filter((f) => f.of).map((f) => ({ name: f.name, of: f.of })),
      flows: (each?.flows ?? []).map((f) => ({ name: f.name, whatFor: f.whatFor, states: f.states.map((x) => x.name), whole: f })),
      points: (each?.fields ?? []).filter((f) => f.type === 'ref' || f.of).map((f) => ({ name: f.name, label: f.label, of: f.of, many: f.many })),
      colour: each?.colour ?? had.colour,
      choices: Object.fromEntries((each?.fields ?? []).filter((f) => f.options.length).map((f) => [f.name, f.options])),
      has: (each?.fields ?? []).map((f) => f.label),
      count: countOf(name),
      ...(had.said ? { said: true } : {}),
    });
  };
  for (const i of place.inside) take(i.name, { label: i.label, whatFor: i.whatFor, cls: i.at ?? '', icon: i.icon ?? '', colour: i.colour, said: ofTheChat(i) });
  const shapes = (space && part(space, 'SHAPES')?.[3]) ?? [];
  for (const v of shapes) {
    const name = String(v[1] ?? '');
    if (!name || seen.has(name)) continue;
    const d = describe(open, name);
    const each = d?.each;
    const cls = each?.cls ?? '';
    if (!builtIn(cls)) continue;
    take(name, { label: each?.label ?? name, whatFor: each?.whatFor ?? '', cls, icon: each?.icon ?? '' });
  }
  const made = open(VIEWS);
  const views = keptIn(made).map((k) => ({
    key: k.now.key, name: k.now.name, whatFor: k.now.whatFor, fits: k.now.body ? fitsOf(k.now.body) : [], gone: k.now.gone,
  }));
  const can = space;
  return {
    title: place.label || place.name,
    whatFor: place.whatFor,
    guessed: place.guessed,
    kinds,
    views,
    addKind: Boolean(can && offered(can).some((a) => a.name === 'shape')),
    shut: (made && textOf(part(made, 'REASON') ?? ['', null, false, []], 'WHAT')) ?? '',
    means: meansOf(can ? part(can, 'CAN') : undefined),
    waits: can ? textOf(can, 'WAITS') : undefined,
    over: can ? textOf(can, 'OVER') : undefined,
  };
}

// ---- what is installed, by what it came with ----

/** Kinds that belong together, by their addresses: a bundle, or what a place can begin with. */
export interface KindSet { key: string; name: string; icon: string; hue: number; kinds: string[]; /** It can be brought in. */ bundle?: Tree }
export interface Question { field: string; text: string }
export interface DnaGroup { key: string; name: string; icon: string; hue?: number; kinds: DnaKind[]; /** They come with the browser and stand there closed. */ builtIn?: boolean }
/** What is there for the browser and for the chat, and not for a person to make things of. */
const under = (k: DnaKind): boolean => builtIn(k.cls) || Boolean(k.said);
/** The kinds of a place by what brought them. What nobody knows is the place's own. */
export function groupsOf(facts: DnaFacts, sets: KindSet[]): DnaGroup[] {
  const left = facts.kinds.filter((k) => !under(k));
  const out: DnaGroup[] = [];
  for (const s of sets) {
    const kinds = left.filter((k) => k.cls && s.kinds.includes(k.cls));
    for (const k of kinds) left.splice(left.indexOf(k), 1);
    if (kinds.length) out.push({ key: s.key, name: s.name, icon: s.icon, hue: s.hue, kinds });
  }
  if (left.length) out.push({ key: 'own', name: 'Made here', icon: 'house-simple', kinds: left });
  const rest = facts.kinds.filter(under);
  if (rest.length) out.push({ key: 'built-in', name: 'Built in', icon: 'stack', kinds: rest, builtIn: true });
  return out;
}
/** What of a bundle would come in now. */
export const offerOf = (facts: DnaFacts, bundle: Tree): Bringing => bringing(bundle, { kinds: facts.kinds.map((k) => ({ name: k.name, cls: k.cls, choices: (field: string) => k.choices?.[field] })), flows: facts.kinds.flatMap((k) => k.flows.map((f) => f.name)), means: facts.means ?? [] });
/** Nothing is here that somebody could make something of. */
export const bareOf = (facts: DnaFacts): boolean => !facts.kinds.some((k) => !under(k));
export const setOf = (bundle: Tree): KindSet => ({ key: String(bundle[1]), name: textOf(bundle, 'NAME') ?? String(bundle[1]), icon: textOf(bundle, 'ICON') ?? 'stack', hue: Number(part(bundle, 'COLOUR')?.[1] ?? 90), kinds: ofBundle(bundle, 'SHAPE').map((s) => textOf(s, 'ADDRESS') ?? ''), bundle });

/** What a person is asked for a field, by the address of the kind: `ASKS` of a property in the tree of a set. */
export const questionsOf = (sets: KindSet[]): Map<string, Question> => new Map(sets.flatMap((s) => (s.bundle ? ofBundle(s.bundle, 'SHAPE') : []).flatMap((k): [string, Question][] => {
  const asks = k[3].find((p) => p[0] === 'PROPERTY' && part(p, 'ASKS'));
  return asks ? [[textOf(k, 'ADDRESS') ?? '', { field: textOf(asks, 'NAME') ?? '', text: textOf(asks, 'ASKS')! }]] : [];
})));

/** What a person reads for the fields of a kind, by the address of the kind: `LABEL` of a property or a relation in the tree of a set. */
export const labelsOf = (sets: KindSet[]): Map<string, Record<string, string>> => new Map(sets.flatMap((s) => (s.bundle ? ofBundle(s.bundle, 'SHAPE') : []).map((k): [string, Record<string, string>] => [textOf(k, 'ADDRESS') ?? '', Object.fromEntries(k[3].flatMap((p) => (['PROPERTY', 'RELATION'].includes(p[0]) && part(p, 'LABEL') ? [[textOf(p, 'NAME')!, textOf(p, 'LABEL')!]] : [])))])));
/** The properties of a kind in the order its set says them, by the address of the kind. */
export const orderIn = (sets: KindSet[], cls: string): Record<string, true> => { const s = sets.flatMap((x) => (x.bundle ? ofBundle(x.bundle, 'SHAPE') : [])).find((k) => textOf(k, 'ADDRESS') === cls); return Object.fromEntries((s?.[3] ?? []).filter((p) => ['PROPERTY', 'RELATION'].includes(p[0])).map((p) => [textOf(p, 'NAME')!, true as const])); };
/** The field that says who takes a thing, by the address of its kind, where a set says one with `WHO`. */
export const whoOf = (sets: KindSet[]): Map<string, string> => new Map(sets.flatMap((s) => (s.bundle ? ofBundle(s.bundle, 'SHAPE') : []).flatMap((k): [string, string][] => (textOf(k, 'WHO') ? [[textOf(k, 'ADDRESS') ?? '', textOf(k, 'WHO')!]] : []))));
