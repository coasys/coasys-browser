/**
 * One AD4M perspective behind the engine's port. The port is asked and answers at once, an executor
 * does not: `open` gives what is known, marked `PENDING` while something is missing, asks for the rest,
 * and reports a change when it is there.
 *
 * What it asks for is what somebody looks at: a count per shape for the space, the records that answer a
 * question (`ask.ts`), the named records for a reference. Whoever asks for more than `WHOLE` records gets
 * so many and `PARTIAL`, with how many there are.
 *
 * `act` takes the same `EMIT ( OP act ( ARG address, ARG action, ARG values ) )` as the node, and nothing
 * else: what a view writes otherwise was made one of these before (`asAct`). It sends only what the CAN of that address holds at that moment, over the line it was given for writing. The executor answers
 * later: that is a `LAST` at the address, with the `TICKET` of the receipt.
 */
import { keptByWe } from '../kinds/builtin';
import { bringCan, bringing, type More, flowCan, flowChange, keptIn, meansOf, nextVersion, notABundle, shapeCan, shapeChange, shapeIn, shutFor, treeIn, type Version, versionTree, VIEWS, viewsCan, WE_KEEPS } from '../dna/dna';
import { Log } from '../engine/log';
import { type Change, type PageSource, part, textOf, type Tree } from '../engine/tree';
import { before, both, type Query, queryOf } from './ask';
import { UNREAD } from '../node/caller';
import { refused, type Signed, type Writer } from '../node/source';
import { latest, putOf, SPOTS, spotsCan, spotTree } from '../map/spots';
import { Literal } from '@coasys/ad4m';
import { readDescription } from '../kinds/describe';
import { choiceOf } from '../kinds/stand';
import { aspectsOf, type Beside, besideOf, type Edit, type Edits, editsIn, type Made, ofNote, ofShape as inShape, reshaped, whyNot, type Word } from '../dna/dna-edit';
import { copies, type Flow, groupOf, insideOf, intoOf, isReference, kindLabel, kindOf, Offers, type PropertyShape, readInto, type Run, runTree, SELF, type Shape, type Tie, tiedTo, valuesFor } from '../kinds/shapes';
import { fileOf, type Json, MARK, MARK_FIELD, MARK_SHAPE, marksOf, SPOT, SPOT_FIELD, SPOT_SHAPE, spotOps, spotsOf, NOTE, noteOf, noteTarget, shapeJson, TUNED, VIEW, VIEW_FIELD, VIEW_SHAPE, viewsOf } from './kinds';
import { bundleDna, className, sayOf as sayIn, flowMore, READY, readyDna } from './dna';
import { byPerson, inRun, keyOf as stepKey, ME, standingIn, wayTo } from '../kinds/stages';
import { type Change as Redress, type Dress, DRESSED, dressOf, recordOf, targets } from './dress';
import { sameName } from './people';
import { DRAFT_NAME, SAYS as PUBLIC } from '../me/public';
import { Around } from './around';
import { talkAt } from '../kinds/talk';
import { COUNTED } from '../panels/unread';
import { CHILD, EXTRACTED, Found, HEARD, NOTHING, ownKind, ONLY, QUIET, RECOGNISED, SKIPPED } from './found';
import coasys from './coasys.json';
import { ANSWERED, answersOf, BEGIN, beginOf, callOf, callValues, CHANNEL, COLLECTION, COMMENT, commentOf, commentOps, HOME, homeValues, isFeed, LINE, MESSAGE, onlySaid, ROOT, SAY, type TalkForm, talkForm, talkOf, TYPED, unheard, HOLDS_TALK, RESPONDS, talkedAbout, threadOf } from './we';
import { EVERY, Glimpse, Presence } from './presence';
import { type Deed, type Hand, LATE, Sent } from './sent';
import { sinceTree } from './since';
import { SINCE } from '../panels/since';
import { clip, titleOf } from '../kinds/names';
import { PLACE, placeName } from '../kinds/place-name';
import { BOOKS, connectsOf, FLOW_GIVES, FLOW_MANY, FLOW_READS, FLOW_SAYS, FLOW_TAKES, givesTarget, type Placed, placeOps, type PlaceShape, placeShape, placesOf, type Runs, runsOf } from './flows';
import type { RpcError } from '../node/rpc';
import { appLink } from '../workspace/goto';
import { authorOf } from '../kinds/botof';
import { type Handle, type LinkSeen, NAMELESS, type Reader, type Row, SCHEME, SPACE } from './reader';
import { KEY_WAIT, POLL_MS, QUIET_MS, stopAsking, waitingForKey, type KeyWaitStatus } from '../app/keywait';

/** The most records one question is answered with. */
export const WHOLE = 1000;
/** Changes of this long are looked at together. After a quiet time the first ones are looked at sooner: one write comes within a few milliseconds. */
const TOGETHER = 200;
const FIRST = 60;
/**
 * What nobody looked at for so long is let go. A space nobody is in stays as it is, and its news are heard: they only say what has to be
 * read again when somebody comes back. It rests, and is not watched any more, when all spaces together hold more than `most` records:
 * those nobody was in for the longest time first.
 */
export const REST = { after: 3 * 60_000, most: 20_000 };
/** Of so many statements it is remembered what was told last. */
const ECHOES = 2000;
/** So many that changed meanwhile are asked for by their names. With more all of the answer is. */
const NAMED = 200;
/** A question that failed is asked again when somebody still looks: after the first rest, and each time after twice as long. */
export const RETRY = { first: 2000, most: 60_000 };
/** Questions and tied groups that are kept, the last ones that were asked. */
const KEEP = 40;
/** The group of the people in a space, and before the address of a node: who is there now. */
const PEOPLE = 'people:';
const HERE = 'here:';
/** So long a new thing found in a call waits for the word whether it is only suggested. */
const SETTLES = 3000;
/** The record a space made with We has about itself, by its class. */
const FACE = 'we://Space';
/** So long after a yes of the node the thing is read again, when no news of it came; and so long after a line broke. */
const TENDS = 1200;
const LOST = 1500;
/** From outside it is looked at again after so long. */
const OUTSIDE = 45_000;
/** The states of a shared space at this executor that are not simply in order. */
const HOW: Record<string, string> = { NEIGHBOURHOOD_CREATION_INITIATED: 'sharing', NEIGHBOURHOOD_JOIN_INITIATED: 'joining', LINK_LANGUAGE_FAILED_TO_INSTALL: 'broken', LINK_LANGUAGE_INSTALLED_BUT_NOT_SYNCED: 'coming', SYNCED: 'in-order' };
/** So many of the last lines of each kind are looked at for what is new. */
const LATELY = 60;
/** Who is where in the space now. */
const AROUND = 'around:';
/** What was found in a call. */
const FOUND = 'found:';
const isDid = (address: string): boolean => address.startsWith('did:');
/** Nobody tells when somebody joins: while the group is looked at it is asked for again. */
const MEMBERS = 10_000;
/** So many people are asked for their names to find those with the same one. */
const NAMES = 200;

const n = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const ref = (symbol: string, id: string): Tree => [symbol, id, true, []];
const pending = n('PENDING');
const refusal = (kind: string, what: string): Tree => n('REFUSAL', null, n('KIND', kind), n('WHAT', what));

/** What a person is, as far as a space can say: each writes it about themselves, elsewhere. */
const PERSON = [n('KIND', 'RECORD'), n('NAME', 'person'), n('LABEL', 'Person'), n('WHAT_FOR', 'Somebody who is in this space, known by their DID'),
  ...[['NAME', 'name', 'What they call themselves. Anybody can take any name.'], ['about', 'about', 'What they say about themselves.'], ['DID', 'DID', 'What they are known by. Nobody else can have it.']].map(([name, label, why]) => n('FIELD', null, n('NAME', name), n('LABEL', label), n('TYPE', 'string'), n('FIXED'), n('WHAT_FOR', why)))];

/** What was promised for something that could not be sent at once, and what it still waits for. */
interface Promised { id?: string; ticket?: number; until?: Promise<boolean> }
interface Group {
  /** Its name in the space: the shape's, or the whole class address when two shapes share a name. */
  name: string;
  shape: Shape;
  count?: number;
  /** When the count was asked for. */
  read?: number;
  staleCount: boolean;
  /** By question. */
  answers: Map<string, Answer>;
  /** Only the records tied to one node: the part of a question that says so, and the predicate it hangs on. */
  tied?: { tie: Tree; path: string; /** Only these of them. */ where?: Record<string, unknown> };
}
/** Which records answer a question. Without `ids` it is on its way. */
interface Answer {
  ask?: Tree;
  query: Query;
  ids?: string[];
  total?: number;
  left: string[];
  /** All of it has to be asked for again, when somebody looks. */
  stale: boolean;
  /** The next time it is asked it is asked whole, and not of the named records only. */
  whole: boolean;
  /** Only these records can be in it now and were not, or the other way, or stand elsewhere. */
  named: Set<string>;
  /** Whether how many there are can be another. */
  recount: boolean;
  /** The predicate of the list it goes by. */
  list?: string;
  /** A change of it was told and nobody has asked since. */
  told: boolean;
  /** When it was looked at last. */
  at: number;
  /** When its reading began; and that of single records, which were asked for again since. */
  read?: number;
  again: Map<string, number>;
}
/** `read`: when the reading of it began. */
interface Held { tree?: Tree | null; stale: boolean; told: boolean; at: number; read?: number }

export class Ad4mSpace implements PageSource {
  /** Those of this page that hold something: together only so much. */
  private static all = new Set<Ad4mSpace>();
  private groups?: Map<string, Group>;
  private offers?: Offers;
  /** The records tied to a node, by the address its CAN gives for them. */
  private tied = new Map<string, Group>();
  private flows: (Flow & { uri: string })[] = [];
  /** The predicates of the fields that flows follow. */
  private followed = new Set<string>();
  private runs: Runs = { of: new Map() };
  /** Whether a record is signed as it says, for those somebody turned around. */
  private proofs = new Map<string, string>();
  /** The shape that says where things stand on a canvas, when the space has one, and what it says of the levels somebody saw. */
  private canvas?: PlaceShape;
  private places = new Map<string, { list: Placed[]; stale: boolean }>();
  /** The views it brings, all versions of them, and which records a model made. */
  private views?: (Version & { file?: string })[];
  private viewsStale = true;
  private files = new Map<string, string>();
  private made = new Map<string, string>();
  private last = new Map<string, Tree[]>();
  private ticket = 0;
  /** How often the shapes changed, which of these was asked for last, and which one the offers are made from. */
  private shapesNow = 1;
  private shapesAsked = 0;
  private shapesRead = 0;
  /** A record's tree, null when the space has none of a known shape there, undefined while it is on its way. */
  private records = new Map<string, Held>();
  /** What I did and the node has not worked in yet. It is never written into what the node said: it lies on it, for whoever looks. */
  private sent = new Sent({ me: '', row: () => undefined, order: () => [] });
  /** A record as it is with mine on it. */
  private shown(id: string): Tree | null | undefined {
    const held = this.records.get(id);
    return this.sent.any ? this.sent.over(id, held?.tree, held?.read ?? 0) : held?.tree;
  }
  /** Records that were let go: when one changes, whoever may still show it is told to look. */
  private dropped = new Set<string>();
  private wanted = new Set<string>();
  private unsorted = new Set<string>();
  /** Those a question went out for and no answer came. */
  private asking = new Set<string>();
  /** Questions under way, and whether each was asked again meanwhile. */
  private busy = new Map<string, boolean>();
  private problems = new Map<string, Tree>();
  /** How often each of these failed one after the other, and when it may be asked again. */
  private waits = new Map<string, { times: number; timer: ReturnType<typeof setTimeout> }>();
  /** Creates nobody knows the end of, from before they are sent: the same one again has the same id, so there can not be two of it. */
  private unsure = new Map<string, { id: string; lost: boolean; going?: Promise<unknown> }>();
  private log = new Log();
  private unwatch?: () => void;
  private seen = { links: [] as LinkSeen[], all: false, timer: 0 as unknown as ReturnType<typeof setTimeout> | 0 };
  private looked = Date.now();
  private swept = Date.now();
  private offGap: () => void;
  /** Who is in it, as far as the executor knows. */
  private members?: { list: string[]; at: number };
  private membersTimer?: ReturnType<typeof setInterval>;
  private peopleAt = 0;
  /** Everybody whose name was asked for here, and what they said. */
  private people = new Set<string>();
  private presence?: Presence;

  constructor(private reader: Reader, public handle: Handle, private changed: () => void, private writer?: Writer, private renamed: () => void = () => {}) {
    this.sent = new Sent({
      me: reader.me,
      row: (kind, row) => { const g = this.groups?.get(kind); return g && this.toTree(g, row); },
      order: (kind) => this.groups?.get(kind)?.shape.properties.map((p) => p.name ?? '') ?? [],
    });
    // Another person's client may have written while this one was away.
    this.offGap = reader.onGap(() => { if (this.unwatch) this.missed(); if (this.unwatchName) this.askName(); if (this.unwatchLook) this.askLook(); });
  }

  /** The node of who joins calls a space by its address. Nobody reads that: it has the name its own record gives it, once that came. */
  private get name(): string {
    if (!this.handle.name.startsWith(SCHEME)) return this.handle.name;
    if (!this.unwatchName) {
      this.unwatchName = this.reader.watch(this.handle.uuid, (l) => { if (l.predicate === SPACE.name || l.predicate === SPACE.url) this.nameTimer ||= setTimeout(() => ((this.nameTimer = 0), this.askName()), TOGETHER); });
      this.askName();
    }
    return this.called ?? NAMELESS;
  }
  private called?: string;
  private unwatchName?: () => void;
  private nameTimer: ReturnType<typeof setTimeout> | 0 = 0;
  private askName(): void {
    this.ask('name', async () => {
      const now = await this.reader.spaceName(this.handle.uuid, this.handle.sharedUrl ?? this.handle.name);
      if (!now || now === this.called) return;
      this.called = now;
      this.log.push({ address: '' });
      this.renamed();
    }, () => this.askName());
  }

  /**
   * What its colour, its ground and its orb are worked out from: the same at everybody, as people say "the violet one". A uuid is
   * another one at each node. So it is the uuid at who made it, which stands in the space's own record; that one keeps what they saw
   * when they share it. A shared space without that record goes by its address.
   */
  private get look(): string {
    const { uuid, sharedUrl, name } = this.handle;
    if (!sharedUrl) return (this.begun = true), uuid;
    if (!this.unwatchLook) {
      this.unwatchLook = this.reader.watch(uuid, (l) => { if (l.author) this.passed?.(l.author); if (!this.looks && (l.predicate === SPACE.uuid || l.predicate === SPACE.url)) this.lookTimer ||= setTimeout(() => ((this.lookTimer = 0), this.askLook()), TOGETHER); });
      this.askLook();
    }
    return this.looks ?? (this.begun || (this.looks === undefined && !name.startsWith(SCHEME)) ? uuid : sharedUrl);
  }
  /** Over what it is shared, in words. Empty: the node did not say. */
  private over?: Awaited<ReturnType<NonNullable<Reader['over']>>> | null;
  /** A statement came or went, and who made it. For who shows that something moves. */
  passed?: (author: string) => void;
  /** What the executor said of how it stands (`perspective.status`), when that was asked for here. */
  stated?: (status: unknown) => void;
  private askOver(): void {
    this.ask('over', async () => {
      // A node that may not say it leaves the line out: nothing is asked again.
      this.over = (await this.reader.over!(this.handle.uuid).catch(() => undefined)) ?? null;
      if (this.over) this.log.push({ address: '' });
    });
  }
  /** `null`: its record does not say. */
  private looks?: string | null;
  /** It was only mine while this page was open. */
  private begun = false;
  private unwatchLook?: () => void;
  private lookTimer: ReturnType<typeof setTimeout> | 0 = 0;
  private askLook(): void {
    this.ask('look', async () => {
      const before = this.look;
      this.looks = (await this.reader.spaceLook(this.handle.uuid, this.handle.sharedUrl!)) ?? null;
      if (this.look === before) return;
      this.log.push({ address: '' });
      this.renamed();
    }, () => this.askLook());
  }

  private get address(): string {
    return this.handle.sharedUrl ?? `ad4m://perspective/${this.handle.uuid}`;
  }
  dispose(): void {
    Ad4mSpace.all.delete(this);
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
  }

