/** The space's own name, look, dress and key, and letting it go. Ad4mSpace is the page; this is that part of it. */
import { everySpace, type Part } from './space';
import { HOW, REST, TOGETHER, n, pending } from './part';
import type { Change, Tree } from '../tree';
import { before } from './ask';
import { Literal } from '@coasys/ad4m';
import { ME } from '../stages';
import { type Change as Redress, dressOf, recordOf, targets } from './dress';
import { SAYS as PUBLIC } from '../me/public';
import { PLACE } from '../place-name';
import { NAMELESS, SCHEME, SPACE } from './reader';
import { KEY_WAIT, POLL_MS, QUIET_MS, stopAsking, waitingForKey, type KeyWaitStatus } from '../keywait';

export interface Own {
  readonly name: string;
  askName(): void;
  readonly look: string;
  askOver(): void;
  askLook(): void;
  readonly address: string;
  dispose(): void;
  watchKey(open: boolean): void;
  pullKey(): void;
  applyKey(): void;
  stopKey(): void;
  itself(): Tree;
  askDress(): void;
  redress(values: Record<string, unknown>): Promise<unknown>;
  looking(): Tree;
  naming(): Tree;
  empty(none: boolean): Promise<void>;
  space(): Tree;
}

export const own = {
  /** The node of who joins calls a space by its address. Nobody reads that: it has the name its own record gives it, once that came. */
  name(this: Part): string {
    if (!this.handle.name.startsWith(SCHEME)) return this.handle.name;
    if (!this.unwatchName) {
      this.unwatchName = this.reader.watch(this.handle.uuid, (l) => { if (l.predicate === SPACE.name || l.predicate === SPACE.url) this.nameTimer ||= setTimeout(() => ((this.nameTimer = 0), this.askName()), TOGETHER); });
      this.askName();
    }
    return this.called ?? NAMELESS;
  },

  askName(this: Part): void {
    this.ask('name', async () => {
      const now = await this.reader.spaceName(this.handle.uuid, this.handle.sharedUrl ?? this.handle.name);
      if (!now || now === this.called) return;
      this.called = now;
      this.log.push({ address: '' });
      this.renamed();
    }, () => this.askName());
  },

  /**
   * What its colour, its ground and its orb are worked out from: the same at everybody, as people say "the violet one". A uuid is
   * another one at each node. So it is the uuid at who made it, which stands in the space's own record; that one keeps what they saw
   * when they share it. A shared space without that record goes by its address.
   */
  look(this: Part): string {
    const { uuid, sharedUrl, name } = this.handle;
    if (!sharedUrl) return (this.begun = true), uuid;
    if (!this.unwatchLook) {
      this.unwatchLook = this.reader.watch(uuid, (l) => { if (l.author) this.passed?.(l.author); if (!this.looks && (l.predicate === SPACE.uuid || l.predicate === SPACE.url)) this.lookTimer ||= setTimeout(() => ((this.lookTimer = 0), this.askLook()), TOGETHER); });
      this.askLook();
    }
    return this.looks ?? (this.begun || (this.looks === undefined && !name.startsWith(SCHEME)) ? uuid : sharedUrl);
  },

  askOver(this: Part): void {
    this.ask('over', async () => {
      // A node that may not say it leaves the line out: nothing is asked again.
      this.over = (await this.reader.over!(this.handle.uuid).catch(() => undefined)) ?? null;
      if (this.over) this.log.push({ address: '' });
    });
  },

  askLook(this: Part): void {
    this.ask('look', async () => {
      const before = this.look;
      this.looks = (await this.reader.spaceLook(this.handle.uuid, this.handle.sharedUrl!)) ?? null;
      if (this.look === before) return;
      this.log.push({ address: '' });
      this.renamed();
    }, () => this.askLook());
  },

  address(this: Part): string {
    return this.handle.sharedUrl ?? `ad4m://perspective/${this.handle.uuid}`;
  },

  dispose(this: Part): void {
    everySpace.delete(this);
    clearTimeout(this.later);
    clearTimeout(this.tending);
    clearTimeout(this.newsTimer);
    clearTimeout(this.airing);
    clearTimeout(this.bare?.timer);
    this.around?.stop();
    this.found?.stop();
    this.deaf?.();
    this.unwatch?.();
    this.unwatchName?.();
    clearTimeout(this.nameTimer);
    this.unwatchLook?.();
    clearTimeout(this.lookTimer);
    this.offGap();
    clearTimeout(this.seen.timer);
    clearTimeout(this.telling);
    clearInterval(this.membersTimer);
    this.watchKey(false);
    clearInterval(this.joining);
    this.relieve();
    this.presence?.stop();
  },

  /** SEAM(key-wait): read `perspective.status` while this place is open and the tab is visible. */
  watchKey(this: Part, open: boolean): void {
    if (!open) return this.stopKey();
    if (this.keyHold || !this.handle.sharedUrl || !this.writer?.status) return;
    this.keyHold = true;
    this.keyOpened = Date.now();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onKeyShow);
    this.pullKey();
    this.keyTimer = setInterval(() => this.pullKey(), POLL_MS);
  },

  onKeyShow(this: Part): void { if (this.keyHold && !document.hidden) this.pullKey(); },

  pullKey(this: Part): void {
    if (!this.keyHold || (typeof document !== 'undefined' && document.hidden)) return;
    const gen = ++this.keyGen;
    void this.writer!.status!(this.handle.uuid).then((raw) => {
      if (!this.keyHold || gen !== this.keyGen) return;
      this.keyStatus = raw as KeyWaitStatus;
      if (raw) this.stated?.(raw);
      this.applyKey();
    }, (error: unknown) => { if (this.keyHold && gen === this.keyGen && stopAsking(error)) this.stopKey(); });
  },

  applyKey(this: Part): void {
    const line = waitingForKey(this.keyStatus, this.keyOpened, Date.now()) ? KEY_WAIT : '';
    clearTimeout(this.keyArm);
    if (!line && this.keyStatus && waitingForKey(this.keyStatus, this.keyOpened, this.keyOpened + QUIET_MS)) this.keyArm = setTimeout(() => this.keyHold && this.applyKey(), Math.max(0, this.keyOpened + QUIET_MS - Date.now()));
    if (line === this.keyLine) return;
    this.keyLine = line;
    this.log.push({ address: '' });
    this.tell();
  },

  stopKey(this: Part): void {
    const had = this.keyLine;
    this.keyHold = false;
    this.keyOpened = 0;
    this.keyGen++;
    this.keyStatus = undefined;
    this.keyLine = '';
    clearInterval(this.keyTimer);
    clearTimeout(this.keyArm);
    this.keyTimer = this.keyArm = 0;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onKeyShow);
    if (!had) return;
    this.log.push({ address: '' });
    this.tell();
  },

  /** What it is, without its content. */
  itself(this: Part): Tree {
    const { uuid, sharedUrl, state } = this.handle;
    const draft = this.isDraft;
    const tree = n(sharedUrl ? 'NEIGHBOURHOOD' : 'PERSPECTIVE', uuid, n('NAME', draft ? PUBLIC.title : this.name), n('ADDRESS', this.address), n('LOOK', this.look), n('ME', this.reader.me), ...(draft ? [n('DRAFT')] : []));
    if (state) tree[3].push(n('STATE', state));
    if (!this.madeByMe) tree[3].push(n('THEIRS'));
    if (sharedUrl && this.over) tree[3].push(...(this.over.say ? [n('OVER', this.over.say)] : []), n('WAY', this.over.way, n('NAME', this.over.name), n('HOST', this.over.host)));
    else if (sharedUrl && this.over === undefined && this.reader.over) this.askOver();
    // How it stands with the others, in one word for whoever draws it. Nothing when all is well, or not known.
    const how = sharedUrl || state !== 'PRIVATE' ? HOW[state ?? ''] : undefined;
    if (how) tree[3].push(n('SYNC', how));
    const { about, there } = this.face;
    if (about?.whatFor) tree[3].push(n('WHAT_FOR', about.whatFor));
    // How it looks is read from the statements themselves, also where We's shape is not here: once read, that is what counts.
    if (!this.dress || this.dress.stale) this.askDress();
    const look = this.dress ?? { hue: about?.hue, picture: about?.picture, cover: about?.cover };
    if (look.hue !== undefined) tree[3].push(n('COLOUR', look.hue));
    if (look.picture) tree[3].push(n('PICTURE', look.picture));
    if (look.cover) tree[3].push(n('COVER', look.cover));
    if (this.dress?.icon) tree[3].push(n('SIGN', this.dress.icon));
    if (this.dress?.ground) tree[3].push(n('GROUND', this.dress.ground));
    // Who says so now, and else what was seen in two looks: older pages do not say it.
    const inCall = [...new Set([...(this.around?.list() ?? []).filter((w) => w.call).map((w) => w.did), ...there])];
    if (inCall.length) tree[3].push(n('CALL', null, ...inCall.map((did) => n('MEMBER', did, ...(this.said(did)?.name ? [n('NAME', this.said(did)!.name!)] : []), ...this.botNode(did)))));
    if (this.members) tree[3].push(...this.members.list.map((d) => this.member(d)));
    if (this.news) tree[3].push(n('NEWS', null, ...[...this.news].map(([at, { at: when, by, all }]) => n('PLACE', at, n('AT', when), n('BY', by), ...all.map((w) => n('WHEN', w))))));
    return tree;
  },

  askDress(this: Part): void {
    this.ask('dress', async () => {
      if (this.dress) this.dress.stale = false;
      const said = await dressOf((q) => this.reader.links(this.handle.uuid, q), this.handle.sharedUrl);
      const had = this.dress;
      const [picture, cover] = await Promise.all([said.image, said.cover].map((at) => (at ? this.reader.picture(at) : undefined)));
      this.dress = { ...said, picture, cover, said };
      // A file that is not there yet is looked for again.
      clearTimeout(this.dressAgain);
      if ((said.image && !picture) || (said.cover && !cover)) this.dressAgain = setTimeout(() => this.dress && ((this.dress.stale = true), this.log.push({ address: '' }), this.tell()), 30_000);
      // Nothing said and nothing said before: nobody is told.
      if (JSON.stringify(had?.said ?? {}) === JSON.stringify(said) && had?.picture === picture && had?.cover === cover) return;
      this.log.push({ address: '' });
      this.renamed();
    });
  },

  /** It is made to look another way, for everybody. A place without a record of its own gets one, as We makes it. */
  async redress(this: Part, values: Record<string, unknown>): Promise<unknown> {
    const { uuid, sharedUrl } = this.handle;
    const change = Object.fromEntries(Object.entries(values).map(([k, v]) => [k, String(v ?? '')])) as Redress;
    const wanted = await targets(change, (data) => this.writer!.file(data));
    let record = await recordOf((q) => this.reader.links(uuid, q), sharedUrl);
    if (!record) {
      record = `ad4m://obj/${crypto.randomUUID()}`;
      const said = (predicate: string, word: string) => ({ source: record!, predicate, target: Literal.from(word).toUrl() });
      await this.writer!.state(uuid, [{ source: record, predicate: SPACE.type, target: SPACE.is }, said(SPACE.name, this.name), said(SPACE.uuid, uuid), ...(sharedUrl ? [said(SPACE.url, sharedUrl.replace(SCHEME, ''))] : [])]);
    }
    // One after the other: each takes away what was there before it.
    for (const [predicate, target] of wanted) await this.writer!.note(uuid, record, predicate, () => target);
    this.askDress();
    return {};
  },

  looking(this: Part): Tree {
    return n('ACTION', null, n('NAME', 'look'), n('KIND', 'look'), n('GUARD', 'rules'), n('LABEL', 'Change how it looks'),
    n('PARAMS', null, ...['icon', 'ground', 'hue', 'image', 'cover'].map((p) => n('PARAM', null, n('NAME', p), n('TYPE', 'string'), n('LABEL', p)))));
  },

  naming(this: Part): Tree {
    return n('ACTION', null, n('NAME', 'rename'), n('KIND', 'rename'), n('LABEL', PLACE.save),
    n('PARAMS', null, n('PARAM', null, n('NAME', 'NAME'), n('TYPE', 'string'), n('LABEL', 'name'), n('REQUIRED'))));
  },

  async empty(this: Part, none: boolean): Promise<void> {
    clearTimeout(this.bare?.timer);
    if (!none || !this.handle.sharedUrl) return void (this.bare = undefined);
    const since = this.bare?.since ?? Date.now();
    const had = await this.reader.kinds(this.handle.uuid).catch(() => ({ all: 0, unchecked: 0 }));
    const long = Date.now() - since > 90_000;
    const why = had.unchecked ? 'What is in this space has come, but your node can not check yet who wrote it: the service that knows the keys of people does not answer. It tries again by itself, every minute.'
      : !had.all && !long ? 'Waiting for what is in this space. It comes from the others, and that can take a minute.'
      : !had.all ? 'Nothing has come from the others yet. It needs somebody of this space who is online.' : 'What can be made in this space is being read.';
    this.bare = { since, why, unchecked: had.unchecked, nothing: !had.all && this.handle.author !== this.reader.me && (!long || !this.members?.list.some((d) => d !== this.reader.me)), timer: setTimeout(() => { if (Date.now() - this.looked < REST.after) this.shapesNow++, this.loadShapes(); }, 4000) };
    this.log.push({ address: '' });
  },

  space(this: Part): Tree {
    const tree = this.itself();
    if (this.keyLine) tree[3].push(n('KEYWAIT', this.keyLine));
    // Waiting is for who joined and has nothing yet: not for who made it, nor for who has been told its name already.
    if (this.bare && (this.bare.unchecked || this.name === NAMELESS)) tree[3].push(n('WAITS', this.bare.why));
    const problem = this.problems.get('shapes');
    if (problem) tree[3].push(problem);
    else if (!this.groups) tree[3].push(pending);
    // All of them, those without a record too: what a view asks for can be compared with it.
    if (this.groups) tree[3].push(n('SHAPES', null, ...[...this.groups.keys()].map((name) => n('VALUE', name))));
    let counting = false;
    for (const g of this.groups?.values() ?? []) {
      if (g.staleCount) this.count(g);
      // A shape nobody has used yet is not something to go into.
      if (this.books().includes(g.name) || g.shape.connects) continue;
      if (g.count === 0 && !(this.canWrite && this.offers!.creates(g.name))) continue;
      const head = this.head(g);
      const why = this.problems.get(`${g.name} count`);
      if (g.count === undefined && why) head[3].push(why);
      if (g.count === undefined && !why || this.form && !this.hung.known) counting = true;
      else tree[3].push(head);
    }
    // Not a group yet: it would be asked for its records before it is known to have any.
    if (counting) tree[3].push(pending);
    tree[3].push(...this.placed(''));
    if (this.social) tree[3].push(this.peopleHead());
    const can = this.canHere();
    if (can) tree[3].push(can);
    if (this.groups) tree[3].push(...this.shows([...this.pastCalls(), ...this.weTalk(), ...this.offers!.space()[3]], can, true));
    tree[3].push(...(this.last.get('') ?? []));
    return tree;
  },
};
