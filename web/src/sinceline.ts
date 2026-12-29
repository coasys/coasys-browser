/**
 * The line that says what is new in a place since one was last in it (`since.ts`): each number goes through its things one by one, the
 * map flying there. They shine until each was looked at, or the line is put away. When one was there is kept on this device.
 */
import { BANDS } from './map';
import { coded, type Levels, split } from './levels';
import { el } from './panel';
import type { Sift } from './things';
import { AWAY, arrive, joined, type Kept, keptOf, type Part, readingOf, SETTLE, SINCE, sinceWhen, SKEW, type Reading, tally, type Thing } from './since';
import { HEAD, part, textOf, type Tree } from './tree';

export interface SinceHost {
  world: Levels;
  /** The space one is in, when it is one a node holds, and the level. Nothing elsewhere. */
  at(): { source: string; level: string } | undefined;
  open(source: string, address: string, ask?: Tree): Tree | null;
  me(source: string): string | undefined;
  /** To a thing of the map of a space, which is chosen then. */
  go(source: string, id: string): void;
  talk(source: string): void;
  /** The line came, went or has another height. */
  changed(): void;
}
/** What is new is asked for when the map is there: it can be more than all the rest. Where none comes, after so long. */
const FIRST = 5000;
/** How often it is written down that one is still there. */
const BEAT = 20_000;
const KEY = 'since';

interface Visit {
  source: string;
  key: string;
  base?: Kept;
  from: string;
  arrived: number;
  /** What had been seen when one came, and what was read since. */
  marks: Record<string, string>;
  /** It was all read once: only then it may be written down that one saw it. */
  read: boolean;
  parts: Part[];
  looked: Set<string>;
  put: boolean;
  /** Of each number the one that was gone to last. */
  turn: Map<string, number>;
  /** When one was last in it. */
  seen: number;
  /** What the numbers were counted from last. */
  was?: { tree: Tree; reading: Reading; map?: object; settled?: boolean };
}

export class SinceLine {
  readonly el = el('div', 'since');
  private visits = new Map<string, Visit>();
  private here?: Visit;
  private drawn = '';
  private ticked = Date.now();

