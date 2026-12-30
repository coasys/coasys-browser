/** Talk, calls, and what was found in them. Ad4mSpace is the page; this is that part of it. */
import type { Part } from './space';
import { FACE, FOUND, Group, HERE, KEEP, LATELY, OUTSIDE, SETTLES, WHOLE, action, isDid, n, pending, ref } from './part';
import { bringCan, flowCan, shapeCan } from '../dna';
import { part, textOf, type Tree } from '../tree';
import { before } from './ask';
import { Literal } from '@coasys/ad4m';
import { readDescription } from '../describe';
import { choiceOf } from '../stand';
import type { Made } from '../dna-edit';
import { copies, kindLabel, kindOf, SELF, type Shape, type Tie, tiedTo } from '../shapes';
import { byPerson } from '../stages';
import { recordOf } from './dress';
import { talkAt } from '../talk';
import { COUNTED } from '../unread';
import { EXTRACTED, Found, HEARD, NOTHING, ownKind, ONLY, QUIET, SKIPPED } from './found';
import coasys from './coasys.json';
import { ANSWERED, answersOf, BEGIN, beginOf, callOf, CHANNEL, COLLECTION, commentOf, HOME, homeValues, isFeed, LINE, MESSAGE, onlySaid, ROOT, type TalkForm, talkOf, TYPED, unheard, HOLDS_TALK, RESPONDS, talkedAbout } from './we';
import { EVERY } from './presence';
import { clip, titleOf } from '../names';
import { PLACE, placeName } from '../place-name';
import type { RpcError } from '../node/rpc';
import { appLink } from '../goto';
import { type LinkSeen, NAMELESS, type Row, SCHEME, SPACE } from './reader';

export interface Talking {
  callBy(raw: string): Promise<unknown>;
  readonly madeByMe: boolean;
  readonly mayCall: boolean;
  writeCalled(name: string): Promise<void>;
  lookFrom(): void;
  readonly social: boolean;
  readonly signals: boolean;
  invite(): Tree[];
  canHere(): Tree | undefined;
  weCall(): Tree[];
  pastCalls(): Tree[];
  ofClass(cls: string): Group | undefined;
  askHome(): void;
  findHome(): Promise<{ home: string; there: boolean; space?: string; before: boolean }>;
  askNews(): void;
  readNews(): Promise<void>;
  weTalk(): Tree[];
  makeHome(): Promise<void>;
  readonly onItsWay: boolean;
  beginTalk(as?: { ticket?: number }): Tree;
  answers(name?: string): Tie | undefined;
  readonly holdsTalk: boolean;
  withTalk(can: Tree, record: Tree): Tree;
  shows(all: Tree[], can?: Tree, here?: boolean): Tree[];
  root(): Promise<string | undefined>;
  readonly finds: boolean;
  titled(id: string): Promise<string>;
  owned(id: string, fields: string[]): Promise<void>;
  saysHow(kind: string): { cls: string; name: string; path: string; /** What a model may say of it all the same, as a change that a person keeps. */ may(value: unknown): boolean } | undefined;
  judge(id: string, keep: boolean): Promise<void>;
  readQuiet(): Promise<void>;
  kindNames(): Map<string, Shape>;
  findable(call: string): string[];
  canFind(call: string): Tree;
  finding(call: string): Tree;
  reads(call: string, on: boolean, classes: string[]): Promise<void>;
  find(call: string, what: string): Promise<unknown>;
  who(node: string): string[] | undefined;
  here(node: string): Tree;
  callRefs(): Tree[];
  hanging(g: Group): string[];
  guess(links: LinkSeen[], form: TalkForm): void;
  readHung(form: TalkForm): Promise<void>;
  hungNow(): void;
}

