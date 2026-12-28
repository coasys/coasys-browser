/**
 * The social DNA of a place as three columns: flows, kinds, views, and a line for each thing
 * that joins them. Read from what the place says (`DESCRIBE`, the `CAN`, the views at `views:`).
 * Nothing here knows a kind by a name of its own: a kind is built in only by its address
 * (`builtIn`). The drawing is elsewhere.
 */
import { builtIn } from './builtin';
import { offered } from './can';
import { describe, type Open } from './describe';
import { keptIn, VIEWS } from './dna';
import { part } from './tree';

export interface DnaKind {
  name: string;
  label: string;
  whatFor: string;
  cls: string;
  icon: string;
  fields: { name: string; of: string }[];
  flows: { name: string; whatFor: string }[];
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
}
export type DnaColumn = 'flow' | 'kind' | 'view';
export interface DnaCard {
  id: string;
  column: DnaColumn;
  label: string;
  whatFor: string;
  icon: string;
  /** The word whose sentences open beside the map. Empty for the closed built-in pile. */
  word: string;
  faint: boolean;
  pile?: boolean;
}
export type DnaHow = 'moves' | 'links' | 'draws';
export interface DnaJoin { from: string; to: string; how: DnaHow }
export interface DnaBoard {
  flows: DnaCard[];
  kinds: DnaCard[];
  views: DnaCard[];
  joins: DnaJoin[];
  /** How many kinds stand in the closed pile. */
  builtIn: number;
  open: boolean;
  addKind: boolean;
}

const cap = (s: string): string => (s ? s.replace(/^./, (c) => c.toUpperCase()) : s);
const kindId = (name: string): string => `kind:${name}`;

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
  const take = (name: string, had: { label: string; whatFor: string; cls: string; icon: string }): void => {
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
      flows: (each?.flows ?? []).map((f) => ({ name: f.name, whatFor: f.whatFor })),
    });
  };
  for (const i of place.inside) take(i.name, { label: i.label, whatFor: i.whatFor, cls: i.at ?? '', icon: i.icon ?? '' });
  const space = open('');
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
  const views = keptIn(open(VIEWS)).map((k) => ({
    key: k.now.key, name: k.now.name, whatFor: k.now.whatFor, fits: k.now.body ? fitsOf(k.now.body) : [], gone: k.now.gone,
  }));
  const can = open('');
  return {
    title: place.label || place.name,
    whatFor: place.whatFor,
    guessed: place.guessed,
    kinds,
    views,
    addKind: Boolean(can && offered(can).some((a) => a.name === 'shape')),
  };
}

/** The columns and the lines. Built-in kinds are one closed card until `open`. A line into one of them ends on that card. */
export function boardOf(facts: DnaFacts, open: boolean): DnaBoard {
  const own: DnaKind[] = [];
  const hidden: DnaKind[] = [];
  for (const k of facts.kinds) (builtIn(k.cls) ? hidden : own).push(k);
  const flows: DnaCard[] = [];
  const seen = new Set<string>();
  for (const k of facts.kinds) for (const f of k.flows) {
    if (seen.has(f.name)) continue;
    seen.add(f.name);
    flows.push({ id: `flow:${f.name}`, column: 'flow', label: cap(f.name), whatFor: f.whatFor, icon: 'arrows-clockwise', word: `${k.name}>${f.name}`, faint: false });
  }
  const card = (k: DnaKind, faint: boolean): DnaCard => ({
    id: kindId(k.name), column: 'kind', label: cap(k.label || k.name), whatFor: k.whatFor, icon: k.icon || 'cube', word: k.name, faint,
  });
  const kinds = own.map((k) => card(k, false));
  if (hidden.length && !open) kinds.push({ id: 'kind:built-in', column: 'kind', label: `Built in: ${hidden.length}`, whatFor: 'These come with the browser.', icon: 'stack', word: '', faint: true, pile: true });
  else kinds.push(...hidden.map((k) => card(k, true)));
  const views = facts.views.filter((v) => !v.gone).map((v): DnaCard => ({
    id: `view:${v.key}`, column: 'view', label: v.name, whatFor: v.whatFor, icon: 'squares-four', word: `~${v.key}`, faint: false,
  }));
  const where = (name: string): string | undefined => {
    const k = facts.kinds.find((x) => x.name === name);
    if (!k) return undefined;
    return builtIn(k.cls) && !open ? 'kind:built-in' : kindId(name);
  };
  const joins: DnaJoin[] = [];
  const have = new Set<string>();
  const join = (from: string, to: string | undefined, how: DnaHow): void => {
    if (!to) return;
    const key = `${from}|${to}|${how}`;
    if (have.has(key)) return;
    have.add(key);
    joins.push({ from, to, how });
  };
  for (const k of facts.kinds) {
    for (const f of k.flows) join(`flow:${f.name}`, where(k.name), 'moves');
    for (const f of k.fields) join(kindId(k.name), where(f.of), 'links');
  }
  for (const v of facts.views) if (!v.gone) for (const fit of v.fits) join(`view:${v.key}`, where(fit), 'draws');
  return { flows, kinds, views, joins, builtIn: hidden.length, open: open && hidden.length > 0, addKind: facts.addKind };
}
