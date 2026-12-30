/**
 * The look and the name. The space holds one of these and asks it.
 * The dress, the look, what the place is called, and their timers live here.
 */
import type { Tree } from '../engine/tree';
import { type Dress, DRESSED, dressOf } from './dress';
import { type Handle, type LinkSeen, NAMELESS, type Reader, SCHEME, SPACE } from './reader';

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

export class Look {
  private called?: string;
  /** The space's own record, once its name was read from it. */
  private record?: string;
  private unwatchName?: () => void;
  private nameTimer: ReturnType<typeof setTimeout> | 0 = 0;
  /** `null`: its record does not say. */
  private looks?: string | null;
  /** It was only mine while this page was open. */
  private begun = false;
  private unwatchLook?: () => void;
  private lookTimer: ReturnType<typeof setTimeout> | 0 = 0;
  /** What is read of it: the statements, and the pictures behind their addresses. */
  private dress?: Dress & { picture?: string; stale?: boolean; said: Dress };
  private dressAgain?: ReturnType<typeof setTimeout>;

  constructor(private need: {
    handle(): Handle;
    reader: Reader;
    /** How long a change waits before the name or the look is asked again. */
    together: number;
    ask(key: string, work: () => Promise<void>, retry?: () => void): void;
    /** The page is told that the space itself changed. */
    logged(): void;
    renamed(): void;
    tell(): void;
    passed(author: string): void;
  }) {}

  /** What its record called it, once that came. Reading this does not start a watch. */
  readCalled(): string | undefined {
    return this.called;
  }
  remember(name: string): void {
    this.called = name;
  }
  /** A gap while the watches are on: ask again for what they follow. */
  onGap(): void {
    if (this.unwatchName) this.askName();
    if (this.unwatchLook) this.askLook();
  }
  stop(): void {
    this.unwatchName?.();
    clearTimeout(this.nameTimer);
    this.unwatchLook?.();
    clearTimeout(this.lookTimer);
  }

  /** The node of who joins calls a space by its address. Nobody reads that: it has the name its own record gives it, once that came. */
  get name(): string {
    const handle = this.need.handle();
    if (!handle.name.startsWith(SCHEME)) return handle.name;
    if (!this.unwatchName) {
      // Its name is read from its own record. Until that is known, a record that says it is a space may be it.
      const names = (l: LinkSeen) => (l.predicate === SPACE.name || l.predicate === SPACE.url ? !this.record || l.source === this.record : !this.record && l.predicate === SPACE.type && l.target === SPACE.is);
      this.unwatchName = this.need.reader.watch(handle.uuid, (l) => { if (names(l)) this.nameTimer ||= setTimeout(() => ((this.nameTimer = 0), this.askName()), this.need.together); });
      this.askName();
    }
    return this.called ?? NAMELESS;
  }
  private askName(): void {
    this.need.ask('name', async () => {
      const handle = this.need.handle();
      const { name: now, record } = (await this.need.reader.spaceName(handle.uuid, handle.sharedUrl ?? handle.name)) ?? {};
      this.record = record;
      if (!now || now === this.called) return;
      this.called = now;
      this.need.logged();
      this.need.renamed();
    }, () => this.askName());
  }

  /**
   * What its colour, its ground and its orb are worked out from: the same at everybody, as people say "the violet one". A uuid is
   * another one at each node. So it is the uuid at who made it, which stands in the space's own record; that one keeps what they saw
   * when they share it. A shared space without that record goes by its address.
   */
  get look(): string {
    const { uuid, sharedUrl, name } = this.need.handle();
    if (!sharedUrl) return (this.begun = true), uuid;
    if (!this.unwatchLook) {
      this.unwatchLook = this.need.reader.watch(uuid, (l) => { if (l.author) this.need.passed(l.author); if (!this.looks && (l.predicate === SPACE.uuid || l.predicate === SPACE.url || (l.predicate === SPACE.type && l.target === SPACE.is))) this.lookTimer ||= setTimeout(() => ((this.lookTimer = 0), this.askLook()), this.need.together); });
      this.askLook();
    }
    return this.looks ?? (this.begun || (this.looks === undefined && !name.startsWith(SCHEME)) ? uuid : sharedUrl);
  }
  private askLook(): void {
    this.need.ask('look', async () => {
      const before = this.look;
      const handle = this.need.handle();
      this.looks = (await this.need.reader.spaceLook(handle.uuid, handle.sharedUrl!)) ?? null;
      if (this.look === before) return;
      this.need.logged();
      this.need.renamed();
    }, () => this.askLook());
  }

  /** How it looks, on the tree of the space. Asked when it has not been read, or the reading is old. */
  paint(tree: Tree, about?: { hue?: number; picture?: string; cover?: string }): void {
    // How it looks is read from the statements themselves, also where We's shape is not here: once read, that is what counts.
    if (!this.dress || this.dress.stale) this.askDress();
    const look = this.dress ?? { hue: about?.hue, picture: about?.picture, cover: about?.cover };
    if (look.hue !== undefined) tree[3].push(n('COLOUR', look.hue));
    if (look.picture) tree[3].push(n('PICTURE', look.picture));
    if (look.cover) tree[3].push(n('COVER', look.cover));
    if (this.dress?.icon) tree[3].push(n('SIGN', this.dress.icon));
    if (this.dress?.ground) tree[3].push(n('GROUND', this.dress.ground));
  }
  askDress(): void {
    this.need.ask('dress', async () => {
      if (this.dress) this.dress.stale = false;
      const handle = this.need.handle();
      const said = await dressOf((q) => this.need.reader.links(handle.uuid, q), handle.sharedUrl);
      const had = this.dress;
      const [picture, cover] = await Promise.all([said.image, said.cover].map((at) => (at ? this.need.reader.picture(at) : undefined)));
      this.dress = { ...said, picture, cover, said };
      // A file that is not there yet is looked for again.
      clearTimeout(this.dressAgain);
      if ((said.image && !picture) || (said.cover && !cover)) this.dressAgain = setTimeout(() => this.dress && ((this.dress.stale = true), this.need.logged(), this.need.tell()), 30_000);
      // Nothing said and nothing said before: nobody is told.
      if (JSON.stringify(had?.said ?? {}) === JSON.stringify(said) && had?.picture === picture && had?.cover === cover) return;
      this.need.logged();
      this.need.renamed();
    });
  }
  /** A link of the dress came, or everything did: the reading is old. */
  note(links: LinkSeen[], all: boolean): void {
    if (this.dress && (all || links.some((l) => DRESSED.has(l.predicate) || l.predicate === SPACE.url))) (this.dress.stale = true), this.need.logged();
  }
}
