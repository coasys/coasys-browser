/**
 * Who is where in a space now, by signals of its link language to everybody who is in it. Each device says where it
 * is when that changes and every few seconds, and where it points while somebody looks at the same level. Whoever
 * comes asks, and the others answer at once. Nothing of it is a record or stays with a node: who stops saying it is
 * gone after `TIMES.gone`, by the clock of the one who looks.
 */
export interface Heard { author: string; links: { source: string; predicate?: string | null; target: string }[] }
export interface Air {
  me: string;
  device: string;
  /** To everybody in the space, my own other devices too. */
  tell(links: { source: string; predicate: string; target: string }[]): Promise<unknown>;
  changed(): void;
  now?(): number;
  /** My profile as it is now, in a few letters: whoever has another one of me reads it again. */
  face?(): string | undefined;
  /** Somebody says theirs. */
  faced?(did: string, face: string): void;
}
/** `path`: the addresses from the space inwards. `on`: the thing there they look at. `hidden`: they are in the call, and where they look is not said. `back`: they look at the other side of the space, its DNA. `call`: the one they are in, and where it is. */
export interface Where { path: string[]; on?: string; back?: boolean; hidden?: boolean; call?: { id: string; at: string; note?: string; /** By which way their sound goes: `relay` of a node, or `mesh`, from person to person. `comes`: by the node, and there is no line to it yet. */ how?: string; /** The number of the choice that is about. */ turn?: number }; }
export interface Point { on: string; x: number; y: number }
export interface Seen extends Where { did: string; device: string; point?: Point }

const WHERE = 'https://coasys.org/sdna/presence#where';
const POINT = 'https://coasys.org/sdna/presence#point';
export const TIMES = { beat: 8000, gone: 25_000, point: 4000 };
const ANSWER = 700;
const DEEP = 12;
/** So many people and devices of a space are kept: what others send has an end. */
const MOST = 200;

const pack = (value: unknown): string => `now:${encodeURIComponent(JSON.stringify(value))}`;
const unpack = (target: string): Record<string, unknown> | undefined => {
  if (!target.startsWith('now:') || target.length > 6000) return undefined;
  try {
    const v = JSON.parse(decodeURIComponent(target.slice(4))) as unknown;
    return v && typeof v === 'object' ? (v as Record<string, unknown>) : undefined;
  } catch {
    return undefined;
  }
};
const text = (v: unknown): v is string => typeof v === 'string' && v.length < 600;

export class Around {
  private seen = new Map<string, Seen & { at: number; n: number; pointAt: number; pointN: number }>();
  /** Who went out of which call, and when: slower signs may still say that they are in it. */
  private out = new Map<string, number>();
  private mine?: Where;
  private count = Date.now();
  private beating?: ReturnType<typeof setInterval>;
  private sweeping?: ReturnType<typeof setInterval>;
  private asked = false;
  /** Those who are here answer at once. Before that nothing is known of them. */
  knows = false;
  constructor(private air: Air) {}
  private now = (): number => (this.air.now ?? Date.now)();

  /** I am there now. Without a place I only look: nobody is told of me. */
  be(where?: Where): Promise<unknown> {
    if (where && JSON.stringify(where) === JSON.stringify(this.mine)) return Promise.resolve();
    const was = this.mine;
    this.mine = where;
    clearInterval(this.beating);
    this.beating = where && setInterval(() => void this.say(), TIMES.beat);
    return where || was ? this.say(!was) : this.ask();
  }
  private say(ask = false): Promise<unknown> {
    const { mine } = this;
    if (ask) this.asked = true;
    const face = this.air.face?.();
    return this.send(WHERE, mine ? { p: mine.path.slice(0, DEEP), ...(face ? { f: face } : {}), ...(mine.on ? { l: mine.on } : {}), ...(mine.back ? { b: true } : {}), ...(mine.hidden ? { h: true } : {}), ...(mine.call ? { c: [mine.call.id, mine.call.at, mine.call.note ?? '', mine.call.how ?? '', mine.call.turn ?? 0] } : {}), ...(ask ? { ask: true } : {}) } : { bye: true });
  }
  /** My profile is another: said now, and not only with the next beat. */
  faceNow(): void {
    if (this.mine) void this.say();
  }
  /** Who is here is to say so. */
  ask(): Promise<unknown> {
    if (this.asked) return Promise.resolve();
    this.asked = true;
    return this.send(WHERE, { ask: true }).then(() => { setTimeout(() => { this.knows = true; this.air.changed(); }, ANSWER); });
  }
  point(at?: Point): Promise<unknown> {
    return this.send(POINT, at ? { on: at.on, x: Math.round(at.x * 1000) / 1000, y: Math.round(at.y * 1000) / 1000 } : {});
  }
  private send = (predicate: string, value: object): Promise<unknown> => this.air.tell([{ source: this.air.device, predicate, target: pack({ n: ++this.count, ...value }) }]).catch(() => {});

