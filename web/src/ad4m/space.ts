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
import { records, type Records } from './records';
import { own, type Own } from './own';
import { opening, type Opening } from './opening';
import { writes, type Writes } from './writes';
import { shaping, type Shaping } from './shaping';
import { talking, type Talking } from './talking';
import { members, type Members } from './members';
import { questions, type Questions } from './questions';
export { WHOLE, REST, RETRY } from './part';
import { Group, Held } from './part';
import type { Version } from '../dna';
import { Log } from '../log';
import type { PageSource, Tree } from '../tree';
import type { Signed, Writer } from '../node/source';
import { type Flow, Offers } from '../shapes';
import { spotsOf } from './kinds';
import type { Dress } from './dress';
import { Around } from './around';
import { Found } from './found';
import type { TalkForm } from './we';
import { Glimpse, Presence } from './presence';
import { Sent } from './sent';
import type { Placed, PlaceShape, Runs } from './flows';
import type { Handle, LinkSeen, Reader } from './reader';
import type { KeyWaitStatus } from '../keywait';

export interface Ad4mSpace extends Questions, Records, Writes, Shaping, Talking, Members, Opening, Own {}

export class Ad4mSpace implements PageSource {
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

  private called?: string;
  private unwatchName?: () => void;
  private nameTimer: ReturnType<typeof setTimeout> | 0 = 0;

  /** Over what it is shared, in words. Empty: the node did not say. */
  private over?: Awaited<ReturnType<NonNullable<Reader['over']>>> | null;
  /** A statement came or went, and who made it. For who shows that something moves. */
  passed?: (author: string) => void;
  /** What the executor said of how it stands (`perspective.status`), when that was asked for here. */
  stated?: (status: unknown) => void;

  /** `null`: its record does not say. */
  private looks?: string | null;
  /** It was only mine while this page was open. */
  private begun = false;
  private unwatchLook?: () => void;
  private lookTimer: ReturnType<typeof setTimeout> | 0 = 0;

  /**
   * Of which kind a call is, for the name of its room: of the kind calls have here, also while its record can not be read yet. Without that whoever began
   * one was at times in another room than those who came to it: each on the list of the other, and no line ever tried.
   */
  callKind = (id: string): Promise<string | undefined> => opening.callKind.call(this as unknown as Part, id);

  /** What was asked for meanwhile, in turn, with the id and the ticket it was promised. */
  private waiting: { action: Tree; id: string; ticket: number; until?: Promise<boolean> }[] = [];

  // ---- what I did, before the node has worked it in ----

  /** The last write to each thing that is being saved. */
  private line = new Map<string, Promise<unknown>>();
  /** What I said of a suggestion. `yes`: the turn at which the node had done it. */
  private judged = new Map<string, { keep: boolean; yes?: number; lost?: boolean }>();

  private tending?: ReturnType<typeof setTimeout>;

  /** It was this page that changed the kinds: it tells who reads a call for them. */
  private mine = false;

  // ---- where somebody put things on the map ----

  private spots?: { list: Awaited<ReturnType<typeof spotsOf>>; stale: boolean };
  /** So many were written: what was being read meanwhile is not as it is now. */
  private spotting = 0;

  // ---- what was said since a time ----

  /** The statements made from `from` on: asked for once, and from then on kept as they come. */
  private lately?: { from: string; links: Map<string, LinkSeen>; ready: boolean; spots: Map<string, string>; /** How often the statements changed, and what was made of them last. */ turn: number; made?: [string, Tree] };

  // ---- what was deleted or kept, as it was before ----

  /** The statements of those that were deleted or kept here, as they were signed: with them all is as it was, also who said it and when. */
  private was = new Map<string, { links: Signed[]; whole: boolean }>();

  // ---- what is known, as trees ----

  // ---- the room key, for the one place that is open ----

  private keyLine = '';
  private keyOpened = 0;
  private keyHold = false;
  private keyGen = 0;
  private keyStatus?: KeyWaitStatus;
  private keyTimer: ReturnType<typeof setInterval> | 0 = 0;
  private keyArm: ReturnType<typeof setTimeout> | 0 = 0;

  private onKeyShow = (): void => own.onKeyShow.call(this as unknown as Part);

  // ---- how somebody made it look ----

  /** What is read of it: the statements, and the pictures behind their addresses. */
  private dress?: Dress & { picture?: string; stale?: boolean; said: Dress };
  private dressAgain?: ReturnType<typeof setTimeout>;

  // ---- what it looks like from outside ----

  private face: { at: number; busy: boolean; about?: { whatFor?: string; hue?: number; picture?: string; cover?: string }; there: string[]; /** Who is online there, as far as the language says. */ on?: string[]; seen: Glimpse; seenTwice?: boolean } = { at: 0, busy: false, there: [], seen: new Glimpse() };