  constructor(private host: SinceHost, private store: Pick<Storage, 'getItem' | 'setItem'> = localStorage) {
    this.el.hidden = true;
    this.el.setAttribute('role', 'status');
    addEventListener('pagehide', () => this.write());
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.write(true); else this.look(); });
    setInterval(() => { this.write(); this.look(); }, BEAT);
  }

  /** It is written down that one was there just now. */
  private write(hiding = false): void {
    const v = this.here;
    if (!v?.read || (!hiding && document.hidden)) return;
    // After the machine slept the time before the sleep is the one that counts.
    if (Date.now() - v.seen >= AWAY) return;
    v.seen = Date.now();
    this.store.setItem(v.key, JSON.stringify({ at: new Date(v.seen).toISOString(), by: v.marks }));
  }

  private visit(source: string, level: string): Visit | undefined {
    const space = this.host.open(source, '', HEAD);
    const [address, me] = [space && textOf(space, 'ADDRESS'), this.host.me(source)];
    if (!address || !me || level === this.host.world.root) return undefined;
    const key = `${KEY} ${me} ${address}`;
    const now = Date.now();
    let v = this.visits.get(source);
    if (v && v.key === key && now - v.seen < AWAY) return v;
    const kept = keptOf(this.store.getItem(key));
    const { base, from } = arrive(kept, now);
    v = { source, key, base, from, arrived: now, marks: kept?.by ?? {}, read: false, parts: [], looked: new Set(), put: false, turn: new Map(), seen: now };
    this.visits.set(source, v);
    return v;
  }

  /** What is there may be another now, or one is somewhere else. */
  look(): void {
    if (document.hidden) return;
    const at = this.host.at();
    // Who leaves a place saw it until now. A gap in the beat is no time in it.
    const gap = Date.now() - this.ticked >= AWAY;
    this.ticked = Date.now();
    if (this.here && (!at || at.source !== this.here.source) && !gap) this.write();
    const v = at && this.visit(at.source, at.level);
    this.here = v;
    if (v) {
      this.read(v);
      if (Date.now() - v.seen < AWAY) v.seen = Date.now();
    }
    this.draw();
  }

  private read(v: Visit): void {
    if (!v.was && Date.now() - v.arrived < FIRST && !this.host.world.allOf(v.source)) return void setTimeout(() => this.look(), FIRST);
    const tree = this.host.open(v.source, SINCE + v.from);
    if (tree?.[0] !== 'GROUP' || part(tree, 'PENDING') || part(tree, 'REFUSAL')) return;
    if (v.was?.tree !== tree) {
      v.was = { tree, reading: readingOf(tree) };
      v.marks = joined(v.marks, v.was.reading.marks);
      if (!v.read) (v.read = true), this.write();
    }
    if (!v.base || v.put) return;
    const me = this.host.me(v.source)!;
    // Nor are thousands of things gone through again with every look: only when the map or what was said is another.
    const map = this.host.world.allOf(v.source);
    const settled = Date.now() >= v.arrived + SETTLE;
    if (!map || (v.was.map === map && v.was.settled === settled)) return;
    const things = this.things(v.source, map);
    // One of them is still on its way: it is counted when it is here.
    if (things.whole) Object.assign(v.was, { map, settled });
    const reading = v.was.reading;
    const late = (t: string): boolean => Date.now() < v.arrived + SETTLE || Date.parse(t) < v.arrived - SKEW;
    v.parts = tally(reading, v.base, me, things.list, things.follows, late);
  }

  /** The things of the map of a space, with what of each can be new. */
  private things(source: string, m: NonNullable<ReturnType<Levels['allOf']>>): { list: Thing[]; follows: Set<string>; whole: boolean } {
    let whole = true;
    const list = m.things.flatMap((x): Thing[] => {
      const { address } = split(x.id);
      const t = address ? this.host.open(source, address) : null;
      if (t?.[0] !== 'RECORD' || part(t, 'PENDING')) { if (address && address !== 'heap:') whole = false; return []; }
      const mark = x.mark >= BANDS.length ? m.marks[x.mark] : undefined;
      return [{ address, by: textOf(t, 'BY'), at: textOf(t, 'AT'), ...(mark?.value ? { word: { value: mark.value, label: mark.word } } : {}), ...this.host.world.saidBy(source, t), ...(x.state ? { state: x.state } : {}) }];
    });
    return { list, follows: new Set((m.rels ?? []).filter((r) => r.down).map((r) => r.field)), whole };
  }

  private get shown(): Visit | undefined {
    const v = this.here;
    return v && !v.put && v.parts.length ? v : undefined;
  }
  /** What shines on a map: what is new or changed there and was not looked at. */
  shines(): ReadonlySet<string> | undefined {
    const v = this.shown;
    if (!v) return undefined;
    return new Set(v.parts.flatMap((p) => p.things).filter((a) => !v.looked.has(a)).map((a) => `${v.source}|${coded(a)}`));
  }
  /** Somebody looks at this one. */
  saw(id: string | undefined): void {
    const v = this.shown;
    if (!v || !id) return;
    const { source, address } = split(id);
    if (source === v.source && address) v.looked.add(address);
  }
  /** For the filter of a list: what is new in the space of this level. */
  filter(level: string): { label: string; value: NonNullable<Sift['since']> } | undefined {
    const v = this.shown;
    if (!v || split(level).source !== v.source) return undefined;
    const ids = v.parts.flatMap((p) => p.things);
    return ids.length ? { label: `New s${sinceWhen(v.base!.at, Date.now()).slice(1)}`, value: { key: `${v.key} ${ids.join(' ')}`, ids: new Set(ids) } } : undefined;
  }
  /** How much room it takes above the things of a level. */
  get high(): number {
    // In a narrow window it stands a row or two lower, and those rows are room too.
    const below = document.documentElement.hasAttribute('data-list') || document.documentElement.hasAttribute('data-strip') || Boolean(document.querySelector(".call[data-size='middle']:not([hidden])"));
    return this.el.hidden ? 0 : this.el.offsetHeight + (innerWidth <= 700 ? 102 : innerWidth <= 1100 || below ? 58 : 16);
  }

  private draw(): void {
    const v = this.shown;
    const when = v ? sinceWhen(v.base!.at, Date.now()) : '';
    const now = v ? JSON.stringify([v.key, when, v.parts.map((p) => p.text)]) : '';
    const had = this.high;
    const changed = now !== this.drawn;
    if (changed) {
      this.drawn = now;
      this.el.hidden = !v;
      if (v) {
        const button = (cls: string, text: string, run: () => void): HTMLButtonElement => {
          const b = el('button', cls, text);
          b.type = 'button';
          b.onclick = run;
          return b;
        };
        const numbers = v.parts.map((p) => button('num', p.text, () => this.press(v, p.key)));
        const x = button('x', '×', () => { v.put = true; this.draw(); });
        x.setAttribute('aria-label', 'Put this line away');
        this.el.replaceChildren(el('b', '', `${when}:`), ...numbers, x);
      }
    }
    const root = document.documentElement;
    root.toggleAttribute('data-since', !this.el.hidden);
    root.style.setProperty('--since-h', `${this.el.hidden ? 0 : this.el.offsetHeight}px`);
    // Also when only the numbers are others: the map shines where they say.
    if (this.high !== had || changed) this.host.changed();
  }
  /** The next of those of a number. */
  private press(v: Visit, key: string): void {
    const p = v.parts.find((x) => x.key === key);
    if (!p) return;
    if (p.talk) return this.host.talk(v.source);
    const no = ((v.turn.get(key) ?? -1) + 1) % p.things.length;
    v.turn.set(key, no);
    const address = p.things[no]!;
    v.looked.add(address);
    this.host.go(v.source, `${v.source}|${coded(address)}`);
  }
}
