/**
 * Where somebody put a thing by hand, until the place says so too.
 * The levels hold one of these and ask it. The wait lives here.
 */
import { offered, refusalText, type Went } from '../engine/can';
import type { Tree } from '../engine/tree';
import { clip } from '../kinds/names';
import type { Field } from '../map/arrange';
import { branch, type Hand, landing } from '../map/byhand';
import type { Chart } from '../map/map';
import { spotOf as readSpot, SPOTS } from '../map/spots';
import { gliding } from '../map/treeplace';
import { split } from './visit';

/** A map the hand can read: where each thing is, and what it is called. */
type Laid = Chart & { at: Map<string, number>; things: readonly { id: string; name: string }[] };

export class Placing {
  /** What I put somewhere, or let go, until the place says so too. */
  private put = new Map<string, { x?: number; y?: number; had: string; until: number }>();

  constructor(private answerMs: number, private need: {
    /** A space shows its things as a tree. */
    tree(source: string): boolean;
    /** The spots of a source. */
    spots(source: string): Tree | null;
    /** Nobody has been in it. */
    asleep(source: string): boolean;
    /** One map for all of a space. */
    one(): boolean;
    /** The map of a level, when it is shown as one. */
    map(level: string): Laid | undefined;
    field(): Field;
    /** Looked up when it is sent, so a later one is the one that runs. */
    sending<T>(title: string, run: () => T): T;
    send(source: string, address: string, action: string, values: Record<string, unknown>): Tree;
    answerTo(source: string, receipt: Tree): Promise<Went | undefined>;
    trouble(why: string): void;
    changed(): void;
  }) {}

