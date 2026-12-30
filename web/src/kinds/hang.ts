/**
 * The kinds that can be made at a place, and what hangs on what: said by the CAN and the description of the place. A kind is known
 * here by what the place calls it, and what the browser makes itself (calls, messages, connections) by the interface it says it has.
 */
import { builtIn } from './builtin';
import { capital } from './shapes';
import { offered, type Offered } from '../engine/can';
import type { Ask } from '../workspace/hands';
import { coded, type Kind, type Levels, split } from '../workspace/levels';
import { hangsOn } from '../panels/things';
import { part, textOf, type Tree } from '../engine/tree';

/** A kind that is offered before it is here: `comes` brings it in, and answers why not, or nothing. */
export type BarKind = Kind & { comes?: () => Promise<string>; /** It has a place in the bar, however full that is. */ stays?: boolean };
/** What stands in a bar with `most` places: the first ones, and after them what has a place of its own. */
export const shownOf = (kinds: BarKind[], most: number): BarKind[] => [...kinds.slice(0, most), ...kinds.slice(most).filter((k) => k.stays)];
/** What the order of the bar goes by, for one kind. `own`: the browser brings it by itself, and no set of a person. */
export interface Rank { key: string; count: number; own?: boolean; since?: string; stays?: boolean }
/**
 * The order of the kinds in a bar with `most` places. Those of which there are things come first, the most used first. Of the
 * others: the sets a person brought in, the first one first, before what the browser brings by itself. The order in `had` is
 * kept, so that nothing jumps: it is made anew only for a kind that is new, or when one of which there are things has no place
 * while one without any has one. `still`: a hand is at the bar, and nothing moves; what is new comes at the end.
 */
export function barOrder(kinds: Rank[], had: string[] | undefined, most: number, still: boolean): string[] {
  const rank = new Map(kinds.map((k) => [k.key, k]));
  const last = '\uffff';
  const anew = () => [...kinds].sort((a, b) => b.count - a.count || Number(Boolean(a.own)) - Number(Boolean(b.own)) || (a.since ?? last).localeCompare(b.since ?? last)).map((k) => k.key);
  if (!had) return anew();
  const kept = had.filter((k) => rank.has(k));
  const added = kinds.map((k) => k.key).filter((k) => !had.includes(k));
  if (still) return [...kept, ...added];
  const matters = kept.slice(most).some((k) => rank.get(k)!.count && !rank.get(k)!.stays) && kept.slice(0, most).some((k) => !rank.get(k)!.count);
  return added.length || matters ? anew() : kept;
}
/** So long a kind that was brought in is waited for. */
const ARRIVES = 20_000;
/** What a set that says `AT_ONCE` offers: its first kind. `here`: what the place calls the one of that sort it has already. */
export interface Coming { set: string; name: string; label: string; whatFor: string; icon: string; hue: number; field: string; asks: string; here?: string }
export function atOnce(sets: { key: string; bundle?: Tree }[], here: { name: string; at?: string; is?: { what: string }[] }[]): Coming[] {
  return sets.flatMap(({ key, bundle }) => {
    const kind = bundle && part(bundle, 'AT_ONCE') ? bundle[3].find((c) => c[0] === 'SHAPE') : undefined;
    if (!kind) return [];
    const [name, at] = [textOf(kind, 'NAME') ?? '', textOf(kind, 'ADDRESS') ?? ''];
    const means = kind[3].filter((c) => c[0] === 'IS').map((c) => String(c[1]));
    const has = here.find((k) => k.at === at || k.name === name || k.is?.some((i) => means.includes(i.what)));
    const field = kind[3].find((c) => c[0] === 'PROPERTY' && part(c, 'REQUIRED'));
    return field ? [{ set: key, name, label: textOf(kind, 'LABEL') ?? name, whatFor: textOf(kind, 'WHAT_FOR') ?? '', icon: textOf(kind, 'ICON') ?? 'stack', hue: Number(part(kind, 'COLOUR')?.[1] ?? 90), field: textOf(field, 'NAME') ?? '', asks: textOf(field, 'ASKS') ?? '', ...(has ? { here: has.name } : {}) }] : [];
  });
}