  /** The class of a record. One that is not known here is asked for: everybody has to say the same. */
  async kindOf(id: string): Promise<string | undefined> {
    const known = this.groups?.get(String(part(this.shown(id) ?? n(''), 'OF')?.[1] ?? ''))?.shape.cls;
    if (known) return known;
    const names = (await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? [];
    return [...(this.groups?.values() ?? [])].find((g) => names.includes(g.shape.cls) || names.includes(g.shape.name))?.shape.cls;
  }

  /**
   * Of which kind a call is, for the name of its room: of the kind calls have here, also while its record can not be read yet. Without that whoever began
   * one was at times in another room than those who came to it: each on the list of the other, and no line ever tried.
   */
  callKind = async (id: string): Promise<string | undefined> => (await this.kindOf(id).catch(() => undefined)) ?? this.form?.call;

  // ---- the port ----

  open(address: string, ask?: Tree): Tree | null {
    if (ask?.[0] === 'DESCRIBE') return this.describe(address);
    // The head of a group as it is known: what may be made in it, and nobody is asked for its records.
    if (address && this.groups?.has(address) && ask?.[3].length === 1 && part(ask, 'LIMIT')?.[1] === 0) {
      const head = this.head(this.groups.get(address)!);
      const can = this.canOf(address);
      return can && this.canWrite ? n('GROUP', null, ...head[3], can) : head;
    }
    if (address === '' && ask && part(ask, 'LIMIT')?.[1] === 0) return part(ask, 'FACE') && this.lookFrom(), this.itself();
    if (address === AROUND) return this.everywhere();
    this.looked = Date.now();
    if (this.staleShapes) this.loadShapes();
    if (address === '') return this.space();
    if (isDid(address)) return this.person(address);
    if (address === PEOPLE && this.social) return this.everybody(ask);
    if (address.startsWith(HERE) && this.signals) return this.here(address.slice(HERE.length));
    if (address === VIEWS) return this.brings();
    if (address === SPOTS) return this.spotted();
    if (address.startsWith(SINCE)) return this.since(address.slice(SINCE.length));
    if (address.startsWith(FOUND) && this.finds) return this.finding(address.slice(FOUND.length));
    const group = this.groups?.get(address) ?? this.into(address);
    if (group) {
      const tree = this.answer(group, ask);
      const can = this.canOf(address);
      if (can && this.canWrite) tree[3].splice(2, 0, can);
      tree[3].push(...(this.last.get(address) ?? []));
      return tree;
    }
    const record = this.record(address);
    const of = record?.[3].find((c) => c[0] === 'OF')?.[1];
    if (record && of && ask && part(ask, 'PROOF')) return ['RECORD', address, false, [...record[3], this.proof(address)]];
    if (!record || !of) return record;
    const runs = this.standing(address, String(of), false);
    const about = [...record[3].filter((c) => c[0] !== 'CAN'), ...(this.signals ? [ref('HERE', HERE + address)] : []), ...(this.made.has(address) ? [n('MADE_WITH', this.made.get(address)!)] : []), ...runs.map(runTree), ...this.placed(address), ...this.marked(address, record)];
    if (this.books().includes(String(of))) return ['RECORD', address, false, [...about, ref('CAN', address)]];
    const can = this.withPlaces(this.withTalk(this.withoutSaid(String(of), this.offers!.record(String(of), address, clip(titleOf(record), 80), runs, this.reader.me)), record), address);
    return ['RECORD', address, false, this.canWrite ? [...about, can, ...(this.last.get(address) ?? [])] : [...about, ref('CAN', address), ...this.shows(can[3])]];
  }

  // ---- what it says about itself ----

  /** AD4M keeps a hint for a shape, a field and a flow. It keeps none for a space, and nobody who keeps its rules. */
  private describe(address: string): Tree {
    if (!this.groups || this.staleShapes) this.loadShapes();
    if (!this.groups) return n('DESCRIPTION', address, this.problems.get('shapes') ? n('MISSING', String(part(this.problems.get('shapes')!, 'WHAT')?.[1])) : pending);
    if (address === PEOPLE || isDid(address) || address === 'person') return n('DESCRIPTION', address, ...(address === PEOPLE ? [n('KIND', 'GROUP'), n('NAME', 'person'), n('LABEL', 'People'), n('WHAT_FOR', 'Who is in this space'), n('EACH', null, ...PERSON)] : PERSON));
    const shapes = new Map([...this.groups].map(([name, g]) => [name, g.shape]));
    const tie = readInto(address);
    const of = this.groups.has(address) ? address : tie && this.offers!.tie(tie[0])?.of;
    if (of) return groupOf(address, of, shapes, this.flows);
    if (address) {
      const record = this.record(address);
      const kind = record && part(record, 'OF')?.[1];
      return kind ? n('DESCRIPTION', address, ...kindOf(String(kind), shapes, this.flows)) : record && part(record, 'PENDING') ? n('DESCRIPTION', address, pending) : refusal('not-found', address);
    }
    const shared = Boolean(this.handle.sharedUrl);
    const draft = this.isDraft;
    return n('DESCRIPTION', '', n('KIND', shared ? 'NEIGHBOURHOOD' : 'PERSPECTIVE'), n('NAME', draft ? PUBLIC.title : this.name),
      n('FIELD', null, n('NAME', 'NAME'), n('LABEL', 'name'), n('TYPE', 'string'), n('REQUIRED'), n('WHAT_FOR', 'What this space is called on your node. Others may call it something else.'), ...(this.writer?.renames(this.handle.uuid) && !draft ? [] : [n('FIXED')])),
      n('FIELD', null, n('NAME', 'ADDRESS'), n('LABEL', 'address'), n('TYPE', 'string'), n('FIXED'), n('WHAT_FOR', shared ? 'Whoever has it can join.' : 'Only your own node knows it.')),
      ...insideOf(shapes, this.books()).map((i) => (this.onlySaid(textOf(i, 'NAME')!) ? ['INSIDE', i[1], i[2], [...i[3].filter((c) => c[0] !== 'IS'), n('IS', MESSAGE)]] as Tree : i)),
      shared ? n('KEPT_BY', 'group', n('WHAT', 'Every member can change the kinds of things here: no other rule is checked by the node today')) : n('KEPT_BY', 'me'),
      n('MISSING', 'what this space is for'));
  }
  /** Whether things of a kind are nothing but talk here: they stand in the chat, on no map, and are made by saying something. */
  private onlySaid = (name: string): boolean => onlySaid([...(this.groups?.values() ?? [])].map((g) => g.shape)).includes(this.groups?.get(name)?.shape.cls ?? '');
  /** Shapes whose records are about other records, and are shown at those. */
  private books = (): string[] => [...(this.groups ?? [])].filter(([, g]) => BOOKS.includes(g.shape.cls) || g.shape.cls === VIEW || g.shape.cls === MARK || g.shape.cls === SPOT || g.shape.cls.startsWith('ad4m://') || g.shape === this.canvas?.shape).map(([name]) => name);

  private proof(id: string): Tree {
    const known = this.proofs.get(id);
    if (known) return n('PROOF', known);
    this.ask(`proof ${id}`, async () => void this.proofs.set(id, await this.reader.proof(this.handle.uuid, id)));
    return this.problems.has(`proof ${id}`) ? n('PROOF', 'unknown') : n('PROOF', null, pending);
  }

  // ---- where the items of a level stand ----

  /** A level that has an address in the space: the space, and a record. A group has none, so nothing can be said about it. */
  private levelOf = (address: string): string | undefined => (address === '' ? SELF : this.records.get(address)?.tree ? address : undefined);
  private placed(address: string): Tree[] {
    const level = this.canvas && this.levelOf(address);
    if (!level) return [];
    const had = this.places.get(level);
    if (!had || had.stale) {
      this.places.set(level, { list: had?.list ?? [], stale: false });
      this.ask(`places ${level}`, async () => {
        this.places.set(level, { list: await placesOf(this.reader, this.handle.uuid, this.canvas!, level), stale: false });
        this.log.push({ address });
      });
    }
    return had?.list.length ? [n('PLACES', null, ...had.list.map((p) => n('PLACE', null, n('NODE', this.nameAt(p.node)), n('X', p.x), n('Y', p.y), n('BY', p.by), n('AT', p.at))))] : [];
  }
  /** A group has no address of its own in a space: what stands for it is the address of its class. */
  private nameAt = (node: string): string => [...this.groups!.values()].find((g) => g.shape.cls === node)?.name ?? node;
  /** With what one can say to a suggestion. */
  private withPlaces(can: Tree, id?: string): Tree {
    if (id !== undefined && this.finds && this.maybe(id)) can = [can[0], can[1], can[2], [action('keep', 'judge', 'Keep'), action('skip', 'judge', 'Skip'), ...can[3]]];
    else if (id !== undefined && this.finds && this.hung.kept.has(id)) can = [can[0], can[1], can[2], [action('only', 'judge', 'Only in the call'), ...can[3]]];
    if (!this.canvas) return can;
    const p = (name: string, type: string, ...more: Tree[]) => n('PARAM', null, n('NAME', name), n('TYPE', type), n('LABEL', name), ...more);
    return ['CAN', can[1], true, [...can[3], n('ACTION', null, n('NAME', 'place'), n('KIND', 'place'), n('LABEL', 'Move'), n('PARAMS', null, p('node', 'string', n('REQUIRED')), p('x', 'number', n('REQUIRED')), p('y', 'number', n('REQUIRED'))))]];
  }

  /** The offers are of shapes as they were: until others are read, nothing may be sent by them. */
  private get staleShapes(): boolean {
    return this.shapesRead !== this.shapesNow;
  }

  private get canWrite(): boolean {
    return Boolean(this.offers && this.writer?.may(this.handle.uuid).open);
  }

  /** Whether other shapes may be here than those the offers are made from. */
  private get unsettled(): boolean {
    return this.staleShapes || this.seen.all || this.seen.links.some(ofShape);
  }
  /** What was asked for meanwhile, in turn, with the id and the ticket it was promised. */
  private waiting: { action: Tree; id: string; ticket: number; until?: Promise<boolean> }[] = [];
  /**
   * What may be done here is being read again. That is common right after a space was shared: the node then tells of every
   * link of its shapes once more. Nothing is sent by the old offers: it is looked at again once the new ones are there.
   */
  private hold(action: Tree, as?: Promised): Tree {
    if (this.staleShapes) this.loadShapes();
    const problem = this.problems.get('shapes');
    if (problem) return problem;
    const [op] = action[3];
    const [address, name] = op[1] === 'act' ? [String(op[3][0]?.[1] ?? ''), op[3][1]?.[1]] : ['', undefined];
    const same = JSON.stringify(action);
    const does = this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name)?.[3][1][1];
    // One that waited before it could be sent waits on, with what it was promised.
    if (as?.id !== undefined) return this.waiting.push({ action, id: as.id, ticket: as.ticket!, until: as.until }), n('RECEIPT', as.id, n('TICKET', as.ticket!));
    const id = OWN.includes(String(does)) ? address : (this.waiting.find((w) => JSON.stringify(w.action) === same)?.id ?? newId());
    const ticket = ++this.ticket;
    this.waiting.push({ action, id, ticket, until: as?.until });
    this.told(address, name, ticket, pending);
    return n('RECEIPT', id, n('TICKET', ticket));
  }
  /** The shapes were read, or could not be. */
  private settled(): void {
    if (!this.waiting.length) return;
    const problem = this.problems.get('shapes');
    // What came and was not looked at yet is looked at soon, and this is called again then.
    if (!problem && this.unsettled) return void (this.staleShapes && this.loadShapes());
    for (const { action, id, ticket, until } of this.waiting.splice(0)) {
      const out = problem ?? this.act(action, { id, ticket, until });
      if (out[0] !== 'REFUSAL') continue;
      const [op] = action[3];
      this.told(op[1] === 'act' ? String(op[3][0]?.[1] ?? '') : '', op[3][1]?.[1], ticket, out);
    }
  }
  private told(address: string, name: Tree[1] | undefined, ticket: number, outcome: Tree, label = String(name ?? '')): void {
    const had = (this.last.get(address) ?? []).filter((l) => l[3][2][1] !== ticket && (l[3][3][0] === 'PENDING' || (l[3][3][0] !== 'OK' && l[3][1][1] !== name))).slice(0, 4);
    const last = n('LAST', null, n('ACTION', label), n('NAME', name ?? ''), n('TICKET', ticket), outcome);
    this.last.set(address, [last, ...had]);
    this.log.push({ address, last }, { address });
  }