export const talking = {
  /**
   * The name the page shows. Who reads their own name on this host gets `perspective.update`. Who joined still has the
   * neighbourhood address as that name, and reads `we://name`: renaming them off the address would stop that.
   */
  async callBy(this: Part, raw: string): Promise<unknown> {
    const said = placeName(raw);
    if (!said.ok) throw { code: 0, message: said.why } satisfies RpcError;
    const { uuid, sharedUrl, name: had } = this.handle;
    const shown = had.startsWith(SCHEME) ? (this.called ?? NAMELESS) : had;
    if (said.name === shown) return {};
    // Also for an action that did not come from the field.
    if (!this.madeByMe) throw { code: 0, message: PLACE.theirs } satisfies RpcError;
    // Before anything is written: a record with a new name and the old one here is half a rename.
    if (!this.mayCall) throw { code: 0, message: PLACE.looker } satisfies RpcError;
    if (sharedUrl) await this.writeCalled(said.name);
    if (!had.startsWith(SCHEME)) {
      await this.writer!.rename(uuid, said.name);
      this.handle = { ...this.handle, name: said.name };
    } else this.called = said.name;
    this.log.push({ address: '' });
    this.renamed();
    return {};
  },

  /** Made by me: not shared, or shared by me. Where who shared it is not known, it is not taken to be me. */
  madeByMe(this: Part): boolean {
    return !this.handle.sharedUrl || this.handle.author === this.reader.me;
  },

  /** Only who made a place renames it, and who reads their own name on this host has to be let change that one. */
  mayCall(this: Part): boolean {
    return this.madeByMe && (this.handle.name.startsWith(SCHEME) || Boolean(this.writer?.renames(this.handle.uuid)));
  },

  /** The newest `we://name` on the place's own record. A place without one gets a record, as when it is first shared. */
  async writeCalled(this: Part, name: string): Promise<void> {
    const { uuid, sharedUrl } = this.handle;
    const links = (q: { source?: string; predicate?: string; target?: string }) => this.reader.links(uuid, q);
    let record = await recordOf(links, sharedUrl);
    const said = (source: string, predicate: string, word: string) => ({ source, predicate, target: Literal.from(word).toUrl() });
    if (!record) {
      record = `ad4m://obj/${crypto.randomUUID()}`;
      await this.writer!.state(uuid, [
        { source: record, predicate: SPACE.type, target: SPACE.is },
        said(record, SPACE.name, name),
        said(record, SPACE.uuid, uuid),
        ...(sharedUrl ? [said(record, SPACE.url, sharedUrl.replace(SCHEME, ''))] : []),
      ]);
      return;
    }
    // The one before goes, as with its look: another program may read the first it finds.
    await this.writer!.note(uuid, record, SPACE.name, () => said(record!, SPACE.name, name).target);
  },

  /**
   * Somebody sees it from outside: its own record (`FACE`: a sentence, a colour, a picture), who is in it, and whether some of
   * them are in a call now. Three small questions, again when somebody still looks after a while. None of its content.
   */
  lookFrom(this: Part): void {
    const { face } = this;
    // The second look comes soon: only then it is known whether who said to be there still is.
    if (face.busy || Date.now() - face.at < (face.seenTwice ? OUTSIDE : EVERY.beat + 2000)) return;
    const again = face.at > 0;
    face.busy = true;
    const { uuid, sharedUrl } = this.handle;
    const before = JSON.stringify([face.about, face.there, face.on]);
    const own = async () => {
      // For a kind it does not have a node waits 20 seconds, and with eight such questions on one line it answers nothing else.
      const [row] = (await this.reader.links(uuid, { source: FACE, predicate: 'ad4m://shape' })).length ? (await this.reader.query(uuid, FACE, { limit: 1, order: [['timestamp', 'ASC']] })).rows : [];
      if (!row) return void (face.about = undefined);
      const text = (v: unknown) => (typeof v === 'string' && v ? v : undefined);
      const hue = Number(row.hue);
      const [picture, cover] = await Promise.all([row.avatar, row.coverImage].map((at) => (text(at) ? this.reader.picture(text(at)!) : undefined)));
      face.about = { whatFor: text(row.description) && clip(text(row.description)!, 300), hue: row.hue === undefined || row.hue === null || row.hue === '' || Number.isNaN(hue) ? undefined : hue, picture, cover };
    };
    const calls = async () => { const all = this.writer!.knows(uuid) ? await this.writer!.online(uuid) : []; face.on = all.map((a) => a.did).sort(); face.there = face.seen.read(all); };
    if (this.social) this.askMembers(again);
    if (!this.groups) this.askNews();
    // A space without such a record says no: then it is known by its name alone.
    void Promise.allSettled([own(), ...(sharedUrl && this.writer ? [calls()] : [])]).then(() => {
      Object.assign(face, { at: Date.now(), busy: false, seenTwice: again });
      if (before === JSON.stringify([face.about, face.there, face.on])) return;
      this.log.push({ address: '' });
      this.tell();
    });
  },

  // ---- people ----

  /** Whether it is known who is in it: it is shared, and this session may ask. */
  social(this: Part): boolean {
    return Boolean(this.handle.sharedUrl && this.writer?.knows(this.handle.uuid));
  },

  signals(this: Part): boolean {
    return this.canWrite && this.offers!.carries.includes('signals');
  },

  invite(this: Part): Tree[] {
    const url = this.handle.sharedUrl;
    return url ? [copies('invite', 'Invite', appLink({ to: url }), 'Whoever opens this link is led into this place, and asked first whether to join.')] : [];
  },

  /** Of the space: what can be added, when one may write, and the link when it is shared. */
  canHere(this: Part): Tree | undefined {
    const [invite, can] = [this.invite(), this.canWrite ? this.withPlaces(this.renames(this.offers!.space())) : undefined];
    // Who may write in it may say how it looks; there is no other rule the node checks.
    if (can) can[3].push(this.looking(), ...(this.mayCall ? [this.naming()] : []));
    if (can && this.writer!.shapes(this.handle.uuid)) can[3].push(shapeCan(), flowCan(), bringCan());
    if (can && this.handle.sharedUrl && !this.form?.we && !this.onItsWay && this.writer!.shapes(this.handle.uuid)) can[3].push(beginOf());
    return can ? [can[0], can[1], can[2], [...invite, ...this.weCall(), ...this.weTalk(), ...can[3]]] : invite.length ? ['CAN', '', true, invite] : undefined;
  },

  /** In a space with We's shapes a call is one of its collections. */
  weCall(this: Part): Tree[] {
    return (this.signals ? this.pastCalls() : []);
  },

  pastCalls(this: Part): Tree[] {
    const group = this.ofClass(COLLECTION);
    return group ? [callOf(group.name)] : [];
  },

  ofClass(this: Part, cls: string): Group | undefined {
    return [...(this.groups?.values() ?? [])].find((g) => g.shape.cls === cls);
  },

  askHome(this: Part): void {
    if (!this.holdsTalk) return void (this.talk = undefined);
    this.ask('where its messages are', async () => {
      const now = await this.findHome();
      if (JSON.stringify(now) === JSON.stringify(this.talk)) return;
      this.talk = now;
      this.log.push({ address: '' });
      this.askNews();
    }, () => this.askHome());
  },

  async findHome(this: Part): Promise<NonNullable<typeof this.talk>> {
      const { uuid, sharedUrl } = this.handle;
      const [roots, urls, mine] = await Promise.all([this.reader.links(uuid, { predicate: ROOT }), this.reader.links(uuid, { predicate: SPACE.url }), this.reader.links(uuid, { source: HOME, predicate: SPACE.type })]);
      // Records of other spaces can lie beside its own.
      const own = urls.filter((l) => sharedUrl && l.target.replace(SCHEME, '') === sharedUrl.replace(SCHEME, '')).map((l) => l.source);
      const root = roots.find((l) => own.includes(l.source)) ?? (own.length || roots.length > 1 ? undefined : roots[0]);
      return { home: root?.target ?? HOME, there: Boolean(root) || mine.length > 0, ...(root || !own.length ? {} : { space: own[0] }), before: Boolean(root) && root!.target !== HOME && mine.length > 0 };
  },

  /** Lines come many at once: they are looked for together. */
  askNews(this: Part): void {
    if (this.handle.sharedUrl) this.newsTimer ||= setTimeout(() => ((this.newsTimer = 0), this.ask('what was said last', () => this.readNews())), 400);
  },

  async readNews(this: Part): Promise<void> {
    const { uuid } = this.handle;
    const last = async (cls: string, where?: object): Promise<Row[]> => (await this.reader.query(uuid, cls, { ...(where ? { where } : {}), order: [['timestamp', 'DESC']], limit: LATELY })).rows.filter((r) => r.author && r.author !== this.reader.me);
    const id = (v: unknown): string => (typeof v === 'string' ? v : Array.isArray(v) ? id(v[0]) : '');
    const out: [string, Row][] = [];
    // A space nobody is in is not read whole: of We's kinds one can ask alone whether they are here.
    const we = this.groups ? this.holdsTalk : (await Promise.all([LINE, COLLECTION].map((source) => this.reader.links(uuid, { source, predicate: 'ad4m://shape' })))).every((l) => l.length);
    // It rests, and only who is in it knows its own kinds: what was known stays.
    if (!we && !this.groups) return;
    if (we) {
      const talk = this.talk ?? (await this.findHome());
      const [lines, answers] = await Promise.all([last(LINE, TYPED), last(COLLECTION, ANSWERED)]);
      const homes = [talk.home, HOME];
      // An answer is a part of nothing: it is where the line is that was answered first.
      const first = (r: Row): string => id(r.inThread) || id(r.respondsTo);
      const tops = [...new Set(lines.filter((r) => !id(r.partOf)).map(first).filter(Boolean))];
      const under = new Map(tops.length ? (await this.reader.query(uuid, LINE, { where: { id: tops }, properties: ['partOf'] })).rows.map((r) => [r.id, id(r.partOf)]) : []);
      const of = (r: Row): string => id(r.partOf) || (under.get(first(r)) ?? '');
      const others = [...new Set(lines.map(of).filter((p) => p && !homes.includes(p)))];
      // Of what else holds typed texts only a channel is a place to talk in: a call is read as a whole, and a comment is counted as one.
      const channels = new Set(others.length ? (await this.reader.query(uuid, COLLECTION, { where: { id: others }, properties: ['kind'] })).rows.filter((r) => r.kind === CHANNEL).map((r) => r.id) : []);
      for (const r of lines) if (homes.includes(of(r))) out.push(['', r]); else if (channels.has(of(r))) out.push([of(r), r]);
      for (const r of answers) if (first(r)) out.push([first(r), r]);
    }
    for (const tie of this.offers?.talks([MESSAGE]) ?? []) for (const r of await last(tie.shape.cls)) {
      const of = id(r[tie.field.name!]);
      if (of && !this.hung.kinds.has(r.id) && !this.hung.calls.includes(of)) out.push([of === SELF ? '' : of, r]);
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
    const there = things.length && this.groups ? await this.reader.classesOf(uuid, things) : undefined;
    for (const id of things) if (there && !there[id]?.length) now.delete(id);
    if (this.news && JSON.stringify([...now]) === JSON.stringify([...this.news])) return;
    this.news = now;
    this.log.push({ address: '' });
    this.tell();
  },

  weTalk(this: Part): Tree[] {
    const [line, list] = [this.ofClass(LINE), this.ofClass(COLLECTION)];
    if (!this.handle.sharedUrl || !this.talk || !line || !list) return [];
    // Where the space talks in kinds of its own, We's chat of the place is offered only where one was begun.
    if (!this.form?.we && !this.talk.there) return [];
    const into = (at: string) => tiedTo(`${list.name}.children`, at);
    const talk = talkOf(line.name, into(this.talk.home));
    if (this.talk.before) talk[3].push(n('ALSO', into(HOME)));
    return [talk];
  },

  /** The first message in a space that has no collection for them makes it, and says so in the record of the space, as We does. */
  async makeHome(this: Part): Promise<void> {
    const { there, space } = this.talk!;
    if (there) return;
    const { uuid } = this.handle;
    await this.writer!.write(uuid, [{ op: 'create', class: COLLECTION, id: HOME, values: homeValues }]).catch((e: RpcError) => { if (e.code !== 409) throw e; });
    if (space) await this.writer!.note(uuid, space, ROOT, (had) => had ?? HOME).catch((e: RpcError) => console.warn('the collection of a space', e.message));
    this.talk = { ...this.talk!, there: true };
  },

  /** What is in it has not all come yet, or can not be checked: a space without kinds may have some, and gets none from here. */
  onItsWay(this: Part): boolean {
    // A node says that a space is in step also when it has met nobody of it yet.
    return this.handle.state !== 'SYNCED' || Boolean(this.bare && (this.bare.unchecked || (this.bare.nothing && this.name === NAMELESS)));
  },

  /** What a chat is made of comes into the space, for everybody in it. What is there stays as it is. */
  beginTalk(this: Part, as?: { ticket?: number }): Tree {
    return this.steps('', 'Begin a chat', BEGIN, '', as, async () => {
      const lack = coasys.shapes.filter((s) => HOLDS_TALK.includes(s.target_class) && !this.ofClass(s.target_class));
      if (lack.length) await this.writer!.register(this.handle.uuid, lack);
      this.shapesNow++;
      this.loadShapes();
    });
  },

  /** The comments on a thing: collections of a sort of their own, in a list of the thing that takes anything. */
  answers(this: Part, name = ''): Tie | undefined {
    const on = [...(this.groups ?? [])].find(([kind]) => name.startsWith(`${kind}.`))?.[1];
    const field = on && this.holdsTalk ? (name === `${on.name}.${RESPONDS.name}` ? RESPONDS : answersOf(on.shape)) : undefined;
    const list = this.ofClass(COLLECTION);
    return field && list && name === `${on!.name}.${field.name}` ? { name, of: list.name, shape: list.shape, field, held: true } : undefined;
  },

  /** Whether what is said at a thing can be written here: the two kinds it is made of are there. */
  holdsTalk(this: Part): boolean {
    return HOLDS_TALK.every((c) => this.ofClass(c));
  },

  /**
   * Every thing of a shared space can be talked about. One whose kind takes a line keeps to that. Any other gets We's comment, in the
   * list its kind has for answers or, without one, by the same statement. Before there is anything to make it of, what brings that.
   */
  withTalk(this: Part, can: Tree, record: Tree): Tree {
    const shape = this.groups?.get(String(part(record, 'OF')?.[1]))?.shape;
    if (!shape || !this.handle.sharedUrl) return can;
    const document = shape.cls === COLLECTION && !isFeed(record);
    // Nobody writes a line into a text of somebody else.
    const acts = document && this.form?.we ? can[3].map((a): Tree => (textOf(a, 'KIND') === 'add' && textOf(a, 'FIELD') === 'children' ? [a[0], a[1], a[2], a[3].filter((c) => c[0] !== 'IS')] : a)) : can[3];
    const out = (...first: Tree[]): Tree => [can[0], can[1], can[2], [...first, ...acts]];
    // A collection that is no document is a place of its own: a channel, a call.
    if (!talkedAbout(shape) || (shape.cls === COLLECTION && !document)) return out();
    const list = answersOf(shape);
    if (!list && talkAt(['CAN', '', true, acts], [MESSAGE]).lines.length) return out();
    if (this.holdsTalk) return out(commentOf(this.ofClass(COLLECTION)!.name, tiedTo(`${this.nameOf(shape)}.${(list ?? RESPONDS).name}`, String(record[1]))));
    return this.canWrite && !this.onItsWay && this.writer!.shapes(this.handle.uuid) ? out(beginOf()) : out();
  },

  /** Who may only read sees what is said all the same: where it is, and nothing of it can be pressed. */
  shows(this: Part, all: Tree[], can?: Tree, here = false): Tree[] {
    const has = new Set(can?.[3].map((a) => textOf(a, 'NAME')));
    const list = all.filter((a) => a[0] === 'ACTION' && ['add', 'say'].includes(textOf(a, 'KIND')!) && !has.has(textOf(a, 'NAME')));
    // Every shared space has a chat, also one where nothing can be written yet.
    const always = here && Boolean(this.handle.sharedUrl);
    return list.length || always ? [n('SHOWS', null, ...list, ...all.filter((a) => a[0] === 'KNOWS'), ...(here && (this.form?.we ? !this.talk : !this.form && this.onItsWay) ? [pending] : []))] : [];
  },

  /** Where We looks for what is in a space: its own collection, when it has one. */
  async root(this: Part): Promise<string | undefined> {
    if (this.talk) return this.talk.there ? this.talk.home : undefined;
    const spaces = [...this.groups!.values()].find((g) => g.shape.cls === 'we://Space');
    const rows = spaces ? (await this.reader.query(this.handle.uuid, spaces.shape.cls, { limit: 5 })).rows : [];
    return rows.map((r) => r.root).find((r): r is string => typeof r === 'string' && Boolean(r));
  },

  /** Where it is known what a call is and what a line of it, calls can be read by a model. */
  finds(this: Part): boolean {
    if (this.found) return true;
    if (!this.canWrite || !this.form) return false;
    const { uuid } = this.handle;
    this.found = new Found({
      me: this.reader.me, finder: this.writer!.finder(uuid, (step) => this.found!.step(step)), links: (q) => this.reader.links(uuid, q),
      form: () => this.form!,
      lines: async (call) => {
        const f = this.form!;
        const at = f.to.held ? { parent: { id: call, predicate: f.to.path } } : { where: { [f.to.name]: call } };
        const { rows } = await this.reader.query(uuid, f.line, { ...at, order: [['timestamp', 'ASC']], limit: WHOLE });
        return rows.filter((r) => !f.source || HEARD.includes(String(r.source))).map((r) => ({ id: r.id, by: String(r.author ?? ''), text: String(r[f.text.name] ?? ''), at: String(r.createdAt ?? '') }));
      },
      tells: (call, bad) => this.writer!.note(uuid, call, NOTHING, () => Literal.from(bad ? 'yes' : 'no').toUrl()),
      worth: (mark) => { const t = mark.kind === 'update' && this.records.get(mark.base)?.tree; const how = t && this.saysHow(String(part(t, 'OF')?.[1] ?? '')); return !how || mark.values.some(([path, v]) => path !== how.path || how.may(v)); },
      titles: async (ids) => new Map(await Promise.all(ids.map(async (id) => [id, await this.titled(id)] as const))),
      skipped: (call, title) => this.writer!.state(uuid, [{ source: call, predicate: SKIPPED, target: Literal.from(title).toUrl() }]),
      others: async (call) => (await Promise.all(this.sought(call).map((cls) => this.reader.query(uuid, cls, { order: [['timestamp', 'DESC']], limit: 200 }).then(({ rows }) => ({ cls, rows }))))).flatMap(({ cls, rows }) => rows.map((r) => ({ id: r.id, title: titleOf(this.toTree(this.groups!.get(this.nameOf([...this.groups!.values()].find((g) => g.shape.cls === cls)!.shape))!, r)), at: String(r.createdAt ?? '') }))),
      keysOnly: async (ids) => {
        const out: string[] = [];
        for (const id of ids) if (isDid(await this.titled(id))) out.push(id);
        return out;
      },
      recognise: (call, base) => !this.form!.we ? Promise.resolve() : this.writer!.write(uuid, [{ op: 'update', class: COLLECTION, id: call, add: { recognised: [base] } }]),
      changed: (call) => {
        if (call !== undefined) this.log.push({ address: FOUND + call }, { address: call });
        else for (const id of [...this.found!.marks.keys()]) this.log.push({ address: id });
        this.tell();
      },
    });
    return true;
  },

  /** What a record is called, asked of the node. */
  async titled(this: Part, id: string): Promise<string> {
    const { uuid } = this.handle;
    const shape = ownKind([...this.groups!.values()].map((g) => g.shape), (await this.reader.classesOf(uuid, [id]))[id]);
    const row = shape && (await this.reader.query(uuid, shape.cls, { where: { id: [id] } })).rows[0];
    return row ? titleOf(this.toTree(this.groups!.get(this.nameOf(shape))!, row)) : '';
  },

  /** Somebody gave a suggestion other words: what the model said there is not to come back when it is kept. */
  async owned(this: Part, id: string, fields: string[]): Promise<void> {
    const mark = this.finds ? this.found?.mark(id) : undefined;
    const of = mark && this.groups?.get(String(part(this.records.get(id)?.tree ?? n(''), 'OF')?.[1] ?? ''))?.shape;
    if (mark?.kind === 'create') for (const p of of?.properties ?? []) if (p.name && fields.includes(p.name) && mark.values.some(([path]) => path === p.path)) await this.found!.drop(id, p.path);
  },

  /** The field that says how far a thing of a kind is, where one does. */
  saysHow(this: Part, kind: string): { cls: string; name: string; path: string; /** What a model may say of it all the same, as a change that a person keeps. */ may(value: unknown): boolean } | undefined {
    const shape = this.groups?.get(kind)?.shape;
    const field = shape && choiceOf(readDescription(n('DESCRIPTION', '', ...kindOf(kind, new Map([...this.groups!].map(([name, g]) => [name, g.shape])), this.flows))));
    const path = field && shape!.properties.find((p) => p.name === field.name)?.path;
    const mine = this.flows.filter((f) => f.of.includes(kind) && f.reads?.by === field?.name);
    const [no, all] = [byPerson(mine), field?.options.map((o) => o.value) ?? []];
    const plain = (v: unknown): string => String((v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v) ?? '');
    return path ? { cls: shape!.cls, name: field.name, path, may: (v) => mine.length > 0 && all.includes(plain(v)) && !no.includes(plain(v)) } : undefined;
  },

  /**
   * Somebody keeps a suggestion or does not want it. How far a thing is no model says: what it wrote there is taken out before the thing is
   * kept, and of a change to a thing that was there only the rest is. Where a flow follows that field a model may suggest a change of it, but never what only
   * a person says.
   */
  async judge(this: Part, id: string, keep: boolean): Promise<void> {
    const mark = this.found!.mark(id);
    const record = this.records.get(id)?.tree;
    const title = record ? titleOf(record) : '';
    const { uuid } = this.handle;
    const says = keep && record ? this.saysHow(String(part(record, 'OF')?.[1] ?? '')) : undefined;
    if (says && mark?.values.some(([p, v]) => p === says.path && (mark.kind === 'create' || !says.may(v)))) {
      // To accept it writes what the model said once more: so that goes first.
      await this.found!.drop(id, says.path);
      if (mark.kind === 'create') await this.writer!.write(uuid, [{ op: 'update', class: says.cls, id, set: { [says.name]: '' } }]);
    }
    await this.found!.judge(id, keep, keep || mark?.kind === 'update' ? '' : title);
  },

  /** The kinds a call is read for: those whose shape says in a sentence when one is meant. Lines between things are not drawn from here yet. */
  sought(this: Part, call: string): string[] {
    return this.findable(call).filter(this.allowed);
  },

  /** Said for everybody in the place: a kind nobody wants to have suggested here, or with a `+` one that is wanted. Without that the kind says it: `SUGGEST 0` is not by itself. */
  allowed(this: Part, cls: string): boolean {
    return this.quiet.includes(`+${cls}`) || !this.quiet.includes(cls) && [...this.groups!.values()].find((g) => g.shape.cls === cls)?.shape.first !== 0;
  },

  async readQuiet(this: Part): Promise<void> {
    this.quietRead = true;
    const list = (await this.reader.links(this.handle.uuid, { source: SELF, predicate: QUIET })).at(-1)?.target;
    const now = ((): string[] => { try { return (JSON.parse(list ?? '[]') as unknown[]).map(String); } catch { return []; } })();
    if (JSON.stringify(now) === JSON.stringify(this.quiet)) return;
    this.quiet = now;
    for (const call of this.hung.calls) this.log.push({ address: FOUND + call });
    this.tell();
  },

  kindNames(this: Part): Map<string, Shape> {
    return new Map([...this.groups!.values()].map((g) => [g.name, g.shape]));
  },

  findable(this: Part, call: string): string[] {
    const set = String(part(this.records.get(call)?.tree ?? n(''), 'extractionTargets')?.[1] ?? '');
    const names = ((): string[] | undefined => { try { const v = JSON.parse(set) as unknown; return Array.isArray(v) ? v.map(String) : undefined; } catch { return undefined; } })();
    return [...this.groups!.values()].map((g) => g.shape).filter((s) => s.hint && !s.cls.startsWith('ad4m://') && !s.connects && !this.onlySaid(this.nameOf(s)) && !s.parents.some((i) => i.endsWith('#CallShape')) && ![this.form?.call, this.form?.line].includes(s.cls) && s.cls !== 'we://Relationship' && (!names || names.includes(s.name))).map((s) => s.cls);
  },

  canFind(this: Part, call: string): Tree {
    const { on, open } = this.found!.at(call);
    return ['CAN', FOUND + call, true, [on ? action('off', 'find', 'Stop interpreting') : action('on', 'find', 'Interpret'), ...(open.length ? [action('all', 'find', 'Keep all new ones')] : []), ...this.findable(call).map((c) => { const { name } = [...this.groups!.values()].find((g) => g.shape.cls === c)!; return action(`${this.allowed(c) ? 'without' : 'with'}.${name}`, 'find', kindLabel(name, this.kindNames())); })]];
  },

  finding(this: Part, call: string): Tree {
    const f = this.found!.at(call);
    if (!this.quietRead) void this.readQuiet();
    const kinds = this.sought(call).map((c) => [...this.groups!].find(([, g]) => g.shape.cls === c)![0]);
    // What nobody wanted and was found once more is on its way out: it is shown to nobody.
    const done = [...f.items].filter((id) => this.judged.has(id));
    const kept = done.filter((id) => this.judged.get(id)!.keep);
    const out = new Set(done.filter((id) => !kept.includes(id) && f.open.includes(id)).concat(f.open.filter((id) => { const t = this.records.get(id)?.tree; return t && this.found!.said(id, titleOf(t), textOf(t, 'AT'))?.no; })));
    const open = f.open.filter((id) => !out.has(id) && !kept.includes(id)).length;
    const changes = f.changes - done.filter((id) => this.found!.mark(id)?.kind === 'update').length;
    return n('GROUP', null, n('NAME', FOUND + call), n('STATE', f.state), ...(f.known ? [] : [pending]), n('BEHIND', f.behind), n('LINES', f.lines), n('OPEN', open), n('CHANGES', changes), ...(f.by ? [n('BY', f.by)] : []),
      ...(f.detail ? [n('WHAT', clip(f.detail, 200))] : []), ...(f.lacks ? [n('LACKS', f.lacks)] : []), ...kinds.map((k) => n('SEEKS', kindLabel(k, this.kindNames()))),
      ...f.items.filter((i) => !out.has(i)).map((i) => ref('REF', i)), ...f.again.map(([id, at]) => n('AGAIN', id, n('AT', at))), this.canFind(call), ...(this.last.get(FOUND + call) ?? []));
  },

  async reads(this: Part, call: string, on: boolean, classes: string[]): Promise<void> {
    const parent = on ? await this.root().catch(() => undefined) : undefined;
    await this.found!.flip(call, on, this.form!.we ? (parent ?? call) : undefined, classes);
  },

  async find(this: Part, call: string, what: string): Promise<unknown> {
    if (what === 'all') {
      for (const id of this.found!.at(call).open) await this.judge(id, true);
      return undefined;
    }
    const kind = /^with(out)?\.(.*)$/.exec(what);
    if (kind) {
      const cls = this.groups!.get(kind[2]!)!.shape.cls;
      await this.readQuiet();
      const now = [...this.quiet.filter((c) => c !== cls && c !== `+${cls}`), kind[1] ? cls : `+${cls}`];
      await this.writer!.note(this.handle.uuid, SELF, QUIET, () => Literal.from(JSON.stringify(now)).toUrl());
      this.quiet = now;
      return this.found!.follow(this.sought, (c, classes) => this.reads(c, true, classes));
    }
    const on = what === 'on';
    const classes = this.sought(call);
    if (on && !classes.length) throw { code: 422, message: 'Nothing in this space says what is to be found: no kind has a sentence for it' };
    await this.reads(call, on, classes);
    if (!this.form!.we) return undefined;
    // We's program asks the call itself whether it is to be read, and follows that.
    return this.writer!.write(this.handle.uuid, [{ op: 'update', class: COLLECTION, id: call, set: { autoExtract: on } }]);
  },

  /** Who is heard to be in it. The online status is written for others too, and says for half a minute that somebody is there who has gone. */
  who(this: Part, node: string): string[] | undefined {
    if (!this.signals) return undefined;
    return this.around?.knows ? [...new Set([...(this.there.mineAt(node) ? [this.reader.me] : []), ...this.around.list().filter((s) => s.call?.id === node).map((s) => s.did)])].sort()
      : this.airs === false ? this.there.at(node) : undefined;
  },

  /** Who is at a node now. */
  here(this: Part, node: string): Tree {
    this.placesAsked.delete(node);
    this.placesAsked.add(node);
    for (const old of [...this.placesAsked].slice(0, -KEEP)) this.placesAsked.delete(old);
    this.listen();
    const list = this.who(node);
    const tree = n('GROUP', null, n('NAME', HERE + node), n('OF', 'person'));
    // Somebody was here and went: then the list of who came says nothing any more.
    if (this.around?.left(node)) tree[3].push(n('BEEN'));
    if (list) tree[3].push(n('COUNT', list.length), ...list.map((did) => ref('REF', did)));
    else tree[3].push(pending);
    tree[3].push(this.offers!.here(HERE + node), ...(this.last.get(HERE + node) ?? []));
    return tree;
  },

  /** The calls there are, each with what was found in it and kept. */
  callRefs(this: Part): Tree[] {
    const came = new Map<string, string[]>();
    for (const [id, call] of this.hung.from) if (this.hung.kept.has(id)) came.set(call, [...(came.get(call) ?? []), id]);
    return this.hung.calls.map((id): Tree => ['REF', id, true, (came.get(id) ?? []).map((x) => ref('CAME', x))]);
  },

  hanging(this: Part, g: Group): string[] {
    const { form, hung } = this;
    if (!form) return [];
    if (hung.stale) {
      hung.stale = false;
      this.ask('what hangs on calls', () => this.readHung(form).finally(() => { if (!hung.known) (hung.known = true), this.hungNow(); }));
    }
    const over = g.shape.cls === form.call ? hung.calls.filter((id) => !this.who(id)?.length) : [];
    // The collection the messages are in is no thing of the place.
    const homes = form.we && this.talk?.there && g.shape.cls === COLLECTION ? [this.talk.home, ...(this.talk.before ? [HOME] : [])] : [];
    return [...homes, ...over, ...[...hung.kinds].filter(([id, cls]) => cls === g.shape.cls && !this.judged.get(id)?.keep).map(([id]) => id)];
  },

  /** What has just come and says itself that it hangs on a call does so from its first moment, before all of them are read again. */
  guess(this: Part, links: LinkSeen[], form: TalkForm): void {
    const { hung } = this;
    for (const l of links) for (const { shape } of this.groups?.values() ?? []) {
      if (!shape.properties.some((p) => p.has_value !== undefined && p.path === l.predicate && l.target.endsWith(p.has_value))) continue;
      const id = l.source;
      const mine = (path: string) => links.find((x) => x.source === id && x.predicate === path);
      if (shape.cls === form.call && (!form.we || mine('we://kind')?.target.includes('call'))) hung.calls.includes(id) || hung.calls.push(id);
      else if (shape.cls === form.line && !form.to.held && mine(form.to.path) || links.some((x) => x.predicate === EXTRACTED && x.target === id)) hung.kinds.set(id, shape.cls);
    }
  },

  async readHung(this: Part, form: TalkForm): Promise<void> {
    const { uuid } = this.handle;
    const turn = this.sent.begins();
    const calls = (await this.reader.query(uuid, form.call, { ...(form.we ? { where: { kind: 'call' } } : {}), limit: WHOLE })).rows.map((r) => r.id);
    const kinds = new Map<string, string>();
    // Where a call holds its lines, the spoken ones are left out of every answer already (`unheard`).
    if (calls.length && !form.to.held) for (const { id } of (await this.reader.query(uuid, form.line, { where: { [form.to.name]: calls }, limit: WHOLE })).rows) kinds.set(id, form.line);
    const drawn = await this.reader.links(uuid, { predicate: EXTRACTED });
    const from = new Map(drawn.map((l) => [l.target, l.source]));
    const found = [...from.keys()];
    const of = found.length ? await this.reader.classesOf(uuid, found) : {};
    const kept = new Set<string>();
    const [open, only] = found.length ? await Promise.all([this.finds ? this.found!.suggested() : undefined, this.reader.links(uuid, { predicate: ONLY })]) : [];
    const { seen, known } = this.hung;
    for (const id of found) {
      // The word that it is a suggestion can come a moment after the thing itself: what is new here waits for it.
      const first = seen.get(id) ?? (known ? Date.now() : 0);
      if (open?.has(id)) seen.set(id, 0);
      else seen.set(id, first);
      const fresh = Date.now() - first < SETTLES;
      if (fresh && !open?.has(id)) setTimeout(() => { this.hung.stale = true; this.log.push({ address: '' }); this.tell(); }, SETTLES);
      if (open && !open.has(id) && !fresh && !only!.some((l) => l.source === id)) { kept.add(id); continue; }
      const shape = ownKind([...this.groups!.values()].map((g) => g.shape), of[id]);
      if (shape) kinds.set(id, shape.cls);
    }
    const same = JSON.stringify([this.hung.calls, [...this.hung.kinds], [...this.hung.kept]]) === JSON.stringify([calls, [...kinds], [...kept]]);
    // What is another now is told to who shows it.
    for (const id of new Set([...this.hung.kept, ...kept])) if (kept.has(id) !== this.hung.kept.has(id)) this.log.push({ address: id });
    Object.assign(this.hung, { calls, kinds, kept, from });
    for (const [id, j] of this.judged) if (j.yes !== undefined && j.yes < turn) this.judged.delete(id);
    if (!same) this.hungNow();
  },

  /** The place counts anew, and each kind something hangs in. */
  hungNow(this: Part): void {
    this.log.push({ address: '' });
    for (const [name, g] of this.groups ?? []) if (g.shape.cls === this.form?.call || [...this.hung.kinds.values()].includes(g.shape.cls)) this.log.push({ address: name });
  },
};