  /** A shared space with no kinds: why, as far as it is known, and since when. It is looked again by itself. */
  private bare?: { since: number; why: string; unchecked: number; /** Nothing at all has come to who joined it: for a while, and as long as this node has met nobody of it, though somebody made it. */ nothing: boolean; timer?: ReturnType<typeof setTimeout> };

  // ---- the chat of the space, and of a thing in it, in We's own shapes ----

  /** Where the messages of the space itself are. `there`: that collection is made already. `space`: its own record, when that names none. */
  private talk?: { home: string; there: boolean; space?: string; /** Messages from before We made a collection of its own. */ before: boolean };

  // ---- what others said last, and at which place ----

  /** What a link of a new line is known by. */
  private talkFlags = new Set<string>();
  /** By place, the space's own address being empty: when somebody else wrote there last. Nothing until it was looked for. */
  private news?: Map<string, { at: string; by: string; all: string[] }>;
  private newsTimer: ReturnType<typeof setTimeout> | 0 = 0;

  /** Somebody's name came, or is another. It can be the name of somebody else too. */
  private named = (did: string): void => members.named.call(this as unknown as Part, did);

  // ---- who is where: by signals to everybody in the space, for as long as they are there ----

  private later?: ReturnType<typeof setTimeout>;
  private around?: Around;
  private deaf?: () => void;
  /** Whether this space can tell others where one is. Not known until it was asked. */
  private airs?: boolean;
  private airTries = 0;
  private airing?: ReturnType<typeof setTimeout>;
  private lookers = new Set<() => void>();

  private joining?: ReturnType<typeof setInterval>;

  /** My name or my picture is another. */
  faceNow = (): void => members.faceNow.call(this as unknown as Part);

  // ---- what a model finds in a call ----

  private found?: Found;
  private form?: TalkForm;

  /** The kinds a call is read for: those whose shape says in a sentence when one is meant. Lines between things are not drawn from here yet. */
  private sought = (call: string): string[] => talking.sought.call(this as unknown as Part, call);
  /** Said for everybody in the place: a kind nobody wants to have suggested here, or with a `+` one that is wanted. Without that the kind says it: `SUGGEST 0` is not by itself. */
  private allowed = (cls: string): boolean => talking.allowed.call(this as unknown as Part, cls);
  private quiet: string[] = [];
  private quietRead = false;

  private placesAsked = new Set<string>();

  // ---- what hangs on a call: it is in the call, and not one of the things of the place ----

  /** By record the kind it is of: the lines that name their call, what a model found and nobody kept, and what was taken back into the call. `kept`: what else was found. And the calls there are. */
  private hung = { calls: [] as string[], kinds: new Map<string, string>(), kept: new Set<string>(), /** By thing: the call it was found in. */ from: new Map<string, string>(), seen: new Map<string, number>(), stale: true, /** Read once: before that nobody can say how many things the place has. */ known: false };

  private telling: ReturnType<typeof setTimeout> | 0 = 0;

  // ---- others write ----

  /** The last word about each of the latest statements: whether it went. */
  private echoed = new Map<string, boolean>();
  private link = (link: LinkSeen): void => questions.link.call(this as unknown as Part, link);
  private lookedAgain = 0;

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

  /**
   * What the new links can have changed is asked for again: the records they name, as far as somebody looks at
   * them, and the questions that one of these records may answer otherwise now.
   */
  private lookAgain = (): void => questions.lookAgain.call(this as unknown as Part);
  /** Groups with answers that were let go. */
  private forgot = new Set<string>();

}

