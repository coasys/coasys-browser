/**
 * What is new. The space holds one of these and asks it.
 * The statements since a time, what others said last, and the links a new line is known by, live here.
 */
import { type Tie, SELF } from '../kinds/shapes';
import type { Tree } from '../engine/tree';
import { COUNTED } from '../panels/unread';
import { SPOT_FIELD } from './kinds';
import type { LinkSeen, Row } from './reader';
import { SINCE } from '../panels/since';
import { type Stated, sinceTree } from './since';
import { ANSWERED, CHANNEL, COLLECTION, HOME, LINE, MESSAGE, TYPED } from './we';

/** So many of the last lines of each kind are looked at for what is new. */
const LATELY = 60;
/** Away longer than this, all is read again: only that shows what was taken away meanwhile. */
export const LONG_AWAY = 5 * 60_000;
/** Each statement has its author's time, by their clock, and it may come late. So a short gap is read from this long before it. */
export const SLACK = 5 * 60_000;
export const beforeGap = (away: number): string => new Date(Date.now() - away - SLACK).toISOString();

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const pending = n('PENDING');
const keyOf = (l: LinkSeen): string => `${l.author} ${l.at} ${l.source} ${l.predicate} ${l.target}`;

export class Lately {
  /** The statements made from `from` on: asked for once, and from then on kept as they come. */
  private lately?: { from: string; links: Map<string, LinkSeen>; ready: boolean; spots: Map<string, string>; /** How often the statements changed, and what was made of them last. */ turn: number; made?: [string, Tree] };
  /** What a link of a new line is known by. */
  private talkFlags = new Set<string>();
  /** By place, the space's own address being empty: when somebody else wrote there last. Nothing until it was looked for. */
  private news?: Map<string, { at: string; by: string; all: string[] }>;
  private newsTimer: ReturnType<typeof setTimeout> | 0 = 0;

  constructor(private need: {
    /** The shapes of the space are known. */
    known(): boolean;
    shared(): string | undefined;
    uuid(): string;
    me(): string;
    ask(key: string, work: () => Promise<void>, retry?: () => void): void;
    linksSince(from: string): Promise<LinkSeen[]>;
    /** The space has the spot kind. */
    hasSpot(): boolean;
    spots(): Promise<{ row: string; id: string }[]>;
    logged(address: string): void;
    /** The page is told, and whoever shows the space. */
    changed(): void;
    shapesRead(): number;
    /** How many runs are held. */
    runs(): number;
    hasProblem(address: string): boolean;
    problem(address: string): Tree | undefined;
    /** Shapes, form, messages and runs, as the statements are read. */
    view(): Omit<Stated, 'spots'>;
    query(uuid: string, cls: string, query: object): Promise<{ rows: Row[] }>;
    links(uuid: string, query: { source?: string; predicate?: string }): Promise<LinkSeen[]>;
    /** Where the space talks, when that is known, or once it has been found. */
    home(): Promise<string>;
    /** Whether the two kinds a chat is made of are here. */
    holdsTalk(): boolean;
    talks(): Tie[];
    /** The thing was found in a call, or the place is a call. */
    hung(id: string, of: string): boolean;
    classes(uuid: string, ids: string[]): Promise<Record<string, string[]>>;
  }) {}