  /** `as`: it waited, and this was promised for it. */
  act(action: Tree, as?: Promised): Tree {
    const what = action[3][0];
    const may = this.writer?.may(this.handle.uuid);
    if (!may?.open) return refusal('read-only', `${what ? `${what[0]} ${String(what[1] ?? '')}` : 'This'}: ${may ? `${may.what}, ` : ''}“${this.name}” is open for reading only`);
    if (action[0] !== 'EMIT' || !what) return refusal('malformed', 'an action is EMIT with one operation');
    if (what[1] === 'act' && what[3][0]?.[1] === AROUND) return this.beAround(what);
    if (this.unsettled) return this.hold(action, as);
    const acts = what[0] === 'OP' && what[1] === 'act';
    const [address, name] = acts ? [String(what[3][0]?.[1] ?? ''), String(what[3][1]?.[1] ?? '')] : ['', ''];
    const given = new Map<string, unknown>();
    if (acts && !treeIn(action)) for (const e of what[3][2]?.[3][0]?.[3] ?? []) given.set(String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => v[1]) : e[3][1]?.[1]);
    const offer = name && this.canOf(address)?.[3].find((a) => a[0] === 'ACTION' && a[3][0][1] === name);
    if (!offer) return refusal('not-found', `${name || `${what[0]} ${String(what[1] ?? '')}`}: not an action of ${address || 'this space'}`);
    if (offer[3][1][1] === 'copy') return refusal('not-supported', 'this is for copying, nothing is sent');
    if (name === BEGIN) return this.beginTalk(as);
    if (offer[3][1][1] === 'rules') return name === 'flow' ? this.flow(treeIn(action, 'FLOW'), as) : name === 'bring' ? this.bring(treeIn(action, 'BUNDLE'), as) : this.kind(shapeIn(action), as);
    // Of an edit, and of how it looks, what is given empty is taken away.
    const values = valuesFor(offer, given, name === 'edit' || name === 'look');
    if (typeof values === 'string') return refusal('invalid', values);
    if (address === VIEWS) return this.install(name!, values, as);
    if (address === SPOTS) return this.putSpots(values, as);
    const does = String(offer[3][1][1]);
    if (does === 'back') return this.steps(address, 'Put back', 'back', address, as, () => this.putBack(address));
    const same = JSON.stringify([address, name, values]);
    const again = this.unsure.get(same);
    // What is a step of its own is asked for once too, and a new place has an id of its own.
    const own = OWN.includes(does);
    const made = again?.id ?? (own ? undefined : as?.id) ?? newId();
    const id = own ? address : made;
    const label = String(offer[3].find((c) => c[0] === 'LABEL')![1]);
    const of = (g?: string) => this.groups!.get(g ?? '')!.shape.cls;
    const kind = String(this.shown(address)?.[3][0][1] ?? '');
    const [through, to] = readInto(address) ?? [name!, address || SELF];
    const tie = this.offers!.tie(through);
    const been = address.startsWith(HERE) ? address.slice(HERE.length) : undefined;
    const node = this.groups!.get(String(values.node ?? ''))?.shape.cls ?? String(values.node ?? '');
    const at = this.levelOf(address);
    const list = name === COMMENT && does === 'say' ? answersOf(this.groups!.get(kind)!.shape)?.name : undefined;
    const ops = name === SAY && does === 'say' ? [{ op: 'create', class: LINE, id, values: { ...values, source: 'typed' }, parent: { id: this.talk!.home, relation: 'children', model: COLLECTION } }]
      : does === 'say' ? commentOps(id, newId(), String(values.textContent), address, of(kind), list)
      : does === 'place' ? placeOps(this.canvas!, at!, this.places.get(at!)?.list.find((p) => p.node === node), node, String(this.records.get(node)?.tree?.[3][0][1] ?? ''), Number(values.x), Number(values.y), made) : [];
    if (does === 'place' && !again?.going) this.move(at!, node, Number(values.x), Number(values.y));
    const op =
      been !== undefined || does === 'judge' || does === 'find' || does === 'step' || does === 'place' || does === 'say' || does === 'look' || does === 'rename' || !address && name === 'edit' ? undefined
      : through === name && /\.(put|take)$/.test(name!) && !tie ? { op: 'update', class: of(kind), id: address, [name!.endsWith('put') ? 'add' : 'remove']: Object.fromEntries(Object.entries(values).map(([k, v]) => [k, [v]])) }
      : name === 'delete' ? { op: 'delete', class: of(kind), id }
      : name === 'edit' ? { op: 'update', class: of(kind), id, set: values }
      : address === '' && name === 'call' ? { op: 'create', class: COLLECTION, id, values: callValues(values) }
      : !tie ? { op: 'create', class: of(address), id, values }
      : tie.held ? { op: 'create', class: of(tie.of), id, values, parent: { id: to, relation: tie.field.name, model: of(tie.name.slice(0, tie.name.lastIndexOf('.'))) } }
      : { op: 'create', class: of(tie.of), id, values: { ...values, [tie.field.name!]: to } };
    // Who writes a line into something typed it, unless it says otherwise: We tells the two apart, and so do its readers. A text that stands by itself is none.
    if (op && 'values' in op && op.values && 'parent' in op && op.class === LINE && !op.values.source) op.values = { ...op.values, source: 'typed' };
    const ticket = as?.ticket ?? ++this.ticket;
    const say = (outcome: Tree) => this.told(address, name!, ticket, outcome, label);
    say(pending);
    // Seen at once, and taken back when the node says no. Pressed twice it is there once.
    const hand = again?.going ? undefined : this.lay(op ? [op] : does === 'say' ? ops : [], does === 'judge' && name !== 'only' ? [address] : does === 'find' && name === 'all' ? this.found!.at(address.slice(FOUND.length)).open : [], name !== 'skip');
    const uuid = this.handle.uuid;
    // One entry of a list: the same twice is the same once, so it does not matter that somebody else wrote just then.
    const twice = ['put', 'take'].includes(String(offer[3][1][1]));
    const write = async (left = 5): Promise<unknown> => {
      try {
        if (op?.class === COLLECTION && name === 'call') {
          const root = await this.root().catch(() => undefined);
          if (root) Object.assign(op, { parent: { id: root, relation: 'children', model: COLLECTION } });
        }
        if (name === SAY && does === 'say') await this.makeHome();
        if (name === 'delete' || (does === 'judge' && name === 'keep')) await this.remember(address, name === 'keep');
        return await (op || ops.length ? this.writer!.write(uuid, op ? [op] : ops).then((done) => (name === 'edit' ? this.owned(address, Object.keys(values)).then(() => done)
          // The line is saved: that it counts in a thread is We's bookkeeping, and no reason to say it was not.
          : name === COMMENT && does === 'say' && !list ? this.writer!.state(uuid, [threadOf(address, id)]).then(() => done, () => done) : done)) : does === 'judge' ? (name === 'only' ? this.writer!.note(uuid, address, ONLY, () => 'coasys://yes') : this.judge(address, name === 'keep')) : does === 'find' ? this.find(address.slice(FOUND.length), name!) : does === 'step' ? this.step(address, offer, values) : does === 'rename' ? this.callBy(String(values.NAME ?? '')) : does === 'look' ? this.redress(values) : this.writer!.rename(uuid, String(values.NAME)));
      } catch (e) {
        if (!twice || !left || (e as RpcError).code !== 409) throw e;
        await new Promise((r) => setTimeout(r, 40 + Math.random() * 120));
        return write(left - 1);
      }
    };
    // Pressed twice before an answer came: it is sent once, and both are told how that went.
    // What is done to a thing that is still being saved waits for that, and so does what is done to the same thing right after.
    const first = [own ? address : this.sent.makes(to) ? to : ''].flatMap((at) => this.line.get(at) ?? []);
    const going = again?.going ?? (been !== undefined ? this.there[name as 'put' | 'take'](been) : first.length || as?.until ? Promise.allSettled(first).then(() => as?.until ?? true).then((yes) => (yes ? write() : Promise.reject({ code: 0, message: 'It was not sent' } satisfies RpcError))) : write());
    if (!again?.going && (op || ops.length)) {
      const mine = going.catch(() => {});
      this.line.set(id, mine);
      void mine.then(() => this.line.get(id) === mine && this.line.delete(id));
    }
    const lost = Boolean(again?.lost);
    const once = id !== address || ['step', 'place', 'judge', 'find'].includes(does);
    if (once) this.unsure.set(same, { id: made, lost, going });
    const over = () => void (this.unsure.get(same)?.going === going && this.unsure.delete(same));
    void going.then(
      () => (over(), hand?.yes(), say(n('OK'))),
      (e: RpcError) => {
        // Without a line it was not sent: the first try is as open as before.
        if (e.lost || (!e.code && lost)) this.unsure.get(same)?.going === going && this.unsure.set(same, { id: made, lost: true });
        else over();
        // Sent again, and it is there: the first one was saved.
        if (e.code === 409 && lost) hand?.yes();
        else if (e.lost) hand?.lost();
        else hand?.no();
        say(e.code === 409 && lost ? n('OK') : refused({ ...e, message: e.message.replace(/^op \d+: /, '') }));
      },
    ).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  }

  // ---- what I did, before the node has worked it in ----

  /** The last write to each thing that is being saved. */
  private line = new Map<string, Promise<unknown>>();
  /** What I said of a suggestion. `yes`: the turn at which the node had done it. */
  private judged = new Map<string, { keep: boolean; yes?: number; lost?: boolean }>();
  /** Votes and steps, what others have to say too, and what somebody else would lose are not here: these are seen when the node has done them. */
  private deeds(ops: object[]): Deed[] {
    const named = (cls: string) => [...this.groups!].find(([, g]) => g.shape.cls === cls)?.[0];
    return (ops as { op: string; class: string; id: string; values?: Record<string, unknown>; set?: Record<string, unknown>; add?: Record<string, unknown[]>; remove?: Record<string, unknown[]>; parent?: { id: string; relation?: string; model?: string; predicate?: string } }[]).flatMap(({ op, class: cls, id, values, set, add, remove, parent }): Deed[] => {
      const kind = named(cls);
      if (!kind) return [];
      const of = parent && (parent.model ? named(parent.model) : textOf(this.shown(parent.id) ?? n(''), 'OF'));
      if (op === 'create') return [{ id, kind, made: { values: values ?? {} } }, ...(of ? [{ id: parent!.id, kind: of, add: { [parent!.relation ?? RESPONDS.name!]: [id] }, quiet: true }] : [])];
      if (op === 'delete') return [{ id, kind, ...(textOf(this.shown(id) ?? n(''), 'BY') === this.reader.me ? { gone: true } : {}) }];
      return [{ id, kind, ...(set ? { set } : {}), ...(add ? { add } : {}), ...(remove ? { remove } : {}) }];
    });
  }
  private lay(ops: object[], judged: string[], keep: boolean): { yes(): void; no(): void; lost(): void } | undefined {
    const deeds = this.deeds(ops);
    for (const id of judged) {
      const [kind, mark] = [textOf(this.shown(id) ?? n(''), 'OF'), this.found!.mark(id)];
      if (!kind || !mark) continue;
      this.judged.set(id, { keep });
      // How far it is no model says (`judge`): it is not seen for a moment either.
      const says = keep && mark.kind === 'create' ? this.saysHow(kind) : undefined;
      if (says && mark.values.some(([p]) => p === says.path)) deeds.push({ id, kind, set: { [says.name]: null } });
      else if (keep) deeds.push({ id, kind });
      else if (mark.kind === 'create') deeds.push({ id, kind, gone: true });
    }
    if (!deeds.length && !judged.length) return undefined;
    const hand: Hand = this.sent.begin(deeds);
    const tell = () => {
      for (const d of hand.mine) this.log.push({ address: d.id, ...(this.shown(d.id) ? {} : { gone: d.kind }) }, { address: d.kind });
      for (const call of judged.length ? this.hung.calls : []) this.log.push({ address: FOUND + call });
      if (judged.length || hand.mine.some((d) => d.made || d.gone)) this.log.push({ address: '' });
      this.tell();
      this.tend();
    };
    const said = (how: { yes?: number; lost?: boolean } | undefined) => { for (const id of judged) { const j = this.judged.get(id); if (!j) continue; if (how) Object.assign(j, how); else this.judged.delete(id); } if (judged.length) this.hung.stale = true; tell(); };
    tell();
    // Then it is said that it is still on its way.
    if (deeds.length) setTimeout(() => hand.mine.some((d) => d.yes === undefined && this.sent.all.includes(d)) && tell(), LATE + 20);
    return { yes: () => (this.sent.yes(hand), said({ yes: this.sent.begins() })), no: () => (this.sent.no(hand), said(undefined)), lost: () => (this.sent.lost(hand), said({ lost: true }), this.askAfter()) };
  }
  /** A line broke: what became of mine is asked by its name, once there is a line again. */
  private askAfter(): void {
    setTimeout(() => {
      for (const id of this.sent.back()) this.want(id);
      for (const j of this.judged.values()) if (j.lost) Object.assign(j, { lost: false, yes: this.sent.begins() }), (this.hung.stale = true), this.found?.heard([], true);
      this.tell();
      this.tend();
    }, LOST);
  }
  private tending?: ReturnType<typeof setTimeout>;
  /** Mostly the node tells of the change and it is read then. Where it did not, it is read all the same. */
  private tend(): void {
    this.tending ||= setTimeout(() => {
      this.tending = undefined;
      for (const id of this.sent.tend((id) => this.records.get(id)?.read ?? 0)) this.want(id);
      if (this.sent.any) this.tend();
    }, TENDS);
  }
  /** What is only suggested, as far as I have not said yes or no to it. */
  private maybe = (id: string) => (this.judged.has(id) ? undefined : this.found!.mark(id));

  // ---- what it is made of: its views and its kinds ----

  /** The views of the space, with the text of each as far as it is here. */
  private brings(): Tree {
    const shape = [...(this.groups?.values() ?? [])].some((g) => g.shape.cls === VIEW);
    if (shape && this.viewsStale && !this.problems.has(VIEWS)) {
      this.viewsStale = false;
      this.ask(VIEWS, async () => {
        this.views = await viewsOf(this.reader, this.handle.uuid);
        this.log.push({ address: VIEWS });
      }, () => { this.viewsStale = true; });
    }
    const tree = n('GROUP', null, n('NAME', VIEWS), n('OF', 'view'));
    if (!this.groups || (shape && !this.views)) tree[3].push(this.problems.get(VIEWS) ?? pending);
    const no = this.fixed();
    tree[3].push(no ? shutFor(no) : viewsCan());
    for (const v of shape ? (this.views ?? []) : []) {
      const body = v.body ?? this.files.get(v.file!);
      if (body === undefined) this.fetch(v.file!);
      tree[3].push(versionTree({ ...v, body }));
    }
    tree[3].push(...(this.last.get(VIEWS) ?? []));
    return tree;
  }
  /** A file is what it is for ever: it is read once. */
  private fetch(at: string): void {
    const key = `file ${at}`;
    if (this.busy.has(key) || this.problems.has(key)) return;
    this.ask(key, async () => {
      this.files.set(at, await this.reader.file(at));
      this.log.push({ address: VIEWS });
    });
  }
  /** Something that is sent in more than one step: a receipt now, and the answer to its ticket when all of it is done. */
  private steps(address: string, label: string, name: string, id: string, as: { ticket?: number } | undefined, work: () => Promise<unknown>): Tree {
    const ticket = as?.ticket ?? ++this.ticket;
    const say = (outcome: Tree) => this.told(address, name, ticket, outcome, label);
    say(pending);
    void work().then(() => say(n('OK')), (e: RpcError) => say(refused({ ...e, code: e.code ?? 0, message: e.message.replace(/^op \d+: /, '') }))).then(() => this.tell());
    return n('RECEIPT', id, n('TICKET', ticket));
  }
  /** Our own shapes come into a space with the first thing that needs them. */
  private async need(shape: Json): Promise<void> {
    if ([...this.groups!.values()].some((g) => g.shape.cls === shape.target_class)) return;
    await this.writer!.register(this.handle.uuid, [shape]);
    this.shapesNow++;
  }
  private install(name: string, values: Record<string, unknown>, as?: Promised): Tree {
    const id = as?.id ?? newId();
    const v = nextVersion(keptIn(this.brings()), name, values, { id, key: id, by: this.reader.me, at: new Date().toISOString() });
    if (typeof v === 'string') return refusal('invalid', v);
    if ([...this.groups!.values()].some((g) => g.shape.cls === VIEW) && !this.views) return refusal('unavailable', 'The views of this space are being read: try once more in a moment');
    return this.steps(VIEWS, name === 'remove' ? 'Take a view away' : 'Put a view in', name, id, as, async () => {
      await this.need(VIEW_SHAPE);
      // Without a language for files the text stands in the record.
      const file = v.body ? await this.writer!.file(fileOf(v.name, v.body)).catch((e: RpcError) => (console.warn('a file for a view', e.message), undefined)) : undefined;
      if (file) this.files.set(file, v.body!);
      await this.writer!.write(this.handle.uuid, [{ op: 'create', class: VIEW, id, values: { name: v.name, key: v.key, version: v.version, ...(v.whatFor ? { whatFor: v.whatFor } : {}), ...(file ? { file } : v.body ? { body: v.body } : {}), ...(v.gone ? { gone: true } : {}), ...(v.madeWith ? { madeWith: v.madeWith } : {}) } }]);
      this.views = [{ ...v, ...(file ? { file, body: undefined } : {}) }, ...(this.views ?? [])];
      this.viewsStale = true;
    });
  }
  /** Why this session can not change what can be here, or nothing. */
  private fixed(): string {
    const may = this.writer?.may(this.handle.uuid);
    if (!may) return 'This page has no line to your node that could change something: it can only read here';
    if (!may.open) return 'You connected to look only, or your node lets you do no more here: what can be here can not be changed with this connection';
    return this.writer!.shapes(this.handle.uuid) ? '' : 'You may write things here. This connection was not given the right to change what can be here';
  }
  /** What everybody in it knows this space by: a kind somebody makes has the same address on every node. */
  private get known(): string {
    return this.handle.sharedUrl?.replace(/^\w+:\/\//, '') ?? this.handle.uuid;
  }
  private kindsNow = () => new Map([...this.groups!].map(([name, g]) => [name, g.shape]));
  /**
   * Shapes are written whole. Somebody else may write one between our reading and our writing, and then the field one of us
   * added is gone: so it is looked again a moment later whether ours are there, and if not they are added to what is there now.
   */
  private async registered(make: () => Promise<Json[]>): Promise<Map<string, Json>> {
    const { uuid } = this.handle;
    for (let left = 4; ; left--) {
      const wanted = await make();
      if (wanted.length) await this.writer!.register(uuid, wanted);
      if (wanted.length) await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
      const now = (await this.writer!.shapesNow(uuid)) as Map<string, Json>;
      const names = (j?: Json) => new Set((j?.properties as { name?: string }[] | undefined)?.map((p) => p.name));
      if (wanted.every((w) => { const has = names(now.get(w.target_class)); return [...names(w)].every((x) => has.has(x)); })) return now;
      if (!left) throw { code: 409, message: 'Somebody else changes the same kind at this moment. Look what is there now, and try once more' };
    }
  }
  /** It was this page that changed the kinds: it tells who reads a call for them. */
  private mine = false;
  /** The shapes are others now: whoever looks gets them. */
  private reshape(): void {
    this.mine = true;
    this.shapesNow++;
    this.loadShapes();
  }
  /** A new kind, or more fields for one. What was there stays as the node has it. */
  private kind(t?: Tree, as?: { ticket?: number }): Tree {
    const it = t && editsIn(t);
    const edits = it?.edits;
    const name = t ? textOf(t, 'NAME') ?? '' : '';
    if (edits && it.only) return this.steps('', 'Change a model', 'shape', name, as, async () => { await this.edit(name, edits); this.reshape(); });
    const change = it ? shapeChange(it.rest, this.kindsNow(), this.books()) : 'A kind is a SHAPE';
    if (typeof change === 'string') return refusal('invalid', change);
    const ofWe = change.had && keptByWe(change.had.cls);
    if (ofWe && change.add.length) return refusal('invalid', `“${change.label || change.name}” ${WE_KEEPS}`);
    const { uuid } = this.handle;
    return this.steps('', 'New kind of thing', 'shape', change.name, as, async () => {
      const other = !change.had || change.add.length || change.whatFor !== (change.had.hint ?? '');
      const cls = change.had?.cls;
      const now = await this.registered(async () => {
        if (!other) return [];
        const had = cls ? ((await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined) : undefined;
        if (cls && !had) throw { code: 409, message: `${change.name} is another one meanwhile` };
        const there = new Set((had?.properties as { name?: string }[] | undefined)?.map((p) => p.name));
        return [shapeJson({ ...change, add: change.add.filter((f) => !there.has(f.name)) }, this.known, had)];
      });
      const at = now.get(cls ?? shapeJson(change, this.known).target_class)?.node_shape_uri;
      const note = { ...(change.icon ? { icon: change.icon } : {}), ...(change.label ? { label: change.label } : {}), ...(change.colour === undefined ? {} : { colour: change.colour }),
        // Other words for the kind are for both, people and model.
        ...(change.had?.say?.[''] && change.whatFor !== (change.had.hint ?? '') ? { say: Object.fromEntries(Object.entries(change.had.say).filter(([k]) => k)) } : {}) };
      if (at && Object.keys(note).length) await this.writer!.note(uuid, at, NOTE, (was) => noteTarget({ ...(was ? noteOf(was) : {}), ...note }));
      if (at && ofWe && other) await this.writer!.note(uuid, at, TUNED, () => 'literal:string:true');
      if (edits) await this.edit(name, edits, cls ?? shapeJson(change, this.known).target_class);
      this.reshape();
    });
  }
  /**
   * Changes of the properties of a kind that is here. They are looked at with what is there at this moment, and looked for again when they are
   * written: somebody else may write the whole shape between our reading and our writing.
   */
  private async edit(name: string, edits: Edits, cls = this.groups?.get(name)?.shape.cls): Promise<void> {
    const { uuid } = this.handle;
    const no = (message: string) => { throw { code: 409, message }; };
    if (!cls) return no(`There is no ${name} here`);
    const read = async (): Promise<Shape> => (await this.reader.shapes(uuid)).find((s) => s.cls === cls) ?? no(`${name} is not here any more`);
    let made: Made | undefined;
    const structural = edits.gone.length > 0 || edits.fields.some((f) => inShape(f.to));
    for (let left = 4; ; left--) {
      const now = await read();
      made ??= await this.madeOf(cls);
      const why = whyNot(edits, now, made);
      if (why) return no(why);
      if (!structural) break;
      if (keptByWe(cls)) return no(`“${now.label ?? name}” ${WE_KEEPS}`);
      const had = ((await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined) ?? no(`${name} is not here any more`);
      const properties = (had.properties as PropertyShape[]).filter((p) => !edits.gone.includes(p.name ?? '')).map((p) => { const f = edits.fields.find((x) => x.name === p.name); return f ? reshaped(p, f.to) : p; });
      await this.writer!.register(uuid, [{ ...had, properties }]);
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
      const after = await read();
      const holds = (f: Edit) => { const p = after.properties.find((x) => x.name === f.name); const is = p && aspectsOf(p); const bare = (l?: Word[]) => JSON.stringify(l?.map(({ value, label }) => [value, label])); return Boolean(is) && (['needed', 'many', 'type'] as const).every((k) => f.to[k] === undefined || is![k] === f.to[k]) && (!f.to.words || bare(is!.words) === bare(f.to.words)); };
      if (edits.fields.every(holds) && !after.properties.some((p) => edits.gone.includes(p.name ?? ''))) break;
      if (!left) return no('Somebody else changes the same model at this moment. Look what is there now, and try once more');
    }
    const at = (await read()).uri;
    // Each property has a note of its own, so that two who change two of them do not meet. Written again when somebody wrote over it at the same moment.
    for (const f of edits.fields.filter((x) => ofNote(x.to))) for (let left = 3; left; left--) {
      const node = `${cls}.${f.name}`;
      await this.writer!.note(uuid, node, NOTE, (was) => { const all = was ? noteOf(was) : {}; return noteTarget({ ...all, beside: besideOf((all.beside ?? {}) as Beside, f.to) }); });
      await new Promise((r) => setTimeout(r, 150));
      const p = (await read()).properties.find((x) => x.name === f.name);
      const is = p && aspectsOf(p);
      if (is && (['label', 'hide', 'is'] as const).every((k) => f.to[k] === undefined || is[k] === (typeof f.to[k] === 'string' ? (f.to[k] as string).trim() : f.to[k]))) break;
    }
    if (edits.order && at) await this.writer!.note(uuid, at, NOTE, (was) => noteTarget({ ...(was ? noteOf(was) : {}), order: edits.order!.to }));
  }
  /** What is made of a kind, as far as it can be looked at: what each of them has in a field. */
  private async madeOf(cls: string): Promise<Made> {
    const [MOST_ROWS, PAGE] = [5000, 1000];
    const rows: Row[] = [];
    let total: number | undefined;
    for (let offset = 0; offset < MOST_ROWS; offset += PAGE) {
      const got = await this.reader.query(this.handle.uuid, cls, { limit: PAGE, ...(offset ? { offset } : {}), count: true });
      rows.push(...got.rows);
      total ??= got.total;
      if (got.rows.length < PAGE) { total = rows.length; break; }
    }
    const all = total !== undefined && rows.length >= total;
    return { count: total ?? rows.length, values: (field) => (all ? rows.map((r) => [r[field] ?? []].flat().filter((v) => v !== null && v !== '')) : undefined) };
  }
  /** What of a bundle is not here yet. The same for everybody, so two who bring it at once bring one of each. */
  private bring(t?: Tree, as?: { ticket?: number }): Tree {
    const no = notABundle(t);
    if (no) return refusal('invalid', no);
    const { uuid } = this.handle;
    return this.steps('', 'Bring in a set of kinds', 'bring', String(t![1]), as, async () => {
      // What is here at this moment, and not what the page read some time ago.
      const [now, flows] = [(await this.writer!.shapesNow(uuid)) as Map<string, Json>, await this.reader.flows(uuid)];
      const choices = (cls: string) => (field: string) => (now.get(cls)?.properties as PropertyShape[] | undefined)?.find((p) => p.name === field)?.in?.map((o) => ({ value: o.value, label: o.label ?? o.value }));
      const it = bringing(t!, { kinds: [...now.keys()].map((cls) => ({ cls, name: className(cls), choices: choices(cls) })), flows: flows.map((f) => f.name), means: meansOf(this.canHere()) });
      const ready = textOf(t!, 'READY');
      const { shapes, links } = ready && READY[ready] ? readyDna(ready, it.add, it.flows, (cls) => now.has(cls)) : bundleDna(it.add, it.flows, (k) => [...now.keys()].find((cls) => cls.endsWith(`/${k}`)), it.here);
      // First what a thing can be, and then the flows that need it.
      for (const m of it.more) await this.widen(m);
      // What is said about a kind goes first: whoever hears of the kind has its name, its icon and its way at once.
      if (links.length) await this.writer!.state(uuid, links);
      await this.registered(async () => shapes as Json[]);
      this.reshape();
    });
  }
  /** A kind that is here gets the values its set has by now, and the words for them. What is said here in other words stays, and no thing changes. */
  private async widen({ kind, fields }: More): Promise<void> {
    const { uuid } = this.handle;
    const cls = textOf(kind, 'ADDRESS')!;
    const words = (at: Tree) => { const [is, was] = [textOf(at, 'MODEL') ?? textOf(at, 'WHAT_FOR'), at[3].filter((c) => c[0] === 'WAS').map((c) => String(c[1]))]; return (had?: string) => (is && had !== undefined && was.includes(had) ? is : had); };
    const changed = (json: Json): Json => ({ ...json, ...(json.interpretation_hint === undefined ? {} : { interpretation_hint: words(kind)(json.interpretation_hint as string) }), properties: (json.properties as PropertyShape[]).map((p) => {
      const [at, to] = [kind[3].find((c) => ['PROPERTY', 'RELATION'].includes(c[0]) && textOf(c, 'NAME') === p.name), fields.find((f) => f.name === p.name)];
      const hint = at && words(at)(p.interpretation_hint);
      return { ...p, ...(hint === undefined ? {} : { interpretation_hint: hint }), ...(to ? { in: to.words.map(({ value, label }) => ({ value, ...(label !== value ? { label } : {}) })) } : {}) };
    }) });
    for (let left = 4; ; left--) {
      const had = (await this.writer!.shapesNow(uuid)).get(cls) as Json | undefined;
      const has = (f: More['fields'][number]) => f.words.every((w) => (had?.properties as PropertyShape[] | undefined)?.find((p) => p.name === f.name)?.in?.some((o) => o.value === w.value));
      if (!had || fields.every(has)) return;
      if (!left) throw { code: 409, message: 'Somebody else changes the same model at this moment. Look what is there now, and try once more' } satisfies RpcError;
      const next = changed(had);
      await this.writer!.register(uuid, [next]);
      const [say, at] = [sayIn(kind), had.node_shape_uri as string | undefined];
      if (say && at && next.interpretation_hint !== had.interpretation_hint) await this.writer!.note(uuid, at, NOTE, (was) => { const all = was ? noteOf(was) : {}; return noteTarget({ ...all, say: { ...(all.say as Record<string, string> | undefined), ...say } }); });
      await new Promise((r) => setTimeout(r, 250 + Math.random() * 150));
    }
  }
  /** A new way for things of a kind to move, or more states and steps. */
  private flow(t?: Tree, as?: { ticket?: number }): Tree {
    const change = t ? flowChange(t, this.flows, this.kindsNow()) : 'How things move is a FLOW';
    if (typeof change === 'string') return refusal('invalid', change);
    const { uuid } = this.handle;
    const uri = this.flows.find((f) => f.name === change.name)?.uri;
    return this.steps('', 'How things move', 'flow', change.name, as, async () => {
      const of = (source: string, predicate: string) => this.reader.links(uuid, { source, predicate });
      const states = uri ? await Promise.all([...new Set((await of(uri, 'ad4m://hasState')).map((l) => l.target))].map(async (at) => ({ uri: at, name: (await of(at, 'ad4m://stateName'))[0]?.target ?? '', value: Number((await of(at, 'ad4m://stateValue'))[0]?.target) }))) : [];
      const cls = (kind: string) => this.groups!.get(kind)?.shape.cls ?? kind;
      const facts = change.facts && { ...change.facts, ...(change.facts.gives ? { gives: change.facts.gives.map(cls) } : {}) };
      const links = change.states.length || change.steps.length || !uri ? flowMore({ ...change, facts }, cls(change.of), uri ? { uri, states } : undefined) : [];
      if (links.length) await this.writer!.state(uuid, links);
      // Said anew of a flow that is there: one statement in place of the one before.
      if (uri && facts?.many) await this.writer!.note(uuid, uri, FLOW_MANY, () => Literal.from(facts.many!).toUrl());
      if (uri && facts?.says) await this.writer!.note(uuid, uri, FLOW_SAYS, () => Literal.from(facts.says!).toUrl());
      if (uri && facts?.reads) await this.writer!.note(uuid, uri, FLOW_READS, () => Literal.from(JSON.stringify(facts.reads!)).toUrl());
      if (uri && change.mend) await this.writer!.note(uuid, uri, FLOW_TAKES, () => givesTarget(change.had!.of.map((k) => className(cls(k)))));
      if (uri && facts?.gives) await this.writer!.note(uuid, uri, FLOW_GIVES, () => givesTarget(facts.gives!));
      this.reshape();
    });
  }
  /** A model made these, for the person: it is said at each of them. */
  async mark(ids: string[], by: string): Promise<void> {
    await this.need(MARK_SHAPE);
    await this.writer!.write(this.handle.uuid, ids.map((record) => ({ op: 'create', class: MARK, id: newId(), values: { record, with: by } })));
    for (const id of ids) this.made.set(id, by), this.log.push({ address: id });
    this.tell();
  }

  // ---- where somebody put things on the map ----

  private spots?: { list: Awaited<ReturnType<typeof spotsOf>>; stale: boolean };
  /** So many were written: what was being read meanwhile is not as it is now. */
  private spotting = 0;
  private spotted(): Tree {
    const shape = this.ofClass(SPOT);
    if (shape && (!this.spots || this.spots.stale) && !this.problems.has(SPOTS)) {
      if (this.spots) this.spots.stale = false;
      this.ask(SPOTS, async () => {
        for (let turn = -1; turn !== this.spotting; ) (turn = this.spotting), (this.spots = { list: await spotsOf(this.reader, this.handle.uuid), stale: false });
        this.log.push({ address: SPOTS });
      }, () => { if (this.spots) this.spots.stale = true; });
    }
    const tree = n('GROUP', null, n('NAME', SPOTS), n('OF', 'spot'));
    if (this.canWrite && (shape || this.writer!.shapes(this.handle.uuid))) tree[3].push(spotsCan());
    if (!this.groups || (shape && !this.spots && !this.problems.has(SPOTS))) tree[3].push(pending);
    tree[3].push(...latest(this.spots?.list ?? []).map(spotTree), ...(this.last.get(SPOTS) ?? []));
    return tree;
  }
  private putSpots(values: Record<string, unknown>, as?: { ticket?: number }): Tree {
    const put = putOf(values);
    if (typeof put === 'string') return refusal('invalid', put);
    return this.steps(SPOTS, 'Move', 'spots', SPOTS, as, async () => {
      await this.need(SPOT_SHAPE);
      // What is there at this moment: somebody else may have put it somewhere since.
      const ops = spotOps(this.ofClass(SPOT) ? await spotsOf(this.reader, this.handle.uuid) : [], put, newId);
      if (ops.length) await this.writer!.write(this.handle.uuid, ops);
      this.spotting++;
      if (this.spots) this.spots.stale = true;
      this.log.push({ address: SPOTS });
    });
  }

  // ---- what was said since a time ----

  /** The statements made from `from` on: asked for once, and from then on kept as they come. */
  private lately?: { from: string; links: Map<string, LinkSeen>; ready: boolean; spots: Map<string, string>; /** How often the statements changed, and what was made of them last. */ turn: number; made?: [string, Tree] };
  private since(from: string): Tree {
    const address = SINCE + from;
    if (this.groups && this.lately?.from !== from) {
      const held = { from, links: new Map<string, LinkSeen>(), ready: false as boolean, spots: new Map<string, string>(), turn: 0 };
      this.lately = held;
      const read = (): void => this.ask(address, async () => {
        const list = await this.reader.since(this.handle.uuid, from);
        // What came as news while this was asked for is kept too.
        for (const l of list) held.links.set(keyOf(l), l);
        if (this.ofClass(SPOT)) for (const s of await spotsOf(this.reader, this.handle.uuid)) held.spots.set(s.row, s.id);
        held.ready = true;
        held.turn++;
        this.log.push({ address });
      }, read);
      read();
    }
    // Thousands of statements are not gone through again for each who asks: only when one of them, or what they are read by, is another.
    const of = this.lately?.from === from ? this.lately : undefined;
    const key = `${of?.turn} ${this.shapesRead} ${[...this.runs.of.values()].reduce((n, l) => n + l.length, 0)} ${this.problems.has(address)}`;
    if (of?.ready && of.made?.[0] === key) return of.made[1];
    const tree = n('GROUP', null, n('NAME', SINCE));
    const problem = this.problems.get(address);
    if (problem) tree[3].push(problem);
    else if (!this.lately?.ready || this.lately.from !== from) tree[3].push(pending);
    if (this.lately?.ready && this.lately.from === from) {
      const shapes = [...this.groups!.values()].map((g) => g.shape);
      const runs = new Map([...this.runs.of].flatMap(([id, list]) => list.map((r): [string, string] => [r.instance, id])));
      tree[3].push(...sinceTree(this.lately.links.values(), { me: this.reader.me, shapes, form: this.form, messages: this.offers!.talks([MESSAGE]).map((t) => t.shape), runs, spots: this.lately.spots }));
      this.lately.made = [key, tree];
    }
    return tree;
  }
  /** One that came, or went, while the statements of a time are held. */
  private heard(l: LinkSeen): void {
    const held = this.lately;
    if (!held || !l.author || !l.at) return;
    if (l.gone) held.links.delete(keyOf(l));
    else if (l.at >= held.from) held.links.set(keyOf(l), l);
    else return;
    held.turn++;
    // A thing that somebody put somewhere for the first time: its spot says which thing it is of.
    if (!l.gone && l.predicate === `${SPOT_FIELD}thing`) held.spots.set(l.source, l.target);
  }

  // ---- what was deleted or kept, as it was before ----

  /** The statements of those that were deleted or kept here, as they were signed: with them all is as it was, also who said it and when. */
  private was = new Map<string, { links: Signed[]; whole: boolean }>();
  private async remember(id: string, whole: boolean): Promise<void> {
    // What can not be remembered is done all the same: then it can not be taken back.
    const links = await (async () => this.writer!.around(this.handle.uuid, id))().catch(() => undefined);
    if (!links) return;
    this.was.delete(id);
    this.was.set(id, { links, whole });
    for (const old of [...this.was.keys()].slice(0, -200)) this.was.delete(old);
  }
  private async putBack(id: string): Promise<void> {
    const { uuid } = this.handle;
    const was = this.was.get(id)!;
    this.judged.delete(id);
    const key = (l: Signed): string => JSON.stringify([l.author, l.timestamp, l.data.source, l.data.predicate, l.data.target]);
    const [now, had] = [(await this.writer!.around(uuid, id)) ?? [], new Set(was.links.map(key))];
    const there = new Set(now.map(key));
    const lack = was.links.filter((l) => !there.has(key(l)));
    // What leads to it comes after it.
    await this.writer!.again(uuid, lack.filter((l) => l.data.source === id), was.whole ? now.filter((l) => l.data.source === id && !had.has(key(l))) : []);
    await this.writer!.again(uuid, lack.filter((l) => l.data.source !== id));
    this.was.delete(id);
    this.dropped.delete(id);
    if (this.finds) this.found!.heard([], true);
    this.hung.stale = true;
  }

  /** On the screen at once; the executor's answer is read after. */
  private move(level: string, node: string, x: number, y: number): void {
    const list = this.places.get(level)?.list ?? [];
    const had = list.find((p) => p.node === node);
    this.places.set(level, { list: had ? list.map((p) => (p === had ? { ...p, x, y, by: this.reader.me, at: new Date().toISOString() } : p)) : list, stale: false });
  }
  /** A run is begun with its first step. Whether a step is taken or waits for others the executor works out. */
  private async step(id: string, offer: Tree, values: Record<string, unknown> = {}): Promise<unknown> {
    const flow = this.flows.find((f) => f.name === part(offer, 'FLOW')![1])!;
    if (flow.reads) return this.follow(id, flow, offer, values);
    const run = this.runs.of.get(id)?.find((r) => r.flow === flow.name);
    const instance = run?.instance ?? await this.writer!.begin(this.handle.uuid, flow.uri, id);
    // Where We installed the flow a thing is first put where it is seen to be, and moved from there.
    if (flow.entry && (!run || run.unplaced)) await this.writer!.step(this.handle.uuid, instance, flow.states[0]!.name).catch((e: RpcError) => console.warn('putting it into its flow', e.message));
    const out = await this.writer!.step(this.handle.uuid, instance, String(part(offer, 'TO')![1]));
    this.readRuns();
    return out;
  }
  /**
   * A step in a flow that follows a field: the field first, for that is what everybody goes by, and then the word in the run, where the step is one that
   * only the run knows. The run may be behind, for nobody has to move it: it is led to where the thing is seen to be before.
   */
  private async follow(id: string, flow: Flow & { uri: string }, offer: Tree, values: Record<string, unknown>): Promise<unknown> {
    const { uuid } = this.handle;
    const [name, to] = [String(textOf(offer, 'NAME')).slice(flow.name.length + 1), textOf(offer, 'TO')];
    const now = this.shown(id);
    const from = this.standing(id, String(now && textOf(now, 'OF'))).find((r) => r.flow === flow.name)?.state;
    if (!now || from === undefined) throw { code: 409, message: 'It stands somewhere else by now. Look once more' } satisfies RpcError;
    const sets = to === undefined ? flow.reads!.ways.find((w) => w.name === name && w.from === from)?.sets : flow.reads!.steps[stepKey(from, name)]?.sets;
    const set = Object.fromEntries(Object.entries(sets ?? {}).map(([k, v]) => [k, v === ME ? (values[k] ?? this.reader.me ?? null) : v || null]));
    const cls = this.groups!.get(String(textOf(now, 'OF')))!.shape.cls;
    if (Object.keys(set).length) await this.writer!.write(uuid, [{ op: 'update', class: cls, id, set }]);
    if (to !== undefined && inRun(flow.reads!, from, to)) {
      try {
        const run = (this.runs.of.get(id) ?? []).find((r) => r.flow === flow.name);
        const instance = run?.instance ?? await this.writer!.begin(uuid, flow.uri, id);
        const at = run?.state ?? flow.states[0]!.name;
        for (const s of at === from ? [] : wayTo(flow, at, from) ?? []) await this.writer!.step(uuid, instance, s);
        await this.writer!.step(uuid, instance, to, String(values.says ?? '') || undefined);
      } catch (e) {
        // The field says it already, and has the last word: the run is only behind.
        if (!Object.keys(set).length) throw e;
        console.warn('the run of a flow', (e as RpcError).message);
      }
    }
    this.want(id);
    this.readRuns();
    return undefined;
  }
  private readMarks(): void {
    this.ask('marks', async () => {
      const now = await marksOf(this.reader, this.handle.uuid);
      for (const id of now.keys()) if (!this.made.has(id)) this.log.push({ address: id });
      this.made = now;
    });
  }
  private readRuns(): void {
    this.ask('runs', async () => {
      const had = this.runs.of;
      this.runs = await runsOf(this.reader, this.handle, this.flows, [...this.groups!.values()].map((g) => g.shape));
      const now = this.runs.of;
      // Told of those that are another now, and of the lists they are in: these say it too.
      const moved = [...new Set([...had.keys(), ...now.keys()])].filter((id) => JSON.stringify(had.get(id)) !== JSON.stringify(now.get(id)));
      for (const id of moved) this.log.push({ address: id });
      if (moved.length) for (const name of new Set(this.flows.flatMap((f) => f.of))) this.log.push({ address: name });
    });
  }
  /** What this session may do is another now: what was refused may be tried again. */
  rights(): void {
    this.relieve();
    if (this.offers && this.handle.sharedUrl && this.canWrite) this.askCarries();
    this.log.push({ address: '' });
    this.tell();
  }

  /** What may be done at an address now. Nothing for a record that is not known to be there. */
  private canOf(address: string): Tree | undefined {
    if (address === '') return this.canHere();
    if (address === VIEWS) return this.canWrite && this.writer!.shapes(this.handle.uuid) ? viewsCan() : undefined;
    if (address === SPOTS) return part(this.spotted(), 'CAN');
    if (address === PEOPLE) return this.social ? this.canPeople() : undefined;
    if (isDid(address)) return this.canPerson(address);
    if (address.startsWith(FOUND)) return this.finds ? this.canFind(address.slice(FOUND.length)) : undefined;
    if (address.startsWith(HERE)) return this.signals ? this.offers!.here(address) : undefined;
    if (this.groups?.has(address)) return this.books().includes(address) || this.onlySaid(address) ? undefined : this.offers?.group(address);
    const [through, to] = readInto(address) ?? [];
    const tie = through === undefined ? undefined : this.offers?.tie(through);
    if (tie) return this.offers!.into(tie, to!);
    const of = this.shown(address)?.[3][0][1];
    // Taken back: it is offered to who asks for it by its name, and stands in no list of what can be done.
    const back = this.was.has(address) ? action('back', 'back', 'Put back') : undefined;
    if (!of) return back && this.canWrite ? n('CAN', address, back) : undefined;
    if (back) return ((can: Tree | undefined) => can && [can[0], can[1], can[2], [...can[3], back]] as Tree)(this.canOfRecord(address, String(of)));
    return this.canOfRecord(address, String(of));
  }
  private canOfRecord(address: string, of: string): Tree | undefined {
    return of && !this.books().includes(String(of)) ? this.withPlaces(this.withTalk(this.withoutSaid(String(of), this.offers!.record(String(of), address, '', this.standing(address, String(of), false), this.reader.me)), this.shown(address)!), address) : undefined;
  }
  /** What is only talk here is not offered as something to make at a thing: it would stand nowhere. A call and a line take theirs. */
  private withoutSaid = (of: string, can: Tree): Tree => (this.onlySaid(of) ? can : [can[0], can[1], can[2], can[3].filter((a) => !(a[0] === 'ACTION' && textOf(a, 'KIND') === 'add' && this.onlySaid(textOf(a, 'OF') ?? '')))]);
  /** The private place the public profile is edited in. A shared one is never it, whatever it is called. */
  private get isDraft(): boolean { return this.handle.name === DRAFT_NAME && !this.handle.sharedUrl; }
  /** Its name is the node's to write, by whoever may. */
  private renames(can: Tree): Tree {
    // The draft is found by its name. Renaming it would make another, and the first would be lost.
    if (!this.isDraft && this.writer?.renames(this.handle.uuid)) can[3].push(n('ACTION', null, n('NAME', 'edit'), n('KIND', 'edit'), n('LABEL', 'Rename'), n('PARAMS', null, n('PARAM', null, n('NAME', 'NAME'), n('TYPE', 'string'), n('LABEL', 'name'), n('REQUIRED')))));
    return can;
  }

  /** The records tied to one node, as a group of their own. */
  private into(address: string): Group | undefined {
    const had = this.tied.get(address);
    if (had) return had;
    const [name, id] = readInto(address) ?? [];
    const tie: Tie | undefined = name === undefined ? undefined : (this.offers?.tie(name) ?? this.answers(name));
    if (!tie) return undefined;
    const group: Group = { name: intoOf(tie, id!), shape: tie.shape, staleCount: true, answers: new Map(), tied: { tie: n('TIE', null, ref('NODE', id!), n(tie.held ? 'LIST' : 'FIELD', tie.field.name!)), path: tie.field.path, ...(tie.name === name && this.answers(name) ? { where: ANSWERED } : {}) } };
    this.tied.set(address, group);
    return group;
  }

  changes(since: number): [number, Change[]] {
    this.looked = Date.now();
    return this.log.since(since, (address) => {
      if (isDid(address)) return this.person(address);
      const held = this.records.get(address);
      const tree = this.shown(address);
      // One that has to be read again is on its way: whoever shows it asks for it.
      if (tree && !held?.stale) return tree;
      return !held?.tree && this.groups?.has(address) || readInto(address) || address === PEOPLE || address.startsWith(HERE) || address.startsWith(FOUND) ? n('GROUP', null, n('NAME', address), n('OF', address)) : n('RECORD', address, pending);
    });
  }

  // ---- what is known, as trees ----

  // ---- the room key, for the one place that is open ----

  private keyLine = '';
  private keyOpened = 0;
  private keyHold = false;
  private keyGen = 0;
  private keyStatus?: KeyWaitStatus;
  private keyTimer: ReturnType<typeof setInterval> | 0 = 0;
  private keyArm: ReturnType<typeof setTimeout> | 0 = 0;
  /** SEAM(key-wait): read `perspective.status` while this place is open and the tab is visible. */
  watchKey(open: boolean): void {
    if (!open) return this.stopKey();
    if (this.keyHold || !this.handle.sharedUrl || !this.writer?.status) return;
    this.keyHold = true;
    this.keyOpened = Date.now();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onKeyShow);
    this.pullKey();
    this.keyTimer = setInterval(() => this.pullKey(), POLL_MS);
  }
  private onKeyShow = (): void => { if (this.keyHold && !document.hidden) this.pullKey(); };
  private pullKey(): void {
    if (!this.keyHold || (typeof document !== 'undefined' && document.hidden)) return;
    const gen = ++this.keyGen;
    void this.writer!.status!(this.handle.uuid).then((raw) => {
      if (!this.keyHold || gen !== this.keyGen) return;
      this.keyStatus = raw as KeyWaitStatus;
      if (raw) this.stated?.(raw);
      this.applyKey();
    }, (error: unknown) => { if (this.keyHold && gen === this.keyGen && stopAsking(error)) this.stopKey(); });
  }
  private applyKey(): void {
    const line = waitingForKey(this.keyStatus, this.keyOpened, Date.now()) ? KEY_WAIT : '';
    clearTimeout(this.keyArm);
    if (!line && this.keyStatus && waitingForKey(this.keyStatus, this.keyOpened, this.keyOpened + QUIET_MS)) this.keyArm = setTimeout(() => this.keyHold && this.applyKey(), Math.max(0, this.keyOpened + QUIET_MS - Date.now()));
    if (line === this.keyLine) return;
    this.keyLine = line;
    this.log.push({ address: '' });
    this.tell();
  }
  private stopKey(): void {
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
  }

  /** What it is, without its content. */
  private itself(): Tree {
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
  }
  // ---- how somebody made it look ----

  /** What is read of it: the statements, and the pictures behind their addresses. */
  private dress?: Dress & { picture?: string; stale?: boolean; said: Dress };
  private dressAgain?: ReturnType<typeof setTimeout>;
  private askDress(): void {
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
  }
  /** It is made to look another way, for everybody. A place without a record of its own gets one, as We makes it. */
  private async redress(values: Record<string, unknown>): Promise<unknown> {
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
  }
  private looking = (): Tree => n('ACTION', null, n('NAME', 'look'), n('KIND', 'look'), n('GUARD', 'rules'), n('LABEL', 'Change how it looks'),
    n('PARAMS', null, ...['icon', 'ground', 'hue', 'image', 'cover'].map((p) => n('PARAM', null, n('NAME', p), n('TYPE', 'string'), n('LABEL', p)))));
  private naming = (): Tree => n('ACTION', null, n('NAME', 'rename'), n('KIND', 'rename'), n('LABEL', PLACE.save),
    n('PARAMS', null, n('PARAM', null, n('NAME', 'NAME'), n('TYPE', 'string'), n('LABEL', 'name'), n('REQUIRED'))));
  /**
   * The name the page shows. Who reads their own name on this host gets `perspective.update`. Who joined still has the
   * neighbourhood address as that name, and reads `we://name`: renaming them off the address would stop that.
   */
  private async callBy(raw: string): Promise<unknown> {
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
  }
  /** Made by me: not shared, or shared by me. Where who shared it is not known, it is not taken to be me. */
  private get madeByMe(): boolean {
    return !this.handle.sharedUrl || this.handle.author === this.reader.me;
  }
  /** Only who made a place renames it, and who reads their own name on this host has to be let change that one. */
  private get mayCall(): boolean {
    return this.madeByMe && (this.handle.name.startsWith(SCHEME) || Boolean(this.writer?.renames(this.handle.uuid)));
  }
  /** The newest `we://name` on the place's own record. A place without one gets a record, as when it is first shared. */
  private async writeCalled(name: string): Promise<void> {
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
  }

  // ---- what it looks like from outside ----

  private face: { at: number; busy: boolean; about?: { whatFor?: string; hue?: number; picture?: string; cover?: string }; there: string[]; /** Who is online there, as far as the language says. */ on?: string[]; seen: Glimpse; seenTwice?: boolean } = { at: 0, busy: false, there: [], seen: new Glimpse() };
  /**
   * Somebody sees it from outside: its own record (`FACE`: a sentence, a colour, a picture), who is in it, and whether some of
   * them are in a call now. Three small questions, again when somebody still looks after a while. None of its content.
   */
  private lookFrom(): void {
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
  }
  /** Somebody who is in it, with the name and the picture they gave themselves. */
  private member(did: string): Tree {
    const said = this.people.has(did) ? this.said(did) : undefined;
    return n('MEMBER', did, ...(said?.name ? [n('NAME', said.name)] : []), ...(said?.picture ? [n('PICTURE', said.picture)] : []), ...(this.face.on?.includes(did) ? [n('ONLINE')] : []), ...this.botNode(did));
  }
  /** A shared space with no kinds: why, as far as it is known, and since when. It is looked again by itself. */
  private bare?: { since: number; why: string; unchecked: number; /** Nothing at all has come to who joined it: for a while, and as long as this node has met nobody of it, though somebody made it. */ nothing: boolean; timer?: ReturnType<typeof setTimeout> };
  private async empty(none: boolean): Promise<void> {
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
  }
  private space(): Tree {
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
  }

  // ---- people ----

  /** Whether it is known who is in it: it is shared, and this session may ask. */
  private get social(): boolean {
    return Boolean(this.handle.sharedUrl && this.writer?.knows(this.handle.uuid));
  }
  private get signals(): boolean {
    return this.canWrite && this.offers!.carries.includes('signals');
  }
  private invite(): Tree[] {
    const url = this.handle.sharedUrl;
    return url ? [copies('invite', 'Invite', appLink({ to: url }), 'Whoever opens this link is led into this place, and asked first whether to join.')] : [];
  }
  /** Of the space: what can be added, when one may write, and the link when it is shared. */
  private canHere(): Tree | undefined {
    const [invite, can] = [this.invite(), this.canWrite ? this.withPlaces(this.renames(this.offers!.space())) : undefined];
    // Who may write in it may say how it looks; there is no other rule the node checks.
    if (can) can[3].push(this.looking(), ...(this.mayCall ? [this.naming()] : []));
    if (can && this.writer!.shapes(this.handle.uuid)) can[3].push(shapeCan(), flowCan(), bringCan());
    if (can && this.handle.sharedUrl && !this.form?.we && !this.onItsWay && this.writer!.shapes(this.handle.uuid)) can[3].push(beginOf());
    return can ? [can[0], can[1], can[2], [...invite, ...this.weCall(), ...this.weTalk(), ...can[3]]] : invite.length ? ['CAN', '', true, invite] : undefined;
  }
  /** In a space with We's shapes a call is one of its collections. */
  private weCall = (): Tree[] => (this.signals ? this.pastCalls() : []);
  private pastCalls(): Tree[] {
    const group = this.ofClass(COLLECTION);
    return group ? [callOf(group.name)] : [];
  }
  private ofClass = (cls: string): Group | undefined => [...(this.groups?.values() ?? [])].find((g) => g.shape.cls === cls);

  // ---- the chat of the space, and of a thing in it, in We's own shapes ----

  /** Where the messages of the space itself are. `there`: that collection is made already. `space`: its own record, when that names none. */
  private talk?: { home: string; there: boolean; space?: string; /** Messages from before We made a collection of its own. */ before: boolean };
  private askHome(): void {
    if (!this.holdsTalk) return void (this.talk = undefined);
    this.ask('where its messages are', async () => {
      const now = await this.findHome();
      if (JSON.stringify(now) === JSON.stringify(this.talk)) return;
      this.talk = now;
      this.log.push({ address: '' });
      this.askNews();
    }, () => this.askHome());
  }
  private async findHome(): Promise<NonNullable<typeof this.talk>> {
      const { uuid, sharedUrl } = this.handle;
      const [roots, urls, mine] = await Promise.all([this.reader.links(uuid, { predicate: ROOT }), this.reader.links(uuid, { predicate: SPACE.url }), this.reader.links(uuid, { source: HOME, predicate: SPACE.type })]);
      // Records of other spaces can lie beside its own.
      const own = urls.filter((l) => sharedUrl && l.target.replace(SCHEME, '') === sharedUrl.replace(SCHEME, '')).map((l) => l.source);
      const root = roots.find((l) => own.includes(l.source)) ?? (own.length || roots.length > 1 ? undefined : roots[0]);
      return { home: root?.target ?? HOME, there: Boolean(root) || mine.length > 0, ...(root || !own.length ? {} : { space: own[0] }), before: Boolean(root) && root!.target !== HOME && mine.length > 0 };
  }

  // ---- what others said last, and at which place ----

  /** What a link of a new line is known by. */
  private talkFlags = new Set<string>();
  /** By place, the space's own address being empty: when somebody else wrote there last. Nothing until it was looked for. */
  private news?: Map<string, { at: string; by: string; all: string[] }>;
  private newsTimer: ReturnType<typeof setTimeout> | 0 = 0;
  /** Lines come many at once: they are looked for together. */
  private askNews(): void {
    if (this.handle.sharedUrl) this.newsTimer ||= setTimeout(() => ((this.newsTimer = 0), this.ask('what was said last', () => this.readNews())), 400);
  }
  private async readNews(): Promise<void> {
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
  }

  private weTalk(): Tree[] {
    const [line, list] = [this.ofClass(LINE), this.ofClass(COLLECTION)];
    if (!this.handle.sharedUrl || !this.talk || !line || !list) return [];
    // Where the space talks in kinds of its own, We's chat of the place is offered only where one was begun.
    if (!this.form?.we && !this.talk.there) return [];
    const into = (at: string) => tiedTo(`${list.name}.children`, at);
    const talk = talkOf(line.name, into(this.talk.home));
    if (this.talk.before) talk[3].push(n('ALSO', into(HOME)));
    return [talk];
  }
  /** The first message in a space that has no collection for them makes it, and says so in the record of the space, as We does. */
  private async makeHome(): Promise<void> {
    const { there, space } = this.talk!;
    if (there) return;
    const { uuid } = this.handle;
    await this.writer!.write(uuid, [{ op: 'create', class: COLLECTION, id: HOME, values: homeValues }]).catch((e: RpcError) => { if (e.code !== 409) throw e; });
    if (space) await this.writer!.note(uuid, space, ROOT, (had) => had ?? HOME).catch((e: RpcError) => console.warn('the collection of a space', e.message));
    this.talk = { ...this.talk!, there: true };
  }
  /** What is in it has not all come yet, or can not be checked: a space without kinds may have some, and gets none from here. */
  private get onItsWay(): boolean {
    // A node says that a space is in step also when it has met nobody of it yet.
    return this.handle.state !== 'SYNCED' || Boolean(this.bare && (this.bare.unchecked || (this.bare.nothing && this.name === NAMELESS)));
  }
  /** What a chat is made of comes into the space, for everybody in it. What is there stays as it is. */
  private beginTalk(as?: { ticket?: number }): Tree {
    return this.steps('', 'Begin a chat', BEGIN, '', as, async () => {
      const lack = coasys.shapes.filter((s) => HOLDS_TALK.includes(s.target_class) && !this.ofClass(s.target_class));
      if (lack.length) await this.writer!.register(this.handle.uuid, lack);
      this.shapesNow++;
      this.loadShapes();
    });
  }
  /** The comments on a thing: collections of a sort of their own, in a list of the thing that takes anything. */
  private answers(name = ''): Tie | undefined {
    const on = [...(this.groups ?? [])].find(([kind]) => name.startsWith(`${kind}.`))?.[1];
    const field = on && this.holdsTalk ? (name === `${on.name}.${RESPONDS.name}` ? RESPONDS : answersOf(on.shape)) : undefined;
    const list = this.ofClass(COLLECTION);
    return field && list && name === `${on!.name}.${field.name}` ? { name, of: list.name, shape: list.shape, field, held: true } : undefined;
  }
  /** Whether what is said at a thing can be written here: the two kinds it is made of are there. */
  private get holdsTalk(): boolean {
    return HOLDS_TALK.every((c) => this.ofClass(c));
  }
  /**
   * Every thing of a shared space can be talked about. One whose kind takes a line keeps to that. Any other gets We's comment, in the
   * list its kind has for answers or, without one, by the same statement. Before there is anything to make it of, what brings that.
   */
  private withTalk(can: Tree, record: Tree): Tree {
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
  }
  /** Who may only read sees what is said all the same: where it is, and nothing of it can be pressed. */
  private shows(all: Tree[], can?: Tree, here = false): Tree[] {
    const has = new Set(can?.[3].map((a) => textOf(a, 'NAME')));
    const list = all.filter((a) => a[0] === 'ACTION' && ['add', 'say'].includes(textOf(a, 'KIND')!) && !has.has(textOf(a, 'NAME')));
    // Every shared space has a chat, also one where nothing can be written yet.
    const always = here && Boolean(this.handle.sharedUrl);
    return list.length || always ? [n('SHOWS', null, ...list, ...all.filter((a) => a[0] === 'KNOWS'), ...(here && (this.form?.we ? !this.talk : !this.form && this.onItsWay) ? [pending] : []))] : [];
  }

  /** Where We looks for what is in a space: its own collection, when it has one. */
  private async root(): Promise<string | undefined> {
    if (this.talk) return this.talk.there ? this.talk.home : undefined;
    const spaces = [...this.groups!.values()].find((g) => g.shape.cls === 'we://Space');
    const rows = spaces ? (await this.reader.query(this.handle.uuid, spaces.shape.cls, { limit: 5 })).rows : [];
    return rows.map((r) => r.root).find((r): r is string => typeof r === 'string' && Boolean(r));
  }
  private canPeople = (): Tree => ['CAN', PEOPLE, true, this.invite()];
  private canPerson = (did: string): Tree => ['CAN', did, true, [copies('did', 'Copy the DID', did, 'What this person is known by. A name anybody can give themselves.')]];

  private peopleHead(): Tree {
    const tree = n('GROUP', null, n('NAME', PEOPLE), n('OF', 'person'), n('LABEL', 'People'), n('UNIT', 'person'), n('UNITS', 'people'));
    this.askMembers();
    if (this.members) tree[3].push(n('COUNT', this.members.list.length));
    return tree;
  }
  private everybody(ask?: Tree): Tree {
    this.peopleAt = Date.now();
    this.membersTimer ??= setInterval(() => {
      if (Date.now() - this.peopleAt < REST.after) return void this.askMembers(true);
      clearInterval(this.membersTimer);
      this.membersTimer = undefined;
    }, MEMBERS);
    const tree = this.peopleHead();
    tree[3].push(this.canPeople());
    const problem = this.problems.get(PEOPLE);
    if (!this.members) return tree[3].push(problem ? problem : pending), tree;
    const left = ['WHERE', 'ORDER', 'TEXT', 'TIE'].filter((w) => ask && part(ask, w)).map((w) => n('VALUE', w.toLowerCase()));
    if (left.length) tree[3].push(n('LEFT', null, ...left));
    const number = (w: string) => (ask && !left.length ? (part(ask, w)?.[1] as number | undefined) : undefined);
    const from = number('FROM') ?? 0;
    // Me first, then by name; those without one last.
    const name = (did: string) => (did === this.reader.me ? ' ' : sameName(this.said(did)?.name || '\uffff'));
    const list = this.members.list.map((did) => [name(did), did]).sort(([a, x], [b, y]) => (a < b ? -1 : a > b ? 1 : x < y ? -1 : 1)).map(([, did]) => did);
    if (from) tree[3].push(n('FROM', from));
    for (const did of list.slice(from, from + (number('LIMIT') ?? Infinity))) tree[3].push(this.person(did));
    return tree;
  }
  private askMembers(again = false): void {
    if (!this.social || (this.members && !again) || this.problems.has(PEOPLE)) return;
    if (this.busy.has(PEOPLE)) return;
    this.ask(PEOPLE, async () => {
      const list = [...new Set([this.reader.me, ...(await this.writer!.members(this.handle.uuid))])];
      if (this.members && JSON.stringify(this.members.list) === JSON.stringify(list)) return;
      // Whether this node can carry a call for all goes by who is in it: the first who comes from elsewhere ends that.
      if (this.members && this.canWrite) this.askCarries();
      this.members = { list, at: Date.now() };
      for (const did of list.slice(0, NAMES)) this.said(did);
      this.log.push({ address: PEOPLE });
      // The space says how many it has.
      if (again) this.log.push({ address: '' });
    });
  }

  private said(did: string) {
    this.people.add(did);
    return this.reader.profile(did, this.named);
  }
  /** The device key whose profile carries this person's name. The verdict names the did:scid. */
  private deviceFor(did: string): string | undefined {
    if (this.reader.identity && did === this.reader.identity) return this.reader.me;
    return this.deviceOf.get(did);
  }
  /**
   * The profile a name is read from. Me and the faces read the device key. A did:scid has no such profile,
   * so the name is taken from the key that speaks for it, and a profile still on its way stays pending.
   */
  private voice(did: string): ReturnType<Reader['profile']> {
    const own = this.said(did);
    const device = this.deviceFor(did);
    if (!device || device === did) return own;
    const theirs = this.said(device);
    if (theirs?.name || own?.name) return theirs?.name ? theirs : own;
    if (theirs === undefined) return undefined;
    return theirs ?? own;
  }
  /** Somebody's name came, or is another. It can be the name of somebody else too. */
  private named = (did: string): void => {
    const name = sameName(this.reader.profile(did, this.named)?.name ?? '');
    for (const other of this.people) {
      const via = this.deviceFor(other);
      if (other === did || via === did || (name && sameName(this.reader.profile(other, this.named)?.name ?? '') === name)) this.log.push({ address: other });
    }
    this.tell();
  };
  private person(did: string): Tree {
    // Somebody else may have the same name, and nobody has looked at them.
    this.askMembers();
    const said = this.voice(did);
    const tree = n('RECORD', did, n('OF', 'person'));
    if (said?.name) {
      tree[3].push(n('NAME', said.name));
      const same = sameName(said.name);
      if (['you', ''].includes(same) || isDid(same) || [...this.people].some((other) => other !== did && sameName(this.reader.profile(other, this.named)?.name ?? '') === same)) tree[3].push(n('ALIKE'));
    }
    if (said?.picture) tree[3].push(n('PICTURE', said.picture));
    if (said?.about) tree[3].push(n('about', said.about));
    tree[3].push(...this.botNode(did));
    for (const href of said?.links ?? []) tree[3].push(n('LINK', href));
    tree[3].push(n('DID', did));
    if (said === undefined) tree[3].push(pending);
    tree[3].push(this.canPerson(did));
    return tree;
  }

  private get there(): Presence {
    const { uuid } = this.handle;
    return (this.presence ??= new Presence({
      me: this.reader.me,
      device: `${this.reader.me}#${crypto.randomUUID().slice(0, 13)}`,
      everybody: () => this.writer!.online(uuid),
      own: () => this.writer!.ownStatus(uuid),
      set: (links) => this.writer!.setStatus(uuid, links),
      changed: () => {
        for (const at of this.placesAsked) this.log.push({ address: HERE + at });
        if (this.hung.calls.length) this.hungNow();
        this.tell();
      },
    }));
  }
  // ---- who is where: by signals to everybody in the space, for as long as they are there ----

  private later?: ReturnType<typeof setTimeout>;
  private around?: Around;
  private deaf?: () => void;
  /** Whether this space can tell others where one is. Not known until it was asked. */
  private airs?: boolean;
  private airTries = 0;
  private airing?: ReturnType<typeof setTimeout>;
  private lookers = new Set<() => void>();
  /** The node calls it another thing now, or it is shared since a moment: whoever wanted to know who is here is told from then on. */
  now(handle: Handle): void {
    const { name: had, author } = this.handle;
    this.handle = handle;
    if (handle.author !== author) this.log.push({ address: '' }), this.tell();
    // A name one gave it oneself is what the page reads. The list says it changed: the open place is told.
    if (handle.name !== had && !handle.name.startsWith(SCHEME)) {
      this.log.push({ address: '' });
      this.tell();
      this.renamed();
    }
    if (this.lookers.size) this.listen();
  }
  near(look: () => void): () => void {
    this.lookers.add(look);
    this.listen();
    // Who joins and is not here now says nothing: while somebody is in the space its members are asked for again.
    this.joining ??= setInterval(() => (this.lookers.size ? this.askMembers(true) : (clearInterval(this.joining), (this.joining = undefined))), 3 * MEMBERS);
    return () => void this.lookers.delete(look);
  }
  private joining?: ReturnType<typeof setInterval>;
  private listen(): void {
    if (this.around || !this.social || !this.writer!.may(this.handle.uuid).open) return;
    if (!this.airs) {
      if (this.airing || !this.lookers.size) return;
      // The language of a space one has just joined says no until it runs: a no is asked again, and believed after some tries.
      this.airing = setTimeout(() => (this.airing = undefined, this.listen()), Math.min(30_000, 1000 * 2 ** this.airTries));
      return this.ask(AROUND, async () => {
        const carries = await this.writer!.carries(this.handle.uuid);
        const had = this.airs;
        this.airs = carries.includes('signals') || (++this.airTries >= 5 ? false : undefined);
        if (this.offers && carries.join() !== this.offers.carries.join()) (this.offers.carries = carries), this.log.push({ address: '' });
        if (this.airs) clearTimeout(this.airing), (this.airing = undefined), this.listen();
        if (this.airs !== had) for (const f of this.lookers) f();
      });
    }
    const { uuid } = this.handle;
    let calls = '';
    this.around = new Around({
      me: this.reader.me, device: crypto.randomUUID().slice(0, 13),
      tell: (links) => this.writer!.broadcast(uuid, links),
      face: () => this.reader.face(this.reader.me, this.named),
      faced: (did, face) => this.reader.faced(did, face, this.named),
      changed: () => {
        for (const s of this.around!.list()) this.said(s.did);
        // Somebody nobody knew of is here: they joined since the list was read.
        if (this.members && this.around!.list().some((s) => !this.members!.list.includes(s.did))) this.askMembers(true);
        for (const f of this.lookers) f();
        // Who is in a call is a part of the page. Where somebody is or points is not.
        const now = `${this.around!.knows} ` + this.around!.list().map((s) => `${s.did} ${s.call?.id ?? ''}`).sort().join();
        if (now === calls) return;
        calls = now;
        for (const at of this.placesAsked) this.log.push({ address: HERE + at });
        if (this.hung.calls.length) this.hungNow();
        this.tell();
      },
    });
    this.deaf = this.writer!.hear(uuid, (author, links) => this.around!.hear({ author, links }), () => this.around!.again());
    void this.around.ask();
  }
  private everywhere(): Tree {
    const tree = n('GROUP', null, n('NAME', AROUND), n('OF', 'person'));
    if (!this.handle.sharedUrl) tree[3].push(n('MISSING', 'Only you are in this space.'));
    else if (this.airs === false) tree[3].push(n('MISSING', 'This space carries no signals: who is here now is not known.'));
    else if (!this.around) tree[3].push(pending);
    else {
      tree[3].push(this.offersAround());
      // Asked, and those who are here have not had the time to answer.
      if (!this.around.knows) tree[3].push(pending);
      for (const s of this.around.list()) {
        tree[3].push(['WHO', s.did, true, [n('DEVICE', s.device), n('PATH', null, ...s.path.map((a) => n('VALUE', a))), ...this.botNode(s.did), ...(s.on ? [n('ON', s.on)] : []), ...(s.back ? [n('BACK', true)] : []), ...(s.hidden ? [n('HIDDEN', true)] : []),
          ...(s.call ? [n('CALL', s.call.id, n('AT', s.call.at), ...(s.call.note ? [n('NOTE', s.call.note)] : []), ...(s.call.how ? [n('HOW', s.call.how)] : []), ...(s.call.turn ? [n('TURN', s.call.turn)] : []))] : []), ...(s.point ? [n('POINT', s.point.on, n('X', s.point.x), n('Y', s.point.y))] : [])]]);
      }
    }
    return tree;
  }
  /** My name or my picture is another. */
  faceNow = (): void => this.around?.faceNow();
  private offersAround = (): Tree => new Offers(new Map()).around(AROUND);
  private beAround(what: Tree): Tree {
    if (!this.around) return refusal('unavailable', 'who is here can not be told in this space');
    const given = new Map((what[3][2]?.[3][0]?.[3] ?? []).map((e) => [String(e[3][0][1]), e[3][1]?.[0] === 'LIST' ? e[3][1][3].map((v) => String(v[1])) : e[3][1]?.[1]]));
    const name = what[3][1]?.[1];
    const call = given.get('call');
    if (name === 'be') void this.around.be({ path: (given.get('path') as string[]) ?? [], ...(given.get('on') ? { on: String(given.get('on')) } : {}), ...(given.get('back') ? { back: true } : {}), ...(given.get('hidden') ? { hidden: true } : {}), ...(call ? { call: { id: String(call), at: String(given.get('at') ?? ''), ...(given.get('note') ? { note: String(given.get('note')) } : {}), ...(given.get('how') ? { how: String(given.get('how')) } : {}), ...(given.get('turn') ? { turn: Number(given.get('turn')) } : {}) } } : {}) });
    else if (name === 'point') void this.around.point(given.get('on') === undefined ? undefined : { on: String(given.get('on')), x: Number(given.get('x')), y: Number(given.get('y')) });
    else if (name === 'leave') void this.around.be(undefined);
    else return refusal('not-found', `${String(name)}: not an action of who is here`);
    return n('RECEIPT', AROUND);
  }

  // ---- what a model finds in a call ----

  private found?: Found;
  private form?: TalkForm;
  /** Where it is known what a call is and what a line of it, calls can be read by a model. */
  private get finds(): boolean {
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
  }
  /** What a record is called, asked of the node. */
  private async titled(id: string): Promise<string> {
    const { uuid } = this.handle;
    const shape = ownKind([...this.groups!.values()].map((g) => g.shape), (await this.reader.classesOf(uuid, [id]))[id]);
    const row = shape && (await this.reader.query(uuid, shape.cls, { where: { id: [id] } })).rows[0];
    return row ? titleOf(this.toTree(this.groups!.get(this.nameOf(shape))!, row)) : '';
  }
  /** Somebody gave a suggestion other words: what the model said there is not to come back when it is kept. */
  private async owned(id: string, fields: string[]): Promise<void> {
    const mark = this.finds ? this.found?.mark(id) : undefined;
    const of = mark && this.groups?.get(String(part(this.records.get(id)?.tree ?? n(''), 'OF')?.[1] ?? ''))?.shape;
    if (mark?.kind === 'create') for (const p of of?.properties ?? []) if (p.name && fields.includes(p.name) && mark.values.some(([path]) => path === p.path)) await this.found!.drop(id, p.path);
  }
  /** The field that says how far a thing of a kind is, where one does. */
  private saysHow(kind: string): { cls: string; name: string; path: string; /** What a model may say of it all the same, as a change that a person keeps. */ may(value: unknown): boolean } | undefined {
    const shape = this.groups?.get(kind)?.shape;
    const field = shape && choiceOf(readDescription(n('DESCRIPTION', '', ...kindOf(kind, new Map([...this.groups!].map(([name, g]) => [name, g.shape])), this.flows))));
    const path = field && shape!.properties.find((p) => p.name === field.name)?.path;
    const mine = this.flows.filter((f) => f.of.includes(kind) && f.reads?.by === field?.name);
    const [no, all] = [byPerson(mine), field?.options.map((o) => o.value) ?? []];
    const plain = (v: unknown): string => String((v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v) ?? '');
    return path ? { cls: shape!.cls, name: field.name, path, may: (v) => mine.length > 0 && all.includes(plain(v)) && !no.includes(plain(v)) } : undefined;
  }
  /**
   * Somebody keeps a suggestion or does not want it. How far a thing is no model says: what it wrote there is taken out before the thing is
   * kept, and of a change to a thing that was there only the rest is. Where a flow follows that field a model may suggest a change of it, but never what only
   * a person says.
   */
  private async judge(id: string, keep: boolean): Promise<void> {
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
  }
  /**
   * A call nobody gave a name is named by when it began. Where the map says that itself it is left to it: of a call that is
   * called “call”, has somebody on its list and can be read for suggestions it also says how many came.
   */
  private byTime(shape: Shape, record: Tree): Tree[] {
    if (['NAME', 'title', 'name'].some((f) => textOf(record, f))) return [];
    const came = record[3].some((g) => g[0] === 'GROUP' && g[3].some((r) => r[0] === 'REF' && isDid(String(r[1]))));
    if (this.finds && came && titleOf(record).toLowerCase() === 'call') return [];
    const started = shape.properties.find((p) => p.anchor?.endsWith('Call.started'))?.name;
    const at = new Date((started && textOf(record, started)) || textOf(record, 'AT') || '');
    if (Number.isNaN(at.getTime())) return [];
    return [n('NAME', `Call, ${at.toLocaleDateString('en-GB', { day: 'numeric', month: 'short' })} ${at.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`)];
  }
  /** What stands beside the fields of a record: that it is a suggestion, how much was said about it, and of a call what was found in it. */
  private marked(id: string, record: Tree): Tree[] {
    const of = this.groups!.get(String(part(record, 'OF')![1]))?.shape;
    const call = of && of.cls === this.form?.call && (!this.form.we || part(record, 'kind')?.[1] === 'call') ? [n('TRANSCRIPT')] : [];
    // A call of a kind with its own shape may have no lines anybody could write: it is a call all the same.
    const name = of && (call.length || of.parents.some((i) => i.endsWith('#CallShape'))) ? this.byTime(of, record) : [];
    if (!this.finds) return [...name, ...call];
    const mark = this.maybe(id);
    const said = this.found!.said(id, titleOf(record), textOf(record, 'AT'));
    const shape = of;
    const how = mark?.kind === 'update' && of ? this.saysHow(String(part(record, 'OF')![1])) : undefined;
    const changes = mark?.kind === 'update' ? mark.values.flatMap(([path, value]) => {
      if (how && path === how.path && !how.may(value)) return [];
      const p = shape?.properties.find((x) => x.path === path);
      const now = p?.name ? part(record, p.name)?.[1] : undefined;
      const text = (v: unknown): string => { const plain = v && typeof v === 'object' && 'data' in v ? (v as { data: unknown }).data : v; return typeof plain === 'object' ? JSON.stringify(plain) : String(plain ?? ''); };
      return p?.name && text(value) !== String(now ?? '') ? [n('CHANGE', null, n('NAME', p.name), n('TO', text(value)))] : [];
    }) : [];
    return [...name, ...call, ...(mark && (mark.kind === 'create' || changes.length) ? [n('SUGGESTED', mark.kind, ...changes, ...(said?.by ? [n('BY', said.by), n('SAID_AT', said.at), n('LINE', clip(said.line, 200))] : []), ...(mark.run ? [n('RUN_OF', mark.run)] : []))] : []), ...(said?.n ? [n('SAID', said.n, n('BY', said.by))] : []), ...(call.length ? [ref('FOUND', FOUND + id)] : [])];
  }
  /** The kinds a call is read for: those whose shape says in a sentence when one is meant. Lines between things are not drawn from here yet. */
  private sought = (call: string): string[] => this.findable(call).filter(this.allowed);
  /** Said for everybody in the place: a kind nobody wants to have suggested here, or with a `+` one that is wanted. Without that the kind says it: `SUGGEST 0` is not by itself. */
  private allowed = (cls: string): boolean => this.quiet.includes(`+${cls}`) || !this.quiet.includes(cls) && [...this.groups!.values()].find((g) => g.shape.cls === cls)?.shape.first !== 0;
  private quiet: string[] = [];
  private quietRead = false;
  private async readQuiet(): Promise<void> {
    this.quietRead = true;
    const list = (await this.reader.links(this.handle.uuid, { source: SELF, predicate: QUIET })).at(-1)?.target;
    const now = ((): string[] => { try { return (JSON.parse(list ?? '[]') as unknown[]).map(String); } catch { return []; } })();
    if (JSON.stringify(now) === JSON.stringify(this.quiet)) return;
    this.quiet = now;
    for (const call of this.hung.calls) this.log.push({ address: FOUND + call });
    this.tell();
  }
  private kindNames = (): Map<string, Shape> => new Map([...this.groups!.values()].map((g) => [g.name, g.shape]));
  private findable = (call: string): string[] => {
    const set = String(part(this.records.get(call)?.tree ?? n(''), 'extractionTargets')?.[1] ?? '');
    const names = ((): string[] | undefined => { try { const v = JSON.parse(set) as unknown; return Array.isArray(v) ? v.map(String) : undefined; } catch { return undefined; } })();
    return [...this.groups!.values()].map((g) => g.shape).filter((s) => s.hint && !s.cls.startsWith('ad4m://') && !s.connects && !this.onlySaid(this.nameOf(s)) && !s.parents.some((i) => i.endsWith('#CallShape')) && ![this.form?.call, this.form?.line].includes(s.cls) && s.cls !== 'we://Relationship' && (!names || names.includes(s.name))).map((s) => s.cls);
  };
  private canFind(call: string): Tree {
    const { on, open } = this.found!.at(call);
    return ['CAN', FOUND + call, true, [on ? action('off', 'find', 'Stop interpreting') : action('on', 'find', 'Interpret'), ...(open.length ? [action('all', 'find', 'Keep all new ones')] : []), ...this.findable(call).map((c) => { const { name } = [...this.groups!.values()].find((g) => g.shape.cls === c)!; return action(`${this.allowed(c) ? 'without' : 'with'}.${name}`, 'find', kindLabel(name, this.kindNames())); })]];
  }
  private finding(call: string): Tree {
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
  }
  private async reads(call: string, on: boolean, classes: string[]): Promise<void> {
    const parent = on ? await this.root().catch(() => undefined) : undefined;
    await this.found!.flip(call, on, this.form!.we ? (parent ?? call) : undefined, classes);
  }
  private async find(call: string, what: string): Promise<unknown> {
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
  }

  /** Who is heard to be in it. The online status is written for others too, and says for half a minute that somebody is there who has gone. */
  private who(node: string): string[] | undefined {
    if (!this.signals) return undefined;
    return this.around?.knows ? [...new Set([...(this.there.mineAt(node) ? [this.reader.me] : []), ...this.around.list().filter((s) => s.call?.id === node).map((s) => s.did)])].sort()
      : this.airs === false ? this.there.at(node) : undefined;
  }
  /** Who is at a node now. */
  private here(node: string): Tree {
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
  }
  private placesAsked = new Set<string>();

  /** Its count is of the records that answer the question. */
  private head(g: Group, a?: Answer, total = a?.total): Tree {
    const tree = n('GROUP', null, n('NAME', g.name), n('OF', g.tied ? this.nameOf(g.shape) : g.name));
    const all = g.count === undefined ? undefined : g.count + (g.tied ? 0 : this.sent.more(g.name, g.read ?? 0));
    const count = a ? (total ?? (isPart(a.query) ? undefined : all)) : all;
    if (count !== undefined) tree[3].push(n('COUNT', count));
    // Said of the kind itself, and not of the answer to a question.
    const hangs = g.tied || a && isPart(a.query) ? [] : this.hanging(g);
    if (hangs.length) tree[3].push(n('HANGS', hangs.length, ...hangs.map((id) => ref('REF', id))), ...(g.shape.cls === this.form?.call ? [n('CALLS', hangs.filter((id) => this.hung.calls.includes(id)).length, ...this.callRefs())] : []));
    // One that is still going on hangs on nothing, and is a call all the same.
    else if (!g.tied && g.shape.cls === this.form?.call && this.hung.calls.length) tree[3].push(n('CALLS', 0, ...this.callRefs()));
    return tree;
  }
  /** The calls there are, each with what was found in it and kept. */
  private callRefs(): Tree[] {
    const came = new Map<string, string[]>();
    for (const [id, call] of this.hung.from) if (this.hung.kept.has(id)) came.set(call, [...(came.get(call) ?? []), id]);
    return this.hung.calls.map((id): Tree => ['REF', id, true, (came.get(id) ?? []).map((x) => ref('CAME', x))]);
  }

  // ---- what hangs on a call: it is in the call, and not one of the things of the place ----

  /** By record the kind it is of: the lines that name their call, what a model found and nobody kept, and what was taken back into the call. `kept`: what else was found. And the calls there are. */
  private hung = { calls: [] as string[], kinds: new Map<string, string>(), kept: new Set<string>(), /** By thing: the call it was found in. */ from: new Map<string, string>(), seen: new Map<string, number>(), stale: true, /** Read once: before that nobody can say how many things the place has. */ known: false };
  private hanging(g: Group): string[] {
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
  }
  /** What has just come and says itself that it hangs on a call does so from its first moment, before all of them are read again. */
  private guess(links: LinkSeen[], form: TalkForm): void {
    const { hung } = this;
    for (const l of links) for (const { shape } of this.groups?.values() ?? []) {
      if (!shape.properties.some((p) => p.has_value !== undefined && p.path === l.predicate && l.target.endsWith(p.has_value))) continue;
      const id = l.source;
      const mine = (path: string) => links.find((x) => x.source === id && x.predicate === path);
      if (shape.cls === form.call && (!form.we || mine('we://kind')?.target.includes('call'))) hung.calls.includes(id) || hung.calls.push(id);
      else if (shape.cls === form.line && !form.to.held && mine(form.to.path) || links.some((x) => x.predicate === EXTRACTED && x.target === id)) hung.kinds.set(id, shape.cls);
    }
  }
  private async readHung(form: TalkForm): Promise<void> {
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
  }
  /** The place counts anew, and each kind something hangs in. */
  private hungNow(): void {
    this.log.push({ address: '' });
    for (const [name, g] of this.groups ?? []) if (g.shape.cls === this.form?.call || [...this.hung.kinds.values()].includes(g.shape.cls)) this.log.push({ address: name });
  }

  private nameOf(shape: Shape): string {
    return this.groups?.has(shape.name) ? shape.name : shape.cls;
  }

  private queryOf(g: Group, ask?: Tree): Query {
    const q = queryOf(g.tied ? n('ASK', null, ...(ask?.[3] ?? []), g.tied.tie) : ask, g.shape);
    const quiet = g.tied?.where ? { field: Object.keys(g.tied.where)[0], where: g.tied.where } : g.tied ? undefined : unheard(g.shape);
    if (quiet && !q.reads.has(quiet.field)) (q.whole = !q.where && !g.tied), (q.where = q.where ? both([q.where, quiet.where]) : quiet.where), q.reads.add(quiet.field);
    return q;
  }

  private answer(g: Group, ask?: Tree): Tree {
    const key = JSON.stringify(ask ?? null);
    let a = g.answers.get(key);
    if (!a) {
      const query = this.queryOf(g, ask);
      g.answers.set(key, (a = { ask, query, left: query.left, stale: true, whole: true, named: new Set(), recount: false, told: false, at: 0, again: new Map() }));
    }
    a.told = false;
    a.at = Date.now();
    // What changed while nobody looked is known by name: only that is asked for.
    if (a.stale) this.load(g, key, a, !a.named.size || a.named.size > NAMED);
    // With mine on top. What the node was not asked for, because it can not be, is left as it was.
    const now = a.ids && this.sent.any ? this.sent.answer(this.nameOf(g.shape), a.query, { ids: a.ids, total: a.total }, (id) => Math.max(a.read ?? 0, a.again.get(id) ?? 0), (id) => { const t = this.shown(id); if (t === undefined) this.want(id); return t; }, before) : { ids: a.ids, total: a.total };
    const tree = this.head(g, a, now.total);
    const problem = this.problems.get(`${g.name} ${key}`);
    if (problem) tree[3].push(problem);
    else if (!a.ids) tree[3].push(pending);
    if (a.left.length) tree[3].push(n('LEFT', null, ...a.left.map((w) => n('VALUE', w))));
    const { from, limit } = a.query;
    if (ask && part(ask, 'FROM') && !a.left.length) tree[3].push(n('FROM', from));
    // As many as were asked for, or as there are: any fewer is said.
    const due = a.left.length ? (now.total ?? 0) : Math.min(limit ?? Infinity, Math.max(0, (now.total ?? 0) - from));
    if (now.ids && now.ids.length < due) tree[3].push(n('PARTIAL', now.total!));
    for (const id of now.ids ?? []) this.push(tree, id);
    return tree;
  }

  private push(tree: Tree, id: string): void {
    const held = this.records.get(id);
    if (!held?.tree || held.stale) this.want(id);
    const now = this.shown(id);
    if (!now) return;
    if (held) (held.told = false), (held.at = Date.now());
    const runs = this.standing(id, String(part(now, 'OF')?.[1]));
    tree[3].push(runs.length ? ['RECORD', id, false, [...now[3], ...runs.map(runTree)]] : now);
  }
  /** Where a thing is in each of the flows of its kind. One that nobody has moved yet is where the flow begins. */
  private standing(id: string, kind: string, begins = true): Run[] {
    return this.flows.length ? standingIn(this.flows, kind, this.shown(id) ?? n('RECORD', id), this.runs.of.get(id) ?? [], begins) : [];
  }

  private record(id: string): Tree | null {
    const held = this.records.get(id);
    if (held) (held.told = false), (held.at = Date.now());
    if (!held || held.stale) this.want(id);
    const now = this.shown(id);
    if (now !== undefined) return now;
    const problem = this.problems.get('records');
    return n('RECORD', id, problem ? problem : pending);
  }

  /** A row as the client hydrated it, as a record. */
  private toTree(g: Group, row: Row): Tree {
    const tree = n('RECORD', row.id, n('OF', this.nameOf(g.shape)));
    const text = (v: unknown): Tree[1] => (typeof v === 'object' ? JSON.stringify(v) : (v as Tree[1]));
    for (const p of g.shape.properties) {
      const field = p.name;
      const value = field ? row[field] : undefined;
      // A fixed value only says which shape this is.
      if (!field || field === 'BOT_OF' || p.has_value !== undefined || value === undefined || value === null || value === '') continue;
      if (isReference(p)) {
        if (Array.isArray(value)) tree[3].push(n('GROUP', null, n('NAME', field), n('COUNT', value.length), ...value.map((v) => ref('REF', String(v)))));
        else tree[3].push(ref(field, String(value)));
      } else if (Array.isArray(value)) tree[3].push(n(field, null, ...value.map((v) => n('VALUE', text(v)))));
      else tree[3].push(n(field, text(value)));
    }
    if (row.author) tree[3].push(n('BY', String(row.author)));
    if (row.createdAt) tree[3].push(n('AT', String(row.createdAt)));
    const owner = this.ofRecord(String(row.id), row.author ? String(row.author) : undefined);
    if (owner) tree[3].push(n('BOT_OF', owner));
    // What may be done comes with the record itself, not with every one of a list.
    tree[3].push(ref('CAN', row.id));
    return tree;
  }

  // ---- asking ----

  /** One call at a time per question. What it changed is told afterwards, never while the port is being asked. */
  private ask(key: string, work: () => Promise<void>, retry?: () => void): void {
    if (this.busy.has(key)) return void this.busy.set(key, true);
    this.busy.set(key, false);
    void Promise.resolve()
      .then(work)
      .then(
        () => {
          this.problems.delete(key);
          clearTimeout(this.waits.get(key)?.timer);
          this.waits.delete(key);
        },
        (e: unknown) => {
          // What the node refuses with is a plain `{ code, message }`, and no `Error`.
          const why = String((e as Partial<RpcError> | undefined)?.message || (typeof e === 'string' && e) || 'The node gave no reason');
          console.warn(`AD4M, ${this.handle.name}, ${key}: ${why}`);
          const may = this.writer?.may(this.handle.uuid);
          const blind = may && !may.open && may.kind === 'not-known';
          this.problems.set(key, (e as Partial<RpcError>).code !== 403 ? refusal('unavailable', why.slice(0, 200)) : blind ? refusal('not-known', UNREAD) : refusal('not-allowed', why.slice(0, 200)));
          this.wait(key, retry);
        },
      )
      .then(() => {
        const again = this.busy.get(key);
        this.busy.delete(key);
        // What came back may be older than the change that made somebody ask again.
        if (again) this.ask(key, work, retry);
        else if (key === 'shapes') this.settled();
        this.tell();
      });
  }

  /** Until then the problem stands, and nobody who looks asks. Then whoever looks does. */
  private wait(key: string, retry?: () => void): void {
    const times = this.waits.get(key)?.times ?? 0;
    clearTimeout(this.waits.get(key)?.timer);
    const timer = setTimeout(() => {
      if (!this.problems.delete(key)) return;
      retry?.();
      this.log.push({ address: '' });
      this.tell();
    }, Math.min(RETRY.most, RETRY.first * 2 ** times));
    this.waits.set(key, { times: times + 1, timer });
  }
  /** The line is another, or nobody is here: no rest of before counts. */
  private relieve(): void {
    for (const { timer } of this.waits.values()) clearTimeout(timer);
    this.waits.clear();
    this.problems.clear();
    this.unanswered();
  }

  /** Answers that come together are told together: each telling lays the page out again. */
  private tell(): void {
    this.telling ||= setTimeout(() => {
      this.telling = 0;
      this.changed();
    }, 8);
  }
  private telling: ReturnType<typeof setTimeout> | 0 = 0;

  private loadShapes(): void {
    if (this.problems.has('shapes') || (this.busy.has('shapes') && this.shapesAsked === this.shapesNow)) return;
    this.shapesAsked = this.shapesNow;
    // Every link of the space: once when its links begin to be heard. Later ones come by themselves, and a gap asks again.
    const unheard = !this.unwatch;
    this.unwatch ??= this.reader.watch(this.handle.uuid, this.link);
    if (unheard) this.askJudgements();
    Ad4mSpace.all.add(this);
    this.ask('shapes', async () => {
      const read = this.shapesNow;
      const [every, flows] = await Promise.all([this.reader.shapes(this.handle.uuid), this.reader.flows(this.handle.uuid)]);
      const shapes = every.filter((s) => !s.abstract).map((s) => ({ ...s, connects: connectsOf(s) }));
      this.viewsStale = true;
      if (shapes.some((s) => s.cls === MARK)) this.readMarks();
      this.log.push({ address: VIEWS });
      const names = new Map<string, number>();
      for (const s of shapes) names.set(s.name, (names.get(s.name) ?? 0) + 1);
      const old = this.groups;
      this.groups = new Map(
        shapes.map((shape) => {
          const name = names.get(shape.name) === 1 ? shape.name : shape.cls;
          const had = old?.get(name);
          if (had && JSON.stringify(had.shape) !== JSON.stringify(shape)) {
            // Its questions mean something else now.
            for (const a of had.answers.values()) Object.assign(a, { query: this.queryOf({ ...had, shape }, a.ask), stale: true, whole: true });
            had.staleCount = true;
            for (const r of this.records.values()) if (r.tree?.[3][0][1] === name) r.stale = true;
          }
          return [name, had ? Object.assign(had, { shape }) : { name, shape, staleCount: true, answers: new Map() }];
        }),
      );
      const named = [...this.groups].map(([name, g]) => [name, g.shape] as const);
      // A flow names the classes it is for; here a kind has its name in this space.
      const kindOfClass = (c: string) => named.find(([, s]) => s.cls === c || s.name === c)?.[0] ?? c;
      this.flows = flows.map((f) => ({ ...f, of: f.of.map(kindOfClass), ...(f.gives ? { gives: f.gives.map(kindOfClass) } : {}) }));
      this.followed = new Set(this.flows.flatMap((f) => (f.reads ? f.of.flatMap((k) => this.groups!.get(k)?.shape.properties.find((p) => p.name === f.reads!.by)?.path ?? []) : [])));
      this.canvas = placeShape(shapes);
      this.form = talkForm(shapes);
      this.askHome();
      this.askNews();
      this.hung.stale = true;
      void this.empty(!shapes.some((s) => !s.cls.startsWith('ad4m://'))).then(() => this.tell());
      const books = this.books();
      // How it can carry a call does not go by its kinds: what was known stays until it is asked again, or a call pressed meanwhile would be refused.
      const carries = this.offers?.carries ?? [];
      this.offers = new Offers(new Map(named.filter(([name]) => !books.includes(name))), this.flows);
      this.offers.carries = carries;
      this.talkFlags = new Set(this.offers.talks([MESSAGE]).flatMap((t) => t.shape.properties.filter((p) => p.has_value !== undefined).map((p) => p.path)));
      this.places.clear();
      if (this.flows.length) this.readRuns();
      this.shapesRead = read;
      if (this.mine && !this.staleShapes) {
        this.mine = false;
        void this.found?.follow(this.sought, (call, classes) => this.reads(call, true, classes)).catch((e: RpcError) => console.warn('the kinds a call is read for', e.message));
      }
      this.tied.clear();
      if (this.handle.sharedUrl && this.canWrite) this.askCarries();
      // A record that had no shape may have one now, and views may have asked for a shape that was not here.
      for (const r of this.records.values()) if (!r.tree) r.stale = true;
      for (const name of this.groups.keys()) this.log.push({ address: name });
    });
  }

  private askCarries(): void {
    this.ask('carries', async () => void (this.offers!.carries = await this.writer!.carries(this.handle.uuid)), () => this.askCarries());
  }

  private count(g: Group): void {
    if (this.problems.has(`${g.name} count`)) return;
    g.staleCount = false;
    this.ask(`${g.name} count`, async () => {
      const turn = this.sent.begins();
      try {
        g.count = (await this.reader.query(this.handle.uuid, g.shape.cls, { ...(g.tied ? {} : { where: unheard(g.shape)?.where }), limit: 0, count: true })).total ?? 0;
        g.read = turn;
      } catch (e) {
        g.staleCount = true;
        throw e;
      }
    });
  }

  /** How many records of a question are kept: as many as were asked for, and never more than the most. */
  private most(a: Answer): number {
    return a.left.length ? WHOLE : Math.min(a.query.limit ?? WHOLE, WHOLE);
  }

  /** Ask for an answer again: all of it, or only what the named records change in it. */
  private load(g: Group, key: string, a: Answer, whole = true): void {
    if (this.problems.has(`${g.name} ${key}`)) return;
    a.stale = false;
    // A page that does not begin at the start moves with all that is before it.
    a.whole ||= whole || !a.ids || a.query.from > 0;
    this.ask(`${g.name} ${key}`, async () => {
      try {
        if (a.whole || !(await this.renew(g, a))) await this.all(g, a);
      } catch (e) {
        a.whole = a.stale = true;
        throw e;
      }
      if (!isPart(a.query) && a.total !== undefined && a.read! >= (g.read ?? 0)) (g.count = a.total), (g.read = a.read);
      // Also when it is empty, or the same: whoever asked is waiting for the answer.
      a.told = true;
      this.log.push({ address: this.nameOf(g.shape) });
    });
  }
  private async all(g: Group, a: Answer): Promise<void> {
    const { query } = a;
    const turn = this.sent.begins();
    a.whole = a.recount = false;
    a.named.clear();
    const left = [...query.left];
    if (query.list) {
      // Of a list that belongs to the question it is known which one it is, also while the thing it is of is not made yet.
      a.list = g.tied?.path ?? (await this.listOf(query.list.id, query.list.name));
      if (!a.list) left.push('tie');
    }
    a.left = left;
    // A count alone is asked for with one record: with none AD4M takes a thousand times as long for some conditions.
    const page = left.length ? { limit: WHOLE } : { limit: Math.max(1, this.most(a)), offset: query.from };
    const { rows, total } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), order: query.order, ...page, count: true });
    for (const row of rows) this.keep(row.id, this.toTree(g, row), turn);
    a.ids = rows.map((r) => r.id).slice(0, this.most(a));
    a.total = total;
    a.read = turn;
    a.again.clear();
  }
  private fitting(a: Answer, ...more: Record<string, unknown>[]): object {
    const all = [...(a.query.where ? [a.query.where] : []), ...more];
    return { where: all.length ? both(all) : undefined, parent: a.query.list && a.list ? { id: a.query.list.id, predicate: a.list } : undefined };
  }

  /**
   * An answer after some records changed: the question is asked of those records only, and each one that fits is
   * put where it belongs. False when that leaves a place at the end empty: who comes there only the executor knows.
   */
  private async renew(g: Group, a: Answer): Promise<boolean> {
    const named = [...a.named];
    const { recount } = a;
    const turn = this.sent.begins();
    a.named.clear();
    a.recount = false;
    if (!named.length) return true;
    const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a, { id: named }), order: a.query.order });
    for (const row of rows) this.keep(row.id, this.toTree(g, row), turn);
    const fit = new Set(rows.map((r) => r.id));
    // One that fits no longer may be shown elsewhere.
    for (const id of named) if (!fit.has(id) && this.records.get(id)?.tree) this.want(id);
    const all = a.ids!.length === a.total;
    const ids = a.ids!.filter((id) => !named.includes(id));
    const tree = (id: string) => this.records.get(id)?.tree;
    for (const { id } of rows) {
      const mine = tree(id)!;
      const at = ids.findIndex((other) => { const t = tree(other); return t && before(mine, t, a.query.order); });
      if (at >= 0) ids.splice(at, 0, id);
      // After the last one there may be others that nobody here knows.
      else if (all) ids.push(id);
    }
    if (all) a.total = ids.length;
    else if (recount) a.total = (await this.reader.query(this.handle.uuid, g.shape.cls, { ...this.fitting(a), limit: 1, properties: [], count: true })).total;
    a.ids = ids.slice(0, this.most(a));
    for (const id of named) a.again.set(id, turn);
    return a.ids.length >= Math.min(this.most(a), a.total ?? 0);
  }

  /** The predicate of a list a node has, by the name its own shape gives it. */
  private async listOf(id: string, name: string): Promise<string | undefined> {
    const known = this.records.get(id)?.tree?.[3][0][1];
    const names = known ? [String(known)] : ((await this.reader.classesOf(this.handle.uuid, [id]))[id] ?? []);
    for (const g of this.groups!.values()) if (names.includes(g.name) || names.includes(g.shape.cls) || names.includes(g.shape.name)) {
      const list = g.shape.properties.find((p) => p.name === name);
      if (list) return list.path;
    }
    return undefined;
  }

  /** Records named by references: all that are asked for in one turn go in one question per shape. */
  private want(id: string): void {
    // One I am making now nobody knows yet.
    if (!this.groups || this.problems.has('records') || this.sent.makes(id)) return;
    const held = this.records.get(id);
    if (held) held.stale = false;
    else this.records.set(id, { stale: false, told: false, at: Date.now() });
    this.dropped.delete(id);
    this.wanted.add(id);
    this.ask('records', async () => {
      const ids = [...this.wanted];
      const turn = this.sent.begins();
      this.wanted.clear();
      if (!ids.length) return;
      for (const id of ids) this.asking.add(id);
      // Which shape one has is known, unless that may be what changed.
      const of = (id: string) => { const r = this.records.get(id); return r?.tree && !this.unsorted.has(id) ? String(r.tree[3][0][1]) : undefined; };
      const ask = ids.filter((id) => !of(id));
      for (const id of ask) this.unsorted.delete(id);
      const classes = ask.length ? await this.reader.classesOf(this.handle.uuid, ask) : {};
      const byGroup = new Map<Group, string[]>();
      for (const id of ids) {
        const g = (classes[id] ?? [of(id) ?? ''])?.map((c) => this.groups!.get(c) ?? [...this.groups!.values()].find((x) => x.shape.cls === c || x.shape.name === c)).find(Boolean);
        if (g) byGroup.set(g, [...(byGroup.get(g) ?? []), id]);
        else this.keep(id, null, turn);
      }
      await Promise.all(
        [...byGroup].map(async ([g, of]) => {
          const { rows } = await this.reader.query(this.handle.uuid, g.shape.cls, { where: { id: of } });
          const got = new Map(rows.map((r) => [r.id, r]));
          for (const id of of) this.keep(id, got.has(id) ? this.toTree(g, got.get(id)!) : null, turn);
        }),
      );
      for (const id of ids) this.asking.delete(id);
    }, () => this.unanswered());
  }

  private unanswered(): void {
    for (const id of this.asking) if (this.records.has(id)) this.records.get(id)!.stale = true;
    this.asking.clear();
  }

  /** `turn`: when the reading of it began. One that began later and came first says more than this one. */
  private keep(id: string, tree: Tree | null, turn: number): void {
    const had = this.records.get(id);
    if (had?.tree !== undefined && (had.read ?? 0) > turn) return;
    this.records.set(id, { tree, stale: had?.stale ?? false, told: had?.told ?? false, at: had?.at ?? Date.now(), read: turn });
    if (had?.tree !== undefined && equal(had.tree, tree)) return;
    this.records.get(id)!.told = true;
    if (this.shown(id)) this.log.push({ address: id });
    else this.log.push({ address: id, gone: had?.tree ? String(had.tree[3][0][1]) : '' });
  }

  // ---- others write ----

  /** The last word about each of the latest statements: whether it went. */
  private echoed = new Map<string, boolean>();
  private link = (link: LinkSeen): void => {
    if (link.at && link.at > this.readFrom) this.readFrom = link.at;
    const judged = this.noteVerdict(link);
    // What I write in a shared space is told twice, by my node and again by the link language. The second time nothing is new.
    if (link.author && link.at) {
      const key = keyOf(link);
      if (this.echoed.get(key) === Boolean(link.gone)) {
        if (judged) this.restamp();
        return;
      }
      this.echoed.delete(key);
      this.echoed.set(key, Boolean(link.gone));
      if (this.echoed.size > ECHOES) this.echoed.delete(this.echoed.keys().next().value!);
    }
    this.heard(link);
    this.seen.links.push(link);
    this.seen.timer ||= setTimeout(this.lookAgain, this.pace());
    if (judged) this.restamp();
  };
  private lookedAgain = 0;
  private pace = (): number => (Date.now() - this.lookedAgain > 5 * TOGETHER ? FIRST : TOGETHER);
  private missed(): void {
    this.seen.all = true;
    this.seen.timer ||= setTimeout(this.lookAgain, this.pace());
    // What is already held stays. Only statements from the newest one on are read again.
    this.askJudgements(this.readFrom || undefined);
  }

  /**
   * Who a key writes as, from links the host has judged. The latest valid link wins for a face: a later valid link that is not a bot
   * clears it. One item is a bot when any of its links by that author was valid and by a bot. A revoked, flagged or unchecked link
   * sets nothing and clears nothing. The profile's own bot flag is not read.
   */
  private botOf = new Map<string, string>();
  private botAt = new Map<string, string>();
  /** A person's did:scid, and a device did:key that speaks for them. Their name is on that key. */
  private deviceOf = new Map<string, string>();
  private itemBot = new Map<string, Map<string, { bot?: string }>>();
  private judgedOnce = false;
  /** The newest statement time already read. The next read after a gap starts there. */
  private readFrom = '';
  /** The person, when the helper says this link is a bot. */
  private botPerson(link: LinkSeen): string | undefined {
    return authorOf(link, () => 'named').kind === 'bot' ? link.person!.trim() : undefined;
  }
  /** A valid link by a person records which device key speaks for that did:scid. A bot's key is not that. */
  private noteDevice(link: LinkSeen): boolean {
    if (link.verdict?.kind !== 'valid' || this.botPerson(link)) return false;
    const person = link.person?.trim() ?? '';
    const author = link.author;
    if (!person || !author || person === author) return false;
    const had = this.deviceOf.get(person);
    if (had === author || (had && author !== this.reader.me)) {
      this.said(had ?? author);
      return false;
    }
    this.deviceOf.set(person, author);
    this.said(author);
    return true;
  }
  private noteVerdict(link: LinkSeen): boolean {
    if (!link.author || !link.verdict?.kind || link.gone) return false;
    const deviceChanged = this.noteDevice(link);
    const author = link.author;
    const items = this.itemBot.get(link.source) ?? new Map();
    this.itemBot.set(link.source, items);
    const before = items.get(author);
    const person = this.botPerson(link);
    const next = { bot: person || before?.bot };
    items.set(author, next);
    let authorChanged = false;
    if (link.verdict.kind === 'valid') {
      const at = link.at ?? '';
      if ((this.botAt.get(author) ?? '') <= at) {
        this.botAt.set(author, at);
        const was = this.botOf.get(author);
        if (person) {
          if (was !== person) authorChanged = true;
          this.botOf.set(author, person);
          this.said(person);
        } else if (was !== undefined) {
          this.botOf.delete(author);
          authorChanged = true;
        }
      }
    }
    return authorChanged || deviceChanged || before?.bot !== next.bot;
  }
  /** The person an item was written by a bot of, once a verdict for that item was seen. No verdict: nothing is invented. */
  private ofRecord(id: string, author: string | undefined): string | undefined {
    if (!author) return undefined;
    return this.itemBot.get(id)?.get(author)?.bot;
  }
  private botNode(did: string): Tree[] {
    const owner = this.botOf.get(did);
    if (owner) this.said(owner);
    return owner ? [n('BOT_OF', owner)] : [];
  }
  private stamp(tree: Tree, person: string | undefined): boolean {
    const had = textOf(tree, 'BOT_OF');
    if ((person ?? '') === (had ?? '')) return false;
    tree[3] = tree[3].filter((c) => c[0] !== 'BOT_OF');
    if (person) tree[3].push(n('BOT_OF', person));
    return true;
  }
  /** What is already held is marked again. Faces and counts are built when they are asked for. */
  private restamp(): void {
    const touched = [''];
    for (const [id, held] of this.records) {
      const tree = held.tree;
      if (!tree || tree[0] !== 'RECORD') continue;
      if (this.stamp(tree, this.ofRecord(id, textOf(tree, 'BY')))) touched.push(id);
    }
    touched.push(PEOPLE, AROUND);
    this.log.push(...touched.map((address) => ({ address })));
    for (const f of this.lookers) f();
    this.tell();
  }
  /** Links already in the space. The model of a record does not carry the verdict, so it is read from the links. */
  private askJudgements(from?: string): void {
    const since = this.reader.since;
    if (!since) return;
    const start = from || new Date(0).toISOString();
    const pull = (): void => {
      void since(this.handle.uuid, start).then((links) => {
        let changed = false;
        for (const l of links) {
          if (l.at && l.at > this.readFrom) this.readFrom = l.at;
          if (this.noteVerdict(l)) changed = true;
        }
        if (changed) this.restamp();
      }).catch(() => {});
    };
    pull();
    if (!this.judgedOnce) {
      this.judgedOnce = true;
      setTimeout(pull, 4000);
    }
  }
  /**
   * What the new links can have changed is asked for again: the records they name, as far as somebody looks at
   * them, and the questions that one of these records may answer otherwise now.
   */
  private lookAgain = (): void => {
    const { links, all } = this.seen;
    this.seen = { links: [], all: false, timer: 0 };
    this.lookedAgain = Date.now();
    const failed = all && this.problems.size > 0;
    // Otherwise each problem has its own time: a busy space would ask for it again with every change.
    if (all) this.relieve();
    // Of what came meanwhile nobody knows: whoever looks again gets all of it again.
    if (all) this.unknown(), this.askAfter();
    if (all || links.some(ofShape)) this.shapesNow++;
    if (this.groups && this.flows.length && links.some((l) => l.predicate.startsWith('ad4m://flow/') || l.predicate === 'ad4m://acceptedBy')) {
      this.readRuns();
      // Of a step somebody took elsewhere this node works out the state a moment after it heard of it.
      // Most often that is a few tenths of a second: so it is looked at soon, and once more in the end.
      clearTimeout(this.later);
      const look = ([wait, ...more]: number[]): void => { this.later = setTimeout(() => { this.readRuns(); if (more.length) look(more); }, wait); };
      look([350, 900, 2300]);
    }
    // A field that a flow follows was written: it may be newer than what was said in the run.
    if (this.groups && this.runs.of.size && links.some((l) => this.followed.has(l.predicate))) this.readRuns();
    if (this.canvas) {
      const mine = new Set(this.canvas.shape.properties.map((p) => p.path));
      if (all || links.some((l) => mine.has(l.predicate) && l.predicate.startsWith('we://'))) for (const [level, p] of this.places) (p.stale = true), this.log.push({ address: level === SELF ? '' : level });
    }
    if (this.spots && (all || links.some((l) => l.predicate.startsWith(SPOT_FIELD) || l.target === SPOT))) (this.spots.stale = true), this.log.push({ address: SPOTS });
    this.found?.heard(links, all);
    // What was missed is asked from the newest statement already held, and that is kept.
    if (this.lately && all) {
      const held = this.lately;
      let from = held.from;
      for (const l of held.links.values()) if (l.at && l.at > from) from = l.at;
      const read = this.reader.since;
      if (read) void read(this.handle.uuid, from).then((list) => {
        if (this.lately !== held) return;
        for (const l of list) {
          if (l.at && l.at > this.readFrom) this.readFrom = l.at;
          held.links.set(keyOf(l), l);
        }
        held.turn++;
        this.log.push({ address: SINCE + held.from });
      }).catch(() => {});
    } else if (this.lately) this.log.push({ address: SINCE + this.lately.from });
    if (this.quietRead && (all || links.some((l) => l.predicate === QUIET))) void this.readQuiet();
    if (this.groups && (all || links.some((l) => l.predicate === SPACE.type || l.predicate === this.form?.type[0] || this.talkFlags.has(l.predicate)))) this.askNews();
    if (this.dress && (all || links.some((l) => DRESSED.has(l.predicate) || l.predicate === SPACE.url))) (this.dress.stale = true), this.log.push({ address: '' });
    const { form } = this;
    if (form && (all || links.some((l) => l.predicate === EXTRACTED || l.predicate === ONLY || l.predicate.startsWith('ad4m://interp') || l.predicate === form.type[0] || !form.to.held && l.predicate === form.to.path || this.hung.calls.includes(l.source) || this.hung.kinds.has(l.source)))) this.hung.stale = true, this.guess(links, form), this.log.push({ address: '' });
    for (const l of links) this.proofs.delete(l.source);
    if (form?.we && (all || links.some((l) => l.predicate === ROOT || l.predicate === SPACE.url || (l.source === HOME && l.predicate === SPACE.type)))) this.askHome();
    const of = (field: string) => all || links.some((l) => l.predicate.startsWith(field));
    if (of(VIEW_FIELD)) (this.viewsStale = true), this.log.push({ address: VIEWS });
    if (of(MARK_FIELD) && this.groups) this.readMarks();
    let tell = all || Boolean(this.lately) || this.viewsStale || this.staleShapes || failed || Boolean(this.spots?.stale) || [...this.places.values()].some((p) => p.stale);
    /** Records that are read with an answer they are in. */
    const asked = new Set<string>();
    /** Fields that were taken away, and those that got a word: one that is only in the first lost it, one that is in both has another. */
    const at = (l: LinkSeen) => `${l.source} ${l.predicate}`;
    const given = new Set(links.filter((l) => !l.gone).map(at));
    const only = (l: LinkSeen) => Boolean(l.gone) && !given.has(at(l));
    for (const g of all ? [] : [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      const by = new Map(g.shape.properties.map((p) => [p.path, p]));
      const hit = links.filter((l) => by.has(l.predicate));
      const marked = g.shape.properties.some((p) => p.has_value !== undefined);
      const need = marked ? [] : hit.filter((l) => by.get(l.predicate)!.min_count).map((l) => l.source);
      /**
       * The link says that a record is one of this shape, or is not any more. A shape without a mark of its own has only the field its things
       * can not be without. That comes with a new one and with another word for an old one, and that its record is known does not tell which:
       * what I made is read at once, often before its news. An old one is one that an answer to the whole question has already.
       */
      const listed = (id: string) => [...g.answers.values()].some((a) => !isPart(a.query) && a.ids?.includes(id));
      const flag = (l: LinkSeen) => { const p = by.get(l.predicate)!; return p.has_value !== undefined ? l.target.endsWith(p.has_value) : Boolean(p.min_count) && (!this.records.get(l.source)?.tree || !marked && (only(l) || !g.tied && !listed(l.source))); };
      const came = new Set(hit.filter(flag).map((l) => l.source));
      if (came.size) {
        for (const id of came) if (this.records.has(id)) this.unsorted.add(id);
        tell = g.staleCount = true;
      }
      if (hit.length && this.forgot.delete(g.name)) {
        this.log.push({ address: this.nameOf(g.shape) });
        tell = true;
      }
      for (const [key, a] of g.answers) {
        const named = new Set(came);
        const touches = (fields: Set<string>) => hit.filter((l) => fields.has(by.get(l.predicate)!.name ?? ''));
        const inOrOut = touches(a.query.reads);
        for (const l of [...inOrOut, ...touches(a.query.sorts)]) named.add(l.source);
        // In a list of a node it is the other end that comes or goes.
        const tied = a.list ? links.filter((l) => l.predicate === a.list && l.source === a.query.list?.id) : [];
        for (const l of tied) named.add(l.target);
        // An answer that was read before one was made does not have it, though another one does.
        const lacks = g.tied || a.query.list ? [] : need.filter((id) => !a.ids?.includes(id));
        for (const id of lacks) named.add(id);
        if (!named.size) continue;
        a.recount ||= came.size > 0 || lacks.length > 0 || inOrOut.length > 0 || tied.length > 0;
        if (a.stale) {
          for (const id of named) a.named.add(id);
          continue;
        }
        if (a.told && !this.busy.has(`${g.name} ${key}`)) {
          // It changed before, and nobody came to see. Whoever comes back has to ask.
          a.stale = tell = true;
          for (const id of named) a.named.add(id);
          this.log.push({ address: this.nameOf(g.shape) });
          continue;
        }
        for (const id of named) {
          a.named.add(id);
          if (a.ids?.includes(id)) asked.add(id);
        }
        this.load(g, key, a, false);
      }
    }
    for (const id of new Set(links.map((l) => l.source))) {
      const held = this.records.get(id);
      if (asked.has(id) || held?.stale) continue;
      if (held && !held.told) this.want(id);
      else if (held || this.dropped.delete(id)) {
        if (held) held.stale = true;
        this.log.push({ address: id });
        tell = true;
      }
    }
    this.sweep();
    this.settled();
    if (tell) this.changed();
  };
  /** Groups with answers that were let go. */
  private forgot = new Set<string>();

  /** All of it may be different: what is known stays to be seen until it is asked for again. */
  private unknown(): void {
    for (const r of this.records.values()) r.stale = true;
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()]) {
      g.staleCount = true;
      for (const a of g.answers.values()) a.stale = a.whole = true;
    }
    this.log.push({ address: '' });
  }

  /** Let go of what nobody looks at. Only here, after a change: without one nothing grows. */
  private sweep(): void {
    const now = Date.now();
    if (now - this.swept < REST.after / 3) return;
    this.swept = now;
    const late = <T extends { at: number }>(m: Map<string, T>) => [...m].sort(([, a], [, b]) => b.at - a.at).slice(KEEP).map(([k]) => k);
    for (const g of [...(this.groups?.values() ?? []), ...this.tied.values()])
      for (const key of late(g.answers)) {
        g.answers.delete(key);
        this.forgot.add(g.name);
      }
    for (const [address, g] of [...this.tied].slice(0, -KEEP)) if (!g.answers.size) this.tied.delete(address);
    for (const [address, last] of [...this.last].slice(0, -KEEP)) if (!last.some((l) => part(l, 'PENDING'))) this.last.delete(address);
    const shown = new Set([...(this.groups?.values() ?? []), ...this.tied.values()].flatMap((g) => [...g.answers.values()].flatMap((a) => a.ids ?? [])));
    for (const [id, r] of this.records) {
      if (shown.has(id) || now - r.at < REST.after) continue;
      this.records.delete(id);
      this.dropped.add(id);
    }
    if (this.dropped.size > 5000) {
      this.dropped.clear();
      this.log.push({ address: '' });
      this.changed();
    }
    // Those who show something of it ask for the changes when they are told of one. Nobody did, for long.
    if (now - this.looked < REST.after) return;
    this.changed();
    setTimeout(() => {
      if (this.looked >= now) return;
      let held = [...Ad4mSpace.all].reduce((n, s) => n + s.records.size, 0);
      for (const s of [...Ad4mSpace.all].filter((s) => Date.now() - s.looked >= REST.after).sort((a, b) => a.looked - b.looked)) {
        if (held <= REST.most) break;
        held -= s.records.size;
        s.rest();
      }
    }, 1000);
  }
  /** Nobody is here. The next one who asks finds it as at the start. */
  private rest(): void {
    this.relieve();
    this.unwatch?.();
    this.unwatch = undefined;
    Ad4mSpace.all.delete(this);
    this.groups = this.offers = undefined;
    this.shapesRead = 0;
    this.flows = [];
    this.places.clear();
    this.spots = undefined;
    this.proofs.clear();
    this.views = undefined;
    this.viewsStale = true;
    this.files.clear();
    this.made.clear();
    this.lately = undefined;
    this.tied.clear();
    this.records.clear();
    this.sent.clear();
    this.judged.clear();
    this.dropped.clear();
    this.forgot.clear();
    this.log.clear();
  }
  /** What it holds at the moment, for the check. */
  get held(): { records: number; answers: number; log: number; watched: boolean } {
    return { records: this.records.size, answers: [...(this.groups?.values() ?? [])].reduce((s, g) => s + g.answers.size, 0), log: this.log.length, watched: Boolean(this.unwatch) };
  }
}