export interface Part extends Questions, Records, Writes, Shaping, Talking, Members, Opening, Own {
  reader: Reader;
  handle: Handle;
  changed: () => void;
  writer?: Writer;
  renamed: () => void;
  groups?: Map<string, Group>;
  offers?: Offers;
  tied: Map<string, Group>;
  flows: (Flow & { uri: string })[];
  followed: Set<string>;
  runs: Runs;
  proofs: Map<string, string>;
  canvas?: PlaceShape;
  places: Map<string, { list: Placed[]; stale: boolean; }>;
  views?: (Version & { file?: string })[];
  viewsStale: boolean;
  files: Map<string, string>;
  made: Map<string, string>;
  last: Map<string, Tree[]>;
  ticket: number;
  shapesNow: number;
  shapesAsked: number;
  shapesRead: number;
  records: Map<string, Held>;
  sent: Sent;
  dropped: Set<string>;
  wanted: Set<string>;
  unsorted: Set<string>;
  asking: Set<string>;
  busy: Map<string, boolean>;
  problems: Map<string, Tree>;
  waits: Map<string, { times: number; timer: ReturnType<typeof setTimeout>; }>;
  unsure: Map<string, { id: string; lost: boolean; going?: Promise<unknown>; }>;
  log: Log;
  unwatch?: () => void;
  seen: { links: LinkSeen[]; all: boolean; timer: ReturnType<typeof setTimeout> | 0; };
  looked: number;
  swept: number;
  offGap: () => void;
  members?: { list: string[]; at: number };
  membersTimer?: ReturnType<typeof setInterval>;
  peopleAt: number;
  people: Set<string>;
  presence?: Presence;
  called?: string;
  unwatchName?: () => void;
  nameTimer: ReturnType<typeof setTimeout> | 0;
  over?: Awaited<ReturnType<NonNullable<Reader['over']>>> | null;
  passed?: (author: string) => void;
  stated?: (status: unknown) => void;
  looks?: string | null;
  begun: boolean;
  unwatchLook?: () => void;
  lookTimer: ReturnType<typeof setTimeout> | 0;
  waiting: { action: Tree; id: string; ticket: number; until?: Promise<boolean> }[];
  line: Map<string, Promise<unknown>>;
  judged: Map<string, { keep: boolean; yes?: number; lost?: boolean; }>;
  tending?: ReturnType<typeof setTimeout>;
  mine: boolean;
  spots?: { list: Awaited<ReturnType<typeof spotsOf>>; stale: boolean };
  spotting: number;
  lately?: { from: string; links: Map<string, LinkSeen>; ready: boolean; spots: Map<string, string>; /** How often the statements changed, and what was made of them last. */ turn: number; made?: [string, Tree] };
  was: Map<string, { links: Signed[]; whole: boolean; }>;
  keyLine: string;
  keyOpened: number;
  keyHold: boolean;
  keyGen: number;
  keyStatus?: KeyWaitStatus;
  keyTimer: ReturnType<typeof setInterval> | 0;
  keyArm: ReturnType<typeof setTimeout> | 0;
  dress?: Dress & { picture?: string; stale?: boolean; said: Dress };
  dressAgain?: ReturnType<typeof setTimeout>;
  face: { at: number; busy: boolean; about?: { whatFor?: string; hue?: number; picture?: string; cover?: string }; there: string[]; /** Who is online there, as far as the language says. */ on?: string[]; seen: Glimpse; seenTwice?: boolean };
  bare?: { since: number; why: string; unchecked: number; /** Nothing at all has come to who joined it: for a while, and as long as this node has met nobody of it, though somebody made it. */ nothing: boolean; timer?: ReturnType<typeof setTimeout> };
  talk?: { home: string; there: boolean; space?: string; /** Messages from before We made a collection of its own. */ before: boolean };
  talkFlags: Set<string>;
  news?: Map<string, { at: string; by: string; all: string[] }>;
  newsTimer: ReturnType<typeof setTimeout> | 0;
  later?: ReturnType<typeof setTimeout>;
  around?: Around;
  deaf?: () => void;
  airs?: boolean;
  airTries: number;
  airing?: ReturnType<typeof setTimeout>;
  lookers: Set<() => void>;
  joining?: ReturnType<typeof setInterval>;
  found?: Found;
  form?: TalkForm;
  quiet: string[];
  quietRead: boolean;
  placesAsked: Set<string>;
  hung: { calls: string[]; kinds: Map<string, string>; kept: Set<string>; from: Map<string, string>; seen: Map<string, number>; stale: boolean; known: boolean; };
  telling: ReturnType<typeof setTimeout> | 0;
  echoed: Map<string, boolean>;
  lookedAgain: number;
  botOf: Map<string, string>;
  botAt: Map<string, string>;
  deviceOf: Map<string, string>;
  itemBot: Map<string, Map<string, { bot?: string; }>>;
  judgedOnce: boolean;
  forgot: Set<string>;
  onKeyShow(): void;
  callKind(id: string): Promise<string | undefined>;
  sought(call: string): string[];
  allowed(cls: string): boolean;
  named(did: string): void;
  faceNow(): void;
  link(link: LinkSeen): void;
  lookAgain(): void;
}

/** Every space the page has open. The ones nobody is in rest first. */
export const everySpace = new Set<Part>();

/** The rest of the class lives in the files beside this one. */
const skip = new Set(["onKeyShow","named","allowed","sought","link","lookAgain","callKind","faceNow"]);
const getters = new Set(["held","name","look","address","staleShapes","canWrite","unsettled","isDraft","known","madeByMe","mayCall","social","signals","onItsWay","holdsTalk","finds","there"]);
for (const bag of [records, own, opening, writes, shaping, talking, members, questions]) {
  for (const [name, fn] of Object.entries(bag)) {
    if (skip.has(name)) continue;
    Object.defineProperty(Ad4mSpace.prototype, name, getters.has(name) ? { get: fn as () => unknown, configurable: true } : { value: fn, writable: true, configurable: true });
  }
}