const upper = capital;

export class Hang {
  /** The bar as it stands: how many places it has, and whether a hand is at it. Said by the tools. */
  seats: { most(): number; still(): boolean } = { most: () => Infinity, still: () => false };
  /** The order of the kinds of a place, as it stands: keys go by it, and it does not change under the hands (`barOrder`). */
  private order = new Map<string, string[]>();
  /** What a space offers before it is there, and how it is brought in. Said by the page. */
  coming?: { kinds(source: string): Coming[]; take(source: string, set: string): Promise<string> };

  constructor(private world: Levels, private level: () => string, /** The interfaces of what the browser makes itself. */ private made: () => string[], private store: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {}

  get source(): string {
    return split(this.level()).source;
  }
  idOf = (address: string): string => `${this.source}|${coded(address)}`;

  private inside(name: string) {
    return this.world.about(this.source, '')?.inside.find((i) => i.name === name);
  }
  private kind(name: string) {
    const d = this.world.about(this.source, name);
    return d?.each ?? d;
  }
  label(name: string): string {
    return upper(this.inside(name)?.label ?? this.kind(name)?.label ?? name);
  }
  /** Whether somebody makes things of this kind by hand. */
  private byHand(name: string): boolean {
    const i = this.inside(name);
    // Text is built in on the page of kinds, and a place may still offer it to be made by hand.
    return !i || !(i.connects || (i.at && builtIn(i.at) && i.at !== 'we://TextBlock') || i.is?.some((x) => this.made().includes(x.what)));
  }

  /** What stands in the bar, those used most here first; and why there is nothing, when there is nothing. */
  bar(): { kinds: BarKind[]; say: string; note: string } | undefined {
    const level = this.level();
    if (level === this.world.root || level === this.world.node || !['data', 'list'].includes(this.world.modeOf(level))) return undefined;
    const tree = this.world.tree(level);
    const space = `${this.source}|`;
    const here = this.world.tray(level);
    const map = this.world.map(level);
    if (!here && !map) return undefined;
    let offer = here;
    let make = (here?.make ?? []).filter((k) => this.byHand(k.key));
    // Inside a thing on the map there may be nothing to hang on it: the kinds of the place are still there.
    if (!make.length && map && level !== space) {
      const whole = this.world.tray(space);
      if (whole) (offer = whole), (make = whole.make.filter((k) => this.byHand(k.key)));
    }
    if (!offer) return undefined;
    const stays = new Set(this.coming?.kinds(this.source).map((c) => c.here ?? c.name));
    const kinds: BarKind[] = this.sorted([...make, ...this.ahead().filter((k) => !make.some((m) => m.key === k.key))], stays);
    return { kinds: kinds.map((k) => ({ ...k, label: upper(k.label), ...(stays.has(k.key) ? { stays: true } : {}) })), say: kinds.length ? '' : offer.say || 'Nothing new can be made here', note: here?.note || offer.note };
  }
  /** The kinds that are offered before they are here, where one may bring kinds in. */
  private ahead(): BarKind[] {
    const source = this.source;
    const space = this.world.tree(`${source}|`);
    if (!this.coming || !space || !offered(space).some((a) => a.name === 'bring')) return [];
    return this.coming.kinds(source).filter((c) => !c.here).map((c): BarKind => {
      const comes = () => this.coming!.take(source, c.set);
      const param = { name: c.field, label: c.field, type: 'string', required: true, many: false, secret: false, hint: c.asks, of: '', anchor: '', options: [] };
      const ask: BarKind['ask'] = (done, refused) => ({
        id: `${source}|`, title: c.label, params: [param], now: {}, picks: () => undefined,
        send: (values) => void this.arrive(source, c.name, comes).then((real) => {
          const no = typeof real === 'string' ? real : real.ask(done, refused).send(values);
          if (no) refused?.(no);
        }),
      });
      return { key: c.name, label: c.label, whatFor: c.whatFor, icon: c.icon, hue: c.hue, ask, comes };
    });
  }
  /** Brings a kind in and waits for it: the kind as the place offers it, or why not. With `on`, until that thing takes it too. */
  private async arrive(source: string, name: string, comes: () => Promise<string>, on?: string): Promise<BarKind | string> {
    const no = await comes();
    if (no) return no;
    for (const since = Date.now(); Date.now() - since < ARRIVES; await new Promise((r) => setTimeout(r, 150))) {
      const real = this.world.tray(`${source}|`)?.make.find((k) => k.key === name);
      if (real && (!on || this.ways(on, name).length)) return real;
    }
    return 'It is not ready here yet. Once more in a moment.';
  }
  private sorted(make: Kind[], stays: Set<string>): Kind[] {
    const space = this.world.tree(`${this.source}|`);
    const counts = new Map<string, number>();
    let known = !part(space ?? ['GROUP', null, false, []], 'PENDING');
    for (const g of space?.[3] ?? []) {
      if (g[0] !== 'GROUP') continue;
      const n = part(g, 'COUNT')?.[1];
      if (typeof n === 'number') counts.set(textOf(g, 'NAME') ?? '', n);
      else known = false;
    }
    const ranks = make.map((k): Rank => {
      const i = this.inside(k.key);
      return { key: k.key, count: counts.get(k.key) ?? 0, own: Boolean(i?.at && builtIn(i.at)), since: i?.since, stays: stays.has(k.key) };
    });
    const had = this.order.get(this.source);
    // While it is not all known, an order that stands stays.
    const order = barOrder(ranks, had, this.seats.most(), this.seats.still() || (!known && Boolean(had)));
    if (known) this.order.set(this.source, order);
    return [...make].sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
  }
  /** What is followed: by these the map puts one thing below another. */
  followed(): Set<string> {
    const names = this.world.about(this.source, '')?.inside.map((i) => i.name) ?? [];
    // Where no kind says it, it is what the map found and goes by: of several links of a kind to itself only that one puts a thing below.
    const drawn = this.world.allOf(this.source)?.rels;
    if (drawn?.length) return new Set(drawn.map((r) => `${r.kind}.${r.field}`));
    return new Set(names.flatMap((n) => { const k = this.kind(n); return k?.arrange.follow?.length ? hangsOn(k, [], () => undefined).map((r) => `${r.kind}.${r.field}`) : []; }));
  }

  /** Whether what hangs on a thing is listed in this field of it. One that names what the thing itself hangs on is no list. */
  lists(kind: string, field: string): boolean {
    return this.followed().has(`${kind}.${field}`) && Boolean(this.kind(kind)?.fields.find((f) => f.name === field)?.many);
  }

  /** The kind of a thing. */
  kindOf(id: string): string | undefined {
    const t = this.world.tree(id);
    return t?.[0] === 'RECORD' ? textOf(t, 'OF') : undefined;
  }

  /** The ways a thing of `kind` can be hung on this one, the best first: by what the map follows. */
  private ways(id: string, kind: string): Offered[] {
    const t = this.world.tree(id);
    if (!t) return [];
    const followed = this.followed();
    return offered(t).filter((a) => a.kind === 'add' && a.of === kind).sort((a, b) => Number(followed.has(b.name)) - Number(followed.has(a.name)));
  }
  /** The action of a thing that hangs one of this kind on it, if there is one. */
  way = (id: string, kind: string): string | undefined => this.ways(id, kind)[0]?.name;
  /** One way for each kind: two ties of one kind into a thing would be two buttons with the same words. */
  onePerKind(id: string, adds: Offered[]): Offered[] {
    return adds.flatMap((a, i) => (adds.findIndex((b) => b.of === a.of) === i ? [(a.of && this.ways(id, a.of)[0]) || a] : []));
  }
  /** Whether a thing of a kind can hang on this thing. */
  takes(id: string, kind: string): boolean {
    if (this.ways(id, kind).length) return true;
    // One that is not here yet hangs on whatever something can be done with.
    const t = this.kindOf(id) === undefined ? undefined : this.world.tree(id);
    return Boolean(t && offered(t).length && this.ahead().some((k) => k.key === kind));
  }

  /**
   * Which kind comes below a thing of `up`: the one used last for that, then the same kind, then the first in the bar that can. `id`
   * is the thing, where it is there already: then it says itself what it takes. Of one that is on its way the kinds say it.
   */
  below(up: string, id?: string): BarKind | undefined {
    // What is not here yet does not come by itself below another kind.
    const kinds = (this.bar()?.kinds ?? []).filter((k) => !k.comes || k.key === up);
    let can = id ? kinds.filter((k) => this.takes(id, k.key)) : [];
    if (!can.length) {
      const parent = this.kind(up);
      const followed = this.followed();
      const of = (c: string, named: boolean): boolean => {
        const child = this.kind(c);
        const back = child?.fields.filter((f) => f.type === 'ref' && !f.many && f.of === up) ?? [];
        const listed = parent?.fields.filter((f) => f.type === 'ref' && f.many && f.of === c) ?? [];
        const all = [...back.map((f) => `${c}.${f.name}`), ...listed.map((f) => `${up}.${f.name}`)];
        return named ? all.some((n) => followed.has(n)) : all.length > 0;
      };
      const named = kinds.filter((k) => of(k.key, true));
      can = named.length ? named : kinds.filter((k) => of(k.key, false));
    }
    const last = this.last()[`${this.source}|${up}`];
    return can.find((k) => k.key === last) ?? can.find((k) => k.key === up) ?? can[0];
  }
  private last(): Record<string, string> {
    try { return JSON.parse(this.store.getItem('below') ?? '{}') as Record<string, string>; } catch { return {}; }
  }
  used(up: string | undefined, kind: string): void {
    if (up !== undefined) this.store.setItem('below', JSON.stringify({ ...this.last(), [`${this.source}|${up}`]: kind }));
  }

  /** Make one: on a thing, or with no `up` by itself. The answer is a refusal that is known at once. */
  send(up: string, kind: BarKind, values: Record<string, unknown>, made: (address: string) => void, refused: (why: string) => void): string | undefined {
    if (!up) return kind.ask(made, refused).send(values);
    if (kind.comes) {
      void this.arrive(split(up).source, kind.key, kind.comes, up).then((real) => {
        const no = typeof real === 'string' ? real : this.send(up, real, values, made, refused);
        if (no) refused(no);
      });
      return undefined;
    }
    const way = this.ways(up, kind.key)[0];
    if (!way) {
      // It may not be read yet: that takes a moment. What can not hang there at all stands by itself.
      return this.later(up, kind, values, made, refused);
    }
    return this.world.adding(up, way, made, refused).send(values);
  }
  private later(up: string, kind: BarKind, values: Record<string, unknown>, made: (address: string) => void, refused: (why: string) => void, tries = 0): undefined {
    setTimeout(() => {
      const way = this.ways(up, kind.key)[0];
      const t = this.world.tree(up);
      if (way) {
        const no = this.world.adding(up, way, made, refused).send(values);
        if (no) refused(no);
      } else if (tries < 80 && (!t || part(t, 'PENDING') || !offered(t).length)) this.later(up, kind, values, made, refused, tries + 1);
      else refused(`a ${kind.label.toLowerCase()} can not be put there`);
    }, 150);
    return undefined;
  }

  /** What changes the words of a thing. */
  words(id: string): Ask | undefined {
    const t = this.world.tree(id);
    const kind = this.kindOf(id);
    if (!t || !kind) return undefined;
    const title = this.bar()?.kinds.find((k) => k.key === kind)?.ask().params[0]?.name;
    const params = offered(t).find((a) => a.kind === 'edit')?.params ?? [];
    const name = (params.find((p) => p.name === title) ?? params.find((p) => p.type === 'string' && !p.options.length))?.name;
    return name ? this.world.ask([`${id}/.${coded(name)}`]) : undefined;
  }
}
