/**
 * What is new at a level: what came while I was away, and who moved something.
 * The levels hold one of these and ask it. The sets live here.
 */

/** So many new things at once are told in one line. */
const MANY = 5;
/** So long it is said who moved something. */
const SAID = 7000;

export class News {
  private fresh = new Set<string>();
  private away = new Map<string, Set<string>>();
  private moved = new Map<string, { who: string; until: number }>();

  constructor(private need: {
    /** The page is told. */
    told(): void;
  }) {}

  /** What came while I was away, when it is too much to be marked one by one. */
  count(id: string): number {
    return this.away.get(id)?.size ?? 0;
  }
  show(id: string, show: boolean): void {
    if (show) for (const i of this.away.get(id) ?? []) this.fresh.add(i);
    this.away.delete(id);
    this.need.told();
  }
  /** I have looked at it. */
  touch(id: string): void {
    if (this.fresh.delete(id)) this.need.told();
  }
  /** The level was left: what was too many to show goes with it. */
  drop(id: string): void {
    this.away.delete(id);
  }
  isFresh(id: string): boolean {
    return this.fresh.has(id);
  }
  /** Who moved it, while that is still said. */
  mover(id: string): string | undefined {
    const moved = this.moved.get(id);
    return moved && moved.until > Date.now() ? moved.who : undefined;
  }
  /** New things at this level: many of them wait as a number, and the rest are marked. */
  note(id: string, ids: string[]): void {
    if (ids.length >= MANY) this.away.set(id, new Set([...(this.away.get(id) ?? []), ...ids]));
    else for (const i of ids) this.fresh.add(i);
  }
  /** Somebody else moved it. It is said for a while, and then the page is told again. */
  movedBy(id: string, who: string): void {
    this.moved.set(id, { who, until: Date.now() + SAID });
    setTimeout(() => this.need.told(), SAID + 50);
  }
}