  hear({ author, links }: Heard): void {
    for (const { source, predicate, target } of links) {
      if ((predicate !== WHERE && predicate !== POINT) || source === this.air.device || !text(source)) continue;
      const said = unpack(target);
      if (!said || typeof said.n !== 'number') continue;
      const key = `${author} ${source}`;
      const had = this.seen.get(key);
      const now = this.now();
      if (predicate === POINT) {
        if (!had || said.n <= had.pointN) continue;
        had.pointN = said.n;
        had.pointAt = now;
        had.point = text(said.on) && Number.isFinite(said.x) && Number.isFinite(said.y) ? { on: said.on, x: said.x as number, y: said.y as number } : undefined;
        this.air.changed();
        continue;
      }
      if (had && said.n <= had.n) continue;
      if (said.ask && this.mine) void this.say();
      if (said.bye) {
        if (had?.call) this.out.set(`${author} ${had.call.id}`, now);
        if (this.seen.delete(key)) this.air.changed();
        continue;
      }
      if (!Array.isArray(said.p) || !said.p.every(text)) continue;
      if (!had && this.seen.size >= MOST) continue;
      if (text(said.f) && said.f.length < 40) this.air.faced?.(author, said.f);
      const [id, at, note, how, turn] = Array.isArray(said.c) ? said.c : [];
      const next = { did: author, device: source, path: said.p.slice(0, DEEP) as string[], ...(text(said.l) && said.l ? { on: said.l } : {}), ...(said.b === true ? { back: true } : {}), ...(said.h === true ? { hidden: true } : {}), ...(text(id) && text(at) ? { call: { id, at, ...(text(note) && note ? { note } : {}), ...(how === 'relay' || how === 'mesh' || how === 'comes' ? { how } : {}), ...(Number.isSafeInteger(turn) && (turn as number) > 0 && (turn as number) < 1e6 ? { turn: turn as number } : {}) } } : {}), at: now, n: said.n, point: had?.point, pointAt: had?.pointAt ?? 0, pointN: had?.pointN ?? 0 };
      const there = had && JSON.stringify([had.path, had.call]) === JSON.stringify([next.path, next.call]);
      const same = there && had.on === next.on && had.back === next.back && had.hidden === next.hidden;
      // Who went elsewhere points at nothing here.
      if (!there) next.point = undefined;
      if (had?.call && had.call.id !== next.call?.id) this.out.set(`${author} ${had.call.id}`, now);
      if (next.call) this.out.delete(`${author} ${next.call.id}`);
      if (this.out.size > MOST) this.out.delete(this.out.keys().next().value!);
      this.seen.set(key, next);
      this.sweeping ??= setInterval(this.sweep, 1000);
      if (!same) this.air.changed();
    }
  }
  private sweep = (): void => {
    const now = this.now();
    let gone = false;
    for (const [key, s] of this.seen) {
      if (now - s.at >= TIMES.gone) { if (s.call) this.out.set(`${s.did} ${s.call.id}`, now); gone = this.seen.delete(key); }
      else if (s.point && now - s.pointAt >= TIMES.point) (s.point = undefined), (gone = true);
    }
    if (!this.seen.size) clearInterval(this.sweeping), (this.sweeping = undefined);
    if (gone) this.air.changed();
  };
  /** For the test: time went by. */
  look = (): void => this.sweep();

  /** Whether somebody was in a call and went out of it. Without a person: anybody. */
  left = (id: string, did?: string): boolean => (did ? this.out.has(`${did} ${id}`) : [...this.out.keys()].some((k) => k.endsWith(` ${id}`)));

  /** Everybody else, and my other devices. */
  list = (): Seen[] => [...this.seen.values()].map(({ did, device, path, on, back, hidden, call, point }) => ({ did, device, path, ...(on ? { on } : {}), ...(back ? { back } : {}), ...(hidden ? { hidden } : {}), ...(call ? { call } : {}), ...(point ? { point } : {}) }));
  get where(): Where | undefined {
    return this.mine;
  }
  /** The line was broken: what the others said meanwhile was missed. */
  again(): void {
    this.asked = false;
    void (this.mine ? this.say(true) : this.ask());
  }
  stop(): void {
    if (this.mine) void this.be(undefined);
    clearInterval(this.sweeping);
    this.sweeping = undefined;
    this.seen.clear();
  }
}