const keyOf = (l: LinkSeen): string => `${l.author} ${l.at} ${l.source} ${l.predicate} ${l.target}`;
const action = (name: string, kind: string, label: string): Tree => n('ACTION', null, n('NAME', name), n('KIND', kind), n('LABEL', label), n('PARAMS'));
/** The question is for some of a kind, and not for all there is of it. */
const isPart = (q: Query): boolean => Boolean(q.where && !q.whole || q.list);
/** What is done to something that is there: its id is not a new one. */
const OWN = ['edit', 'delete', 'put', 'take', 'step', 'place', 'judge', 'find', 'back', 'look'];
const newId = (): string => `ad4m://obj/${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => 'abcdefghijklmnopqrstuvwxyz'[b % 26]).join('')}`;
/** A shape is links too: `sh://` ones, on the shape's own address. */
const ofShape = ({ predicate: p }: LinkSeen): boolean => p.startsWith('sh://') || p.startsWith('http://www.w3.org/ns/shacl#') || p === NOTE || p === 'ad4m://shape' || p === 'ad4m://has_shape' || FLOWS.includes(p);
/** What a flow is made of, too. The last links of one that comes are its steps. */
const FLOWS = ['ad4m://has_flow', 'ad4m://flow_uri', 'ad4m://hasState', 'ad4m://hasTransition', 'ad4m://stateName', 'ad4m://stateValue', 'ad4m://actionName', 'ad4m://fromState', 'ad4m://toState', 'ad4m://consensusRule', FLOW_GIVES, FLOW_MANY, FLOW_SAYS, FLOW_READS, FLOW_TAKES];

/** The same tree. */
function equal(a: Tree | null, b: Tree | null): boolean {
  if (a === b) return true;
  return Boolean(a && b) && a![0] === b![0] && a![1] === b![1] && a![2] === b![2] && a![3].length === b![3].length && a![3].every((c, i) => equal(c, b![3][i]));
}