  since(from: string): Tree {
    const address = SINCE + from;
    if (this.need.known() && this.lately?.from !== from) {
      const held = { from, links: new Map<string, LinkSeen>(), ready: false as boolean, spots: new Map<string, string>(), turn: 0 };
      this.lately = held;
      const read = (): void => this.need.ask(address, async () => {
        const list = await this.need.linksSince(from);
        // What came as news while this was asked for is kept too.
        for (const l of list) held.links.set(keyOf(l), l);
        if (this.need.hasSpot()) for (const s of await this.need.spots()) held.spots.set(s.row, s.id);
        held.ready = true;
        held.turn++;
        this.need.logged(address);
      }, read);
      read();
    }
    // Thousands of statements are not gone through again for each who asks: only when one of them, or what they are read by, is another.
    const of = this.lately?.from === from ? this.lately : undefined;
    const key = `${of?.turn} ${this.need.shapesRead()} ${this.need.runs()} ${this.need.hasProblem(address)}`;
    if (of?.ready && of.made?.[0] === key) return of.made[1];
    const tree = n('GROUP', null, n('NAME', SINCE));
    const problem = this.need.problem(address);
    if (problem) tree[3].push(problem);
    else if (!this.lately?.ready || this.lately.from !== from) tree[3].push(pending);
    if (this.lately?.ready && this.lately.from === from) {
      const view = this.need.view();
      tree[3].push(...sinceTree(this.lately.links.values(), { ...view, spots: this.lately.spots }));
      this.lately.made = [key, tree];
    }
    return tree;
  }
  /** One that came, or went, while the statements of a time are held. */
  heard(l: LinkSeen): void {
    const held = this.lately;
    if (!held || !l.author || !l.at) return;
    if (l.gone) held.links.delete(keyOf(l));
    else if (l.at >= held.from) held.links.set(keyOf(l), l);
    else return;
    held.turn++;
    // A thing that somebody put somewhere for the first time: its spot says which thing it is of.
    if (!l.gone && l.predicate === `${SPOT_FIELD}thing`) held.spots.set(l.source, l.target);
  }
  /**
   * `away`: so long nothing was heard of the node, when that is why all is looked at again. What was held stays on the page while
   * it is caught up. The address of what is still held, when nothing was missed.
   */
  missed(away?: number): string | undefined {
    const held = this.lately;
    if (held && away !== undefined) return void this.catchUp(held, away);
    return held ? SINCE + held.from : undefined;
  }
  /** After a short gap what was made since is read. After a long one all of it, and what is not there any more goes. */
  private catchUp(held: NonNullable<Lately['lately']>, away: number): void {
    const full = away > LONG_AWAY;
    const before = full ? [...held.links.keys()] : [];
    const from = full ? held.from : [held.from, beforeGap(away)].sort()[1]!;
    void this.need.linksSince(from).then((list) => {
      if (this.lately !== held) return;
      if (full) {
        const there = new Set(list.map(keyOf));
        for (const key of before) if (!there.has(key)) held.links.delete(key);
      }
      for (const l of list) this.heard(l);
      held.turn++;
      this.need.logged(SINCE + held.from);
    }, () => {
      // What could not be caught up is not kept: whoever asks next reads all of it.
      if (this.lately !== held) return;
      this.lately = undefined;
      this.need.logged(SINCE + held.from);
    });
  }
  /** Something since a time is held. */
  holding(): boolean {
    return this.lately !== undefined;
  }
  drop(): void {
    this.lately = undefined;
  }
  /** What others said last, once it has been looked for. */
  current(): Map<string, { at: string; by: string; all: string[] }> | undefined {
    return this.news;
  }
  /** The predicates a new line is known by. */
  flags(paths: Iterable<string>): void {
    this.talkFlags = new Set(paths);
  }
  hears(predicate: string): boolean {
    return this.talkFlags.has(predicate);
  }
  stop(): void {
    clearTimeout(this.newsTimer);
  }
  /** Lines come many at once: they are looked for together. */
  ask(): void {
    if (this.need.shared()) this.newsTimer ||= setTimeout(() => ((this.newsTimer = 0), this.need.ask('what was said last', () => this.readNews())), 400);
  }
  private async readNews(): Promise<void> {
    const uuid = this.need.uuid();
    const last = async (cls: string, where?: object): Promise<Row[]> => (await this.need.query(uuid, cls, { ...(where ? { where } : {}), order: [['timestamp', 'DESC']], limit: LATELY })).rows.filter((r) => r.author && r.author !== this.need.me());
    const id = (v: unknown): string => (typeof v === 'string' ? v : Array.isArray(v) ? id(v[0]) : '');
    const out: [string, Row][] = [];
    // A space nobody is in is not read whole: of We's kinds one can ask alone whether they are here.
    const we = this.need.known() ? this.need.holdsTalk() : (await Promise.all([LINE, COLLECTION].map((source) => this.need.links(uuid, { source, predicate: 'ad4m://shape' })))).every((l) => l.length);
    // It rests, and only who is in it knows its own kinds: what was known stays.
    if (!we && !this.need.known()) return;
    if (we) {
      const home = await this.need.home();
      const [lines, answers] = await Promise.all([last(LINE, TYPED), last(COLLECTION, ANSWERED)]);
      const homes = [home, HOME];
      // An answer is a part of nothing: it is where the line is that was answered first.
      const first = (r: Row): string => id(r.inThread) || id(r.respondsTo);
      const tops = [...new Set(lines.filter((r) => !id(r.partOf)).map(first).filter(Boolean))];
      const under = new Map(tops.length ? (await this.need.query(uuid, LINE, { where: { id: tops }, properties: ['partOf'] })).rows.map((r) => [r.id, id(r.partOf)]) : []);
      const of = (r: Row): string => id(r.partOf) || (under.get(first(r)) ?? '');
      const others = [...new Set(lines.map(of).filter((p) => p && !homes.includes(p)))];
      // Of what else holds typed texts only a channel is a place to talk in: a call is read as a whole, and a comment is counted as one.
      const channels = new Set(others.length ? (await this.need.query(uuid, COLLECTION, { where: { id: others }, properties: ['kind'] })).rows.filter((r) => r.kind === CHANNEL).map((r) => r.id) : []);
      for (const r of lines) if (homes.includes(of(r))) out.push(['', r]); else if (channels.has(of(r))) out.push([of(r), r]);
      for (const r of answers) if (first(r)) out.push([first(r), r]);
    }
    for (const tie of this.need.talks()) for (const r of await last(tie.shape.cls)) {
      const of = id(r[tie.field.name!]);
      if (of && !this.need.hung(r.id, of)) out.push([of === SELF ? '' : of, r]);
    }
    const now = new Map<string, { at: string; by: string; /** When each of the last ones was said, the newest first. */ all: string[] }>();
    for (const [place, r] of out.filter(([, r]) => r.createdAt).sort((a, b) => (String(a[1].createdAt) < String(b[1].createdAt) ? 1 : -1))) {
      const at = String(r.createdAt);
      const had = now.get(place);
      if (!had) now.set(place, { at, by: String(r.author), all: [at] });
      else if (had.all.length <= COUNTED) had.all.push(at);
    }
    // What was said at a thing that was deleted stays where it is: it is new to nobody.
    const things = [...now.keys()].filter(Boolean);
    const there = things.length && this.need.known() ? await this.need.classes(uuid, things) : undefined;
    for (const id of things) if (there && !there[id]?.length) now.delete(id);
    if (this.news && JSON.stringify([...now]) === JSON.stringify([...this.news])) return;
    this.news = now;
    this.need.changed();
  }
}