  private how = (source: string): 'round' | 'tree' => (this.need.tree(source) ? 'tree' : 'round');
  private putKey = (source: string, how: string, inside: string, address: string): string => JSON.stringify([source, how, inside, address]);
  /** Those with a spot of their own on a map, by address. `inside`: the thing it is the map of, or nothing for the place. */
  private spotsAt(source: string, inside: string): Map<string, Hand> {
    const how = this.how(source);
    const out = new Map<string, Hand>();
    for (const t of this.need.spots(source)?.[3] ?? []) { if (t[0] !== 'SPOT') continue; const s = readSpot(t); if (s.how === how && s.inside === inside) out.set(s.id, { x: s.x, y: s.y, at: s.at }); }
    for (const [key, p] of this.put) {
      const [src, w, ins, id] = JSON.parse(key) as string[];
      if (src !== source || w !== how || ins !== inside) continue;
      const now = out.get(id!);
      const said = now ? `${now.x} ${now.y}` : '';
      // The place says it too, or somebody put it elsewhere since, or nobody answered.
      if (Date.now() > p.until || (p.x === undefined ? !now : now && Math.hypot(now.x - p.x, now.y - p.y!) < 1e-4) || said !== p.had) this.put.delete(key);
      else if (p.x === undefined) out.delete(id!);
      else out.set(id!, { x: p.x, y: p.y!, at: new Date().toISOString() });
    }
    return out;
  }
  /** The same by their number on a map, in diameters of the level. */
  hands(source: string, inside: string, at: ReadonlyMap<string, number>): Map<number, Hand> {
    const { w, h } = this.need.field();
    return new Map([...this.spotsAt(source, inside)].flatMap(([id, s]): [number, Hand][] => { const i = at.get(id); return i === undefined ? [] : [[i, { x: s.x * w, y: s.y * h, at: s.at }]]; }));
  }
  /** Whether things can be put somewhere here, for everybody. */
  places(level: string): boolean {
    const { source } = split(level);
    const t = this.need.asleep(source) ? null : this.need.spots(source);
    return Boolean(t && offered(t).some((a) => a.name === 'spots')) && this.isWholeOrIn(level);
  }
  private isWholeOrIn = (level: string): boolean => Boolean(this.need.one()) && Boolean(this.need.map(level));
  /** Whether a hand may take this one: not the heap, and not the one everything here hangs on. */
  takesHand(level: string, id: string): boolean {
    const m = this.need.map(level);
    const i = m?.at.get(id);
    return m !== undefined && i !== undefined && i !== m.heap && !(m.tops[0] === i && !m.middle) && split(id).address !== '' && this.places(level);
  }
  /** Whether somebody put it where it is; and how many here have a spot. */
  byHand(level: string, id?: string): number {
    const m = this.need.map(level);
    if (!m?.hand) return 0;
    return id === undefined ? m.hand.reduce((a, b) => a + b, 0) : (m.hand[m.at.get(id) ?? -1] ?? 0);
  }
  /** On all maps where one of these has a spot, for who takes them away: how, inside which thing, and which. */
  spotsOf(source: string, ids: ReadonlySet<string>): { how: string; inside: string; node: string[] }[] {
    const out = new Map<string, { how: string; inside: string; node: string[] }>();
    for (const t of this.need.spots(source)?.[3] ?? []) { if (t[0] !== 'SPOT' || !ids.has(String(t[1]))) continue; const s = readSpot(t); const key = `${s.how} ${s.inside}`; (out.get(key) ?? out.set(key, { how: s.how, inside: s.inside, node: [] }).get(key)!).node.push(s.id); }
    return [...out.values()];
  }
  private spot_(level: string, title: string, nodes: string[], to?: [number, number][]): string | undefined {
    const { source, address: inside } = split(level);
    const how = this.how(source);
    const now = this.spotsAt(source, inside);
    const r = (v: number): number => Math.round(v * 1e5) / 1e5;
    const field = this.need.field();
    const at = to?.map(([x, y]) => [r(x / field.w), r(y / field.h)] as const);
    const answer = this.need.sending(title, () => this.need.send(source, SPOTS, 'spots', { in: how, ...(inside ? { inside } : {}), node: nodes, ...(at ? { x: at.map((p) => p[0]), y: at.map((p) => p[1]) } : {}) }));
    if (answer[0] !== 'RECEIPT') return refusalText(answer);
    nodes.forEach((id, k) => { const had = now.get(id); this.put.set(this.putKey(source, how, inside, id), { ...(at ? { x: at[k]![0], y: at[k]![1] } : {}), had: had ? `${had.x} ${had.y}` : '', until: Date.now() + this.answerMs }); });
    void this.need.answerTo(source, answer).then((went) => {
      if (went?.state === 'done') return;
      for (const id of nodes) this.put.delete(this.putKey(source, how, inside, id));
      this.need.trouble(`It could not be put there: ${went?.text ?? 'no answer'}`);
      this.need.changed();
    });
    this.need.changed();
    return undefined;
  }
  /** Somebody let a thing go so far from where it stood, in diameters of the level: there it stays, for everybody, with all that hangs on it. */
  putThere(level: string, id: string, dx: number, dy: number): string | undefined {
    const m = this.need.map(level);
    const i = m?.at.get(id);
    if (!m || i === undefined) return undefined;
    // Where all of it will be, when something is still on its way.
    const to = gliding(m) ?? m;
    const [a, b] = landing(to, i, dx + m.x[i]! - to.x[i]!, dy + m.y[i]! - to.y[i]!, this.need.field());
    const { source, address } = split(level);
    const has = this.spotsAt(source, address);
    // Those of its own that were put somewhere go along, too.
    const all = branch(m, i).filter((k) => k === i || has.has(split(m.things[k]!.id).address));
    return this.spot_(level, `${clip(m.things[i]!.name, 48)} moved`, all.map((k) => split(m.things[k]!.id).address), all.map((k) => [to.x[k]! + a, to.y[k]! + b]));
  }
  /** One goes back to where the map puts it, or all. */
  letBack(level: string, id?: string): string | undefined {
    const m = this.need.map(level);
    if (!m?.hand) return undefined;
    const all = id === undefined ? m.things.map((_, i) => i).filter((i) => m.hand![i]) : [m.at.get(id) ?? -1].filter((i) => m.hand![i]);
    if (!all.length) return undefined;
    return this.spot_(level, id === undefined ? `${all.length} ${all.length === 1 ? 'thing' : 'things'} tidied up` : `${clip(m.things[all[0]!]!.name, 48)} tidied up`, all.map((i) => split(m.things[i]!.id).address));
  }
}
