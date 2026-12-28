/**
 * The kinds that can be made at a place, and what hangs on what: said by the CAN and the description of the place. A kind is known
 * here by what the place calls it, and what the browser makes itself (calls, messages, connections) by the interface it says it has.
 */
import { builtIn } from './builtin';
import { offered, type Offered } from './can';
import type { Ask } from './hands';
import { coded, type Kind, type Levels, split } from './levels';
import { hangsOn } from './things';
import { part, textOf } from './tree';

export interface BarKind extends Kind { /** The field a picture goes into, where the kind has one. */ picture?: string }

const upper = (s: string): string => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export class Hang {
  /** The order of the kinds of a place, as it was when one came in: keys go by it, and it does not change under the hands. */
  private order = new Map<string, string[]>();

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
    return !i || !(i.connects || (i.at && builtIn(i.at)) || i.is?.some((x) => this.made().includes(x.what)));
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
    return { kinds: this.sorted(make).map((k) => ({ ...k, label: upper(k.label), picture: this.picture(k.key) })), say: make.length ? '' : offer.say || 'Nothing new can be made here', note: here?.note || offer.note };
  }
  private sorted(make: Kind[]): Kind[] {
    const space = this.world.tree(`${this.source}|`);
    const counts = new Map<string, number>();
    let known = true;
    for (const g of space?.[3] ?? []) {
      if (g[0] !== 'GROUP') continue;
      const n = part(g, 'COUNT')?.[1];
      if (typeof n === 'number') counts.set(textOf(g, 'NAME') ?? '', n);
      else known = false;
    }
    const key = `${this.source}|${make.map((k) => k.key).sort().join()}`;
    let order = this.order.get(key);
    if (!order) {
      order = make.map((k, i) => [k.key, i] as const).sort((a, b) => (counts.get(b[0]) ?? 0) - (counts.get(a[0]) ?? 0) || a[1] - b[1]).map(([k]) => k);
      if (known && !part(space ?? ['GROUP', null, false, []], 'PENDING')) this.order.set(key, order);
    }
    return [...make].sort((a, b) => order!.indexOf(a.key) - order!.indexOf(b.key));
  }
  private picture(name: string): string | undefined {
    const g = this.world.tree(`${this.source}|${coded(name)}`);
    return g ? offered(g).find((a) => a.kind === 'create')?.params.find((p) => p.type === 'picture')?.name : undefined;
  }

  /** What is followed: by these the map puts one thing below another. */
  private followed(): Set<string> {
    const names = this.world.about(this.source, '')?.inside.map((i) => i.name) ?? [];
    return new Set(names.flatMap((n) => { const k = this.kind(n); return k?.arrange.follow?.length ? hangsOn(k, [], () => undefined).map((r) => `${r.kind}.${r.field}`) : []; }));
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
  /** One way for each kind: two ties of one kind into a thing would be two buttons with the same words. */
  onePerKind(id: string, adds: Offered[]): Offered[] {
    return adds.flatMap((a, i) => (adds.findIndex((b) => b.of === a.of) === i ? [(a.of && this.ways(id, a.of)[0]) || a] : []));
  }
  /** Whether a thing of a kind can hang on this thing. */
  takes(id: string, kind: string): boolean {
    return this.ways(id, kind).length > 0;
  }

  /**
   * Which kind comes below a thing of `up`: the one used last for that, then the same kind, then the first in the bar that can. `id`
   * is the thing, where it is there already: then it says itself what it takes. Of one that is on its way the kinds say it.
   */
  below(up: string, id?: string): BarKind | undefined {
    const kinds = this.bar()?.kinds ?? [];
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
