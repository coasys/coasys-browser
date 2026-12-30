/**
 * The levels: which node is at which address, how each may be shown, where its children are and what can be
 * done there. A level is an address in a source, and all that is known of it is in the trees of that source.
 * Which view it gets is decided by what the node says it is (its kind, or the shape a group or record is of)
 * and the `FOR` of the views.
 *
 * No DOM and no engine here: a source is asked through `Port`, and the views are known by what they are for.
 */
import { type Offered, offered, type Param, refusalText, type Went } from '../engine/can';
import { ofTheChat } from '../kinds/builtin';
import { type Connects, CORE, describe, type Description, type Flow, type Inside, type Now, type Page, page as pageOf, putsBelow } from '../kinds/describe';
import type { Ask, Picks, Rim } from './hands';
import { botName, countWords } from '../kinds/botof';
import { ABOUT, clip, hueOf, plainly, shown, TITLES, titleOf, waiting, whoIs, words } from '../kinds/names';
import { arrange, type Arrange, type Field, type Item, letDown, MODES, over, type Pin, pinOf, type Placed, readArrange, roomOf, SMALLEST, type Spot, spotOf, stepOf, tidied, WIDE, widthOf } from '../map/arrange';
import { forest } from '../map/forest';
import { hanging, type Row, standing } from '../kinds/hanging';
import { iconName, NEUTRAL } from '../appearance/icon';
import { branch, byHand, type Hand, landing } from '../map/byhand';
import { placed } from '../map/place';
import { spotOf as readSpot, SPOTS } from '../map/spots';
import { bandOf, chart, type Chart, NONE as NO_WAY, WAY, type Way, wayOf, YES } from '../map/map';
import { type Member, type Taker, takerOf, type WhoField, whoField, writtenFor } from '../kinds/takes';
import { agreed, choiceOf, cssOf, FLOWS, type Mark, marksOf, ringOf, sumUp } from '../kinds/stand';
import { carryPlace, gliding, lineFade, movePlace, placeTree, stepPlace } from '../map/treeplace';
import { SAYS, tiedTo } from '../kinds/shapes';
import { type Below, byPerson, lacks } from '../kinds/stages';
import type { Over } from '../how/signs';
import { boxOf, fit, type Fitted, free as freeSpot, type Side as LandSide, settle, type Shore, shoreOf, sideOf as landSide, type Spot as LandSpot, spotAt, type Stay, step as stepSpot } from '../home/land';
import type { Back, Label, Link } from './plane';
import type { Place } from '../panels/side';
import { nameField, Board, ByTime, type Column, Fixed, Group, hangsOn, type Lens, type Rel, type Section, type Sift, isOn, fits as fitsSift, treeRel, WHOLE } from '../panels/things';
import { HEAD, node, page, part, textOf, type Tree } from '../engine/tree';
import { DRAFT_NAME } from '../me/public';

/** `data` is the canvas, `list` the same things as rows. */
export type Mode = 'view' | 'data' | 'list' | 'raw';

/** What the levels need of the sources, by name. */
export interface Port {
  open(source: string, address: string, ask?: Tree): Tree | null;
  /** An action somebody asked for here, and how it went. */
  send(source: string, address: string, action: string, values: Record<string, unknown>): Tree;
  answerTo(source: string, receipt: Tree): Promise<Went | undefined>;
  watch(source: string, look: () => void): () => void;
  /** SEAM(key-wait): tell a source that its place is the one open, or that it was left. */
  watchKey?(source: string, open: boolean): void;
}
/** A circle at level 0, put there by hand. */
export interface Start { id: string; name?: string; theme?: string; view?: string; note?: string }
export interface Setting {
  start: Start[];
  /** The sources that are always here. */
  sources: string[];
  /** The node that is shown while none is connected. */
  node?: string;
  /** Sources a page of the node shows too. */
  beneath?: string[];
  /** What is put at the start stands in a place of its own, and not on the first level. */
  examples?: boolean;
  /** Measurement only: so many circles of the start once more. */
  copies: number;
  /** Views that read nothing but the records of the space they are in, so that any space with their shapes can have them. */
  forSpaces: string[];
  /** The view that is for a shape or a kind of node, and the shapes a view asks for. */
  fits(what: string, source: string): string | undefined;
  /** The fragment for a kind, at a size. */
  card?(kind: string, size: 'small' | 'large', source: string): string | undefined;
  /** What a source changed may be the views it brings: they are read again. */
  forget?(): void;
  /** Whether the view for a kind is one that somebody chose or a place brought: then it is what one sees first. */
  brought?(what: string, source: string): boolean;
  /** All the views somebody brought for a kind, by name. */
  others?(what: string, size: '' | 'large', source: string): string[];
  asks(view: string): string[];
  /** The interfaces of what is said in a talk. */
  talk?(): string[];
  /** The interfaces of a call: it belongs to the talk, and is no thing on a map. */
  calls?(): string[];
  /** The one way to look at what is in a space: all of it as one map, and no levels for kinds. Without it there are four, and these. */
  one?: boolean;
  /** Where what is only for me is kept. Without it, it is for as long as the page is there. */
  store?: Pick<Storage, 'getItem' | 'setItem'>;
}
/** Something a new space can begin with. `make` ends when it is there. */
export interface Beginning { key: string; label: string; whatFor: string; hue: number; icon: string; /** Others can be invited from the start. */ share?: boolean; name: string; make(name: string): Promise<void>; /** What else is chosen as one asks, and the making with it. */ open?(): { extra: HTMLElement; make(name: string): Promise<void> } }
/** So many things at once, when nothing is said. */
export const PAGE = 18;
/** A thing on the map, by its number: what it is called, of which kind, and where it is in its flow. */
export interface Spotted { id: string; /** When it was made, and by whom. */ made?: string; maker?: string; name: string; /** Its kind, in words. */ kind: string; tint: number; band: number; /** At which of the marks of the map it stands, by what it says itself; -1 for one that is not counted. */ mark: number; /** It is of a kind that makes a tree of itself. */ own?: boolean; /** Where it is in the flow that follows the field that says how it stands (`stages.ts`). Then its own word counts, also over others. */ stage?: { flow: string; state: string; /** Only a person says so, and it counts only with all that is below. */ person?: boolean }; /** It says something of its parts that is not so any more: why, and what it can be instead. */ off?: { say: string; to: string[] }; /** Who takes it. */ who?: Taker; /** What I did to it is not saved yet, and that takes long. */ waits?: boolean; /** Which of the flows of the map, in which state, and how far that is. */ flow?: number; state?: string; value: number; /** Its flow is on its way: which steps there are, at which it is, and of how many who have to agree how many did. */ run?: { steps: string[]; at: number; agreed: number; needs: number } }
/** How a thing stands: at one word, or how many of those below it at each. `say`: the same in words. */
export interface Standing { worked: boolean; parts: { word: string; css: string; n: number }[]; say: string }
/** Something one press can say of it. `on`: that is what it says now. */
export interface Saying { key: string; word: string; css: string; on: boolean; sign?: 'leaf'; /** It leads back, and comes after the others. */ back?: boolean; /** It takes words: what is asked for. */ asks?: string; /** Sends it. The answer is a refusal that is known at once, or nothing. */ press(text?: string): string | undefined }
/** What stands beside the words: at which step of its flow a thing is, what leads on from there, and what somebody showed. */
export interface Staged { word: string; css: string; steps: Saying[]; shown?: { by: string; text: string } }
export interface Sayings { stage?: Staged; /** What is said: the name of the field or of the flow. */ of: string; list: Saying[]; /** Each is known by its colour, and needs no words beside it. */ dots: boolean; worked: boolean; note: string }
/** One thing names another one, and does not hang on it. */
export interface Named { a: number; b: number; word: string; /** Somebody drew it. */ drawn?: boolean; /** It hangs on that one too, and stands at another. */ also?: boolean; /** The record it is, and who drew it; or the field that says it, and whether that is a field of `b`. */ record?: string; by?: string; field?: string; back?: boolean }
/** Names one thing outside of the map one is in: where the line leads, by whom of those in here, and in which direction that is. */
export interface Door { id: string; name: string; word: string; /** It is the other one that names one in here. */ from: boolean; by: number[]; angle: number }
/** What is no thing of the map yet, and what it would hang on: by its number here, and by the addresses of what names it or is named by it. `turned`: it names what
 * it belongs to as if that were below it, as a model does that takes the word the wrong way round. */
export interface Maybe { id: string; kind: string; up: number; ties: string[]; turned?: string[]; /** By what it hangs on: the record of a connection that says so. */ hung?: Map<string, string> }
export interface Drawing extends Chart { /** Found in calls, and not decided about. */ maybe?: Maybe[]; /** By what a thing hangs on another here. `down`: the one above names those below. */ rels?: { kind: string; field: string; down: boolean }[]; /** By the address of a thing: which record of a connection puts it below which one, where no field of a kind does. */ hung?: Map<string, { up: string; record: string }>; things: Spotted[]; by: Int32Array; at: Map<string, number>; /** The words things stand at here, each with its colour: the six of all flows, and then those a field has. */ marks: Mark[]; /** Of each: how many at it and below it stand at each of these. */ sums: Int32Array; /** It has others below it, and takes how it stands from them. */ worked: Uint8Array; name: string; /** By what they stand, in words, when nothing here says what belongs to what. */ guess?: string; /** Those of other kinds that hang on nothing that is here. */ loose: number; /** What there is and does not stand here, and why, in words. */ missing: string[]; flows: { name: string; way: Way }[]; named: Named[]; /** Of a map of what hangs on one thing: the level all of it is on, and the ways that lead out. */ inside?: { of: string; doors: Door[] } }
/** So many are read at once, and so many in all. */
const READ = { page: 1000, most: 20000 };
/** So many of those that hang on one thing come at once. */
const PORTION = 12;
/** So many are looked through to say how much there is to open. */
const LOOKED = 90;
const KEEP = 'arrange:';
/** Those that hang on nothing and have nothing on them, when there are many: they wait together. It is no kind, and no record. */
const HEAP = 'heap:';
/** The words for a picture or a file, in the name of a kind or of a field: many things can have the same one, and none belongs to it. */
const FILES = /\b(picture|image|photo|photograph|avatar|thumbnail|icon|logo|cover|banner|file|attachment|media|video|audio|recording)s?\b/i;
const isFile = (...names: (string | undefined)[]): boolean => names.some((x) => x && FILES.test(words(x).replace(/[_-]+/g, ' ')));
/** So many of these stand round the space by themselves. */
const ALONE = 12;
/** The place with what is only there to be looked at. */
export const EXAMPLES = 'examples|';
/** What I said about a level, for me alone. `seen`: when I was there last. */
interface Mine { /** How it stood when I was here, by the way it is arranged and the size of the window: nothing has another place when I come back. */ stood?: Record<string, Kept>; arrange?: Arrange; pins?: Record<string, Pin>; beside?: Record<string, boolean>; /** So many more portions of what hangs on a thing were asked for. */ portions?: Record<string, number>; /** A level that has more than fits, and stands as a tree of all of it. */ forest?: boolean; /** As a list or as a canvas, when I chose it. */ show?: 'list' | 'canvas'; /** The list was offered here once. */ offered?: boolean; only?: boolean; seen?: string; /** Of a space: it shows its things, and not a group for each kind. */ few?: boolean; /** SEAM(map-m2) The map stands as a tree. */ tree?: boolean; /** Of the first level: where each place stands, and how windows of other sizes have them. */ spots?: Record<string, LandSpot>; fits?: Record<string, Record<string, Fitted>> }
interface Kept { step: number; at: Record<string, Spot>; pins: Record<string, string> }
/** For so many sizes of the window. */
const SIZES_KEPT = 4;
/** A place as it is known from outside. */
export interface Seen { id: string; name: string; hue: number; side: LandSide; kind: 'private' | 'shared' | 'read' | 'examples' | 'unknown'; whatFor: string; /** People, without the bots. */ people: number; /** Bots, counted apart. */ bots: number; faces: { did: string; name: string; hue: number; picture?: string; /** Here now. */ on?: boolean; /** Whose bot, when the host said so. */ ofName?: string }[]; /** I, as one of them. */ me: string; /** Over what it is shared, when that is known. */ over?: Over; /** Who is in a call there now. */ call: { name: string; hue: number; picture?: string }[]; picture?: string; /** How it stands with the others, when that is not well. */ state: string; order: boolean; address: string; note: string }
/** Over what a place says it is shared. */
export const overIn = (t: Tree): Over | undefined => { const it = part(t, 'WAY'); return it && { way: String(it[1]) as Over['way'], name: textOf(it, 'NAME') ?? '', host: textOf(it, 'HOST') ?? '' }; };
/** A space with so few things shows them without groups, and goes on doing so up to the second number. */
const FEW = { first: 8, stay: 24 };
/** So many new things at once are told in one line. */
const MANY = 5;
/** So long a space has to say that something was put somewhere. After that it was not. */
const ANSWER = 8000;
/** So long it is said who moved something. */
const SAID = 7000;
/** How a level stands while somebody is in it. The places are parts of its width and height, so that they hold when the window changes. */
interface Stood { at: Map<string, Spot>; /** The way it is arranged and the window it is for. */ key: string; step: number; pins: Map<string, string>; known: Set<string>; since?: string; /** How many there were when I came in, and how many more there are now. */ count: number; grown: number }

/** One kind of thing that can be made at a level now, and how it is asked for. `at` is where it was let go. */
export interface Kind { key: string; label: string; whatFor: string; hue: number; icon: string; ask(done?: (id: string) => void, refused?: (why: string) => void): Ask }
/** A view for one kind of thing, drawn as a card: `size` is `small` on a level and `large` when one is in it. */
export interface Tray { make: Kind[]; say: string; /** How it went with what was made here last, when that is not well. */ note: string }
/** A place as the panel beside it shows it. */
export interface About { name: string; kind: string; whatFor: string; fields: { id: string; name: string; type: string; label: string; value: string; whatFor: string; section: string; restart: boolean; secret: boolean; write: boolean; note: string }[]; kept?: { who: string; what: string }; missing: string[]; guessed: boolean }

/** What of a kind hangs on a call, and is not one of the things of the place. */
const hangsOf = (g: Tree): Set<string> => new Set((part(g, 'HANGS')?.[3] ?? []).map((r) => String(r[1])));

/** How a core kind looks. There are no other kinds, and nothing else decides it. */
const LOOKS: Record<string, string> = { PERSPECTIVE: 'closed', NEIGHBOURHOOD: 'ring', GROUP: 'soft', RECORD: 'card', EXPRESSION: 'card', LANGUAGE: 'card' };
/** Kinds of action that have a place of their own, and are not on the rim. */
const PLACED = ['create', 'edit', 'add', 'put', 'take', 'place', 'be', 'leave', 'judge', 'find', 'rules', 'install', 'say', 'back', 'look'];

// ---- the id of a level: `source|address`, a page of a group as `source|address@from`, a field as `source|address/.name`, an empty circle as `source|address/+action`, a word of what a place is as `source|address/?word` ----

/** An address inside an id: the signs that ids are cut at are written as codes. */
const CODES: Record<string, string> = { '%': '%25', '|': '%7C', '@': '%40', '~': '%7E', '#': '%23', '/': '%2F' };
export const coded = (address: string): string => address.replace(/[%|@~#/]/g, (c) => CODES[c]);
const plain = (text: string): string => text.replace(/%(25|7C|40|7E|23|2F)/g, (_, c: string) => String.fromCharCode(parseInt(c, 16)));

export function split(id: string): { source: string; address: string; from: number; field?: string; make?: string; word?: string } {
  const [source, rest = ''] = id.replace(/~\d+$/, '').split('|');
  const [all, word] = rest.split('/?');
  const [before, make] = all.split('/+');
  const [whole, field] = before.split('/.');
  const [address, from] = whole.replace(/#.*$/, '').split('@');
  return { source, address: plain(address), from: Number(from ?? 0), field: field && plain(field), make: make && plain(make), ...(word === undefined ? {} : { word: plain(word) }) };
}

/** An address with its middle left out: enough to tell two apart. */
const middle = (s: string, most = 44): string => (s.length > most ? `${s.slice(0, most - 9)}…${s.slice(-8)}` : s);

/** Values inside values as somebody reads them, as far as that goes in a line or two. */
function flat(text: string): string {
  const say = (v: unknown): string => (v === null || v === undefined || v === '' ? '' : Array.isArray(v) ? (v.length > 6 ? `${v.length} of them` : v.map(say).filter(Boolean).join('; ')) : typeof v === 'object' ? Object.entries(v).map(([k, x]) => [words(k).replace(/_/g, ' ').toLowerCase(), say(x)]).filter(([, x]) => x).map(([k, x]) => `${k}: ${x}`).join(', ') : String(v));
  try {
    return clip(/^[[{]/.test(text) ? say(JSON.parse(text)) || 'nothing' : text, 600);
  } catch {
    return text;
  }
}

/** How many lines a name takes in a box of the tree: so many letters fit into one, and more than four are cut. */
export function linesOf(name: string): number {
  let [lines, at] = [1, 0];
  for (const w of name.split(/\s+/)) if (at && at + 1 + w.length > LETTERS) lines++, (at = w.length); else at += (at ? 1 : 0) + w.length;
  return Math.min(4, lines);
}
const LETTERS = 21;
/** What a field of a thing names, one or many. */
const refsOf = (t: Tree, field: string): string[] => t[3].flatMap((c) => (c[0] === field && c[2] ? [String(c[1])] : c[0] === 'GROUP' && textOf(c, 'NAME') === field ? c[3].filter((x) => x[0] === 'REF').map((x) => String(x[1])) : []));
/** All that a thing names, by field. */
const namesOf = (t: Tree): Row['names'] => t[3].flatMap((c): Row['names'] => (c[0] === 'GROUP' ? [{ field: textOf(c, 'NAME') ?? '', to: c[3].filter((x) => x[0] === 'REF').map((x) => String(x[1])), many: true }] : c[2] ? [{ field: c[0], to: [String(c[1])], many: false }] : []));

/** What a field of a node holds now, as the writing of it starts with: a value, the values of a list, or what it refers to. */
const fieldNow = (t: Tree, field: string): unknown => {
  const f = t[3].find((c) => c[0] === field || (c[0] === 'GROUP' && textOf(c, 'NAME') === field));
  return !f ? undefined : f[0] === 'GROUP' ? f[3].filter((r) => r[0] === 'REF').map((r) => r[1]) : (f[1] ?? f[3].map((v) => v[1]));
};

export class Levels {
  root = 'home';
  private mode = new Map<string, Mode>();
  private cache = new Map<string, Link[]>();
  private trees = new Map<string, Tree | null>();
  private said = new Map<string, Description | null>();
  /** By level, for those one is in: how it stands while somebody looks. Nothing of it is stored. */
  private stood = new Map<string, Stood>();
  private before = new Map<string, Stood>();
  /** By level: the lines between its items, how many belong to each and whether they stand beside it, who had no room, and who waits for what it belongs to. */
  private drawn = new Map<string, { lines: [string, string][]; kids: Map<string, { n?: number; beside: boolean; more: number }>; /** Those that stand under what somebody opened. */ under?: Set<string>; /** The ways of its lines, when it stands as a tree of all of it. */ map?: Drawing; ways?: Map<string, Spot[]>; right?: boolean; tops?: number; at?: Map<string, Spot>; why: Map<string, string>; folded: number; waits: number; items: Item[]; pins: Map<string, Pin>; all: number }>();
  /** Things that came since I was here, that I have not touched; those there were too many of to show; and who moved what. */
  private fresh = new Set<string>();
  private away = new Map<string, Set<string>>();
  private moved = new Map<string, { who: string; until: number }>();
  /** Somebody else moved something, or something came: the change is one movement. */
  gliding = false;
  field: Field = WIDE;
  private path: string[] = [];
  /** Whether there is a call at a level now, for its look. */
  live?: (id: string) => boolean;
  /** Whether something new was said at a level, or in a space, since I was there. */
  unread?: (id: string) => boolean;
  /** At which addresses of a source that is. */
  unreadIn?: (source: string) => ReadonlySet<string>;
  /** Something to do, pressed on such a page. */
  onDeed?: (source: string, what: string) => void;
  /** Sources that ask somebody else: nothing is asked of one before somebody is in it. And those somebody has been in. */
  private quiet = new Set<string>();
  private entered = new Set<string>();
  private watched = new Map<string, () => void>();
  /** Other sources beside the spaces, each one circle at level 0: an executor itself, as a node. */
  private beside: string[] = [];
  /** The group whose empty circles stand at level 0 too: where a new space is made. */
  private origin = '';
  /** What was sent from a circle, until the answer has been seen. */
  private sent = new Map<string, { refused?: string }>();
  /** Something was refused: what was typed goes back to the circle it was typed in. */
  onRefused?: (id: string, values: Record<string, unknown>, params: Param[]) => void;
  /** A level is not there any more, by the hand of who is in it. */
  onGone?: (id: string) => void;
  /** A place that was made here for others, or joined, has come. */
  onCome?: (id: string) => void;
  /** What a person is asked for a field of a kind, by its address. The sentence of the field itself is written for a model. */
  questions = new Map<string, { field: string; text: string }>();
  /** By the address of a kind, the field a set says who takes a thing with. `person`: whether a reference to a kind of this name is one to a person. */
  takers: { said: ReadonlyMap<string, string>; person: (of: string) => boolean } = { said: new Map(), person: () => false };
  /** What a new space can begin with, beside an empty one: set by who can make such a thing. */
  beginnings: Beginning[] = [];
  /** The look of a new shared place, to be chosen there too; `take`: the choice goes with what is sent. */
  dressing?: (name: () => string) => { el: HTMLElement; take(): void };
  /** Over what a new shared place is shared, to be seen and changed where its name is asked. */
  linking?: () => { el: HTMLElement; missing(): string | undefined };
  private linked(ask: Ask): Ask {
    const line = this.linking?.();
    if (!line) return ask;
    const extra = document.createElement('div');
    extra.className = 'extras';
    const look = this.dressing?.(() => (extra.closest('.edit')?.querySelector<HTMLTextAreaElement>('textarea')?.value ?? '').trim());
    extra.append(...(ask.extra ? [ask.extra] : []), ...(look ? [look.el] : []), line.el);
    return { ...ask, extra, send: (values) => { const no = line.missing(); if (no) return no; look?.take(); return ask.send(values); } };
  }
  press?: (path: string[]) => boolean;
  /** The data of a source changed: labels and children may be others. */
  onChange?: () => void;
  /** Pages that are open, who want to know the same. */
  readonly heard = new Set<() => void>();
  private told = (): void => {
    this.onChange?.();
    this.arrives();
    for (const f of this.heard) f();
  };

  constructor(private port: Port, private setting: Setting) {
    for (const s of [...setting.sources, ...(setting.node ? [setting.node] : []), ...(setting.beneath ?? [])]) port.watch(s, this.changed);
  }
  private changed = (): void => {
    this.version++;
    this.cache.clear();
    this.trees.clear();
    this.said.clear();
    this.setting.forget?.();
    this.told();
  };

  /**
   * Put sources beside those that are always here; without any they go. Also when one came, went or was renamed.
   * `spaces` are quiet until somebody goes in, `beside` are not, and `origin` is the group where a new one is made.
   */
  connect(spaces: string[] = [], beside: string[] = [], origin = ''): void {
    this.origin = spaces.length || beside.length ? origin : '';
    this.quiet = new Set(spaces);
    this.beside = beside;
    for (const source of this.entered) if (!this.quiet.has(source)) this.entered.delete(source);
    for (const [source, end] of this.warming) if (!this.quiet.has(source)) end();
    for (const [source, stop] of this.watched) if (!beside.includes(source) && !this.entered.has(source)) stop(), this.watched.delete(source);
    for (const source of beside) this.follow(source);
    this.changed();
  }
  /** A source that is always here from now on, with a circle at the start. One that was here is read again. */
  protected include(source: string): void {
    if (!this.setting.sources.includes(source)) {
      this.setting.sources.push(source);
      this.setting.start.push({ id: `${source}|` });
    }
    this.port.watch(source, this.changed);
    this.changed();
  }
  /** The views are others: everything is looked at again. */
  protected again = (): void => this.changed();
  private follow(source: string): void {
    if (!this.watched.has(source)) this.watched.set(source, this.port.watch(source, this.changed));
  }
  /** The node one is connected to, or the example. It is not a circle: it is what carries them, and has a page. */
  get node(): string {
    return `${this.beside[0] ?? this.setting.node ?? ''}|`;
  }
  /** Whether what a level shows is still there to be asked. */
  has(id: string): boolean {
    const { source } = split(id);
    return id === this.root || id === EXAMPLES || source === this.setting.node || this.setting.sources.includes(source) || this.beside.includes(source) || this.quiet.has(source);
  }
  /** The way to a level from the first one: what is there to be looked at is in a place of its own. */
  wayTo(...ids: string[]): string[] {
    const first = split(ids[0] ?? '').source;
    return [this.root, ...(this.setting.examples && ids[0] !== EXAMPLES && this.setting.start.some((s) => split(s.id).source === first) ? [EXAMPLES] : []), ...ids];
  }
  /**
   * With one map for all there is no level for a kind: whoever is sent to one comes to the map of the space, and there only things of that
   * kind are lit. A kind that hangs on nothing but itself has a place on the map, and one with a view of its own is that.
   */
  along(path: string[]): string[] {
    if (!this.setting.one) return path;
    return path.filter((id, i) => {
      const { source, address, from } = split(id);
      if (!address || path[i - 1] !== `${source}|` || this.asleep(source)) return true;
      const t = this.port.open(source, address, HEAD);
      if (t?.[0] !== 'GROUP' || this.showsBrought(id) || this.mode.get(id) === 'view' || this.whole(source)?.at.has(id)) return true;
      if (i === path.length - 1 && !from && !address.includes(':')) this.wish = { level: `${source}|`, kind: textOf(t, 'OF') ?? address };
      return address.includes(':');
    });
  }
  private wish?: { level: string; kind: string };
  /** Where somebody was last, by source, and when it was left. */
  private was = new Map<string, number>();
  /** A space nobody has been in for some minutes is a plain circle again, so that nothing asks it for its content. */
  leave = (path: string[], after = 3 * 60_000): void => {
    const here = new Set(path.map((id) => split(id).source));
    for (const source of this.entered) {
      if (here.has(source)) this.was.delete(source);
      else if (!this.was.has(source)) this.was.set(source, Date.now());
      else if (Date.now() - this.was.get(source)! >= after) {
        this.entered.delete(source);
        this.was.delete(source);
        this.watched.get(source)?.();
        this.watched.delete(source);
        this.changed();
      }
    }
  };
  /** The free part of the screen: what fits, and how big, goes by it. */
  setField(f: Field): boolean {
    if (Math.abs(f.px - this.field.px) < 1 && Math.abs(f.w - this.field.w) < 0.002) return false;
    this.field = f;
    this.version++;
    this.cache.clear();
    this.trees.clear();
    return true;
  }
  get narrow(): boolean {
    return this.field.w * this.field.px < 640;
  }
  /** Where somebody is on the way to: what it holds is asked for, as if they were there. */
  private ahead?: string;
  /** Those that are asked before one is there. */
  private warming = new Map<string, () => void>();
  /**
   * One is on the way to a place of a node: what its map needs is asked for already, and nothing is drawn of it. Without this the
   * questions began when the camera stood still, and what came first was a wait.
   */
  warm(source: string): void {
    if (!this.quiet.has(source) || this.entered.has(source) || this.warming.has(source)) return;
    const asked = new Set<string>();
    const ask = (): void => {
      if (this.entered.has(source)) return end();
      const t = this.port.open(source, '');
      // Its kinds are known: how many there are of each comes beside the first of them.
      if (!t || !part(t, 'SHAPES')) return;
      this.port.open(source, SPOTS);
      for (const i of describe((a, ask) => this.port.open(source, a, ask), '')?.inside ?? []) {
        if (i.name.endsWith(':') || this.spoken(i) === true) continue;
        const all = Math.min(READ.most, Number(part(this.port.open(source, i.name, HEAD) ?? HEAD, 'COUNT')?.[1] ?? 0));
        for (let from = 0; from === 0 || from < all; from += READ.page) if (!asked.has(`${i.name} ${from}`)) asked.add(`${i.name} ${from}`), this.port.open(source, i.name, page(from, READ.page));
      }
    };
    const stop = this.port.watch(source, ask);
    const late = setTimeout(() => end(), 10_000);
    const end = (): void => { stop(); clearTimeout(late); this.warming.delete(source); };
    this.warming.set(source, end);
    ask();
  }
  heading(id: string | undefined): void {
    if (id && !this.path.includes(id)) this.cache.delete(id);
    this.ahead = id;
    if (id !== undefined) this.warm(split(id).source);
  }
  /** Somebody is here. A space asks its executor for nothing before that: level 0 may hold a hundred. */
  arrived(path: string[]): void {
    // Who comes in finds each level as everybody does. What came while one looked had taken the next free place.
    for (const id of [...this.stood.keys()]) if (!path.includes(id)) this.stood.delete(id), this.before.delete(id), this.away.delete(id), this.cache.delete(id), this.see(id);
    // A space one is in now is the map of all of it: what was worked out for it from outside is not that.
    if (this.setting.one) for (const id of path) if (!this.path.includes(id)) this.cache.delete(id);
    this.path = path;
    // What was filtered is all there again when one comes back.
    for (const [id, b] of this.boards) if (!path.includes(id)) this.boards.delete(id); else if (id !== path[path.length - 1]) b.set({ text: '', kind: '', by: '', state: '', fields: {} });
    if (this.wish && path.at(-1) === this.wish.level) { const b = this.board(this.wish.level); b.set({ ...b.sift, kind: this.wish.kind }); }
    this.wish = undefined;
    this.cache.delete(path[path.length - 1]);
    for (const id of path) {
      const { source } = split(id);
      if (!this.quiet.has(source) || this.entered.has(source)) continue;
      this.entered.add(source);
      this.follow(source);
      this.changed();
    }
    this.holdKeys(path); // SEAM(key-wait)
  }
  /** SEAM(key-wait): the shared place one is in, and not every place on the land. */
  private keyHeld = new Set<string>();
  private holdKeys(path: string[]): void {
    const watchKey = this.port.watchKey;
    if (!watchKey) return;
    const now = new Set<string>();
    for (const id of path) {
      const { source, address } = split(id);
      if (address || !source || id === this.root) continue;
      const t = this.trees.get(id) ?? this.port.open(source, '', HEAD);
      if (t?.[0] === 'NEIGHBOURHOOD') now.add(source);
    }
    for (const s of this.keyHeld) if (!now.has(s)) watchKey(s, false);
    for (const s of now) if (!this.keyHeld.has(s)) watchKey(s, true);
    this.keyHeld = now;
  }
  /** Nobody has been in it: only what it is called is known. */
  private asleep = (source: string): boolean => this.quiet.has(source) && !this.entered.has(source);

  private start(id: string) {
    return this.setting.start.find((s) => s.id === id.replace(/~\d+$/, ''));
  }
  tree(id: string): Tree | null {
    let t = this.trees.get(id);
    if (t === undefined) {
      const { source, address, from } = split(id);
      // A group is asked for as a page. Whatever is not one takes no notice.
      t = this.port.open(source, address, address ? page(from, this.room(source, address) + this.grown(id)) : this.asleep(source) ? HEAD : undefined);
      this.trees.set(id, t);
    }
    return t;
  }

  /** A level as a node somebody is at: what panels beside it are about. A field and an empty circle are none. */
  at(id: string): Place | undefined {
    const { source, address, field, make, word } = split(id);
    if (id === this.root || id === EXAMPLES || field || make || word !== undefined || this.asleep(source)) return undefined;
    return { id, source, address, tree: this.tree(id), name: this.plainLabel(id).name, me: this.me(source), person: (did) => this.person(source, did) };
  }

  /** Who is looking, as the source knows them. */
  me(source: string): string | undefined {
    const t = this.tree(`${source}|`);
    return t ? textOf(t, 'ME') : undefined;
  }

  // ---- what a place is ----

  /** What a place says it is, or what can be read from it. */
  about(source: string, address: string): Description | undefined {
    const key = `${source}|${address}`;
    let d = this.said.get(key);
    if (d === undefined && !this.asleep(source)) {
      d = describe((a, ask) => this.port.open(source, a, ask), address) ?? null;
      this.said.set(key, d);
    }
    return d ?? undefined;
  }
  /** What may be done now, for the page of a place or of a kind of thing in it. */
  private now = (source: string) => (address: string, kind?: string): Now | undefined => {
    const can = (t: Tree | null | undefined) => (t ? offered(t) : []);
    const tree = this.port.open(source, address, kind ? page(0, 1) : undefined);
    if (!tree) return undefined;
    if (!kind) return tree[0] === 'GROUP' || tree[0] === 'RECORD' ? undefined : { make: (this.tray(`${source}|${coded(address)}`)?.make ?? []).map((m) => ({ name: m.key, label: m.label })), write: false, remove: false, any: Boolean(can(tree).length) };
    const one = tree[3].find((r) => r[0] === 'RECORD');
    if (!one) return undefined;
    const acts = can(this.port.open(source, String(one[1])));
    return { make: [], write: acts.some((a) => a.kind === 'edit'), remove: acts.some((a) => a.kind === 'delete'), any: acts.some((a) => a.kind !== 'place') };
  };
  /** The page behind a word: what it is, in sentences, each word of them with the level it opens. */
  page(id: string): Page | undefined {
    const { source, address, word } = split(id);
    return word === undefined ? undefined : pageOf((a, ask) => this.port.open(source, a, ask), address, word, this.now(source));
  }
  /** A thing of the same source, as an item of a level. */
  idOf = (level: string, address: string): string => `${split(level).source}|${coded(address)}`;
  /** The level that says what this one is. */
  wordOf(id: string, word = ''): string | undefined {
    const { source, address, field, make } = split(id);
    return id === this.root || id === EXAMPLES || field || make || this.asleep(source) ? undefined : `${source}|${coded(address)}/?${coded(word)}`;
  }
  /** Whether a place says itself what it is. */
  private speaks = (source: string, address: string): boolean => { const d = this.about(source, address); return Boolean(d && !d.guessed); };

  /** The sentence of a kind that is made of a shape is what a model goes by: it is read and changed on the page of the kind. */
  private forPeople = (d: Description): string => (d.cls || d.each?.cls ? '' : d.whatFor);
  /** The question of a field, where its kind has one. */
  private inWords(source: string, kind: string, params: Param[]): Param[] {
    const d = this.about(source, kind);
    const q = this.questions.get((d?.each ?? d)?.cls ?? '');
    return q ? params.map((p) => (p.name === q.field ? { ...p, hint: q.text } : p)) : params;
  }

  /** What can be made here now, by the CAN. Nothing for a place that says nothing of itself: nobody knows then. */
  tray(id: string): Tray | undefined {
    const at = this.at(id);
    if (!at?.tree || !['data', 'list'].includes(this.modeOf(id)) || !this.speaks(at.source, at.address)) return undefined;
    const { source, address, tree } = at;
    const d = this.about(source, address)!;
    const make: Kind[] = [];
    const kind = (name: string) => { const g = this.about(source, name); return g?.each ?? g; };
    const push = (of: string, where: string, action: Offered) => {
      const k = kind(of);
      if (!make.some((m) => m.key === of)) make.push({ key: of, label: k?.label ?? words(of), whatFor: k ? this.forPeople(k) : '', hue: k?.colour ?? hueOf(of), icon: this.iconOf(source, of), ask: (done, refused) => this.asking(`${id}/!make ${of}`, source, where, action, this.inWords(source, of, this.needed(action.params)), {}, done, refused) });
    };
    if (tree[0] === 'GROUP') for (const a of offered(tree)) if (a.kind === 'create') push(textOf(tree, 'OF') ?? address, address, a);
    if (d.inside.length) for (const i of d.inside) {
      // What is said is written in the talk.
      if (i.connects || (this.setting.one && this.modeOf(id) === 'data' && this.spoken(i) === true)) continue;
      const g = this.port.open(source, i.name, HEAD);
      for (const a of g ? offered(g) : []) if (a.kind === 'create') push(i.name, i.name, a);
    }
    if (tree[0] === 'RECORD') for (const a of offered(tree)) if (a.kind === 'add') push(a.of || a.name, address, a);
    const may = offered(tree).some((a) => a.kind !== 'place');
    const note = [...this.sent].filter(([k, s]) => k.startsWith(`${id}/!make `) && s.refused).map(([, s]) => s.refused).join(' · ');
    return { note, make, say: make.length ? '' : may ? 'Nothing new can be made here' : 'You can only read here' };
  }
  private beginning(b: Beginning, spot?: LandSpot): Ask {
    const at = `${this.root}/!make new ${b.key}`;
    const params: Param[] = [{ name: 'name', label: 'Name', type: 'string', required: true, many: false, secret: false, hint: b.whatFor, of: '', anchor: '', options: [] }];
    const more = b.open?.();
    return {
      id: at, title: b.label, params, now: { name: b.name }, makes: true, picks: () => undefined, ...(more ? { extra: more.extra } : {}),
      send: (values) => {
        this.wanted = { side: b.share ? 'out' : 'mine', spot, until: Date.now() + 180_000 };
        if (b.share) this.waitFor(at);
        const sent: { refused?: string } = {};
        this.sent.set(at, sent);
        if (b.share) this.toShare(at, values.name);
        void (more?.make ?? b.make)(String(values.name)).then(() => this.sent.delete(at), (e: { message?: string }) => { sent.refused = e.message ?? String(e); }).then(this.changed);
        return undefined;
      },
    };
  }
  /** Whether there is a tray at a level, also before anything of it was asked: the camera has to know it on the way there. */
  hasTray(id: string): boolean {
    const { source, field, make, word } = split(id);
    return this.quiet.has(source) ? !field && !make && word === undefined && ['data', 'list'].includes(this.modeOf(id)) : Boolean(this.tray(id));
  }
  /** One line for somebody who comes in for the first time, and by what name that is remembered. */
  intro(id: string): { key: string; text: string } | undefined {
    const at = this.at(id);
    if (!at?.tree || !['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(at.tree[0])) return undefined;
    const text = this.about(at.source, at.address)?.whatFor;
    return text ? { key: textOf(at.tree, 'ADDRESS') ?? at.source, text } : undefined;
  }
  /** Where a thing is in the flow that follows its field. */
  private stagedAt(id: string): Spotted['stage'] {
    const { source } = split(id);
    const m = this.setting.one && !this.asleep(source) ? this.whole(source) : undefined;
    const i = m?.at.get(id);
    return i === undefined ? undefined : m!.things[i]!.stage;
  }
  /** What the panel beside a place shows: its own fields, and who keeps the rules. */
  panel(id: string): About | undefined {
    const at = this.at(id);
    if (!at?.tree) return undefined;
    const d = this.about(at.source, at.address);
    if (!d) return undefined;
    const own = d.kind === 'GROUP' ? [] : d.fields;
    const seen = (f: { name: string }) => at.tree![3].find((c) => c[0] === f.name || (c[0] === 'GROUP' && textOf(c, 'NAME') === f.name));
    const value = (f: { name: string }) => { const t = seen(f); return !t ? '' : t[0] === 'GROUP' ? t[3].filter((r) => r[0] === 'REF').map((r) => this.nameOf(at.source, String(r[1]))).join(', ') : t[2] ? this.nameOf(at.source, String(t[1])) : plainly(shown(t)); };
    // What is worked out from below nobody writes here.
    const choice = d.kind === 'RECORD' ? choiceOf(d) : undefined;
    const from = choice && !d.flows[0]?.reads && ((s) => (s?.worked ? s.say : undefined))(this.standing(id));
    return {
      name: at.name, kind: CORE[d.kind]?.name ?? d.kind, whatFor: this.forPeople(d), missing: d.missing, guessed: d.guessed,
      fields: own.map((f) => { const it = `${id}/.${coded(f.name)}`; return { id: it, name: f.name, type: f.type, section: f.section, label: f.label, value: from && f === choice ? `${from}, by what is below` : f.type === 'boolean' && value(f) ? (value(f) === 'true' ? 'yes' : 'no') : f.type === 'lines' ? ''  : f.type === 'json' ? flat(value(f)) : f.options.find((o) => o.value === value(f))?.label ?? value(f), whatFor: d.cls ? '' : f.whatFor, restart: f.restart, secret: f.secret, write: !(from && f === choice) && Boolean(this.edits(id, f.name)), note: this.noted(it)?.kind ?? '' }; }),
      kept: d.kept && { who: CORE[d.kept.by]?.name ?? d.kept.by, what: d.kept.what },
    };
  }
  private nameOf = (source: string, address: string): string => { const t = this.port.open(source, address); return t && !part(t, 'PENDING') ? plainly(titleOf(t)) : middle(address); };

  /** The person's own name, never "You" and never the bot's profile. Blank until it has been read. */
  private ownerName(source: string, did: string): string {
    const known = /^did:/.test(did) ? this.port.open(source, did) : null;
    const fromRecord = known && textOf(known, 'NAME');
    if (fromRecord && !/^did:/i.test(fromRecord)) return fromRecord;
    const member = this.tree(`${source}|`)?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === did);
    const theirs = member && textOf(member, 'NAME');
    return theirs && !/^did:/i.test(theirs) ? theirs : '';
  }
  /** Who wrote a thing, and whose bot they are when the host said so. */
  private byOf(source: string, t: Tree): { name: string; hue: number; picture?: string; ofName?: string } | undefined {
    const by = textOf(t, 'BY');
    if (!by) return undefined;
    const ofDid = textOf(t, 'BOT_OF');
    return { name: this.person(source, by), hue: hueOf(by), picture: this.picture(source, by), ...(ofDid ? { ofName: botName(this.ownerName(source, ofDid)) } : {}) };
  }
  /** A name for an agent, when the place knows one. */
  private person(source: string, did: string): string {
    const known = /^did:/.test(did) ? this.port.open(source, did) : null;
    if (did === this.me(source) || known?.[0] === 'RECORD') return whoIs(did, () => known, this.me(source));
    const member = this.tree(`${source}|`)?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === did);
    return (member && textOf(member, 'NAME')) ?? plainly(did);
  }
  nameFor = (level: string, did: string): string => this.person(split(level).source, did);
  // ---- who takes a thing ----

  private whoField = (d: Description | undefined): WhoField | undefined => whoField(d, this.takers.person, this.takers.said);
  /** What a person reads for a field, by the address of its kind, where its name is no word for them. Set by who knows the sets. */
  wordFor?: (cls: string, field: string) => string | undefined;
  private called = (d: Description | undefined, field: string): string => d?.fields.find((f) => f.name === field && f.named)?.label ?? (d?.cls ? this.wordFor?.(d.cls, field) : undefined) ?? d?.fields.find((f) => f.name === field)?.label ?? words(field).toLowerCase();
  /** What a field of a thing is for, and what a value of it is called: for who says in words what was changed. */
  fieldOf(source: string, address: string, name: string): { label: string; is?: 'name' | 'who' | 'choice'; word(value: string): string } {
    const d = this.about(source, address);
    const f = d?.fields.find((x) => x.name === name);
    const is = !d || !f ? undefined : nameField(d) === name ? 'name' as const : this.whoField(d)?.name === name ? 'who' as const : f.options.length ? 'choice' as const : undefined;
    return { label: this.called(d, name), ...(is ? { is } : {}), word: (v) => (v.startsWith('did:') ? this.person(source, v) : f?.type === 'ref' ? this.nameOf(source, v) : v) };
  }
  /** The people of a place with what they are called: who one is first, then by name. */
  private people(source: string): Member[] {
    const me = this.me(source);
    const members = (this.tree(`${source}|`)?.[3] ?? []).filter((m) => m[0] === 'MEMBER');
    const dids = [...new Set([...members.map((m) => String(m[1])), ...(me ? [me] : [])])];
    return dids.map((did): Member => {
      const m = members.find((x) => String(x[1]) === did);
      const known = did.startsWith('did:') ? this.port.open(source, did) : null;
      const picture = (m && textOf(m, 'PICTURE')) || (known && textOf(known, 'PICTURE')) || undefined;
      return { did, name: (m && textOf(m, 'NAME')) || (known && textOf(known, 'NAME')) || '', hue: hueOf(did), ...(picture ? { picture } : {}) };
    }).sort((a, b) => Number(b.did === me) - Number(a.did === me) || a.name.localeCompare(b.name));
  }
  /** By which field a thing says how it stands, and by which who has it. */
  saidBy(source: string, t: Tree): { choice?: string; who?: string } {
    const d = this.kindAt(source, t);
    const [choice, who] = [choiceOf(d)?.name, this.whoField(d)?.name];
    return { ...(choice ? { choice } : {}), ...(who ? { who } : {}) };
  }
  /** Who takes a thing, from its tree. Nothing for one that nobody takes, or whose kind has no field for it. */
  private taken(source: string, f: WhoField | undefined, t: Tree, people: () => Member[]): Taker | undefined {
    const value = f && textOf(t, f.name);
    return value ? takerOf(value, people(), hueOf) : undefined;
  }
  takerAt(source: string, t: Tree): Taker | undefined {
    return this.taken(source, this.whoField(this.kindAt(source, t)), t, () => this.people(source));
  }
  /** For a filter: whose a thing is. Nothing for a kind that nobody can take. */
  whose = (source: string, t: Tree): 'mine' | 'nobody' | 'other' | undefined => {
    const f = this.whoField(this.kindAt(source, t));
    if (!f) return undefined;
    const it = this.taken(source, f, t, () => this.people(source));
    return !it ? 'nobody' : it.did !== undefined && it.did === this.me(source) ? 'mine' : 'other';
  };
  /** Whether things of any of these kinds can be taken. */
  takeable = (kinds: (Description | undefined)[]): boolean => kinds.some((d) => this.whoField(d));
  /** What is offered beside a chosen thing: the people, who has it, and what one press does. */
  takes(id: string): { label: string; people: Member[]; now?: Taker; me?: string; note: string; take(p?: Member): string | undefined } | undefined {
    const { source, address } = split(id);
    const t = address && !this.asleep(source) ? this.tree(id) : null;
    const f = t?.[0] === 'RECORD' ? this.whoField(this.kindAt(source, t)) : undefined;
    const edit = f && this.edits(id, f.name);
    if (!f || !edit) return undefined;
    const people = this.people(source);
    const ask = this.asking(`${id}/.${coded(f.name)}`, source, address, { ...edit.action, label: edit.param.label }, [edit.param]);
    const now = this.taken(source, f, t!, () => people);
    return { label: f.label, people, ...(now ? { now } : {}), me: this.me(source), note: this.noted(ask.id)?.kind ?? '', take: (p) => ask.send({ [f.name]: p ? writtenFor(p, people, f.ref) : '' }) };
  }
  /** The back of something one holds: who said it, when, where it is, and whether its signature was checked. */
  back(id: string): Back | undefined {
    const { source, address } = split(id);
    const t = this.port.open(source, address, node('ASK', null, node('PROOF')));
    if (!t) return undefined;
    const by = textOf(t, 'BY');
    const proof = part(t, 'PROOF');
    return {
      who: by === undefined ? 'not known' : by === this.me(source) ? 'you' : this.person(source, by), did: by ?? '',
      ...((of) => (of ? { ofName: of } : {}))(textOf(t, 'BOT_OF') ? botName(this.ownerName(source, textOf(t, 'BOT_OF')!)) : ''),
      when: part(t, 'AT') ? plainly(textOf(t, 'AT')!) : 'not known', address,
      signed: proof && part(proof, 'PENDING') ? 'looking' : ({ valid: 'signed, and checked', invalid: 'the signature is wrong' }[String(proof?.[1])] ?? 'not known'), tone: String(proof?.[1] ?? ''),
      kind: this.about(source, address)?.label ?? words(textOf(t, 'OF') ?? t[0]),
    };
  }
  /** A value as somebody reads it: a DID as the one it is. */
  private reads(source: string, text: string): string {
    return /^did:\S+$/.test(text) ? this.person(source, text) : plainly(text);
  }

  // ---- what can be done, in the circle it is about ----

  /** A node that is not the one somebody is signed in to: it can be looked at. Nothing of it is offered, and no view of it is drawn. */
  foreign(source: string): boolean {
    if (source === this.setting.node || this.setting.beneath?.includes(source) || this.beside.includes(source) || this.quiet.has(source)) return false;
    return this.port.open(source, '', HEAD)?.[0] === 'NODE';
  }
  private actionsOf(id: string): Offered[] {
    const { source, address } = split(id);
    if (this.foreign(source)) return [];
    const t = this.tree(id);
    // An action without a kind is one of the test data: it says nothing of how it is done.
    return t && (address || t[0] !== 'GROUP') ? offered(t).filter((a) => a.kind && !(a.kind === 'step' && (a.sets || a.other || a.to) && this.barred(source, t, a) !== undefined)) : [];
  }
  /** Why a step in a flow that follows a field is not for who is here, or not yet. Nothing where it can be taken. */
  private barred(source: string, t: Tree, a: Offered): string | undefined {
    const d = this.kindAt(source, t);
    const flow = d?.flows.find((f) => f.reads && a.name.startsWith(`${f.name}.`));
    if (!d || !flow) return undefined;
    const reads = flow.reads!;
    const to = a.to === undefined ? undefined : reads.states[a.to];
    const field = (name: string): string => this.called(d, name);
    if (to?.with && !(a.sets && to.with in a.sets) && !refsOf(t, to.with).length && !textOf(t, to.with)) return `To go on, add “${field(to.with)}”`;
    if (to?.below) { const no = this.partsSay(source, d, flow, t, to.below); if (no) return no; }
    // What is small enough by itself has nothing below it.
    const said = a.sets?.[reads.by];
    if (said && Object.values(reads.states).some((s) => s.below?.alone === said && refsOf(t, s.below.field).length)) return `It has parts below it`;
    if (!a.other) return undefined;
    const me = this.me(source);
    if (!me || this.people(source).every((p) => p.did === me)) return undefined;
    const by = t[3].filter((r) => r[0] === 'RUN' && textOf(r, 'FLOW') === flow.name).map((r) => textOf(r, 'BY'))[0];
    const who = typeof a.other === 'string' ? this.taken(source, { name: a.other, label: '', ref: d.fields.find((f) => f.name === a.other)?.type === 'ref' }, t, () => this.people(source))?.did : undefined;
    return by === me || who === me ? `Somebody else than you says “${a.label}”` : undefined;
  }
  /** What speaks against the parts of a thing, one step down: too few, one that is not clear, or one that is not whole itself any more. */
  private partsSay(source: string, d: Description, flow: Flow, t: Tree, b: Below): string | undefined {
    const reads = flow.reads!;
    const at = reads.states && Object.values(reads.states).filter((s) => s.below).flatMap((s) => s.at);
    const list = [...new Set(refsOf(t, b.field))].filter((id) => id !== String(t[1])).flatMap((id) => { const p = this.port.open(source, id); return p && !part(p, 'PENDING') ? [{ p, value: textOf(p, reads.by) ?? '' }] : []; }).filter(({ value }) => b.is.includes(value) || b.not.includes(value));
    const bad = list.find(({ value }) => b.not.includes(value));
    if (bad) return `First: “${clip(plainly(titleOf(bad.p)), 48)}” is not clear yet`;
    if (list.length < b.least) return `It takes at least ${b.least} parts`;
    const m = this.setting.one && !this.asleep(source) ? this.whole(source) : undefined;
    const open = list.find(({ p, value }) => at.includes(value) && m?.things[m.at.get(`${source}|${coded(String(p[1]))}`) ?? -1]?.off);
    return open && `First: “${clip(plainly(titleOf(open.p)), 48)}” is not broken down to its end`;
  }
  /** The action that writes a field of a node, and what it takes for it. */
  private edits(id: string, field: string): { action: Offered; param: Param } | undefined {
    for (const action of this.actionsOf(id)) {
      const param = action.kind === 'edit' ? action.params.find((p) => p.name === field) : undefined;
      if (param) return { action, param };
    }
    return undefined;
  }
  /** What a new thing is asked for at first: what it needs, or else its name. The rest are empty circles inside it. */
  private needed(params: Param[]): Param[] {
    const needed = params.filter((p) => p.required);
    if (needed.length) return needed;
    const texts = params.filter((p) => p.type === 'string' && !p.options.length && !p.many);
    const first = texts.find((p) => TITLES.includes(p.name)) ?? texts[0];
    return first ? [first] : [];
  }
  private picks = (source: string) => (p: Param, words: string): Picks | undefined => {
    const t = this.port.open(source, p.of, page(0, 50, ...(words ? [node('TEXT', words)] : [])));
    if (!t || part(t, 'PENDING')) return undefined;
    return { list: t[3].filter((r) => r[0] === 'RECORD').map((r) => ({ value: String(r[1]), label: titleOf(r) })), total: Number(part(t, 'COUNT')?.[1] ?? 0) };
  };
  /** What is written about whoever does it: nobody is asked for that. */
  private filling(source: string, action: Offered): Record<string, unknown> {
    const [me, people] = [this.me(source), this.people(source)];
    const p = people.find((x) => x.did === me);
    return Object.fromEntries(action.params.filter((q) => q.me).map((q) => [q.name, p ? writtenFor(p, people, q.type === 'ref') : (me ?? '')]));
  }
  private asking(id: string, source: string, address: string, action: Offered, all: Param[], now: Record<string, unknown> = {}, done?: (id: string) => void, refused?: (why: string) => void): Ask {
    const params = all.filter((p) => !p.me);
    return {
      id, title: action.label, params, now, confirm: action.confirm, secret: params.some((p) => p.secret), picks: this.picks(source), makes: action.kind === 'create', does: !['edit', 'create'].includes(action.kind), go: action.name === 'join' ? 'Join' : undefined, copy: action.copy, hint: action.hint,
      send: (values) => {
        const answer = this.port.send(source, address, action.name, action.params.some((p) => p.me) ? { ...this.filling(source, action), ...values } : values);
        if (answer[0] !== 'RECEIPT') return refusalText(answer);
        const sent: { refused?: string } = {};
        this.sent.set(id, sent);
        void this.port.answerTo(source, answer).then((how) => {
          // Whoever waits for this one hears how it went, also when something else was sent from there since.
          if (how) how.state === 'done' ? done?.(String(answer[1] ?? '')) : refused?.(how.text);
          // Something else was sent from there since.
          if (this.sent.get(id) !== sent) return;
          if (how && how.state !== 'done') {
            sent.refused = how.text;
            this.onRefused?.(id, values, params);
          } else {
            this.sent.delete(id);
            // What the editor of all fields was refused is over once a writing of them is taken.
            if (how && action.kind === 'edit') this.sent.delete(`${id.slice(0, id.lastIndexOf('/'))}/!${action.name}`);
            if (how && action.kind === 'delete') this.onGone?.(id.slice(0, id.indexOf('/!')));
          }
          this.told();
        });
        this.told();
        return undefined;
      },
    };
  }
  /** The writing a press on a circle is for: a field, or something new. */
  ask(path: string[]): Ask | undefined {
    const id = path[path.length - 1];
    const { source, address, field, make } = split(id);
    if (make) {
      const action = this.actionsOf(id).find((a) => a.name === make);
      return action && this.asking(id, source, address, action, this.needed(action.params));
    }
    const edit = field && this.edits(id, field);
    if (!edit) return undefined;
    const now = fieldNow(this.tree(id)!, field);
    return this.asking(id, source, address, { ...edit.action, label: edit.param.label }, [edit.param], { [field]: now });
  }
  written = (path: string[]): boolean => Boolean(this.ask(path));
  /** All fields of a thing that can be written, asked one after another and sent as one. */
  editor(id: string): Ask | undefined {
    const action = this.actionsOf(id).find((a) => a.kind === 'edit');
    if (!action) return undefined;
    const { source, address } = split(id);
    const t = this.tree(id)!;
    const now = Object.fromEntries(action.params.map((p) => [p.name, fieldNow(t, p.name)]));
    const ask = this.asking(`${id}/!${action.name}`, source, address, action, action.params, now);
    // A picture that stays is not sent: it would be kept a second time.
    return { ...ask, send: (values) => ask.send(Object.fromEntries(Object.entries(values).filter(([k, v]) => v !== now[k] || action.params.find((p) => p.name === k)?.type !== 'picture'))) };
  }
  /** Everything that can be done with a thing or in a list, but writing its fields: for a page of it. */
  deeds(id: string): (Ask & { danger: boolean })[] {
    const { source, address } = split(id);
    return this.actionsOf(id).filter((a) => !['edit', 'place', 'put', 'take'].includes(a.kind)).map((a) => ({ ...this.asking(`${id}/!${a.name}`, source, address, a, a.params, Object.fromEntries(a.params.filter((p) => p.now !== undefined).map((p) => [p.name, p.now]))), danger: a.kind === 'delete' || Boolean(a.confirm) }));
  }
  noteOf = (id: string): string => this.rimNote(id);
  /** The link a shared place is joined with, as something to ask: nothing where the place is mine alone. */
  invite(source: string): Ask | undefined {
    const id = `${source}|`;
    const action = this.actionsOf(id).find((a) => a.kind === 'copy' && a.name === 'invite');
    return action && this.asking(`${id}/!${action.name}`, source, '', action, []);
  }
  /** What else is offered at the level one is in: on its rim, not as circles. */
  rim(id: string): Rim | undefined {
    const { source, address, field, make } = split(id);
    // Seen from outside its actions stand under it. One is in a view of it: the view shows them.
    if (id === this.root || field || make || (this.modeOf(id) !== 'data' && this.path[this.path.length - 1] === id)) return undefined;
    // In a call one invites and leaves: to delete all of it is on its page, and not where the next press falls.
    const inCall = this.path[this.path.length - 1] === id && Boolean(part(this.tree(id) ?? HEAD, 'FOUND'));
    const acts = this.actionsOf(id).filter((a) => !PLACED.includes(a.kind) && !(inCall && a.kind === 'delete'));
    const said = (a: Offered) => (a.needs > 1 ? `${a.label} · ${a.have} of ${a.needs}` : a.label);
    const bring = address && this.path[this.path.length - 1] !== id && this.inCallOnly(id) && this.shares(`${source}|`) ? [{ id: `${id}/!bring`, title: 'Put on the place', params: [], now: {}, picks: () => undefined, send: () => void this.toPlace(id), danger: false }] : [];
    return acts.length || bring.length ? { id, note: this.rimNote(id), acts: [...bring, ...acts.map((a) => ({ ...this.asking(`${id}/!${a.name}`, source, address, a, a.params), title: said(a), danger: a.kind === 'delete' || Boolean(a.confirm) }))] } : undefined;
  }
  /** Where somebody waits for an answer, in the node or beneath it: what to say, and which page has it. */
  waits(): { say: string; source: string; name: string }[] {
    return [...(this.beside.length ? [this.beside[0]] : []), ...(this.setting.beneath ?? [])].flatMap((source) => (this.about(source, '')?.inside ?? []).filter((i) => i.urgent).filter((i) => Number(part(this.port.open(source, i.name) ?? HEAD, 'COUNT')?.[1] ?? 0) > 0).map((i) => ({ say: i.urgent!, source, name: i.name })));
  }
  /** What was sent and is not answered yet, or was refused: a page that shows it draws again when that is another. */
  get pending(): string {
    return JSON.stringify([...this.sent]);
  }
  /** How it went with what was sent from a circle. */
  private noted(id: string): { kind: string; tone: string } | undefined {
    const s = this.sent.get(id);
    return s && { kind: s.refused ?? 'saving', tone: s.refused ? 'refused' : 'sending' };
  }
  /** Of the rim of a level: refusals have no circle of their own there. */
  private rimNote(id: string): string {
    return [...this.sent].filter(([k, s]) => k.startsWith(`${id}/!`) && !k.startsWith(`${id}/!make `) && s.refused).map(([, s]) => s.refused).join(' · ');
  }

  /** The view for a level: the one it was put here with, or the one that is FOR its shape or kind. */
  viewOf(id: string): string | undefined {
    const put = this.start(id)?.view;
    if (put || id === this.root) return put;
    const { source, address, field } = split(id);
    const t = this.tree(id);
    if (!t || field || split(id).make || split(id).word !== undefined) return undefined;
    if (this.quiet.has(source) && !address) {
      // A view that was written for another space fits where the shapes it asks for are.
      const names = part(t, 'SHAPES')?.[3].map((s) => String(s[1])) ?? [];
      return this.setting.forSpaces.find((v) => this.setting.asks(v).every((s) => names.includes(s)));
    }
    // A shape's view is for the whole group of it; one record gets the view for records.
    const fit = t[0] === 'GROUP' ? this.setting.fits(textOf(t, 'OF') ?? '', source) : this.setting.fits(t[0], source);
    // Whatever offers actions, or is a node, can be shown by the view for any record: fields, then what can be done.
    return fit ?? (part(t, 'CAN')?.[3].length ? 'record' : undefined);
  }

  /** What else shows a level, beside the view above: what somebody brought for its kind, and what is made to show one of them whole. */
  otherViews(id: string): { view: string; card: boolean }[] {
    const { source, address, field, make, word } = split(id);
    const t = !address || field || make || word !== undefined || this.asleep(source) ? undefined : this.tree(id);
    if (!t || !['GROUP', 'RECORD'].includes(t[0])) return [];
    const [kind, one] = [textOf(t, 'OF') ?? '', t[0] === 'RECORD'];
    const large = one ? this.setting.card?.(kind, 'large', source) : undefined;
    return [...(large ? [{ view: large, card: true }] : []), ...(this.setting.others?.(kind, one ? 'large' : '', source) ?? []).map((view) => ({ view, card: one }))];
  }
  /** Whether the things of a level stand on a map, round or as a tree, when it is not shown as something else. */
  standsOnMap(id: string): boolean {
    if (id === this.root || id === EXAMPLES || id === this.node) return false;
    if (this.modeOf(id) === 'data') return Boolean(this.map(id));
    return Boolean(this.setting.one) && this.modes(id).includes('data') && (id === `${split(id).source}|` || this.holds(id));
  }

  /** The fragment a thing is drawn with, if there is one for its kind: by its size on the screen, and whether one is in it. */
  card(id: string, px: number, entered: boolean): string | undefined {
    const { field, make, word, source } = split(id);
    if (!this.setting.card || id === this.root || field || make || word !== undefined || this.asleep(source)) return undefined;
    const t = this.tree(id);
    if (t?.[0] !== 'RECORD' || (entered && this.modeOf(id) !== 'view')) return undefined;
    // A suggestion has its two buttons, and what a call spoke of has its number: a view knows of neither.
    if (!entered && (part(t, 'SUGGESTED') || part(t, 'SAID'))) return undefined;
    const kind = textOf(t, 'OF') ?? '';
    // On a level the browser draws the kind and the name, and the fragment what stands under them, when there is room for it.
    return entered ? this.setting.card(kind, 'large', source) : px >= 170 ? this.setting.card(kind, 'small', source) : undefined;
  }

  modes(id: string): Mode[] {
    if ((id === this.root && this.setting.examples) || id === EXAMPLES) return ['data', 'list'];
    if (id === this.root || split(id).field || split(id).make || split(id).word !== undefined) return [];
    const list: Mode[] = this.listed(id) ? ['list'] : [];
    const view = this.viewOf(id);
    // One way to look at it, and as a list. A view that was put at a place of its own stays there.
    if (this.setting.one && !(this.start(id)?.view && !this.isSpace(id)) && !this.showsBrought(id) && this.tree(id)?.[0] !== 'NODE') return ['data', ...list, 'raw'];
    // The view for any record says less of a space than the space itself does.
    return view && !(view === 'record' && ['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(this.tree(id)?.[0] ?? '')) ? ['view', 'data', ...list, 'raw'] : ['data', ...list, 'raw'];
  }
  modeOf(id: string): Mode {
    const set = this.mode.get(id);
    if (set) return set;
    // A list because I chose it, or because the kind says so and nobody brought a view for it.
    if (this.shows(id) === 'list' && (this.shows(id, true) !== 'list' || !this.showsBrought(id))) return 'list';
    if (this.setting.one && (id === `${split(id).source}|` ? id !== this.node : this.holds(id))) return 'data';
    return this.start(id)?.view || this.hasLarge(id) || this.showsBrought(id) ? 'view' : 'data';
  }
  /** Whether a thing is on the map of all of its space: then what one is in is a map too, with something on it or not. */
  private holds(id: string): boolean {
    const { source, address, field, make, word } = split(id);
    if (!address || field || make || word !== undefined || this.asleep(source) || !this.path.includes(`${source}|`)) return false;
    if (address === HEAP) return true;
    const m = this.whole(source);
    return Boolean(m?.at.has(id));
  }
  /** A group with a view that somebody put there for it. */
  private showsBrought(id: string): boolean {
    const { source, address, field, make, word } = split(id);
    if (!this.setting.brought || !address || field || make || word !== undefined || this.asleep(source) || id === this.root || id === EXAMPLES) return false;
    const t = this.tree(id);
    return t?.[0] === 'GROUP' && this.setting.brought(textOf(t, 'OF') ?? '', source);
  }
  /** What is shown whole when one is in it: a kind with a fragment for that. */
  private hasLarge(id: string): boolean {
    const { source, field, make, word } = split(id);
    if (!this.setting.card || field || make || word !== undefined || this.asleep(source)) return false;
    const t = this.tree(id);
    return t?.[0] === 'RECORD' && Boolean(this.setting.card(textOf(t, 'OF') ?? '', 'large', source));
  }
  setMode(id: string, mode: Mode): void {
    this.mode.set(id, mode);
    this.cache.delete(id);
    if (mode !== 'data' && mode !== 'list') return;
    // Kept for me, by level. The canvas is what there is without a word about it.
    const { source, address } = split(id);
    const home = id === this.root || id === EXAMPLES;
    this.keep(home ? '' : source, home ? (id === this.root ? '' : id) : address, (m) => { if (mode === 'list') m.show = 'list'; else if (this.shows(id, true) === 'list') m.show = 'canvas'; else delete m.show; });
  }

  /** As a list or a canvas: as I chose, or else as the kind says. `said`: only what the kind says. */
  private shows(id: string, said = false): 'list' | 'canvas' | undefined {
    const { source, address, field, make, word } = split(id);
    if (id === this.root || id === EXAMPLES) return said ? undefined : this.mine('', id === this.root ? '' : id).show;
    if (field || make || word !== undefined || this.asleep(source) || !source) return undefined;
    return (said ? undefined : this.mine(source, address).show) ?? (address && this.speaks(source, address) ? this.arrangeOf(source, address).show : undefined);
  }

  // ---- the things of a level as rows ----

  private lens: Lens = { open: (source, address, ask) => this.port.open(source, address, ask), person: (source, did) => this.person(source, did), idOf: (source, address) => `${source}|${coded(address)}`, hangs: (source, d) => this.hangsOn(source, d), off: (source, address) => this.offPlace(source, address), tied: (source) => this.allOf(source)?.hung, whose: (source, t) => this.whose(source, t) };
  /** By call, what was found in it and kept: as the place says it. */
  cameOut(source: string): Map<string, string[]> {
    const out = new Map<string, string[]>();
    for (const g of this.port.open(source, '')?.[3] ?? []) for (const c of part(g, 'CALLS')?.[3] ?? []) out.set(String(c[1]), c[3].map((x) => String(x[1])));
    return out;
  }
  /** The calls of a place as rows, where no kind in its list has them. Said by who knows calls. */
  callRows?: (source: string, listed: string[]) => { rows: () => Tree[]; columns: Column[]; hue: number } | undefined;
  private offPlace(source: string, address: string): Set<string> {
    const g = this.setting.one && !address.includes(':') ? this.port.open(source, address, HEAD) : null;
    const calls = new Set(((g && part(g, 'CALLS')?.[3]) ?? []).map((r) => String(r[1])));
    return new Set(g ? [...hangsOf(g)].filter((a) => !calls.has(a)) : []);
  }
  /** Whether there are things on a level that can stand in a list. */
  private listed(id: string): boolean {
    const { source } = split(id);
    if (this.asleep(source) || id === this.node) return false;
    const t = this.tree(id);
    return Boolean(t) && (t![0] === 'RECORD' ? this.tiedOf(id).length > 0 : t![0] !== 'NODE' && t![0] !== 'REFUSAL');
  }
  /** What hangs on a record, as groups that have something in them. */
  private tiedOf(id: string): string[] {
    const { source, address } = split(id);
    const t = this.tree(id);
    if (t?.[0] !== 'RECORD' || address.startsWith('did:')) return [];
    const into = [...(this.kindAt(source, t)?.arrange.follow ?? []).map((f) => tiedTo(f.rel, address)), ...this.actionsOf(id).filter((a) => a.kind === 'add' && a.into).map((a) => a.into)];
    return [...new Set(into)].filter((a) => Number(part(this.port.open(source, a, page(0, 1)) ?? HEAD, 'COUNT')?.[1] ?? 0) > 0);
  }
  private boards = new Map<string, Board>();
  /** The things of a level, with what somebody filters by. It is there as long as one is on the way through that level. */
  board(id: string): Board {
    let b = this.boards.get(id);
    if (!b) this.boards.set(id, (b = new Board(() => this.sections(id), (groups) => new ByTime(this.lens, split(id).source, groups))));
    // Asked for before anything of the place had come: then it looks again.
    else if (!b.kinds.length) b.again();
    return b;
  }
  /** Another one of the same level, with its own filter and its own folds: for the outline. */
  private outlines = new Map<string, Board>();
  boardOf(id: string): Board {
    let b = this.outlines.get(id);
    if (!b) this.outlines.set(id, (b = new Board(() => this.sections(id), (groups) => new ByTime(this.lens, split(id).source, groups))));
    else if (!b.kinds.length) b.again();
    return b;
  }
  /** What hangs on a thing of a level, by its name on it: shown there or not. */
  inBranch = (level: string, id: string): string[] => this.branchOf(level, id, 1).map((x) => this.idOf(level, x.address));
  /** Something new that is tied to a thing. */
  adding = (id: string, action: Offered, done?: (id: string) => void, refused?: (why: string) => void): Ask => { const { source, address } = split(id); return this.asking(`${id}/!make ${action.name}`, source, address, action, this.inWords(source, action.of, this.needed(action.params)), {}, done, refused); };
  private sections(id: string): Section[] {
    if (id === this.root) return this.homeRows();
    if (id === EXAMPLES) return [new Fixed('examples', 'Examples', 295, [{ key: 'about', label: 'what it is', type: 'string' }], () => this.setting.start.map((s) => { const l = this.label(s.id); return node('RECORD', s.id, node('OF', 'place'), node('NAME', l.name), ...(l.line || l.kind ? [node('about', l.line || l.kind!)] : [])); }))];
    const { source, address } = split(id);
    const t = this.tree(id);
    if (!t) return [];
    const make = (at: string, group?: Tree | null, own?: string): Group => {
      const of = (group && textOf(group, 'OF')) ?? at;
      const d = this.about(source, of);
      const kind = d?.each ?? d;
      return new Group(this.lens, source, at, (group && textOf(group, 'LABEL')) ?? kind?.label ?? words(of), kind?.colour ?? hueOf(of), this.iconOf(source, of), kind?.kind === 'RECORD' ? { ...kind, name: of } : undefined, own);
    };
    if (t[0] === 'GROUP') return [make(address, t)];
    if (t[0] === 'RECORD') return this.tiedOf(id).map((a) => make(a, this.port.open(source, a, page(0, 1)), `${source}|${coded(a)}`));
    const chat = new Set((this.about(source, address)?.inside ?? []).filter(ofTheChat).map((i) => i.name));
    const own = t[3].filter((g) => g[0] === 'GROUP' && !chat.has(textOf(g, 'NAME') ?? '')).map((g) => { const a = textOf(g, 'NAME') ?? ''; return make(a, g, `${source}|${coded(a)}`); });
    const calls = address ? undefined : this.callRows?.(source, own.map((g) => g.address));
    return calls ? [...own, new Fixed('calls', 'Calls', calls.hue, calls.columns, calls.rows, 'phone')] : own;
  }
  private homeRows(): Section[] {
    const columns: Column[] = [{ key: 'about', label: 'what it is for', type: 'string' }, { key: 'people', label: 'people', type: 'number' }, { key: 'how', label: 'how it is', type: 'string' }];
    const rows = (side: LandSide) => (): Tree[] => (this.links(this.root), this.land?.stays ?? []).filter((s) => s.side === side).map((s) => {
      const p = this.shownAs(s.id);
      const how = p.call.length ? `Call · ${p.call.length}` : { sharing: 'Sharing it…', joining: 'Joining', coming: 'Syncing', broken: 'Not connected' }[p.state] ?? (p.order ? 'In order' : '');
      return node('RECORD', s.id, node('OF', 'place'), node('NAME', p.name), ...(p.whatFor ? [node('about', p.whatFor)] : []), ...(p.people ? [node('people', p.people)] : []), ...(how ? [node('how', how)] : []));
    });
    return [new Fixed('mine', 'Only you', 155, columns.filter((c) => c.key === 'about'), rows('mine')), new Fixed('out', 'Shared with others', 155, columns, rows('out'))];
  }
  /** What a row shows beside its columns: the same words as a card has. */
  face(source: string, t: Tree): { name: string; icon: string; hue: number; by?: { name: string; hue: number; picture?: string; ofName?: string }; when: string; pending: boolean; taker?: Taker } {
    const address = String(t[1]);
    const of = textOf(t, 'OF') ?? '';
    const about = this.kindAt(source, t);
    const name = address.startsWith('did:') ? whoIs(address, () => t, this.me(source)) : plainly(titleOf(t));
    const wrote = this.byOf(source, t);
    return { name: name === address ? middle(address) : name, icon: this.iconOf(source, of), hue: about?.colour ?? hueOf(of), ...(wrote ? { by: wrote } : {}), when: part(t, 'AT') ? this.day(textOf(t, 'AT')!) : '', pending: Boolean(part(t, 'PENDING')), ...((w) => (w ? { taker: w } : {}))(this.takerAt(source, t)) };
  }
  /** What a thing is called by its kind. */
  kindName = (source: string, t: Tree): string => this.kindAt(source, t)?.label ?? words(textOf(t, 'OF') ?? '');
  /** Who can be picked in a filter: who is in it, or else who made what is here. */
  authors(id: string): { value: string; label: string }[] {
    if (id === this.root || id === EXAMPLES) return [];
    const { source } = split(id);
    const members = (this.tree(`${source}|`)?.[3] ?? []).filter((m) => m[0] === 'MEMBER').map((m) => String(m[1]));
    const seen = members.length ? members : [...new Set(this.board(id).kinds.flatMap((s) => Array.from({ length: Math.min(60, s.all() ?? 0) }, (_, i) => { const t = s.line(i)?.tree; return (t && textOf(t, 'BY')) ?? ''; })))].filter(Boolean);
    return seen.map((value) => ({ value, label: this.person(source, value) })).sort((a, b) => a.label.localeCompare(b.label));
  }
  /** The things of this level are more than can stand here: the list is offered, once. */
  offersList(id: string): { shown: number; of: number } | undefined {
    if (id === this.root || id === EXAMPLES || this.modeOf(id) !== 'data' || !this.modes(id).includes('list')) return undefined;
    const { source, address } = split(id);
    const t = this.tree(id);
    // Of a tree everything is there: one opens it.
    if (t?.[0] !== 'GROUP' || this.mine(source, address).offered || this.isForest(source, address, t) || this.isMap(source, address, t)) return undefined;
    const of = Number(part(t, 'COUNT')?.[1] ?? 0);
    const shown = this.links(id).filter((l) => !split(l.child).from).length;
    return of > shown + 5 ? { shown, of } : undefined;
  }
  offered(id: string): void {
    const { source, address } = split(id);
    this.keep(source, address, (m) => { m.offered = true; });
  }

  /** The id of a place or of what is in it, as it is the same at everybody: what is drawn from an id is drawn from this one. */
  sameId(id: string): string {
    const { source } = split(id);
    const look = this.quiet.has(source) ? this.tree(`${source}|`) : undefined;
    return `${(look && textOf(look, 'LOOK')) ?? source}${id.slice(source.length)}`;
  }
  label(id: string): Label {
    const { source, address, field, make, word } = split(id);
    if (word !== undefined) return { name: word ? (this.page(id)?.title ?? word) : 'What it is', kind: 'in words', hue: 277, look: 'page' };
    if (address === HEAP) return { name: 'Not placed yet', kind: 'They hang on nothing', hue: 262, icon: 'circles-three', word: 'they hang on nothing here', look: 'card', form: 'card' };
    const note = this.noted(id);
    const plain: Label = note ? { ...this.plainLabel(id), ...note } : this.plainLabel(id);
    if (field || make) return { ...plain, form: 'field' };
    const t = id === this.root ? undefined : this.tree(id);
    if (!t) return plain;
    const look = LOOKS[t[0]];
    const level = this.path[this.path.length - 1] ?? this.root;
    const kids = this.kids(level, id);
    const drawn = this.drawn.get(level);
    const why = drawn?.why.get(id);
    if (why && plain.kind && !note) plain.kind += ` · ${why}`;
    // The colour a place or a kind of thing says it has.
    const about = this.asleep(source) || !address ? undefined : this.kindAt(source, t);
    const colour = address ? about?.colour : (part(t, 'COLOUR')?.[1] as number | undefined);
    const members = t[3].filter((m) => m[0] === 'MEMBER');
    const moved = this.moved.get(id);
    return {
      ...plain, look, ...(this.sameId(id) === id ? {} : { face: this.sameId(id) }), form: look === 'card' ? 'card' : 'disc', ...(kids ? { kids } : {}), ...(typeof colour === 'number' ? { hue: colour } : {}),
      ...(members.length ? { faces: members.map((m) => { const ofDid = textOf(m, 'BOT_OF'); return { did: String(m[1]), name: textOf(m, 'NAME') ?? '', hue: hueOf(String(m[1])), picture: textOf(m, 'PICTURE'), ...(ofDid ? { ofName: botName(this.ownerName(source, ofDid)) } : {}) }; }) } : {}),
      ...(look === 'ring' && !this.asleep(source) && this.live?.(id) ? { glow: true } : {}),
      ...(this.fresh.has(id) ? { fresh: true } : {}), ...(this.unread?.(id) ? { news: true } : {}),
      ...(moved && moved.until > Date.now() ? { said: `${moved.who} moved this` } : {}),
      ...(level !== this.root && drawn?.pins.has(id) ? { pinned: true } : {}),
      ...(address ? this.word(source, t, about, id) : { line: this.sayPlace(source, t, members) }),
    };
  }
  /** What stands on a card beside its name: its kind as shape and word, how far it is, who and when. */
  private word(source: string, t: Tree, about?: Description, id?: string): Partial<Label> {
    const of = textOf(t, 'OF') ?? '';
    const icon = this.iconOf(source, of);
    const hangs = t[0] === 'GROUP' ? hangsOf(t).size : 0;
    const total = t[0] === 'GROUP' ? Math.max(0, Number(part(t, 'COUNT')?.[1] ?? NaN) - hangs) : NaN;
    const over = Number(part(t, 'CALLS')?.[1] ?? 0);
    if (over && (!total || this.mine(source, '').few)) return { icon, name: `Calls · ${over}`, line: '' };
    if (t[0] === 'GROUP') return { icon, ...(this.pageOf(t) ? { line: `of ${total}` } : {}), ...(this.pageOf(t) ? {} : { line: waiting(t) ?? (Number.isNaN(total) ? '' : total ? `${total} ${total === 1 ? textOf(t, 'UNIT') ?? 'thing' : textOf(t, 'UNITS') ?? 'things'}` : hangs ? `${hangs} in calls` : 'Empty') }) };
    if (t[0] !== 'RECORD') return {};
    const title = titleOf(t);
    // A change that is suggested to what was there is looked at in the call. On the place the card is what it is.
    const suggested = this.path[this.path.length - 1] === `${source}|` ? undefined : part(t, 'SUGGESTED');
    const said = Number(part(t, 'SAID')?.[1] ?? 0);
    const change = suggested?.[3].filter((c) => c[0] === 'CHANGE').map((c) => `${words(textOf(c, 'NAME')!)} → ${plainly(textOf(c, 'TO') ?? '')}`).join(' · ');
    // One nobody gave a name has the time for one.
    const at = textOf(t, 'AT') ?? '';
    const call = part(t, 'FOUND') && at && title.toLowerCase() === 'call' ? Math.max(0, ...t[3].filter((g) => g[0] === 'GROUP').map((g) => g[3].filter((r) => r[0] === 'REF' && String(r[1]).startsWith('did:')).length)) : 0;
    const isTitle = (f: Tree) => typeof f[1] === 'string' && clip(f[1], 120) === title;
    // The next text of it, for a card with room.
    // How it stands is said beside it.
    const choice = choiceOf(about);
    const body = t[3].find((f) => f[0] !== choice?.name && !ABOUT.includes(f[0]) && !['DID', 'kind'].includes(f[0]) && typeof f[1] === 'string' && !f[2] && !isTitle(f) && !/^\d{4}-\d\d-\d\dT|^\w+:/.test(f[1]));
    // Where a field says how it stands: that, or what is below it.
    const stands = choice && (this.standing(id ?? '')?.say ?? textOf(t, choice.name));
    const staged = choice && about?.flows[0]?.reads && id !== undefined ? this.stagedAt(id)?.state : undefined;
    return {
      icon, word: about?.label ?? words(of), state: (staged ? (this.standing(id!)?.worked ? `${staged}: ${stands}` : staged) : choice ? stands : part(t, 'RUN') ? textOf(part(t, 'RUN')!, 'STATE') : suggested ? undefined : about?.flows[0]?.states[0]?.name) ?? undefined, body: change ? clip(`Change: ${change}`, 160) : body && clip(plainly(shown(body)), 160),
      ...(suggested ? { suggested: true, ...((g) => (g ? { goes: g } : {}))(id === undefined ? '' : this.goes?.(id) ?? '') } : {}), ...(said ? { talk: `said in ${said} line${said === 1 ? '' : 's'}` } : {}),
      ...((wrote) => (wrote ? { by: wrote } : {}))(this.byOf(source, t)), when: part(t, 'AT') ? this.day(textOf(t, 'AT')!) : undefined,
      ...(call ? { name: `Call, ${this.day(at)} ${new Date(at).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`, word: 'Call', when: undefined, body: `${call} ${call === 1 ? 'person' : 'people'}` } : {}),
    };
  }
  private pageOf = (t: Tree): boolean => Number(part(t, 'FROM')?.[1] ?? 0) > 0;
  /** The icon a kind says it has. One that says none has the neutral one, and its colour. */
  private iconOf(source: string, of: string): string {
    if (this.asleep(source)) return NEUTRAL;
    const inside = this.about(source, '')?.inside.find((i) => i.name === of)?.icon;
    if (inside) return iconName(inside);
    const d = this.about(source, of);
    return iconName((d?.each ?? d)?.icon);
  }
  /** The home as a land does not get nearer or further: it is scrolled where not all of it fits (`home.ts`). */
  stays(id: string): boolean {
    return id === this.root && this.modeOf(id) === 'data';
  }
  /** A space, whatever is known of it: it has an orb. */
  isSpace(id: string): boolean {
    const { source, address, field, make, word } = split(id);
    return id !== this.root && id !== EXAMPLES && !address && !field && !make && word === undefined && `${source}|` !== this.node;
  }
  private day = (at: string): string => { const d = new Date(at); return Number.isNaN(d.getTime()) ? '' : (d.getFullYear() === new Date().getFullYear() ? DAY : DAY_OF).format(d); };
  private picture(source: string, did: string): string | undefined {
    const known = did.startsWith('did:') ? this.port.open(source, did) : null;
    return (known && textOf(known, 'PICTURE')) ?? undefined;
  }
  /** Whose a place is, in a word or two. That one can only read is said only when it is known. */
  private sayPlace(source: string, t: Tree, members: Tree[]): string {
    if (t[0] === 'PERSPECTIVE') return 'Only me';
    if (this.readOnly(`${source}|`)) return 'Read only';
    if (t[0] !== 'NEIGHBOURHOOD') return '';
    const bots = members.filter((m) => textOf(m, 'BOT_OF')).length;
    const people = members.length - bots;
    if (bots) return countWords(people, bots);
    return people > 1 ? `${people} people` : 'Shared';
  }
  /** Known to offer nothing: neither the place nor a group of it. */
  readOnly(id: string): boolean {
    const { source } = split(id);
    if (this.asleep(source) || !this.speaks(source, '')) return false;
    const t = this.tree(`${source}|`);
    if (!t || part(t, 'PENDING') || !['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(t[0])) return false;
    if (offered(t).some((a) => a.kind !== 'copy')) return false;
    return !this.about(source, '')!.inside.some((i) => { const g = this.port.open(source, i.name, HEAD); return g && offered(g).length; });
  }
  /** What is said about the kind of a group or of a record, without asking for more than is known. */
  private kindAt(source: string, t: Tree): Description | undefined {
    const of = textOf(t, 'OF');
    if (!of) return undefined;
    const d = this.about(source, of);
    return d?.each ?? d;
  }
  private plainLabel(id: string): Label {
    if (id === this.root) return { name: 'Home', hue: 90 };
    if (id === EXAMPLES) return { name: 'Examples', kind: 'to look at', hue: 295, look: 'ring', form: 'disc', line: 'Nothing here is real' };
    const put = this.start(id);
    if (put?.name) return { name: put.name, kind: put.note, hue: hueOf(put.id) };
    const { source, address, from, field, make } = split(id);
    if (make) return { name: this.actionsOf(id).find((a) => a.name === make)?.label ?? make, hue: hueOf(address), tone: 'empty' };
    const space = this.quiet.has(source);
    const home = space && !address ? this.tree(id) : undefined;
    if (home) return { name: textOf(home, 'NAME') ?? source, kind: `${home[0][0]}${home[0].slice(1).toLowerCase()} · ${middle((textOf(home, 'ADDRESS') ?? '').replace(/^.*\//, ''), 18)}`, hue: hueOf(textOf(home, 'LOOK') ?? source), ...(textOf(home, 'PICTURE') ? { picture: textOf(home, 'PICTURE')! } : {}) };
    if (space && from) {
      // The name of a page is known without its records.
      const group = this.tree(`${source}|`)?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === address) ?? ['', null, false, []];
      const total = Number(part(group, 'COUNT')?.[1] ?? from + this.room(source, address));
      return { name: `${from + 1} to ${Math.min(total, from + this.room(source, address))}`, kind: textOf(group, 'LABEL') ?? words(address), hue: hueOf(address) };
    }
    const t = this.tree(id);
    if (field && t && this.edits(id, field)) {
      const { param } = this.edits(id, field)!;
      const f = t[3].find((c) => c[0] === field);
      if (!f || f[2]) return { name: param.label, kind: f ? 'change' : param.many && part(t, 'GROUP') ? 'choose' : undefined, hue: hueOf(field), tone: 'empty' };
      return { name: clip(this.reads(source, shown(f)), 160), kind: field, hue: hueOf(field), tone: 'written' };
    }
    // Where the DID itself is what is shown it is shown whole.
    if (field && t) return { name: clip(field === 'DID' ? shown(t[3].find((f) => f[0] === field) ?? t) : this.reads(source, shown(t[3].find((f) => f[0] === field) ?? t)), 160), kind: { BY: 'by', AT: 'at' }[field] ?? field, hue: hueOf(field) };
    if (!t) return { name: space ? middle(address) : address || source, kind: space ? 'not a record here' : 'gone', hue: 0 };
    if (t[0] === 'GROUP') {
      const total = (from ? this.drawn.get(`${source}|${coded(address)}`)?.tops : undefined) ?? Number(part(t, 'COUNT')?.[1] ?? 0);
      const of = textOf(t, 'OF') ?? address;
      return { name: from ? `${from + 1} to ${Math.min(total, from + this.room(source, address))}` : (textOf(t, 'LABEL') ?? words(of)), kind: waiting(t) ?? (from ? words(address) : String(total)), hue: hueOf(textOf(t, 'OF') ?? address) };
    }
    const picture = textOf(t, 'PICTURE');
    if (address.startsWith('did:')) return { name: whoIs(address, () => t, this.me(source)), kind: textOf(t, 'kind') ?? words(textOf(t, 'OF') ?? ''), hue: hueOf(address), picture };
    const shape = textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : (CORE[t[0]]?.name ?? t[0]));
    const state = part(t, 'RUN') && textOf(part(t, 'RUN')!, 'STATE');
    if (state) return { name: plainly(titleOf(t)), kind: `${this.kindAt(source, t)?.label ?? words(shape)} · ${state}`, hue: hueOf(shape) };
    return { name: space && titleOf(t) === address ? middle(address) : plainly(titleOf(t)), kind: waiting(t) ?? words(shape), hue: hueOf(shape) };
  }

  links(id: string): Link[] {
    let list = this.cache.get(id);
    if (!list) this.cache.set(id, (list = this.place(id)));
    return list;
  }

  private place(id: string): Link[] {
    if (id === this.root || id === EXAMPLES) { const all = this.home(id); return this.modeOf(id) === 'list' ? [] : all; }
    if (this.modeOf(id) !== 'data') return [];
    const { source, address, from, field } = split(id);
    if (this.asleep(source)) return [];
    if (this.setting.one && address === HEAP) return this.asMap(id, this.within(id));
    const t = this.tree(id);
    if (!t || field || split(id).make || split(id).word !== undefined) return [];
    if (this.isWhole(id, t) && (this.path.includes(id) || this.ahead === id)) return part(t, 'PENDING') ? [] : this.asMap(id, this.whole(source));
    const ids: string[] = [];
    const to = (address: string) => `${source}|${coded(address)}`;
    if (t[0] === 'GROUP' && !from && this.isMap(source, address, t)) {
      // Seen from outside it is a tree: a map has nothing to draw before one is there.
      if (!this.path.includes(id) && this.ahead !== id) return this.grove(id, source, address, t, from);
      return this.asMap(id, this.mapped(source, address));
    }
    if (t[0] === 'RECORD') { const map = this.within(id); if (map) return this.asMap(id, map); }
    if (t[0] === 'GROUP' && this.isForest(source, address, t)) return this.grove(id, source, address, t, from);
    if (t[0] === 'GROUP') {
      // Where there is a tray, that is where new things come from.
      if (!from && !this.speaks(source, '')) ids.push(...this.empties(id));
      // What came while one looks is asked for beside what was there: nobody goes away for it.
      const stood = from ? undefined : this.stood.get(id);
      const more = stood && this.path.includes(id) ? Math.max(stood.grown, Number(part(t, 'COUNT')?.[1] ?? 0) - stood.count) : 0;
      if (stood && more > stood.grown) {
        stood.grown = more;
        this.trees.delete(id);
        return this.place(id);
      }
      const room = this.room(source, address) + this.grown(id);
      if (from + room < Number(part(t, 'COUNT')?.[1] ?? 0)) ids.push(`${to(address)}@${from + room}`);
      const records = t[3].filter((r) => r[0] === 'RECORD').map((r) => String(r[1]));
      return this.stand(id, source, address, t, ids, from ? records : [...records, ...this.over(source, address, t, records)]);
    } else if (t[0] === 'RECORD' && part(t, 'FOUND')) {
      // A call is a canvas: it begins empty, and what is found in what is said comes onto it.
      const found = this.port.open(source, String(part(t, 'FOUND')![1]));
      const items = (found?.[3] ?? []).filter((r) => r[0] === 'REF').map((r) => String(r[1])).filter((a) => { const r = this.port.open(source, a); return r?.[0] === 'RECORD' && !part(r, 'PENDING'); });
      return this.stand(id, source, address, ['GROUP', null, false, t[3].filter((c) => c[0] === 'PLACES')], [], items);
    } else if (t[0] === 'RECORD') {
      for (const f of t[3]) {
        if (f[0] === 'GROUP') for (const r of f[3]) r[0] === 'REF' && ids.length < 30 && ids.push(to(String(r[1])));
        else if (f[2] && !['CAN', 'HERE'].includes(f[0])) ids.push(to(String(f[1])));
        // Who wrote it is a circle one can go into, where the source knows people.
        else if (f[0] === 'BY' && this.port.open(source, String(f[1]))?.[0] === 'RECORD') ids.push(to(String(f[1])));
        else if (shown(f) && !['OF', 'NAME', 'CAN', 'LAST', 'REFUSAL', 'PENDING', 'RUN', 'SENDING', 'PLACES', 'PROOF', 'PICTURE', 'ALIKE', 'MADE_WITH', 'SUGGESTED', 'SAID', 'FOUND'].includes(f[0])) ids.push(`${to(address)}/.${coded(f[0])}`);
      }
      const acts = this.actionsOf(id);
      const params = acts.filter((a) => a.kind === 'edit').flatMap((a) => a.params);
      // What can be written and is empty, or is picked from others.
      for (const p of params) if (p.type === 'ref' || !t[3].some((f) => f[0] === p.name && shown(f))) ids.push(`${to(address)}/.${coded(p.name)}`);
      // What can be tied to it is a group inside it. One that is a list of its own is among the fields.
      for (const a of acts) if (a.kind === 'add' && !params.some((p) => p.name === a.field)) ids.push(to(a.into));
      // And what belongs to it by what its kind says is followed, also for who may only read. Asked when one is here.
      if (this.path.includes(id) || this.ahead === id) for (const f of this.kindAt(source, t)?.arrange.follow ?? []) {
        const into = tiedTo(f.rel, address);
        if (Number(part(this.port.open(source, into, page(0, 1)) ?? HEAD, 'COUNT')?.[1] ?? 0)) ids.push(to(into));
      }
    } else {
      const few = this.few(id, source, t);
      if (few === null) return [];
      for (const g of t[3]) if (g[0] === 'GROUP' && !few?.kinds.includes(textOf(g, 'NAME') ?? '')) ids.push(to(textOf(g, 'NAME') ?? ''));
      // The calls that are over: one quiet circle, and no card each.
      if (few) for (const g of t[3]) if (Number(part(g, 'CALLS')?.[1] ?? 0)) ids.push(to(textOf(g, 'NAME') ?? ''));
      if (few) return this.stand(id, source, address, t, ids, few.records);
    }
    return this.stand(id, source, address, t, [...new Set(ids)], []);
  }

  /**
   * A space with few things shows them, and no groups. Once somebody saw it like that it stays so until there are many more, for
   * nothing may jump because one more came. `null`: they are on their way.
   */
  private few(id: string, source: string, t: Tree): { records: string[]; kinds: string[] } | null | undefined {
    if (!this.path.includes(id) || !['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(t[0]) || !this.speaks(source, '')) return undefined;
    // Who is in it is not what is in it.
    // A kind that somebody made a view for stays a place: that is where the view is.
    const groups = t[3].filter((g) => g[0] === 'GROUP' && !(textOf(g, 'NAME') ?? '').endsWith(':') && !this.setting.brought?.(textOf(g, 'OF') ?? '', source));
    // What hangs on a call is in the call: here it is not counted and not drawn. Where I am, or go through, stays under my feet.
    const hangs = groups.map((g) => hangsOf(g));
    const counts = groups.map((g, i) => { const c = part(g, 'COUNT')?.[1]; return typeof c === 'number' ? Math.max(0, c - hangs[i].size) : c; });
    if (!groups.length || part(t, 'PENDING') || counts.some((c) => typeof c !== 'number')) return undefined;
    const all = counts.reduce<number>((a, c) => a + Number(c), 0);
    const mine = this.mine(source, '');
    if (!all || all > (mine.few ? FEW.stay : FEW.first)) return undefined;
    const kinds = groups.map((g) => textOf(g, 'NAME')!);
    const open = kinds.map((k, i) => this.port.open(source, k, page(0, FEW.stay + hangs[i].size)));
    if (open.some((g) => !g || part(g, 'PENDING'))) return null;
    if (!mine.few) this.keep(source, '', (m) => { m.few = true; });
    const way = new Set(this.path.map((p) => split(p)).filter((p) => p.source === source).map((p) => p.address));
    return { records: open.flatMap((g, i) => g![3].filter((r) => r[0] === 'RECORD').map((r) => String(r[1])).filter((a) => way.has(a) || !hangs[i].has(a) && !hangsOf(g!).has(a))), kinds };
  }

  // ---- all of a kind as one tree, with whatever hangs on it ----

  private hangsOn = (source: string, d: Description) => hangsOn(d, (this.about(source, '')?.inside ?? []).map((i) => i.name), (name) => { const k = this.about(source, name); return k?.each ?? k; });
  private countOf = (source: string, address: string): number => Number(part(this.port.open(source, address, HEAD) ?? HEAD, 'COUNT')?.[1] ?? 0);
  /**
   * A level that has more than one sees at once, of a kind whose things hang on each other: then it begins with those that hang on
   * nothing, and everything else is reached by opening. Once it is like that it stays so until there is much less.
   */
  private isForest(source: string, address: string, t: Tree): boolean {
    if (!address || part(t, 'PENDING') || address !== textOf(t, 'OF')) return false;
    // Who says how many there may be at once is taken at their word.
    const said = this.arrangeOf(source, address);
    if (said.mode !== 'tree' || said.room !== undefined) return false;
    const kind = this.about(source, address)?.each;
    if (!kind || !this.hangsTogether(source, address, t)) return false;
    const all = [...new Set([address, ...this.hangsOn(source, kind).map((r) => r.kind)])].reduce((n, k) => n + this.countOf(source, k), 0);
    const mine = this.mine(source, address);
    const is = all > roomOf(this.field) * (mine.forest ? 0.6 : 1);
    if (is !== Boolean(mine.forest)) this.keep(source, address, (m) => { m.forest = is; });
    return is;
  }
  /** Things of one kind that name what they belong to: then all of them can be asked for by that, and there is a tree of them. */
  private hangsTogether(source: string, address: string, t: Tree): boolean {
    if (!address || address !== textOf(t, 'OF')) return false;
    const kind = this.about(source, address)?.each;
    const own = kind && treeRel(kind);
    // One that names all of its own, instead of being named by them: then nobody can be asked for those at the top.
    return Boolean(own && !kind.fields.find((f) => f.name === own.field)?.many);
  }
  private isMap = (source: string, address: string, t: Tree): boolean => this.arrangeOf(source, address).mode === 'map' && !part(t, 'PENDING') && this.hangsTogether(source, address, t);
  /** Of a level that is shown as a map: all of it. */
  map(level: string): Drawing | undefined {
    if (level === this.root || level === EXAMPLES || this.asleep(split(level).source) || split(level).from || this.modeOf(level) !== 'data') return undefined;
    this.links(level);
    const map = this.drawn.get(level)?.map;
    this.glides(level, map);
    return map;
  }
  /** SEAM(map-m2): the map of a space, round or as a tree, as it was left. */
  private lay = (source: string, by: Int32Array, names: string[]): Chart => (this.mine(source, '').tree ? placeTree(by, this.field, names.map(linesOf)) : chart(by, this.field));
  /** The same where some kinds make a tree: what is loose hangs on the heap then, which may be one more at the end. */
  private laid(source: string, by: Int32Array, names: string[], own: ArrayLike<number | boolean>, tied?: ArrayLike<number | boolean>, hands?: ReadonlyMap<number, unknown>): { by: Int32Array; lay: Chart } | undefined {
    return placed(by, own, this.field, Boolean(this.mine(source, '').tree), names.map(linesOf), tied, hands);
  }

  // ---- where somebody put things by hand ----

  private how = (source: string): 'round' | 'tree' => (this.mine(source, '').tree ? 'tree' : 'round');
  /** What I put somewhere, or let go, until the place says so too. */
  private put = new Map<string, { x?: number; y?: number; had: string; until: number }>();
  private putKey = (source: string, how: string, inside: string, address: string): string => JSON.stringify([source, how, inside, address]);
  /** Those with a spot of their own on a map, by address. `inside`: the thing it is the map of, or nothing for the place. */
  private spotsAt(source: string, inside: string): Map<string, Hand> {
    const how = this.how(source);
    const out = new Map<string, Hand>();
    for (const t of this.port.open(source, SPOTS)?.[3] ?? []) { if (t[0] !== 'SPOT') continue; const s = readSpot(t); if (s.how === how && s.inside === inside) out.set(s.id, { x: s.x, y: s.y, at: s.at }); }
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
  private hands(source: string, inside: string, at: ReadonlyMap<string, number>): Map<number, Hand> {
    const { w, h } = this.field;
    return new Map([...this.spotsAt(source, inside)].flatMap(([id, s]): [number, Hand][] => { const i = at.get(id); return i === undefined ? [] : [[i, { x: s.x * w, y: s.y * h, at: s.at }]]; }));
  }
  /** Whether things can be put somewhere here, for everybody. */
  places = (level: string): boolean => { const { source } = split(level); const t = this.asleep(source) ? null : this.port.open(source, SPOTS); return Boolean(t && offered(t).some((a) => a.name === 'spots')) && this.isWholeOrIn(level); };
  private isWholeOrIn = (level: string): boolean => Boolean(this.setting.one) && Boolean(this.map(level));
  /** Whether a hand may take this one: not the heap, and not the one everything here hangs on. */
  takesHand(level: string, id: string): boolean {
    const m = this.map(level);
    const i = m?.at.get(id);
    return m !== undefined && i !== undefined && i !== m.heap && !(m.tops[0] === i && !m.middle) && split(id).address !== '' && this.places(level);
  }
  /** Whether somebody put it where it is; and how many here have a spot. */
  byHand(level: string, id?: string): number {
    const m = this.map(level);
    if (!m?.hand) return 0;
    return id === undefined ? m.hand.reduce((a, b) => a + b, 0) : (m.hand[m.at.get(id) ?? -1] ?? 0);
  }
  /** On all maps where one of these has a spot, for who takes them away: how, inside which thing, and which. */
  spotsOf(source: string, ids: ReadonlySet<string>): { how: string; inside: string; node: string[] }[] {
    const out = new Map<string, { how: string; inside: string; node: string[] }>();
    for (const t of this.port.open(source, SPOTS)?.[3] ?? []) { if (t[0] !== 'SPOT' || !ids.has(String(t[1]))) continue; const s = readSpot(t); const key = `${s.how} ${s.inside}`; (out.get(key) ?? out.set(key, { how: s.how, inside: s.inside, node: [] }).get(key)!).node.push(s.id); }
    return [...out.values()];
  }
  private spot_(level: string, title: string, nodes: string[], to?: [number, number][]): string | undefined {
    const { source, address: inside } = split(level);
    const how = this.how(source);
    const now = this.spotsAt(source, inside);
    const r = (v: number): number => Math.round(v * 1e5) / 1e5;
    const at = to?.map(([x, y]) => [r(x / this.field.w), r(y / this.field.h)] as const);
    const answer = this.sending(title, () => this.port.send(source, SPOTS, 'spots', { in: how, ...(inside ? { inside } : {}), node: nodes, ...(at ? { x: at.map((p) => p[0]), y: at.map((p) => p[1]) } : {}) }));
    if (answer[0] !== 'RECEIPT') return refusalText(answer);
    nodes.forEach((id, k) => { const had = now.get(id); this.put.set(this.putKey(source, how, inside, id), { ...(at ? { x: at[k]![0], y: at[k]![1] } : {}), had: had ? `${had.x} ${had.y}` : '', until: Date.now() + ANSWER }); });
    void this.port.answerTo(source, answer).then((went) => {
      if (went?.state === 'done') return;
      for (const id of nodes) this.put.delete(this.putKey(source, how, inside, id));
      this.trouble?.(`It could not be put there: ${went?.text ?? 'no answer'}`);
      this.changed();
    });
    this.changed();
    return undefined;
  }
  /** What is sent in here is one step with a name, for who takes it back. */
  sending = <T>(_title: string, run: () => T): T => run();
  /** Somebody let a thing go so far from where it stood, in diameters of the level: there it stays, for everybody, with all that hangs on it. */
  putThere(level: string, id: string, dx: number, dy: number): string | undefined {
    const m = this.map(level);
    const i = m?.at.get(id);
    if (!m || i === undefined) return undefined;
    // Where all of it will be, when something is still on its way.
    const to = gliding(m) ?? m;
    const [a, b] = landing(to, i, dx + m.x[i]! - to.x[i]!, dy + m.y[i]! - to.y[i]!, this.field);
    const { source, address } = split(level);
    const has = this.spotsAt(source, address);
    // Those of its own that were put somewhere go along, too.
    const all = branch(m, i).filter((k) => k === i || has.has(split(m.things[k]!.id).address));
    return this.spot_(level, `${clip(m.things[i]!.name, 48)} moved`, all.map((k) => split(m.things[k]!.id).address), all.map((k) => [to.x[k]! + a, to.y[k]! + b]));
  }
  /** One goes back to where the map puts it, or all. */
  letBack(level: string, id?: string): string | undefined {
    const m = this.map(level);
    if (!m?.hand) return undefined;
    const all = id === undefined ? m.things.map((_, i) => i).filter((i) => m.hand![i]) : [m.at.get(id) ?? -1].filter((i) => m.hand![i]);
    if (!all.length) return undefined;
    return this.spot_(level, id === undefined ? `${all.length} ${all.length === 1 ? 'thing' : 'things'} tidied up` : `${clip(m.things[all[0]!]!.name, 48)} tidied up`, all.map((i) => split(m.things[i]!.id).address));
  }

  /** From where to where: when a map is another than the one that was drawn last, those that stand elsewhere go there in one movement. */
  private last?: { level: string; field: Field; tree: boolean; map: Drawing };
  private glides(level: string, map: Drawing | undefined): void {
    if (!map || !this.setting.one || level !== this.path[this.path.length - 1]) return;
    const { last } = this;
    if (last?.map === map) return;
    const tree = this.asTree(level);
    this.last = { level, field: this.field, tree, map };
    if (!last || last.level !== level || last.field !== this.field || last.tree !== tree) return;
    const far = 1.5 / this.field.px;
    // Most often the same things stand where they stood: then nothing is made for it.
    const same = last.map.things.length === map.things.length && last.map.things.every((t, i) => t.id === map.things[i]!.id);
    if (same && carryPlace(last.map, map, 0.5 / this.field.px)) return;
    if (same && !map.x.some((v, i) => Math.abs(v - last.map.x[i]!) + Math.abs(map.y[i]! - last.map.y[i]!) > far)) return;
    // What was still on its way goes on from where it is.
    const m = last.map;
    const at = new Map(m.things.map((t, i) => [t.id, [m.x[i]!, m.y[i]!, m.r[i]!, m.cx[i]!, m.cy[i]!, m.reach[i]!] as const]));
    if (!map.things.some((t, i) => { const q = at.get(t.id); return q && Math.hypot(map.x[i]! - q[0], map.y[i]! - q[1]) > far; })) return;
    const from: Chart = { ...map, x: map.x.slice(), y: map.y.slice(), r: map.r.slice(), cx: map.cx.slice(), cy: map.cy.slice(), reach: map.reach.slice() };
    map.things.forEach((t, i) => { const q = at.get(t.id); if (q) [from.x[i], from.y[i], from.r[i], from.cx[i], from.cy[i], from.reach[i]] = q; });
    movePlace(from, map, -1, tree, undefined, GLIDE);
  }
  asTree = (id: string): boolean => Boolean(this.mine(split(id).source, '').tree);
  setTree(id: string, on: boolean, hold?: string): void {
    if (this.asTree(id) === on) return;
    const had = this.map(id);
    this.keep(split(id).source, '', (m) => { if (on) m.tree = true; else delete m.tree; });
    this.version++;
    this.cache.clear();
    this.last = undefined;
    movePlace(had, this.map(id), hold === undefined ? -1 : had?.at.get(hold) ?? -1, on);
  }
  stepLay = (m: Chart): boolean => stepPlace(m);
  lineFade = (id: string): number => lineFade(this.asTree(id));
  /** Counts whenever something may be another than before. */
  private version = 0;
  private maps = new Map<string, { version: number; field: Field; from?: Drawing; map?: Drawing }>();
  /** One comes and goes, and nothing has changed: then all of it is not read again. */
  private once(key: string, make: () => Drawing | undefined, from?: Drawing): Drawing | undefined {
    const had = this.maps.get(key);
    if (had?.map && had.version === this.version && had.field === this.field && had.from === from) return had.map;
    const map = make();
    if (this.maps.size > 24) this.maps.clear();
    this.maps.set(key, { version: this.version, field: this.field, ...(from ? { from } : {}), ...(map ? { map } : {}) });
    return map;
  }
  /** Everything there is of the kind and of what hangs on it, asked for in pages, with its place. */
  /** Whether things of a kind are what is said in a talk: then they stand in that of their place, and on no map. Or the field that says it of one of them. */
  private spoken(i: Inside): boolean | string {
    if (i.is?.some((x) => this.setting.calls?.().includes(x.what))) return true;
    const it = i.is?.find((x) => this.setting.talk?.().includes(x.what));
    return it ? (it.field ?? true) : false;
  }
  /** A space that shows all that is in it as one map. */
  private isWhole = (id: string, t: Tree): boolean => Boolean(this.setting.one) && id === `${split(id).source}|` && ['PERSPECTIVE', 'NEIGHBOURHOOD'].includes(t[0]) && !this.asleep(split(id).source);
  /**
   * All there is in a space, of every kind. What a thing hangs on is said by the kinds. Where none of them says it, it is the field that
   * most of them have, and where there is none, a thing hangs on its kind; then that is said.
   */
  private whole = (source: string): Drawing | undefined => this.once(`${source}|`, () => {
    // Asked for with the first question: without them things would stand elsewhere for a moment.
    const waits = Boolean(part(this.port.open(source, SPOTS) ?? HEAD, 'PENDING'));
    const inside = (this.about(source, '')?.inside ?? []).filter((i) => !i.name.endsWith(':') && this.spoken(i) !== true);
    const things = inside.filter((i) => !i.connects).map((i) => i.name);
    const each = (k: string) => { const d = this.about(source, k); return d?.each ?? d; };
    let rels: (Rel & { down?: boolean })[] = things.flatMap((k) => (each(k)?.arrange.follow?.length ? hangsOn(each(k)!, [], () => undefined) : []));
    let guess: string | undefined;
    let trees: Set<string> | undefined;
    if (!rels.length) {
      const rows = things.flatMap((kind) => (this.port.open(source, kind, page(0, READ.page))?.[3] ?? []).filter((r) => r[0] === 'RECORD').map((r) => ({ id: String(r[1]), kind, names: namesOf(r) })));
      // A picture or a file is nothing to hang on, and nor is who wrote it.
      const it = hanging(new Map(things.map((k) => [k, each(k)])), rows, (k, field) => (field === undefined ? isFile(k, each(k)?.label) : isFile(field) || field === 'BY'));
      rels = it.follow;
      if (it.trees.size) trees = it.trees;
      else guess = it.guess ? (each(it.guess.kind)?.fields.find((f) => f.name === it.guess!.field)?.label ?? words(it.guess.field).toLowerCase()) : 'kind';
    }
    const t = this.tree(`${source}|`);
    const map = this.readMap(source, things, rels, { name: this.plainLabel(`${source}|`).name, byKind: guess === 'kind', trees, lines: inside.filter((i) => i.connects), heap: true, said: new Map(inside.flatMap((i) => ((f) => (typeof f === 'string' ? [[i.name, f] as const] : []))(this.spoken(i)))), without: new Set((t?.[3] ?? []).filter((g) => g[0] === 'GROUP').flatMap((g) => [...hangsOf(g)])) });
    if (waits) return undefined;
    return map && (guess ? { ...map, guess } : map);
  });
  private mapped = (source: string, address: string): Drawing | undefined => this.once(`${source}|${address}`, () => { const rels = this.hangsOn(source, this.about(source, address)!.each!); return this.readMap(source, [address, ...rels.map((r) => r.kind)], rels, { name: this.about(source, address)?.label ?? words(address), top: address }); });
  /** `top`: only what hangs on something of that kind. `lines`: kinds whose records connect two others. */
  private readMap(source: string, all_: string[], rels: (Rel & { down?: boolean })[], how: { name: string; top?: string; byKind?: boolean; /** The kinds that make a tree of themselves. */ trees?: Set<string>; heap?: boolean; lines?: Inside[]; without?: Set<string>; said?: Map<string, string> }): Drawing | undefined {
    const rows: { t: Tree; kind: string; at: string }[] = [];
    /** What hangs on a call and not here. */
    const aside: { t: Tree; kind: string }[] = [];
    const missing: string[] = [];
    const n = (x: number) => x.toLocaleString('en-GB');
    const each = (k: string) => { const d = this.about(source, k); return d?.each ?? d; };
    // How many there are is mostly known before one of them is here: then all pages of all kinds are asked for at once.
    const many = (k: string): number => Math.min(READ.most, Number(part(this.port.open(source, k, HEAD) ?? HEAD, 'COUNT')?.[1] ?? 0));
    for (const k of new Set(all_)) for (let from = 0; from === 0 || from < many(k); from += READ.page) this.port.open(source, k, page(from, READ.page));
    for (const k of new Set(all_)) {
      for (let from = 0; from < READ.most; from += READ.page) {
        const g = this.port.open(source, k, page(from, READ.page));
        if (!g || part(g, 'PENDING')) return undefined;
        const got = g[3].filter((r) => r[0] === 'RECORD');
        // A call can be one among others of its kind: then the group says which.
        const calls = new Set((part(g, 'CALLS')?.[3] ?? []).map((r) => String(r[1])));
        for (const t of got) {
          if (how.without?.has(String(t[1]))) aside.push({ t, kind: k });
          if (calls.has(String(t[1])) || how.without?.has(String(t[1])) || part(t, 'SUGGESTED') || (how.said?.has(k) && textOf(t, how.said.get(k)!))) continue;
          rows.push({ t, kind: k, at: textOf(t, 'AT') ?? '' });
        }
        const all = Number(part(g, 'COUNT')?.[1] ?? 0);
        // Not given is another thing than none.
        const no = waiting(g);
        if (no) { missing.push(`${from + got.length ? 'Not every' : 'No'} “${each(k)?.label ?? words(k)}” is here: ${no}`); break; }
        if (!got.length || from + got.length >= all) break;
        if (from + READ.page >= READ.most) missing.push(`Only the first ${n(READ.most)} of ${n(all)} “${each(k)?.label ?? words(k)}” are here`);
      }
    }
    // What somebody drew between two things: with the words that say so, one stands below the other.
    const lines: { t: Tree; how: Connects; what: string }[] = [];
    for (const { name, connects } of how.lines ?? []) {
      const what = each(name)?.label ?? words(name);
      for (let from = 0; from < READ.most; from += READ.page) {
        const g = this.port.open(source, name, page(from, READ.page));
        if (!g) break;
        // Without them things would stand elsewhere for a moment. Where there is a map already the kind has only just come: that one stays.
        if (part(g, 'PENDING')) { if (this.maps.get(`${source}|`)?.map) break; return undefined; }
        const got = g[3].filter((r) => r[0] === 'RECORD');
        for (const t of got) lines.push({ t, how: connects!, what });
        const all = Number(part(g, 'COUNT')?.[1] ?? 0);
        const no = waiting(g);
        if (no) { missing.push(`The lines of “${what}” are not here: ${no}`); break; }
        if (!got.length || from + got.length >= all) break;
        if (from + READ.page >= READ.most) missing.push(`Only the first ${n(READ.most)} of ${n(all)} lines of “${what}” are here`);
      }
    }
    rows.sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : String(a.t[1]) < String(b.t[1]) ? -1 : 1));
    if (how.byKind) {
      // Then a kind is a thing here: the only one there is to hang on.
      for (const k of [...new Set(rows.map((r) => r.kind))].reverse()) rows.unshift({ t: this.port.open(source, k, HEAD) ?? ['GROUP', k, false, []], kind: k, at: '' });
      for (const r of rows) if (r.t[0] === 'GROUP') r.t = ['GROUP', r.kind, false, r.t[3]];
    }
    const no = new Map(rows.map((r, i) => [String(r.t[1]), i]));
    // By which field it hangs there: the others are drawn as lines, with the word for it.
    const ups: { at: number; rel?: Rel }[][] = rows.map((r) => (how.byKind && r.t[0] !== 'GROUP' ? [{ at: no.get(r.kind)! }] : []));
    if (!how.byKind) for (const rel of rels) {
      const down = rel.down ?? Boolean(each(rel.kind)?.fields.find((f) => f.name === rel.field)?.many);
      rows.forEach((r, i) => { if (r.kind === rel.kind) for (const id of refsOf(r.t, rel.field)) { const b = no.get(id); if (b === undefined || b === i) continue; const [child, up] = down ? [b, i] : [i, b]; if (!ups[child]!.some((u) => u.at === up)) ups[child]!.push({ at: up, rel }); } });
    }
    // Somebody said it of these two: that comes before what a field says. Of several the last one, and at everybody the same.
    const put = lines.filter(({ t, how }) => putsBelow(how, textOf(t, how.words)) && !part(t, 'SUGGESTED')).map(({ t, how }) => ({ record: String(t[1]), at: textOf(t, 'AT') ?? '', up: textOf(t, how.from) ?? '', child: textOf(t, how.to) ?? '' })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.record < b.record ? -1 : 1));
    const records = new Map<string, string>();
    for (const p of put) {
      const [child, up] = [no.get(p.child), no.get(p.up)];
      if (child === undefined || up === undefined || child === up) continue;
      ups[child] = [{ at: up }, ...ups[child]!.filter((u) => u.at !== up)];
      records.set(`${p.up}>${p.child}`, p.record);
    }
    const all = standing(ups.map((u) => u.map((x) => x.at)));
    const ends = new Int8Array(rows.length);
    const hangs = (i: number): boolean => { const way: number[] = []; let x = i; while (!ends[x] && all[x]! >= 0) way.push(x), (x = all[x]!); const end = ends[x] || (!how.top || rows[x]!.kind === how.top ? 1 : -1); for (const w of [...way, x]) ends[w] = end; return end > 0; };
    const kept = rows.map((_, i) => i).filter(hangs);
    const here = kept.map((i) => rows[i]!);
    const at = new Map(here.map((r, i) => [String(r.t[1]), i]));
    const now = new Map(kept.map((i, k) => [i, k]));
    let by: Int32Array = Int32Array.from(kept, (i) => (all[i]! < 0 ? -1 : now.get(all[i]!)!));
    const called = (r: { t: Tree }): string => plainly(titleOf(r.t));
    const own = here.map((r) => Boolean(how.trees?.has(r.kind)));
    const tied = new Uint8Array(here.length);
    kept.forEach((i, k) => { for (const { at: up } of ups[i]!) { const b = now.get(up); if (b !== undefined && b !== by[k]) tied[b] = 1; } });
    // Those that somebody put somewhere, on the map of the place.
    const hands = how.heap ? this.hands(source, '', at) : new Map<number, Hand>();
    const it = how.trees ? this.laid(source, by, here.map(called), own, tied, hands) : undefined;
    if (it) {
      by = it.by;
      if (it.lay.heap !== undefined) here.push({ t: ['RECORD', HEAP, false, []], kind: '', at: '' }), at.set(HEAP, it.lay.heap);
    } else if (how.heap) {
      const has = new Set(by);
      const alone = here.map((_, i) => i).filter((i) => by[i] === -1 && !has.has(i) && !hands.has(i));
      if (alone.length > ALONE) {
        by = Int32Array.from([...by, -1]);
        for (const i of alone) by[i] = here.length;
        here.push({ t: ['RECORD', HEAP, false, []], kind: '', at: '' });
        at.set(HEAP, here.length - 1);
      }
    }
    const lay = byHand(it?.lay ?? this.lay(source, by, here.map(called)), by, hands, this.field, (i) => here[i]?.at ?? ''); // SEAM(map-m2)
    let people: Member[] | undefined;
    const everybody = (): Member[] => (people ??= this.people(source));
    const follow = rels.map((r) => ({ kind: r.kind, field: r.field, down: r.down ?? Boolean(each(r.kind)?.fields.find((f) => f.name === r.field)?.many) }));
    const maybe = this.maybes(source, aside, rows, follow, at, put);
    const flows: Drawing['flows'] = [];
    const marks: Mark[] = [...FLOWS];
    const kinds = new Map<string, { tint: number; choice?: { field: string; from: number; of: Mark[] }; flow?: number; steps?: { from: string; to: string; needs: number }[]; /** Its flows that follow the field above. */ stages?: { flow: Flow; way: Way }[]; who?: WhoField; words: Map<string, string> }>();
    const follows = new Set(rels.map((r) => `${r.kind}.${r.field}`));
    const kindOf = (k: string) => {
      let it = kinds.get(k);
      if (!it) {
        const d = each(k);
        const flow = d?.flows[0]?.reads ? undefined : d?.flows[0];
        const stages = (d?.flows ?? []).filter((f) => f.reads).map((f) => ({ flow: f, way: wayOf(f) }));
        // What it is tied to and does not hang on: with the words the kind has for that.
        const words = new Map((d?.fields ?? []).filter((f) => f.type === 'ref' && !follows.has(`${k}.${f.name}`)).map((f) => [f.name, this.called(d, f.name)]));
        const choice = choiceOf(d);
        const of = choice && marksOf(choice);
        const who = this.whoField(d);
        kinds.set(k, (it = { tint: d?.colour ?? hueOf(k), words, ...(stages.length ? { stages } : {}), ...(who ? { who } : {}), ...(of ? { choice: { field: choice.name, from: marks.push(...of) - of.length, of } } : {}), ...(flow ? { flow: flows.push({ name: flow.name, way: wayOf(flow) }) - 1, steps: flow.steps } : {}) }));
      }
      return it;
    };
    const named: Named[] = [];
    // What hangs on several stands at one of them. To the others there is a line.
    kept.forEach((i, k) => { for (const { at: up, rel } of ups[i]!) { const b = now.get(up); if (b !== undefined && b !== by[k] && rel) named.push({ a: k, b, word: this.called(each(rel.kind), rel.field), also: true, field: rel.field, ...(follow.find((f) => f.kind === rel.kind && f.field === rel.field)?.down ? { back: true } : {}) }); } });
    const things = here.map((r, i): Spotted => {
      if (r.t[1] === HEAP) return { id: `${source}|${HEAP}`, name: 'Not placed yet', kind: '', tint: 262, band: NO_WAY, mark: -1, value: 0 };
      const k = kindOf(r.kind);
      const way = k.flow === undefined ? undefined : flows[k.flow]!.way;
      const runs = r.t[3].filter((c) => c[0] === 'RUN');
      const follow = k.stages?.flatMap((s) => { const state = runs.filter((x) => textOf(x, 'FLOW') === s.flow.name).map((x) => textOf(x, 'STATE'))[0]; return state === undefined ? [] : [{ ...s, state }]; })[0];
      const run = k.stages ? undefined : runs[0];
      const state = (run && textOf(run, 'STATE')) || undefined;
      const votes = run && state !== undefined ? run[3].filter((v) => v[0] === 'VOTE') : [];
      const next = way && state !== undefined ? k.steps!.find((s) => s.from === state && way.left.get(s.to) === (way.left.get(state) ?? 0) - 1) : undefined;
      const band = way ? bandOf(way, state, votes.length > 0) : NO_WAY;
      // Where a field says it: at one of its words, or that it says nothing yet.
      const says = k.choice && k.choice.of.findIndex((m) => m.value === (textOf(r.t, k.choice!.field) ?? ''));
      const mark = k.choice ? k.choice.from + (says! < 0 ? k.choice.of.length - 1 : says!) : band;
      for (const [field, word] of k.words) for (const to of refsOf(r.t, field)) { const b = at.get(to); if (b !== undefined && b !== i) named.push({ a: i, b, word, field }); }
      const on = way && state !== undefined && way.left.get(state) !== undefined && way.steps.length > 1 && (band === WAY || band === YES);
      // One that is on its way: not where it begins, and not at the end.
      const step = follow ? follow.way.steps.indexOf(follow.state) : -1;
      if (r.t[0] === 'GROUP') return { id: `${source}|${coded(r.kind)}`, name: each(r.kind)?.label ?? words(r.kind), kind: '', tint: k.tint, band: NO_WAY, mark: -1, value: 0 };
      const who = this.taken(source, k.who, r.t, everybody);
      return { id: `${source}|${coded(String(r.t[1]))}`, made: r.at, maker: textOf(r.t, 'BY') ?? '', name: plainly(titleOf(r.t)), kind: each(r.kind)?.label ?? words(r.kind), tint: k.tint, band, mark, ...(who ? { who } : {}), ...(follow ? { stage: { flow: follow.flow.name, state: follow.state, ...(follow.flow.reads!.states[follow.state]?.person ? { person: true } : {}) }, ...(step > 0 && step < follow.way.steps.length - 1 ? { run: { steps: follow.way.steps, at: step, agreed: 0, needs: 1 } } : {}) } : {}), ...(own[i] ? { own: true } : {}), ...(textOf(r.t, 'SENDING') ? { waits: true } : {}), value: (state !== undefined && way?.value.get(state)) || 0, ...(state !== undefined && way ? { flow: k.flow!, state } : {}), ...(on ? { run: { steps: way.steps, at: Math.max(0, way.steps.length - 1 - way.left.get(state)!), agreed: next ? votes.filter((v) => textOf(v, 'TO') === next.to).length : 0, needs: next?.needs ?? 1 } } : {}) };
    });
    const { sums, worked } = sumUp(things.map((x) => x.mark), by, lay.order, marks.length);
    this.wholes(here, things, kinds, at);
    // What somebody drew between two things is a line, and no thing. The one a thing stands by is that of the tree.
    const hung: NonNullable<Drawing['hung']> = new Map();
    const drawn = new Map<string, number>();
    for (const { t, how, what } of lines) {
      const [from, to, word] = [textOf(t, how.from) ?? '', textOf(t, how.to) ?? '', textOf(t, how.words) ?? ''];
      const [a, b] = [at.get(from), at.get(to)];
      if (a === undefined || b === undefined || a === b) continue;
      if (by[b] === a && records.has(`${from}>${to}`) && putsBelow(how, word)) { hung.set(to, { up: from, record: records.get(`${from}>${to}`)! }); continue; }
      const no = (drawn.get(what) ?? 0) + 1;
      drawn.set(what, no);
      if (no <= READ.page) named.push({ a, b, word, drawn: true, record: String(t[1]), by: textOf(t, 'BY') ?? '' });
    }
    for (const [what, all] of drawn) if (all > READ.page) missing.push(`Only the first ${n(READ.page)} of ${n(all)} lines of “${what}” are here`);
    return { ...lay, things, by, marks, sums, worked, flows, named, maybe, rels: follow, ...(hung.size ? { hung } : {}), at: new Map(things.map((x, i) => [x.id, i])), name: how.name, loose: how.heap ? 0 : rows.length - here.length, missing };
  }
  /**
   * Which of them say something of their parts that is not so (any more), down to the ends. By what a thing itself names as its parts, and not by where it stands
   * on the map: one that is a part of two is looked at from both. Nothing changes by itself: it is said at the thing, with what it can be instead.
   */
  private wholes(here: { t: Tree; kind: string }[], things: Spotted[], kinds: Map<string, { choice?: { field: string; of: Mark[] }; stages?: { flow: Flow }[] }>, at: Map<string, number>): void {
    for (const [kind, k] of kinds) for (const { flow } of k.stages ?? []) for (const s of Object.values(flow.reads!.states)) {
      if (!s.below || !k.choice) continue;
      const b = s.below;
      const value = (i: number): string => (here[i]!.kind === kind ? textOf(here[i]!.t, flow.reads!.by) ?? '' : '');
      const parts = (i: number): number[] => (here[i]!.kind === kind ? refsOf(here[i]!.t, b.field).flatMap((id) => at.get(id) ?? []) : []).filter((p) => here[p]!.kind === kind);
      lacks(here.length, value, parts, b, s.at).forEach((l, i) => {
        if (!l) return;
        const says = value(i);
        const part_ = l.is === 'part' ? `“${clip(things[l.part]!.name, 48)}” ${b.not.includes(value(l.part)) ? `is ${value(l.part) || 'without a word how far it is'}` : 'is not broken down to its end'}` : l.is === 'alone' ? 'nothing is below it' : `only ${l.has} ${l.has === 1 ? 'part is' : 'parts are'} below it`;
        things[i]!.off = { say: `It says ${says}, but ${part_}`, to: [...(l.is === 'alone' && b.alone ? [b.alone] : []), ...(b.else ? [b.else] : [])] };
      });
    }
  }
  /** Those that hang on a call, each with the thing of the map it would hang on. One that hangs on another of these is where that one is. */
  private maybes(source: string, aside: { t: Tree; kind: string }[], rows: { t: Tree; kind: string }[], rels: { kind: string; field: string; down: boolean }[], at: Map<string, number>, put: { record: string; up: string; child: string }[] = []): Maybe[] {
    const ups = new Map(aside.map((a) => [String(a.t[1]), new Set<string>()]));
    if (!ups.size) return [];
    const hung = new Map<string, Map<string, string>>();
    // The last one that was said comes first.
    for (const { record, up, child } of [...put].reverse()) if (ups.has(child) && up !== child) ups.get(child)!.add(up), hung.set(child, (hung.get(child) ?? new Map<string, string>()).set(up, record));
    for (const r of rels) for (const x of [...aside, ...(r.down ? rows : [])]) {
      if (x.kind !== r.kind) continue;
      for (const id of refsOf(x.t, r.field)) r.down ? ups.get(id)?.add(String(x.t[1])) : ups.get(String(x.t[1]))!.add(id);
    }
    const stands = (id: string, seen: Set<string>): number => {
      const no = at.get(id);
      if (no !== undefined) return no;
      if (seen.has(id)) return -1;
      seen.add(id);
      for (const up of ups.get(id) ?? []) { const n = stands(up, seen); if (n >= 0) return n; }
      return -1;
    };
    return aside.map(({ t, kind }) => {
      const address = String(t[1]);
      const it = { id: `${source}|${coded(address)}`, kind, up: stands(address, new Set()), ties: [...ups.get(address)!], ...(hung.has(address) ? { hung: hung.get(address)! } : {}) };
      if (it.up >= 0) return it;
      // Nobody has kept it: so nothing that is here hangs on it, and what it names is what it was said about.
      const turned = rels.flatMap((r) => (r.down && r.kind === kind ? refsOf(t, r.field).filter((id) => at.has(id)) : []));
      return turned.length ? { ...it, up: at.get(turned[0]!)!, turned } : it;
    });
  }
  private asMap(id: string, map: Drawing | undefined): Link[] {
    this.drawn.set(id, { lines: [], kids: new Map(), why: new Map(), folded: 0, waits: 0, items: [], pins: new Map(), all: 0, ways: new Map(), map });
    return [];
  }
  /** All of a space as one map, also while it is looked at in another way. */
  allOf = (source: string): Drawing | undefined => (this.setting.one && !this.asleep(source) ? this.whole(source) : undefined);
  /** One went into a thing of a map: then what hangs on it is a map again, with the thing itself in the middle. */
  private within(id: string): Drawing | undefined {
    if ((!this.path.includes(id) && this.ahead !== id) || this.hasContent(id)) return undefined;
    const { source } = split(id);
    // What was found in a call has a canvas of its own.
    const it = this.port.open(source, split(id).address);
    if (it && part(it, 'FOUND')) return undefined;
    // The map one came from: all of it, whatever one has gone into since.
    const of = this.path.find((p) => split(p).source === source && p !== id && (p === `${source}|` || this.tree(p)?.[0] === 'GROUP') && this.map(p));
    const all = of === undefined ? undefined : this.map(of);
    const top = all?.at.get(id);
    // One with nothing on it is a map of itself alone, where there is no other way to look at it.
    if (!all || top === undefined || (!all.below[top] && !this.setting.one)) return undefined;
    return this.once(id, () => this.part(id, of!, all, top), all);
  }
  private part(id: string, of: string, all: Drawing, top: number): Drawing {
    const mine = [top];
    for (let k = 0; k < mine.length; k++) mine.push(...all.kids[mine[k]!]!);
    // In the order they were made, but for the one that is in the middle.
    const list = [top, ...mine.slice(1).sort((a, b) => a - b)];
    const no = new Map(list.map((i, k) => [i, k]));
    const by = Int32Array.from(list, (i) => (i === top ? -1 : no.get(all.by[i]!)!));
    const things = list.map((i) => all.things[i]!);
    // In here nothing is loose: all of it hangs on the one that is in the middle.
    const names = things.map((x) => x.name);
    const { source, address } = split(id);
    const flat = (things[0]!.own ? this.laid(source, by, names, things.map((x) => Boolean(x.own)))?.lay : undefined) ?? this.lay(source, by, names); // SEAM(map-m2)
    const lay = byHand(flat, by, this.hands(source, address, new Map(things.map((x, i) => [split(x.id).address, i]))), this.field, (i) => textOf(this.port.open(source, split(things[i]?.id ?? '').address) ?? HEAD, 'AT') ?? '');
    const { sums, worked } = sumUp(things.map((x) => x.mark), by, lay.order, all.marks.length);
    const doors = new Map<string, Door>();
    const named: Named[] = [];
    for (const { a, b, ...more } of all.named) {
      const { word } = more;
      const [x, y] = [no.get(a), no.get(b)];
      if (x !== undefined && y !== undefined) named.push({ a: x, b: y, ...more });
      else if (x !== undefined || y !== undefined) {
        const out = x === undefined ? a : b;
        const key = `${x === undefined} ${word} ${out}`;
        const had = doors.get(key);
        const who = (x ?? y)!;
        if (had) { if (!had.by.includes(who)) had.by.push(who); }
        else doors.set(key, { id: all.things[out]!.id, name: all.things[out]!.name, word, from: x === undefined, by: [who], angle: Math.atan2(all.y[out]! - all.y[top]!, all.x[out]! - all.x[top]!) });
      }
    }
    return { ...lay, things, by, marks: all.marks, sums, worked, flows: all.flows, named, at: new Map(things.map((x, i) => [x.id, i])), name: things[0]!.name, ...(all.rels ? { rels: all.rels } : {}), ...(all.hung ? { hung: all.hung } : {}), maybe: (all.maybe ?? []).flatMap((x) => (no.has(x.up) ? [{ ...x, up: no.get(x.up)! }] : [])), loose: 0, missing: all.missing, inside: { of, doors: [...doors.values()].sort((a, b) => b.by.length - a.by.length || a.angle - b.angle) } };
  }
  /** How a thing stands, for whoever says it beside the map: at one word, or, where it takes it from what is below it, how many there are at each. */
  standing(id: string): Standing | undefined {
    const { source } = split(id);
    const m = this.setting.one && !this.asleep(source) ? this.whole(source) : undefined;
    const i = m?.at.get(id);
    if (!m || i === undefined) return undefined;
    const it = m.things[i]!;
    if (it.mark < 0 || it.mark === NO_WAY) return undefined;
    if (m.worked[i] && it.flow !== undefined) {
      // Those in the same flow are said by its own words, as the legend does.
      const way = m.flows[it.flow]!.way;
      const n = new Map<string, number>();
      const list = [...m.kids[i]!];
      let same = true;
      for (let k = 0; k < list.length; k++) { const x = m.things[list[k]!]!; list.push(...m.kids[list[k]!]!); if (x.mark < 0 || x.mark === NO_WAY || m.worked[list[k]!]) continue; if (x.flow !== it.flow) { same = false; break; } n.set(x.state!, (n.get(x.state!) ?? 0) + 1); }
      const parts = way.states.flatMap((s) => (n.get(s) ? [{ word: s, css: cssOf(undefined, bandOf(way, s)), n: n.get(s)! }] : [])).reverse();
      if (same && parts.length) return { worked: true, parts, say: parts.map((p) => `${p.n} ${p.word}`).join(', ') };
    }
    const short = (b: number): string => (b < FLOWS.length ? (it.state && b === it.band && !m.worked[i] ? it.state : m.marks[b]!.word) : m.marks[b]!.value || m.marks[b]!.word);
    const at = m.worked[i] ? ringOf(m.sums.subarray(i * m.marks.length, (i + 1) * m.marks.length), m.marks).flatMap((n, b) => (n ? [{ b, n }] : [])) : [{ b: it.mark, n: 1 }];
    const parts = at.map(({ b, n }) => ({ word: m.worked[i] || it.state ? short(b) : m.marks[b]!.word, css: cssOf(m.marks[b], b), n }));
    return { worked: Boolean(m.worked[i]), parts, say: m.worked[i] ? parts.map((p) => `${p.n} ${p.word}`).join(', ') : parts[0]!.word };
  }
  /**
   * What one press can say of a thing: the words of the field that says how it stands, or the next steps of its flow. Nothing for what has
   * others below it that say so, but when these all agree: then a person can say that it is so for this one too, and take that back.
   */
  sayings(id: string): Sayings | undefined {
    const { source, address } = split(id);
    const t = address && !this.asleep(source) ? this.tree(id) : null;
    const kind = t?.[0] === 'RECORD' ? this.kindAt(source, t) : undefined;
    const m = kind && this.whole(source);
    const i = m ? m.at.get(id) : undefined;
    if (!kind || !m || i === undefined || !this.setting.one) return undefined;
    const it = m.things[i]!;
    const all = m.worked[i] ? agreed(m.sums.subarray(i * m.marks.length, (i + 1) * m.marks.length), m.marks) : undefined;
    const field = choiceOf(kind);
    if (field) {
      const edit = this.edits(id, field.name);
      if (!edit) return undefined;
      const ask = this.asking(`${id}/.${coded(field.name)}`, source, address, { ...edit.action, label: edit.param.label }, [edit.param]);
      const mine = textOf(t!, field.name) ?? '';
      const from = it.mark - Math.max(0, marksOf(field).findIndex((x) => x.value === (m.marks[it.mark]?.value ?? '')));
      const list = marksOf(field).flatMap((mark, k): Saying[] => (!mark.value || (m.worked[i] && (all !== from + k || (kind.flows.length > 0 && !byPerson(kind.flows).includes(mark.value)))) ? [] : [{ key: mark.value, word: mark.word, css: cssOf(mark, NO_WAY), ...(mark.sign ? { sign: mark.sign } : {}), on: mine === mark.value, press: () => (mine !== mark.value ? ask.send({ [field.name]: mark.value }) : m.worked[i] ? ask.send({ [field.name]: '' }) : undefined) }]));
      const stage = kind.flows[0]?.reads ? this.stageOf(source, address, id, t!, kind, it, (value) => ask.send({ [field.name]: value }), marksOf(field)) : undefined;
      return { of: field.label, list, dots: !m.worked[i], worked: Boolean(m.worked[i]), note: this.noted(ask.id)?.kind ?? stage?.note ?? '', ...(stage ? { stage } : {}) };
    }
    const flow = kind.flows[0];
    if (!flow || (m.worked[i] && all === undefined)) return undefined;
    const way = m.flows.find((f) => f.name === flow.name)?.way;
    const steps = this.actionsOf(id).filter((a) => flow.steps.some((s) => a.name === `${flow.name}.${s.name}`));
    const list = steps.map((a): Saying => { const to = flow.steps.find((s) => a.name === `${flow.name}.${s.name}`)!.to; const band = way ? bandOf(way, to) : NO_WAY; const ask = this.asking(`${id}/!${a.name}`, source, address, a, a.params); return { key: a.name, word: a.needs > 1 ? `${a.label} · ${a.have} of ${a.needs}` : a.label, css: cssOf(undefined, band), on: false, press: () => ask.send({}) }; });
    return { of: flow.name, list, dots: false, worked: false, note: steps.map((a) => this.noted(`${id}/!${a.name}`)?.kind).find(Boolean) ?? '' };
  }
  /** Where it is in its flow, what leads on from there, and why something does not. */
  private stageOf(source: string, address: string, id: string, t: Tree, kind: Description, it: Spotted, says: (value: string) => string | undefined, marks: Mark[]): Staged & { note?: string } | undefined {
    const css = cssOf(marks.find((m) => m.value === (textOf(t, kind.flows[0]!.reads!.by) ?? '')), NO_WAY);
    const mark = (v: string) => marks.find((m) => m.value === v);
    // What is not so any more comes first, and nothing leads on from there.
    if (it.off) return { word: it.stage?.state ?? '', css, note: it.off.say, steps: it.off.to.map((v): Saying => ({ key: `to ${v}`, word: `Make it ${mark(v)?.sign ? 'a ' : ''}${v}`, css: cssOf(mark(v), NO_WAY), on: false, press: () => says(v) })) };
    const { stage } = it;
    if (!stage) return undefined;
    const flow = kind.flows.find((f) => f.name === stage.flow)!;
    const mine = offered(t).filter((a) => a.kind === 'step' && a.name.startsWith(`${flow.name}.`));
    const order = flow.steps.map((s) => s.name);
    const next = (a: Offered): number => (a.to === undefined ? 0.5 : flow.states.findIndex((s) => s.name === a.to) > flow.states.findIndex((s) => s.name === stage.state) ? 0 : 1);
    const steps = mine.filter((a) => this.barred(source, t, a) === undefined).sort((a, b) => next(a) - next(b) || order.indexOf(a.name) - order.indexOf(b.name)).map((a): Saying => {
      const ask = this.asking(`${id}/!${a.name}`, source, address, a, a.params);
      const words_ = ask.params.find((p) => p.name === SAYS);
      return { key: a.name, word: a.label.replace(/^./, (c) => c.toUpperCase()), css: cssOf(mark(a.sets?.[flow.reads!.by] ?? '') ?? mark(textOf(t, flow.reads!.by) ?? ''), NO_WAY), on: false, back: next(a) === 1, ...(words_ ? { asks: words_.label } : {}), press: (text) => ask.send(words_ ? { [SAYS]: text ?? '' } : {}) };
    });
    const no = mine.filter((a) => next(a) === 0).map((a) => this.barred(source, t, a)).find((w) => w !== undefined);
    const run = t[3].find((r) => r[0] === 'RUN' && textOf(r, 'FLOW') === flow.name && textOf(r, 'BY'));
    return { word: stage.state, css, steps, note: mine.map((a) => this.noted(`${id}/!${a.name}`)?.kind).find(Boolean) ?? no, ...(run ? { shown: { by: this.person(source, textOf(run, 'BY')!), text: textOf(run, 'SAYS') ?? '' } } : {}) };
  }
  /** The things of a place that say something of their parts, have none, and could be something else then: to change all of them with one press. */
  strays(source: string): { /** What they are, and what they can be. */ from: string; to: string; sign: boolean; ids: string[]; send(): void } | undefined {
    const m = this.setting.one && !this.asleep(source) ? this.whole(source) : undefined;
    const ids = m?.things.filter((x) => x.off && x.off.to.length > 1).map((x) => x.id) ?? [];
    const to = m?.things.find((x) => x.id === ids[0])?.off?.to[0];
    if (!to || !ids.length) return undefined;
    const list = ids.filter((id) => { const t = this.tree(id); const k = t && this.kindAt(source, t); return k && this.edits(id, k.flows[0]?.reads?.by ?? ''); });
    const first = this.tree(ids[0]!)!;
    const by_ = this.kindAt(source, first)?.fields.find((f) => f.name === this.kindAt(source, first)?.flows[0]?.reads?.by);
    return list.length ? { from: textOf(first, by_?.name ?? '') ?? '', to, sign: Boolean(by_ && marksOf(by_).find((x) => x.value === to)?.sign), ids: list, send: () => { for (const id of list) { const by = this.kindAt(source, this.tree(id)!)!.flows[0]!.reads!.by; const e = this.edits(id, by)!; this.asking(`${id}/.${coded(by)}`, source, split(id).address, { ...e.action, label: e.param.label }, [e.param]).send({ [by]: to }); } } } : undefined;
  }
  /**
   * Where a thing stands on a level that is a map, and how big the level inside it is there. In one with something on it that is a map
   * again: the circle round all of that fills the window when one is in. In a point its body does.
   */
  spot(level: string, id: string): Link | undefined {
    const m = this.map(level);
    const i = m?.at.get(id);
    if (!m || i === undefined) return undefined;
    const [x, y, r] = this.edgeOf(m, i);
    return { child: id, x, y, d: (2 * r) / this.short, r: 1 };
  }
  /** In which direction what a thing hangs on is, seen from it on the whole map. */
  towards(id: string): number | undefined {
    const of = this.map(id)?.inside?.of;
    const m = of === undefined ? undefined : this.map(of);
    const i = m?.at.get(id);
    if (!m || i === undefined) return undefined;
    const p = m.by[i]!;
    const [x, y] = p >= 0 ? [m.x[p]!, m.y[p]!] : m.middle ? [m.middle.x, m.middle.y] : [m.x[i]!, m.y[i]! - 1];
    return Math.atan2(y - m.y[i]!, x - m.x[i]!);
  }
  /** The shorter side of the window: what fills that is all one sees. */
  get short(): number {
    return Math.min(this.field.w, this.field.h);
  }
  /** What is the window when one is in a thing. A point is a card before that, and wider than the point. */
  edgeOf = (m: Drawing, i: number): [number, number, number] => (m.below[i] ? [m.cx[i]!, m.cy[i]!, Math.max(m.reach[i]!, m.r[i]! * 1.5)] : [m.x[i]!, m.y[i]!, m.r[i]! * 1.25]);
  /** Which thing of a map fills the window, seen from there: into that one goes. `span`: how many pixels a diameter of the level is. */
  crosses(level: string, x: number, y: number, span: number): string | undefined {
    const m = this.map(level);
    if (!m) return undefined;
    const most = (this.short * this.field.px) / 2;
    // The innermost: that is what one looks at. Where one is already is not a way in.
    for (let q = m.order.length - 1; q >= 0; q--) {
      const k = m.order[q]!;
      if ((m.below[k] ? m.reach[k]! * 1.5 : m.r[k]! * 1.25) * span < most * 0.8 || (m.inside && k === m.tops[0])) continue;
      const [cx, cy, R] = this.edgeOf(m, k);
      if (R * span > most * 0.8 && Math.hypot(cx - x, cy - y) * span < R * span - most * (m.below[k] ? 0.4 : 0.2)) return m.things[k]!.id;
    }
    return undefined;
  }
  /** What a map takes of a level, from its middle, and how near one may go. */
  extent(level: string): { w: number; h: number; near: number } | undefined {
    const m = this.map(level);
    return m && { w: this.field.w, h: this.field.h, near: (this.short / 2 / m.least) * 1.3 };
  }
  /** Which things of a map do not fit what somebody filters by. */
  private sifted?: { sift: Sift; map: Drawing; out: Uint8Array };
  siftedOut(level: string): Uint8Array | undefined {
    const m = this.map(level);
    const sift = this.board(level).sift;
    if (!m || !isOn(sift)) return undefined;
    if (this.sifted?.sift !== sift || this.sifted.map !== m) this.sifted = { sift, map: m, out: Uint8Array.from(m.things, (x) => { const t = this.port.open(split(x.id).source, split(x.id).address); return t && fitsSift(t, sift, (r) => this.whose(split(x.id).source, r)) ? 0 : 1; }) };
    return this.sifted.out;
  }
  /** Whether a level stands like that now. */
  private stands(level: string): { source: string; address: string } | undefined {
    if (level === this.root || level === EXAMPLES || this.modeOf(level) !== 'data') return undefined;
    const { source, address } = split(level);
    const t = this.asleep(source) || !address ? null : this.tree(level);
    return t?.[0] === 'GROUP' && (this.isForest(source, address, t) || this.isMap(source, address, t)) ? { source, address } : undefined;
  }
  /** What hangs on one thing: how many, and the first of them. Those of its own kind come first. */
  private hung(source: string, address: string, most: number): { n: number; list: string[]; pending: boolean } {
    const t = this.port.open(source, address, HEAD) ?? this.port.open(source, address);
    const of = t && textOf(t, 'OF');
    const d = of ? this.about(source, of)?.each : undefined;
    let [n, pending] = [0, false];
    const list: string[] = [];
    for (const r of d ? this.hangsOn(source, d).filter((r) => r.of === of).sort((a, b) => Number(b.kind === of) - Number(a.kind === of)) : []) {
      const g = this.port.open(source, tiedTo(`${r.kind}.${r.field}`, address), most > list.length ? page(0, most - list.length) : HEAD);
      if (!g || g[0] !== 'GROUP') continue;
      if (part(g, 'PENDING')) pending = true;
      n += Number(part(g, 'COUNT')?.[1] ?? 0);
      if (most > list.length) list.push(...g[3].filter((x) => x[0] === 'RECORD').map((x) => String(x[1])).filter((a) => a !== address && !list.includes(a)).slice(0, most - list.length));
    }
    return { n, list, pending };
  }
  /** Those that hang on nothing that is here, in the order they were made. */
  private tops(source: string, address: string): string[] | undefined {
    const rel = treeRel(this.about(source, address)!.each!)!;
    const exists = node('OBJECT', null, node('ENTRY', null, node('NAME', 'exists'), node('VALUE', false)));
    const g = this.port.open(source, address, node('ASK', null, node('WHERE', null, node('OBJECT', null, node('ENTRY', null, node('NAME', rel.field), exists))), node('FROM', 0), node('LIMIT', WHOLE)));
    if (!g || part(g, 'PENDING')) return undefined;
    const rows = g[3].filter((r) => r[0] === 'RECORD');
    const here = new Set(rows.map((r) => String(r[1])));
    return rows.filter((r) => !textOf(r, rel.field) || !here.has(textOf(r, rel.field)!)).map((r) => ({ a: String(r[1]), at: textOf(r, 'AT') ?? '' })).sort((a, b) => (a.at < b.at ? -1 : a.at > b.at ? 1 : a.a < b.a ? -1 : 1)).map((r) => r.a);
  }
  private grove(id: string, source: string, address: string, t: Tree, from: number): Link[] {
    const to = (a: string) => `${source}|${coded(a)}`;
    const tops = this.tops(source, address);
    const said = this.arrangeOf(source, address);
    const mine = this.mine(source, address);
    const { pins } = this.pinsAt(source, address, t);
    for (const [i, p] of this.putting.get(id) ?? []) if (Date.now() > p.until || samePlace(p.pin, pins.get(i)) || !samePlace(p.had, pins.get(i))) this.putting.get(id)!.delete(i); else pins.set(i, JSON.parse(p.pin) as Pin);
    const lines: [string, string][] = [];
    const kids = new Map<string, { n?: number; beside: boolean; more: number }>();
    const why = new Map<string, string>();
    const items: Item[] = [];
    const seen = new Set<string>();
    const add = (a: string, deep: number, over?: string): void => {
      if (seen.has(a)) return;
      seen.add(a);
      items.push({ id: to(a), form: 'card', ...(over ? { by: to(over) } : {}), ...(deep ? { deep } : {}) });
      if (over) lines.push([to(over), to(a)]);
      const beside = mine.beside?.[a] ?? deep < (said.depth ?? 0);
      const { n, list } = this.hung(source, a, beside ? PORTION * (1 + (mine.portions?.[a] ?? 0)) : 0);
      if (!n) return;
      kids.set(to(a), { n, beside, more: beside ? Math.max(0, n - list.length) : 0 });
      why.set(to(a), `${n} inside`);
      for (const k of list) add(k, deep + 1, a);
    };
    const room = this.room(source, address);
    const shown = tops?.slice(from, from + room) ?? [];
    for (const a of shown) add(a, 0);
    const rest = tops && from + room < tops.length ? `${to(address)}@${from + room}` : undefined;
    if (rest) items.push({ id: rest, form: 'card' });
    const had = this.drawn.get(id)?.at;
    const out = forest(items, this.field, { pins, hold: had });
    this.drawn.set(id, { lines, kids, why, folded: 0, waits: 0, items, pins, all: items.length, ways: out.ways, right: out.right, tops: tops?.length, at: new Map(out.links.map((l) => [l.child, [l.x, l.y]])) });
    return out.links;
  }
  /** The ways of the lines of a level that stands as one tree. */
  ways = (id: string): Map<string, Spot[]> | undefined => { this.links(id); return this.drawn.get(id)?.ways; };
  /** Whether it grows to the right. */
  rightward = (id: string): boolean => { this.links(id); return Boolean(this.drawn.get(id)?.right); };
  /** The next of those that hang on a thing. */
  next(level: string, id: string): boolean {
    const at = this.stands(level);
    if (!at) return false;
    this.keep(at.source, at.address, (m) => { const p = (m.portions ??= {}); const a = split(id).address; p[a] = (p[a] ?? 0) + 1; });
    this.cache.delete(level);
    return true;
  }

  // ---- where things stand on a level ----

  /** What is said about a level: by the kind of what is in it, by the level itself, by me. */
  arrangeOf(source: string, address: string): Arrange {
    const g = address ? this.about(source, address) : undefined;
    // A space that shows its things: what belongs to what, by all of their kinds.
    const kinds = !address && this.mine(source, '').few ? (this.about(source, '')?.inside ?? []).map((i) => this.about(source, i.name)?.each?.arrange ?? {}).filter((a) => a.follow) : [];
    const level = this.port.open(source, address, HEAD);
    return over(g?.each?.arrange ?? {}, kinds.length ? { mode: kinds[0].mode, follow: kinds.flatMap((k) => k.follow!) } : {}, readArrange(level ? part(part(level, 'PLACES') ?? HEAD, 'ARRANGE') : undefined), this.mine(source, address).arrange ?? {});
  }
  /** So many at once: what this screen can show, and never more than is said. */
  private room = (source: string, address: string): number => Math.min(roomOf(this.field), (address && !this.asleep(source) ? this.arrangeOf(source, address).room : undefined) ?? PAGE);
  private grown = (id: string): number => (split(id).from ? 0 : (this.stood.get(id)?.grown ?? 0));
  /** My own: kept on this device, by the address of the space. */
  private key = (source: string): string => {
    const had = this.keys.get(source);
    if (had?.version === this.version) return had.key;
    // Asked once for as long as nothing changed: one step into a thing asks for it dozens of times, and a place of thousands counts them for each answer.
    const t = this.port.open(source, '', HEAD);
    const address = t && textOf(t, 'ADDRESS');
    const key = `${KEEP}${address ?? source}`;
    // One that is not here yet can come without a word.
    if (address) this.keys.set(source, { version: this.version, key });
    return key;
  };
  private keys = new Map<string, { version: number; key: string }>();
  private kept = new Map<string, Record<string, Mine>>();
  mine(source: string, address: string): Mine {
    const key = source ? this.key(source) : `${KEEP}home`;
    let all = this.kept.get(key);
    if (!all) this.kept.set(key, (all = JSON.parse(this.setting.store?.getItem(key) ?? '{}') as Record<string, Mine>));
    return (all[address] ??= {});
  }
  private keep(source: string, address: string, change: (m: Mine) => void): void {
    change(this.mine(source, address));
    const key = source ? this.key(source) : `${KEEP}home`;
    this.setting.store?.setItem(key, JSON.stringify(this.kept.get(key)));
  }
  /** Whether everybody can be told where things stand here: by the CAN of the level. */
  private shares(id: string): boolean {
    const { source, address } = split(id);
    return id !== this.root && id !== EXAMPLES && !this.mine(source, address).only && this.actionsOf(id).some((a) => a.name === 'place');
  }

  // ---- the first level: the landscape with my places, and the examples ----

  /** How the window is, and how much of it is beside the free part a level is worked out in. Set by who knows the window. */
  window: () => { w: number; h: number; left: number; right: number; top: number; bottom: number } = () => ({ w: 1440, h: 852, left: 0, right: 0, top: 0, bottom: 0 });
  /** The land as it was worked out last, and the places on it. */
  land?: { shore: Shore; stays: Stay[]; at: Map<string, LandSpot> };
  /** One that was pulled over the line, as long as nobody answered: it is shown there, and is still what it was. */
  asked?: { id: string; spot: LandSpot };
  /** Where a new place was wanted, and until when the next one that comes is that. */
  private wanted?: { side: LandSide; spot?: LandSpot; until: number };
  private home(id: string): Link[] {
    const { start, copies, examples } = this.setting;
    const first = id === this.root;
    if (first && examples) return this.shore();
    const ids = start.map((s) => s.id);
    if (first) {
      ids.push(...this.sorted());
      if (this.origin) ids.push(...this.empties(this.origin));
    }
    // Measurement only: the same frames again, as frames of their own.
    for (let i = 0; i < copies; i++) ids.push(`${start[i % start.length].id}~${i + 1}`);
    const items: Item[] = ids.map((i, n) => ({ id: i, form: 'disc', size: 0.66, key: String(n).padStart(4, '0') }));
    const pins = new Map(Object.entries(this.mine('', first ? '' : id).pins ?? {}).filter(([i]) => ids.includes(i)));
    return arrange(items, { field: this.field, pins, floor: 9 }).links;
  }
  /** Mine on my ground, the others beyond the line. A place gets a spot once, and that is kept on this device; then only I move it. */
  private shore(): Link[] {
    this.follows();
    const ids = [EXAMPLES, ...this.sorted()];
    const trees = new Map(ids.map((i) => [i, i === EXAMPLES ? undefined : this.tree(i)]));
    const stays = ids.map((i): Stay => ({ id: i, side: this.sideOf(i), state: Boolean(this.stateOf(i)), ...(i === EXAMPLES ? { far: true } : {}) }));
    const v = this.window();
    const shore = shoreOf(v, stays.filter((s) => s.side === 'mine').length, stays.filter((s) => s.side === 'out').length);
    const kept = this.mine('', '').spots ?? {};
    // One that is on the other side now, because it was shared, stands at the front there.
    const had = new Map(stays.filter((s) => kept[s.id] && landSide(kept[s.id].t) === s.side).map((s) => [s.id, kept[s.id]]));
    const { wanted } = this;
    const come = wanted && Date.now() < wanted.until ? stays.find((s) => !had.has(s.id) && s.id !== EXAMPLES && s.side === wanted.side && (kept[s.id] || Object.keys(kept).length > 1)) : undefined;
    if (come && wanted?.spot) {
      const others = stays.filter((s) => had.has(s.id)).map((s) => boxOf(shore, had.get(s.id)!, s.state));
      had.set(come.id, freeSpot(shore, wanted.spot, come.side, others, come.state));
    }
    if (come) this.wanted = undefined;
    this.shoreKey = `${Math.round(shore.w)} ${Math.round(shore.view)} ${Math.round(shore.line)}`;
    const fits = fit(shore, stays, had, this.fits.get(this.shoreKey) ?? new Map(Object.entries(this.mine('', '').fits?.[this.shoreKey] ?? {})));
    const at = settle(shore, stays, new Map([...fits].map(([i, f]) => [i, f.spot])));
    for (const s of stays) if (!fits.has(s.id)) fits.set(s.id, { spot: at.get(s.id)!, of: at.get(s.id)! });
    // Only when all of them are known: a name that is still on its way may be mine or not. What was chosen before is not written again.
    if (ids.every((i) => i === EXAMPLES || trees.get(i))) {
      this.fits.set(this.shoreKey, fits);
      const fresh = stays.filter((s) => !had.has(s.id) || had.get(s.id) !== kept[s.id]);
      if (fresh.length) this.keep('', '', (m) => { for (const s of fresh) (m.spots ??= {})[s.id] = fits.get(s.id)!.of; });
    }
    this.land = { shore, stays, at };
    const { px } = this.field;
    const [cx, cy] = [(v.w + v.left - v.right) / 2, (v.h + v.top - v.bottom) / 2 + shore.h - shore.view];
    return ids.map((child) => {
      const b = boxOf(shore, this.asked?.id === child ? this.asked.spot : at.get(child)!);
      return { child, x: (b.x - cx) / px, y: (b.y - cy) / px, d: b.d / px };
    });
  }
  /** By window: where the places stand in it. */
  private fits = new Map<string, Map<string, Fitted>>();
  private shoreKey = '';
  /** Somebody chose a spot. How this window has the others is kept too, or they would stand elsewhere the next time. */
  private choose(id: string, spot: LandSpot): void {
    const now = new Map(this.fits.get(this.shoreKey) ?? []).set(id, { spot, of: spot });
    this.fits.set(this.shoreKey, now);
    this.keep('', '', (m) => {
      (m.spots ??= {})[id] = spot;
      const others = Object.entries(m.fits ?? {}).filter(([k]) => k !== this.shoreKey).slice(-(SIZES_KEPT - 1));
      m.fits = Object.fromEntries([...others, [this.shoreKey, Object.fromEntries(now)]]);
    });
    this.cache.delete(this.root);
  }
  /** A shared place on its way: at the node it is first only mine, and it is never shown as that. `key`: what was sent for it. */
  private becoming: { key: string; name: string; before: Set<string>; id?: string; over?: number }[] = [];
  private toShare(key: string, name: unknown): void {
    this.becoming.push({ key, name: String(name ?? '').trim(), before: new Set(this.quiet) });
  }
  /** Who made a place for others, or joined one, wants to be in it: which one it is, once all of the answer is there. `over`: since when it is. */
  private awaited?: { key: string; before: Set<string>; until: number; over?: number };
  private waitFor(key: string): void {
    this.awaited = { key, before: new Set(this.quiet), until: Date.now() + 180_000 };
  }
  private arrives(): void {
    const { awaited: a } = this;
    if (!a) return;
    const sent = this.sent.get(a.key);
    if (sent && sent.refused === undefined && Date.now() < a.until) return;
    const come = sent ? undefined : [...this.quiet].map((s) => `${s}|`).find((id) => !a.before.has(id.slice(0, -1)) && this.tree(id)?.[0] === 'NEIGHBOURHOOD');
    // The answer is there, and the news of the place comes beside it. One that was here already is no new one.
    if (!sent && !come && Date.now() - (a.over ??= Date.now()) < 15_000) return;
    this.awaited = undefined;
    if (come) this.onCome?.(come);
  }
  /** Looked at before the land is laid out: which ones have come, are shared, or stay only mine because sharing them failed. */
  private follows(): void {
    this.becoming = this.becoming.filter((b) => {
      b.id ??= [...this.quiet].map((s) => `${s}|`).find((id) => !b.before.has(id.slice(0, -1)) && !this.becoming.some((o) => o.id === id) && this.tree(id)?.[0] === 'PERSPECTIVE' && textOf(this.tree(id)!, 'NAME') === b.name);
      const sent = this.sent.get(b.key);
      if (sent?.refused !== undefined || (b.id && (!this.quiet.has(b.id.slice(0, -1)) || this.tree(b.id)?.[0] === 'NEIGHBOURHOOD'))) return false;
      // The answer is there, and the news that it is shared comes beside it.
      if (!sent) b.over ??= Date.now();
      return !b.over || Date.now() - b.over < 15_000;
    });
  }
  private isBecoming = (id: string): boolean => this.becoming.some((b) => b.id === id);
  private sideOf = (id: string): LandSide => (id !== EXAMPLES && this.tree(id)?.[0] === 'PERSPECTIVE' && !this.isBecoming(id) ? 'mine' : 'out');
  private stateOf = (id: string): string => { const t = id === EXAMPLES ? undefined : this.tree(id); return !t ? '' : this.isBecoming(id) || (this.sent.get(`${id}/!share`)?.refused === undefined && this.sent.has(`${id}/!share`)) ? 'sharing' : ((textOf(t, 'SYNC') ?? '') === 'in-order' ? '' : (textOf(t, 'SYNC') ?? '')); };
  /** Somebody put a place there. Nobody else moves: where it lies on another one it is this one that goes aside. */
  putPlace(id: string, spot: LandSpot): void {
    if (!this.land) return;
    const { shore, stays, at } = this.land;
    const me = stays.find((s) => s.id === id)!;
    const others = stays.filter((s) => s.id !== id).map((s) => boxOf(shore, at.get(s.id)!, s.state));
    this.choose(id, freeSpot(shore, spot, me.side, others, me.state));
  }
  /** One step nearer or farther. Without `go` it only says whether there is one. */
  stepPlace(id: string, way: -1 | 1, go = false): boolean {
    if (!this.land) return false;
    const { shore, stays, at } = this.land;
    const me = stays.find((s) => s.id === id);
    const to = me && stepSpot(shore, at.get(id)!, me.side, way, stays.filter((s) => s !== me).map((s) => boxOf(shore, at.get(s.id)!, s.state)), me.state);
    if (to && go) this.choose(id, to);
    return Boolean(to);
  }
  /** A place over the line, while the question stands. */
  askAt(id: string | undefined, spot?: LandSpot): void {
    this.asked = id && spot ? { id, spot } : undefined;
    this.cache.delete(this.root);
  }
  /** The place that comes next on that side is to stand there. */
  wantAt(side: LandSide, spot: LandSpot): void {
    this.wanted = { side, spot, until: Date.now() + 180_000 };
  }
  /** Look at the places from outside: each source decides by itself whether it is time to ask. */
  glance(): void {
    const face = node('ASK', null, node('FACE'), node('LIMIT', 0));
    for (const [source, stop] of this.peeked) if (!this.quiet.has(source)) stop(), this.peeked.delete(source);
    [...this.quiet].forEach((source, n) => {
      if (!this.peeked.has(source)) this.peeked.set(source, this.port.watch(source, () => { this.peek ||= setTimeout(() => ((this.peek = 0), this.changed()), 60); }));
      setTimeout(() => this.quiet.has(source) && this.port.open(source, '', face), n * 25);
    });
  }
  private peeked = new Map<string, () => void>();
  private peek: ReturnType<typeof setTimeout> | 0 = 0;
  /** What is known of a place from outside, for its card and for the list. What the source does not say is not there. */
  seen(id: string): Seen {
    const t = id === EXAMPLES ? undefined : (this.tree(id) ?? undefined);
    const label = this.label(id);
    const entered = t && !this.asleep(split(id).source);
    const members = t?.[3].filter((m) => m[0] === 'MEMBER') ?? [];
    const source = split(id).source;
    const name = (m: Tree) => { const ofDid = textOf(m, 'BOT_OF'); return { did: String(m[1]), name: textOf(m, 'NAME') ?? '', hue: hueOf(String(m[1])), picture: textOf(m, 'PICTURE'), ...(part(m, 'ONLINE') ? { on: true } : {}), ...(ofDid ? { ofName: botName(this.ownerName(source, ofDid)) } : {}) }; };
    const call = t && part(t, 'CALL')?.[3].map(name);
    const bots = members.filter((m) => textOf(m, 'BOT_OF')).length;
    return {
      id, name: label.name, hue: label.hue, side: this.sideOf(id), kind: id === EXAMPLES ? 'examples' : !t ? 'unknown' : t[0] === 'PERSPECTIVE' && !this.isBecoming(id) ? 'private' : entered && this.readOnly(id) ? 'read' : 'shared',
      whatFor: id === EXAMPLES ? 'Places to look at. Nothing here is real.' : ((t && textOf(t, 'WHAT_FOR')) ?? ''), people: members.length - bots, bots, faces: members.map(name), me: (t && textOf(t, 'ME')) ?? '', over: t ? overIn(t) : undefined, call: call ?? [], picture: t && textOf(t, 'PICTURE'), state: this.stateOf(id),
      order: Boolean(t && textOf(t, 'SYNC') === 'in-order'), address: t?.[0] === 'NEIGHBOURHOOD' ? (textOf(t, 'ADDRESS') ?? '') : '', note: this.sent.get(`${id}/!share`)?.refused ?? '',
    };
  }
  /** Others see my screen: then my private places have no name and no picture of their own, until I ask for them. */
  veils = (): boolean => false;
  reveil(): void {
    this.version++;
    this.cache.clear();
    this.told();
  }
  /** The same as it may be drawn at home now. */
  shownAs(id: string): Seen {
    const p = this.seen(id);
    return p.kind === 'private' && this.veils() ? { ...p, name: 'Private perspective', whatFor: '', picture: undefined, hue: 155 } : p;
  }
  /** What the node offers for a place it carries, by the kind of the action: sharing it, or letting it go. */
  carried(id: string, kind: string, done?: () => void): Ask | undefined {
    const { source } = split(id);
    const group = this.origin && split(this.origin);
    if (!group || source.split('/')[0] !== group.source.split('/')[0]) return undefined;
    const address = `${group.address}/${source.slice(source.indexOf('/') + 1)}`;
    const a = this.actionsOf(`${group.source}|${coded(address)}`).find((x) => x.kind === kind);
    return a && this.asking(`${id}/!${kind}`, group.source, address, a, a.params, {}, done);
  }
  /** The ways to have one more place, as the node offers them, and on which side of the line each stands. */
  makes(): { name: string; label: string; side: LandSide; link: boolean; /** What it can begin with, beside nothing. */ kits: { key: string; label: string; icon: string; whatFor: string; ask(spot?: LandSpot): Ask }[]; ask(spot?: LandSpot): Ask }[] {
    if (!this.origin) return [];
    const { source, address } = split(this.origin);
    return this.actionsOf(this.origin).filter((a) => a.kind === 'create').map((a) => {
      const side: LandSide = a.of === 'NEIGHBOURHOOD' ? 'out' : 'mine';
      return { name: a.name, label: a.label, side, link: a.params.some((p) => p.name === 'url'), kits: a.params.some((p) => p.name === 'url') ? [] : this.beginnings.filter((b) => Boolean(b.share) === (side === 'out')).map((b) => ({ key: b.key, label: b.label, icon: b.icon, whatFor: b.whatFor, ask: (at?: LandSpot) => (b.share ? this.linked(this.beginning(b, at)) : this.beginning(b, at)) })), ask: (spot) => {
        const it = this.asking(`${this.root}/!make ${a.name}`, source, address, a, this.needed(a.params));
        const made: Ask = { ...it, send: (values) => { const no = it.send(values); if (!no) { this.wanted = { side, spot, until: Date.now() + 120_000 }; if (side === 'out') this.waitFor(it.id); if (side === 'out' && !a.params.some((p) => p.name === 'url')) this.toShare(it.id, values.name); } return no; } };
        return side === 'out' && !a.params.some((p) => p.name === 'url') ? this.linked(made) : made;
      } };
    });
  }
  /** How it went with what was made here last, when that is not well, and whether something is on its way. */
  making(): { note: string; busy: boolean } {
    const all = [...this.sent].filter(([k]) => k.startsWith(`${this.root}/!make `));
    return { note: all.map(([, s]) => s.refused).filter(Boolean).join(' · '), busy: all.some(([, s]) => !s.refused) };
  }
  forget(id: string): void {
    for (const k of [...this.sent.keys()]) if (k.startsWith(`${id}/!`) && this.sent.get(k)!.refused) this.sent.delete(k);
    this.version++;
    this.cache.clear();
    this.told();
  }
  /** The node that carries my places: what it is called, and where it is kept when that is not this machine. */
  carrier(): { host: string; here: boolean } | undefined {
    if (!this.beside[0]) return undefined;
    const t = this.port.open(this.beside[0], '');
    const at = (t && textOf(t, 'ADDRESS')) ?? '';
    const host = /^\w+:\/\/(\[[^\]]+\]|[^:/]+)/.exec(at)?.[1] ?? '';
    return { host, here: ['localhost', '127.0.0.1', '[::1]'].includes(host) };
  }

  // ---- the items of a level ----

  /**
   * What the things of a page belong to, when that is on another page: it comes along, or the page would be a heap of
   * things without what holds them together. Older things are on later pages, and those are often what others hang on.
   */
  private over(source: string, address: string, t: Tree, records: string[]): string[] {
    const own = textOf(t, 'OF');
    const said = this.arrangeOf(source, address);
    const here = new Set(records);
    const more = new Set<string>();
    for (const f of said.follow ?? []) {
      if (!f.depth || (said.depth ?? f.depth) < 1 || f.rel.slice(0, f.rel.lastIndexOf('.')) !== own) continue;
      const field = f.rel.slice(f.rel.lastIndexOf('.') + 1);
      for (const r of t[3]) {
        const to = r[0] === 'RECORD' ? textOf(r, field) : undefined;
        if (!to || here.has(to) || more.size >= 12) continue;
        const it = this.port.open(source, to);
        if (it?.[0] === 'RECORD' && !part(it, 'PENDING') && textOf(it, 'OF') === own) more.add(to);
      }
    }
    return [...more];
  }
  /** Who moved a thing, when, and where to, as the level says. */
  private pinsAt(source: string, address: string, t: Tree): { pins: Map<string, Pin>; by: Map<string, string> } {
    const to = (a: string) => `${source}|${coded(a)}`;
    const pins = new Map<string, Pin>();
    const by = new Map<string, string>();
    const number = (p: Tree, w: string) => Number(part(p, w)?.[1] ?? 0);
    // The latest word counts: with two of them about one thing the other is as if it had never been.
    const said = (part(t, 'PLACES')?.[3] ?? []).filter((p) => p[0] === 'PLACE').sort((a, b) => ((textOf(a, 'AT') ?? '') < (textOf(b, 'AT') ?? '') ? -1 : 1));
    for (const p of said) {
      const id = to(textOf(p, 'NODE') ?? '');
      pins.delete(id);
      pins.set(id, part(p, 'BESIDE') ? { by: to(textOf(p, 'BESIDE')!), angle: number(p, 'ANGLE'), far: number(p, 'FAR') } : { x: number(p, 'X'), y: number(p, 'Y') });
      by.set(id, textOf(p, 'BY') ?? '');
    }
    for (const [a, at] of Object.entries(this.mine(source, address).pins ?? {})) pins.set(to(a), 'by' in at ? { ...at, by: to(at.by) } : at), by.delete(to(a));
    return { pins, by };
  }

  /**
   * The items of a level, with those that stand beside what they belong to, at their places. `ids` are those that
   * are no records: something new, the next page, groups.
   */
  private stand(id: string, source: string, address: string, t: Tree, ids: string[], records: string[]): Link[] {
    const to = (a: string) => `${source}|${coded(a)}`;
    const said = this.arrangeOf(source, address);
    const { pins, by } = this.pinsAt(source, address, t);
    // Just put there: the space has not answered yet.
    for (const [i, p] of this.putting.get(id) ?? []) {
      // It says something else than before, and not what I said: somebody put it elsewhere since.
      if (Date.now() > p.until || samePlace(p.pin, pins.get(i)) || !samePlace(p.had, pins.get(i))) this.putting.get(id)!.delete(i);
      else pins.set(i, JSON.parse(p.pin) as Pin), by.delete(i);
    }
    const lines: [string, string][] = [];
    const kids = new Map<string, { n?: number; beside: boolean; more: number }>();
    const why = new Map<string, string>();
    const { up, down, many, waits, pending } = this.belongs(source, t, records, said);
    // What does not say when it was made stands in the order it is given in.
    const born = (a: string): string => { const r = this.port.open(source, a); const at = r && textOf(r, 'AT'); return at ? `${at} ${a}` : ` ${String(records.indexOf(a) + 1).padStart(5, '0')} ${a}`; };
    const items: Item[] = [];
    const seen = new Set<string>(waits);
    const under = new Set<string>();
    const add = (a: string, depth: number, over?: string, opened = false): void => {
      if (seen.has(a)) return;
      seen.add(a);
      const mine = (down.get(a) ?? []).filter((k) => !seen.has(k.id));
      // How many there are says the count. What is known here may be some of them only.
      const total = many(a);
      const beside = mine.length > 0 && (this.mine(source, address).beside?.[a] ?? (!this.narrow && mine.some((k) => depth < k.depth)));
      // In a call a card grows with what is said about it: room for that is kept from the start.
      const grows = (Boolean(said.size) && (total === undefined || total > 0)) || Boolean(part(t, 'FOUND')) || Boolean(part(this.port.open(source, a) ?? HEAD, 'SAID'));
      items.push({ id: to(a), by: over && to(over), form: 'card', size: this.sizeOf(source, a, said, total, why, to(a)), ...(grows ? { most: 1 + STEP * 4 } : {}), key: `1 ${born(a)}`, ...(depth ? { deep: depth } : {}), ...(opened ? { under: true } : {}) });
      if (opened) under.add(to(a));
      if (over) lines.push([to(over), to(a)]);
      if (mine.length || total) kids.set(to(a), { n: total, beside, more: 0 });
      // What its kind does not bring out by itself was opened by somebody.
      if (beside) for (const k of mine) add(k.id, depth + 1, a, opened || this.narrow || depth >= k.depth);
      else hide(mine.map((k) => k.id));
    };
    /** What is inside is not on this level, nor what belongs to that. */
    const hide = (list: string[]): void => { for (const k of list) if (!seen.has(k)) seen.add(k), hide((down.get(k) ?? []).map((x) => x.id)); };
    for (const a of records) if (!up.has(a)) add(a, 0);
    // A circle of things that belong to each other: one of them has to be first.
    for (const a of records) add(a, 0);
    const known = new Set([...ids, ...items.map((i) => i.id)]);
    // What somebody put on this level is on it, whatever it is.
    for (const [p] of pins) {
      const { address: a } = split(p);
      if (known.has(p) || seen.has(a) || a === address) continue;
      const r = this.port.open(source, a);
      if (r) items.push({ id: p, form: r[0] === 'RECORD' ? 'card' : 'disc', key: `1 ${born(a)}` });
    }
    const more = (i: string) => split(i).from > 0;
    const field = (i: string) => split(i).field !== undefined || split(i).make !== undefined;
    const form = (i: string): Item['form'] => (more(i) ? 'disc' : field(i) || this.tree(i)?.[0] === 'RECORD' ? 'card' : 'disc');
    // The calls that are over take little room: no card gets smaller for them.
    const quiet = new Set(records.length ? t[3].filter((g) => Number(part(g, 'CALLS')?.[1] ?? 0)).map((g) => to(textOf(g, 'NAME') ?? '')) : []);
    const bare = ids.map((i, n): Item => ({ id: i, form: form(i), ...(more(i) ? { size: 0.6 } : quiet.has(i) ? { size: 0.45 } : {}), key: more(i) ? '9' : t[0] === 'RECORD' ? `0 ${String(n).padStart(4, '0')}` : `0 ${split(i).address}` }));
    if (t[0] === 'RECORD') return this.sheetOf(id, bare, pins, { lines, kids, why, waits: waits.size, items, pins });
    const all = [...bare, ...items];
    const looking = this.path.includes(id);
    const was = looking ? this.stood.get(id) : undefined;
    const f = this.field;
    const key = this.sizeKey(said.mode);
    const told = { mode: said.mode, pins, field: f, floor: SMALLEST + (ids.length ? 2 : 0), ...(this.roomFor === id ? { blocks: true } : {}) };
    // As it stands, or as it stood when I was here last. Who was put elsewhere since looks for a place around the others.
    const last = was?.key === key ? was : this.asKept(source, address, key);
    const still = last && new Map([...last.at].filter(([i]) => samePlace(last.pins.get(i), pins.get(i))));
    // The circle for all the others is another one with each that comes: it stands where the one before stood.
    const rest = still && ids.find((i) => more(i) && !still.has(i));
    const old = rest && [...last!.at].find(([i]) => more(i) && !ids.includes(i));
    if (old) still!.set(rest!, old[1]);
    let out = still ? arrange(all, { ...told, was: still, same: true, step: last.step }) : arrange(all, { ...told, ...(was ? { was: was.at, step: was.step } : {}) });
    // More came while I was away than there is room for: all of it smaller, where it stands.
    if (still && !was) for (let step = last.step + 1; out.folded.length && step <= SMALLEST; step++) out = arrange(all, { ...told, was: still, same: true, step });
    if (was && was.key !== key) (was.key = key), (was.step = out.step), was.at.clear();
    // A group that came has no other way in: for that one all of it is smaller, where it stands, and only then laid again.
    // So for what was kept in a call: it is seen, and nobody goes elsewhere for it.
    const must = (i: string): boolean => ids.includes(i) || !address && this.actionsOf(i).some((a) => a.name === 'only');
    if (still && was) for (let step = last!.step + 1; out.folded.some(must) && step <= SMALLEST + 2; step++) (out = arrange(all, { ...told, was: still, same: true, step })), (was.step = step);
    if (was && out.folded.some((i) => ids.includes(i))) out = arrange(all, told), (was.step = out.step), (this.gliding = true);
    const here = new Set(out.links.map((l) => l.child));
    for (const [p, k] of kids) {
      const stands = lines.filter(([a, b]) => a === p && here.has(b)).length;
      if (k.beside && k.n !== undefined) k.more = Math.max(0, k.n - stands);
    }
    this.drawn.set(id, { lines: lines.filter(([a, b]) => here.has(a) && here.has(b)), kids, under, why, folded: out.folded.filter((i) => !all.find((x) => x.id === i)?.by).length, waits: waits.size, items: all, pins, all: all.length });
    if (looking && !pending && !part(t, 'PENDING')) this.look(id, source, address, out, pins, by, was, key);
    return out.links;
  }
  /** Somebody is at this level and all of it is here: what stands keeps its place from now on, and what is new is known as that. */
  private look(id: string, source: string, address: string, out: Placed, pins: Map<string, Pin>, by: Map<string, string>, was: Stood | undefined, key: string): void {
    const f = this.field;
    const me = this.me(source);
    const said = new Map([...pins].map(([p, at]) => [p, JSON.stringify(at)]));
    const now: Stood = was ?? { at: new Map(), key, step: out.step, pins: said, known: new Set(), since: this.mine(source, address).seen, count: Number(part(this.tree(id)!, 'COUNT')?.[1] ?? 0), grown: 0 };
    const news: string[] = [];
    for (const l of out.links) {
      now.at.set(l.child, [l.x / f.w, l.y / f.h, ...(out.shrunk?.has(l.child) ? [out.shrunk.get(l.child)!] : [])] as Spot);
      if (now.known.has(l.child)) continue;
      now.known.add(l.child);
      const { address: a, from } = split(l.child);
      const r = a && !from ? this.port.open(source, a) : null;
      // New is what was made after I was here last. What is older and comes only now is laid down without a word.
      if (r?.[0] === 'RECORD' && now.since !== undefined && textOf(r, 'BY') !== me && later(textOf(r, 'AT'), now.since)) news.push(l.child);
      if (was) this.gliding = true;
    }
    if (news.length >= MANY) this.away.set(id, new Set([...(this.away.get(id) ?? []), ...news]));
    else for (const i of news) this.fresh.add(i);
    for (const [p, at] of said) {
      const who = by.get(p);
      if (was && who !== undefined && who !== me && !samePin(was.pins.get(p), at)) {
        this.moved.set(p, { who: who ? this.person(source, who) : 'Somebody', until: Date.now() + SAID });
        this.gliding = true;
        setTimeout(() => this.told(), SAID + 50);
      }
    }
    now.pins = said;
    // Somebody who was never here has seen nothing yet, and nothing is new to them.
    if (!was) now.since ??= new Date().toISOString();
    this.stood.set(id, now);
    // What comes while I look has the next free place. The one it gets by its age is there when I come back.
    if (!was || !this.mine(source, address).stood?.[key]) this.keepAs(source, address, now);
    if (!was) this.see(id);
  }
  private sizeKey = (mode = 'grow'): string => `${mode === 'circles' ? 'grow' : mode} ${Math.round(this.field.w * this.field.px)}x${Math.round(this.field.h * this.field.px)}`;
  private asKept(source: string, address: string, key: string): { step: number; at: Map<string, Spot>; pins: Map<string, string> } | undefined {
    const k = this.mine(source, address).stood?.[key];
    return k && { step: k.step, at: new Map(Object.entries(k.at)), pins: new Map(Object.entries(k.pins)) };
  }
  private keepAs(source: string, address: string, now: Stood): void {
    this.keep(source, address, (m) => {
      const rest = Object.entries(m.stood ?? {}).filter(([k]) => k !== now.key).slice(1 - SIZES_KEPT);
      m.stood = Object.fromEntries([...rest, [now.key, { step: now.step, at: Object.fromEntries(now.at), pins: Object.fromEntries(now.pins) }]]);
    });
  }
  /** I have seen this level now. */
  private see(id: string): void {
    const { source, address } = split(id);
    if (id !== this.root && id !== EXAMPLES && this.has(id)) this.keep(source, address, (m) => { m.seen = new Date().toISOString(); });
  }
  /** Whoever closes the page has seen what is there. */
  close(): void {
    for (const id of this.stood.keys()) this.see(id);
  }
  /** What came while I was away, when it is too much to be marked one by one. */
  news(id: string): number {
    this.links(id);
    return this.away.get(id)?.size ?? 0;
  }
  showNews(id: string, show: boolean): void {
    if (show) for (const i of this.away.get(id) ?? []) this.fresh.add(i);
    this.away.delete(id);
    this.told();
  }
  /** I have looked at it. */
  touch(id: string): void {
    if (this.fresh.delete(id)) this.told();
  }
  /** How many there was no room for, and how many wait for what they belong to. */
  left(id: string): { folded: number; waits: number; loose: number } {
    this.links(id);
    const d = this.drawn.get(id);
    const { source, address } = split(id);
    // Where only people place things: those nobody has placed.
    const free = id !== this.root && id !== EXAMPLES && this.modeOf(id) === 'data' && !this.asleep(source) && this.arrangeOf(source, address).mode === 'free';
    return { folded: d?.folded ?? 0, waits: d?.waits ?? 0, loose: free && d ? d.items.filter((i) => !d.pins.has(i.id)).length : 0 };
  }

  /** The fields of a record, one below the other like on a sheet of paper, and beside it what it is tied to. */
  private sheetOf(id: string, all: Item[], pins: Map<string, Pin>, rest: { lines: [string, string][]; kids: Map<string, { n?: number; beside: boolean; more: number }>; why: Map<string, string>; waits: number; items: Item[]; pins: Map<string, Pin> }): Link[] {
    const f = this.field;
    const fields = all.filter((i) => split(i.id).field !== undefined || split(i.id).make !== undefined);
    const others = [...all.filter((i) => !fields.includes(i)), ...rest.items];
    const [W, H] = [f.w * f.px, f.h * f.px];
    const side = !this.narrow && others.length > 0;
    // Under it stands what can be done with it.
    const cols = fields.length > Math.floor((H - 156) / 62) && !this.narrow ? 2 : 1;
    const w = Math.min(cols * 400 + (cols - 1) * 12, side ? W * 0.55 : W - 40);
    const one = (w - (cols - 1) * 12) / cols;
    const rows = Math.ceil(fields.length / cols);
    const h = Math.min(62, (H * (this.narrow && others.length ? 0.6 : 1) - 156) / Math.max(1, rows));
    const paper = { w: w + 40, h: rows * h + 98 };
    const top = this.narrow && others.length ? -H / 2 : -paper.h / 2 - 20;
    const left = side ? -W / 2 + Math.max(0, (W * 0.5 - paper.w) / 2) : -paper.w / 2;
    const links = fields.map((i, n): Link => ({ child: i.id, x: (left + 20 + (Math.floor(n / rows)) * (one + 12) + one / 2) / f.px, y: (top + 78 + (n % rows) * h + (h - 6) / 2) / f.px, d: one / f.px, r: (h - 6) / one }));
    this.papers.set(id, { x: (left + paper.w / 2) / f.px, y: (top + paper.h / 2) / f.px, w: paper.w / f.px, h: paper.h / f.px });
    let folded = 0;
    if (others.length) {
      const room = this.narrow ? { x: 0, y: top + paper.h + 16, w: W, h: H - paper.h - 16 } : { x: left + paper.w + 36, y: -H / 2, w: W / 2 - (left + paper.w + 36), h: H };
      const sub: Field = { w: room.w / f.px, h: Math.max(60, room.h) / f.px, px: f.px };
      const [cx, cy] = [this.narrow ? 0 : (room.x + room.w / 2) / f.px, (room.y + room.h / 2) / f.px];
      const out = arrange(others.map((i) => ({ ...i, size: (i.size ?? 1) * (i.form === 'disc' ? 0.8 : 1) })), { field: sub, floor: SMALLEST + 2, pins: new Map([...pins].map(([k, p]) => [k, 'by' in p ? p : { x: (p.x * f.w - cx) / sub.w, y: (p.y * f.h - cy) / sub.h }])) });
      folded = out.folded.length;
      links.push(...out.links.map((l) => ({ ...l, x: l.x + cx, y: l.y + cy })));
    }
    this.drawn.set(id, { ...rest, folded, items: all, all: all.length });
    return links;
  }
  private papers = new Map<string, { x: number; y: number; w: number; h: number }>();
  /** The sheet of a record one is in, when its fields stand on one. */
  paper = (id: string): { x: number; y: number; w: number; h: number } | undefined => (id !== this.root && id !== EXAMPLES && this.modeOf(id) === 'data' && this.tree(id)?.[0] === 'RECORD' && this.links(id).length ? this.papers.get(id) : undefined);

  /** Bigger by a few steps, and why. A number that is not known makes nothing bigger. */
  private sizeOf(source: string, address: string, said: Arrange, inside: number | undefined, why: Map<string, string>, id: string): number {
    // How much was said about it, where that is known: the number stands on the card.
    const talk = part(this.port.open(source, address) ?? HEAD, 'SAID');
    if (talk) return 1 + STEP * Math.max(0, stepOf(Number(talk[1])) - (Number(talk[1]) > 1 ? 0 : 1));
    if (!said.size) return 1;
    if (said.size === 'count') {
      if (inside) why.set(id, `${inside} inside`);
      return 1 + STEP * stepOf(inside ?? 0);
    }
    const t = this.port.open(source, address);
    const v = Number((t && part(t, said.size)?.[1]) ?? NaN);
    if (Number.isNaN(v)) return 1;
    why.set(id, `${words(said.size).toLowerCase()} ${v}`);
    return 1 + STEP * stepOf(v);
  }
  /**
   * Who belongs to whom, by the relations that are followed. A field names what it belongs to; a list names what belongs to it.
   * `many` is how many belong to one: by the count of its group when only some of them are here. `waits` are those that
   * belong to something nobody has seen yet.
   */
  private belongs(source: string, t: Tree, records: string[], said: Arrange) {
    const up = new Map<string, string>();
    const down = new Map<string, { id: string; depth: number }[]>();
    const lists = new Map<string, number>();
    const here = new Set(records);
    const own = textOf(t, 'OF');
    const waits = new Set<string>();
    const partial: string[] = [];
    let pending = false;
    for (const f of said.follow ?? []) {
      const [kind, field] = [f.rel.slice(0, f.rel.lastIndexOf('.')), f.rel.slice(f.rel.lastIndexOf('.') + 1)];
      const group = kind === own ? t : this.port.open(source, kind, page(0, 200));
      const rows = (group?.[3] ?? []).filter((r) => r[0] === 'RECORD');
      // Those that came along from another page can belong to something too.
      if (kind === own) for (const a of records) if (!rows.some((r) => String(r[1]) === a)) { const r = this.port.open(source, a); if (r?.[0] === 'RECORD') rows.push(r); }
      if (group && part(group, 'PENDING')) pending = true;
      if (!group || part(group, 'PENDING') || part(group, 'PARTIAL') || Number(part(group, 'FROM')?.[1] ?? 0) > 0 || rows.length < Number(part(group, 'COUNT')?.[1] ?? 0)) partial.push(f.rel);
      const depth = said.depth ?? f.depth;
      const tie = (a: string, b: string) => { if (a !== b && !up.has(b) && !this.reaches(up, a, b)) up.set(b, a), down.set(a, [...(down.get(a) ?? []), { id: b, depth }]); };
      for (const r of rows) {
        const id = String(r[1]);
        const list = r[3].find((c) => c[0] === 'GROUP' && textOf(c, 'NAME') === field);
        const to = textOf(r, field);
        if (list) {
          for (const x of list[3]) x[0] === 'REF' && tie(id, String(x[1]));
          lists.set(id, Number(part(list, 'COUNT')?.[1] ?? list[3].filter((x) => x[0] === 'REF').length));
        } else if (to && (here.has(to) || rows.some((x) => String(x[1]) === to) || kind !== own)) tie(to, id);
        else if (to && here.has(id)) {
          // It is on another page, or it is not here at all yet.
          const over = this.port.open(source, to);
          if (!over || part(over, 'PENDING') || over[0] === 'REFUSAL') waits.add(id);
        }
      }
    }
    // One that belongs to something that is not here stands by itself.
    for (const [b, a] of up) if (here.has(b) && !here.has(a) && !up.has(a)) up.delete(b);
    const asked = new Map<string, number | undefined>();
    const many = (id: string): number | undefined => {
      if (!asked.has(id)) {
        let sum: number | undefined = lists.get(id) ?? 0;
        for (const f of said.follow ?? []) {
          if (lists.has(id)) continue;
          if (!partial.includes(f.rel)) { sum = (sum ?? 0) + (down.get(id) ?? []).length; break; }
          const g = this.port.open(source, tiedTo(f.rel, id), HEAD);
          const n = g ? part(g, 'COUNT')?.[1] : 0;
          sum = n === undefined || sum === undefined ? undefined : sum + Number(n);
        }
        asked.set(id, sum);
      }
      return asked.get(id);
    };
    return { up, down, many, waits, pending };
  }
  private reaches(up: Map<string, string>, from: string, to: string): boolean {
    for (let x: string | undefined = from, i = 0; x && i < 50; x = up.get(x), i++) if (x === to) return true;
    return false;
  }

  /** The lines of a level, between two of its items each. */
  lines = (id: string): [string, string][] => { this.links(id); return this.drawn.get(id)?.lines ?? []; };
  /** Whether the lines of a level go down and across, as in a tree. */
  elbows = (id: string): boolean => id !== this.root && id !== EXAMPLES && this.arrangeOf(split(id).source, split(id).address).mode === 'tree';
  /** What belongs to an item, how many that are when it is known, where it stands, and how many of them had no room. */
  kids(level: string, id: string): { n?: number; beside: boolean; more: number } | undefined {
    if (level === this.root || level === EXAMPLES) return undefined;
    this.links(level);
    return this.drawn.get(level)?.kids.get(id);
  }
  /** What belongs to an item goes beside it, or back into it. Only here, and only for me. */
  toggle(level: string, id: string, room = false): void {
    const now = this.kids(level, id);
    if (!now) return;
    const { source, address } = split(level);
    this.keep(source, address, (m) => { (m.beside ??= {})[split(id).address] = !now.beside; });
    this.cache.delete(level);
    if (now.beside) return;
    if (room) this.makeRoom(level);
    this.refuse(level, [split(id).address], room ? undefined : () => this.toggle(level, id, true));
  }
  /** What was opened and has no room, or could not be read there, stays closed, and that is said. `room` opens it and makes room for it. */
  private refuse(level: string, opened: string[], room?: () => void): void {
    const { source, address } = split(level);
    let none = 0;
    let first: string | undefined;
    for (const a of opened) {
      const id = this.idOf(level, a);
      const kids = this.kids(level, id);
      if (!kids?.beside || this.lines(level).some(([x]) => x === id)) continue;
      none += kids.n ?? 1;
      first ??= id;
      this.keep(source, address, (m) => { m.beside![a] = false; });
    }
    if (!first) return;
    this.cache.delete(level);
    this.onFull?.(first, none, room);
  }
  /** The level that is laid out in blocks now, once. */
  private roomFor?: string;
  /**
   * Room for all that is open, because somebody asked for it: the only way one thing that is opened can move another one. What
   * somebody placed stands where it is. It can be taken back like Tidy up.
   */
  private makeRoom(level: string): void {
    this.links(level);
    const now = this.stood.get(level);
    const before = now && { ...now, at: new Map(now.at) };
    this.roomFor = level;
    this.tidy(level);
    this.links(level);
    this.roomFor = undefined;
    if (before) this.before.set(level, before);
  }
  /** Something was to be opened where there is no room for it. */
  onFull?: (id: string, n: number, room?: () => void) => void;
  /** Which of a level's things stand under something that was opened, in rows. */
  under = (level: string): Set<string> => { this.links(level); return this.drawn.get(level)?.under ?? new Set(); };
  /** All that hangs on a thing, so many levels down, by address: whether it is shown or not. */
  private branchOf(level: string, id: string, levels: number): { address: string; depth: number }[] {
    const { source, address } = split(level);
    if (this.stands(level)) {
      const out: { address: string; depth: number }[] = [];
      const had = new Set([split(id).address]);
      for (let [row, depth] = [[...had], 1]; row.length && depth <= levels && out.length < LOOKED; depth++) {
        const next: string[] = [];
        for (const a of row) for (const k of this.hung(source, a, PORTION * (1 + (this.mine(source, address).portions?.[a] ?? 0))).list) if (!had.has(k)) had.add(k), next.push(k), out.push({ address: k, depth });
        row = next;
      }
      return out;
    }
    const t = this.tree(level);
    if (!t) return [];
    const { down } = this.belongs(source, t, t[3].filter((r) => r[0] === 'RECORD').map((r) => String(r[1])), this.arrangeOf(source, address));
    const out: { address: string; depth: number }[] = [];
    const go = (a: string, depth: number): void => { for (const k of down.get(a) ?? []) if (!out.some((x) => x.address === k.id)) { out.push({ address: k.id, depth }); if (depth < levels) go(k.id, depth + 1); } };
    go(split(id).address, 1);
    return out;
  }
  /** How many levels hang on it, and how many things so many levels are. */
  branch(level: string, id: string): number[] {
    const all = this.branchOf(level, id, 3);
    return [1, 2, 3].map((n) => all.filter((x) => x.depth <= n).length).filter((n, i, l) => i === 0 ? n : n > l[i - 1]);
  }
  /** What a thing of a level hangs on, there. */
  above(level: string, id: string): string | undefined {
    const { source, address } = split(level);
    if (this.stands(level)) {
      const it = this.port.open(source, split(id).address);
      const of = it?.[0] === 'RECORD' ? textOf(it, 'OF') : undefined;
      const kind = this.about(source, address)?.each;
      for (const r of of && kind ? this.hangsOn(source, kind).filter((x) => x.kind === of) : []) { const up = textOf(it!, r.field); if (up) return this.idOf(level, up); }
      return undefined;
    }
    const t = this.tree(level);
    if (!t || (t[0] !== 'GROUP' && !this.mine(source, '').few)) return undefined;
    const { up } = this.belongs(source, t, t[3].filter((r) => r[0] === 'RECORD').map((r) => String(r[1])), this.arrangeOf(source, address));
    const a = up.get(split(id).address);
    return a && this.idOf(level, a);
  }
  /** The level where all things of its kind are. */
  groupOf(id: string): string | undefined {
    const t = this.tree(id);
    const of = t?.[0] === 'RECORD' ? textOf(t, 'OF') : undefined;
    return of && this.idOf(id, of);
  }
  /** So many can be read at once on this screen. */
  get readable(): number {
    return roomOf(this.field);
  }
  /** Open it so many levels deep; 0 closes it, with all that is open in it. */
  openTo(level: string, id: string, levels: number, room = false): void {
    const { source, address } = split(level);
    const all = this.branchOf(level, id, 9);
    this.keep(source, address, (m) => {
      const b = (m.beside ??= {});
      b[split(id).address] = levels > 0;
      for (const x of all) b[x.address] = x.depth < levels;
    });
    this.cache.delete(level);
    if (!levels) return;
    if (room) this.makeRoom(level);
    this.refuse(level, [split(id).address, ...all.filter((x) => x.depth < levels).map((x) => x.address)], room ? undefined : () => this.openTo(level, id, levels, true));
  }
  /** Whether somebody may take it and put it elsewhere. Fields and empty circles stay where they are. */
  movable(level: string, id: string): boolean {
    const { field, make, word, from } = split(id);
    return this.modeOf(level) === 'data' && !field && !make && word === undefined && !from && !id.includes('/!');
  }
  /** By level: what I put somewhere for all, until the space says so too. */
  private putting = new Map<string, Map<string, { pin: string; had?: string; until: number }>>();
  /** What hangs on an item, and on that: it goes where the item goes. */
  hangs(level: string, id: string): Set<string> {
    const lines = this.lines(level);
    const out = new Set<string>();
    const add = (a: string): void => { for (const [p, k] of lines) if (p === a && k !== id && !out.has(k)) out.add(k), add(k); };
    add(id);
    return out;
  }
  /** Somebody put an item somewhere: for all, where the level can say so, or for me. It takes what hangs on it along, and nobody else moves. */
  move(level: string, id: string, to: Spot): void {
    const { source, address } = split(level);
    if (level === this.root) return this.land && this.putPlace(id, landAt(this.land.shore, to, this.window(), this.field));
    const home = level === EXAMPLES;
    const item = home ? id : split(id).address;
    const f = this.field;
    const links = this.links(level);
    const own = this.hangs(level, id);
    const spots = links.some((l) => l.child === id) ? letDown(links, id, own, to, f) : new Map([[id, to]]);
    const at = spots.get(id)!;
    const drawn = this.drawn.get(level);
    const over = drawn?.lines.find(([, b]) => b === id)?.[0];
    const by = over && links.find((l) => l.child === over);
    const stood = this.stood.get(level);
    const wide = (l: Link) => { const i = drawn?.items.find((x) => x.id === l.child); return i && stood ? widthOf(i, stood.step, f) : l.d; };
    const pin = pinOf(at, f, by ? { id: split(by.child).address, x: by.x, y: by.y, w: wide(by) } : undefined);
    // It comes back from the space as my own word: that is no news to me.
    const whole = pinOf(at, f) as { x: number; y: number };
    const place = this.shares(level) ? this.actionsOf(level).find((a) => a.name === 'place') : undefined;
    const beside = 'by' in pin && (!place || place.params.some((p) => p.name === 'beside'));
    const full = 'by' in pin ? { ...pin, by: this.idOf(level, pin.by) } : pin;
    stood?.pins.set(id, JSON.stringify(beside ? full : whole));
    // Exactly as it is kept, or it would be a little elsewhere the next time.
    spots.set(id, spotOf(beside ? pin : whole, f, by ? { x: by.x, y: by.y, w: wide(by) } : undefined) ?? at);
    for (const [i, p] of spots) { const small = stood?.at.get(i)?.[2]; stood?.at.set(i, [p[0] / f.w, p[1] / f.h, ...(small ? [small] : [])] as Spot); }
    if (place) {
      const had = this.pinsAt(source, address, this.tree(level) ?? HEAD).pins.get(id);
      this.putting.set(level, (this.putting.get(level) ?? new Map()).set(id, { pin: JSON.stringify(beside ? full : whole), ...(had ? { had: JSON.stringify(had) } : {}), until: Date.now() + ANSWER }));
    }
    if (place) this.port.send(source, address, 'place', beside && 'by' in pin ? { node: item, beside: pin.by, angle: pin.angle, far: pin.far } : { node: item, ...whole });
    else this.keep(home ? '' : source, home ? level : address, (m) => {
      // Of a level of places every one that was not put somewhere yet stays where it is from now on.
      if (level === EXAMPLES) for (const l of links) (m.pins ??= {})[l.child] ??= pinOf([l.x, l.y], f);
      (m.pins ??= {})[item] = pin;
    });
    if (stood) this.keepAs(source, address, { ...stood, at: new Map([...stood.at].filter(([i]) => spots.has(i) || this.mine(source, address).stood?.[stood.key]?.at[i])) });
    this.cache.delete(level);
    this.trees.delete(level);
  }
  /** It goes back to the place it would have, and nothing else moves. */
  letGo(level: string, id: string): void {
    const { source, address } = split(level);
    const item = split(id).address;
    this.putting.get(level)?.delete(id);
    this.stood.get(level)?.at.delete(id);
    this.keep(source, address, (m) => { for (const k of Object.values(m.stood ?? {})) delete k.at[id]; });
    if (this.mine(source, address).pins?.[item]) this.keep(source, address, (m) => { delete m.pins![item]; });
    else if (this.shares(level)) this.port.send(source, address, 'place', { node: item });
    this.cache.delete(level);
    this.trees.delete(level);
    this.told();
  }
  /** Change how a level is arranged: for all, or for me. */
  setArrange(id: string, set: { MODE?: string; DEPTH?: number; BY?: string; ROOM?: number }): void {
    const { source, address } = split(id);
    const was = this.arrangeOf(source, address).mode;
    const now = this.stood.get(id);
    const before = now && { ...now, at: new Map(now.at) };
    this.arrangeSo(id, set);
    this.tidy(id);
    if (before) this.before.set(id, before);
    if (set.MODE && was !== set.MODE) this.modeBefore.set(id, was ?? 'grow');
  }
  /** The mode that Undo goes back to. */
  private modeBefore = new Map<string, string>();
  private arrangeSo(id: string, set: { MODE?: string; DEPTH?: number; BY?: string; ROOM?: number }): void {
    const { source, address } = split(id);
    if (this.shares(id)) this.port.send(source, address, 'arrange', set);
    else this.keep(source, address, (m) => { m.arrange = over(m.arrange ?? {}, { mode: MODES.find((x) => x === set.MODE), depth: set.DEPTH, size: set.BY, room: set.ROOM }); });
  }
  /** All of it as it would stand from the start: what everybody finds who comes in now. */
  private anew(id: string, all: boolean): Placed {
    const now = this.links(id);
    const { source, address } = split(id);
    const d = this.drawn.get(id)!;
    if (d.ways) return { links: all && d.pins.size ? forest(d.items, this.field).links : now, folded: [], step: 0 };
    return arrange(d.items, { mode: this.arrangeOf(source, address).mode, pins: all ? new Map() : d.pins, field: this.field, floor: SMALLEST });
  }
  /**
   * What "Tidy up" would do, before it is done: who would move, and where to. The places are given in the order the things
   * were made, so one more moves nobody, and only holes and late ones are put right.
   */
  plan(id: string, all = false): { moves: { child: string; from?: Link; to: Link }[]; of: number; pinned: number } {
    const best = this.anew(id, all);
    const d = this.drawn.get(id)!;
    return { moves: tidied(this.links(id), best, (i) => !all && d.pins.has(i)), of: d.items.length, pinned: d.pins.size };
  }
  /** Better places. Nothing does this by itself, and it can be taken back. `all`: also for what I put somewhere, for me alone. */
  tidy(id: string, all = false): void {
    this.modeBefore.delete(id);
    const now = this.stood.get(id);
    if (now) this.before.set(id, { ...now, at: new Map(now.at) });
    const { source, address } = split(id);
    this.keep(source, address, (m) => { delete m.stood; if (all) delete m.pins; });
    this.stood.delete(id);
    this.version++;
    this.cache.clear();
    this.trees.clear();
    this.told();
  }
  untidy(id: string): void {
    const was = this.before.get(id);
    if (!was) return;
    const mode = this.modeBefore.get(id);
    this.modeBefore.delete(id);
    if (mode) this.arrangeSo(id, { MODE: mode });
    was.key = this.sizeKey(this.arrangeOf(split(id).source, split(id).address).mode);
    this.stood.set(id, was);
    this.keepAs(split(id).source, split(id).address, was);
    this.before.delete(id);
    this.cache.delete(id);
    this.told();
  }
  /** What somebody thinks about: set by who shows it. */
  planned: () => { child: string; from?: Link; to: Link }[] = () => [];
  ghosts = (id: string): { child: string; from?: Link; to: Link }[] => (id === this.path[this.path.length - 1] ? this.planned() : []);
  /** Whether what is in it can be seen from outside, as small shapes. A card says what it is, and a place is only its name. */
  inside(id: string): boolean {
    const { field, make, word, from, source } = split(id);
    return !this.narrow && id !== EXAMPLES && !field && !make && word === undefined && !from && !this.asleep(source) && this.modeOf(id) === 'data' && this.tree(id)?.[0] === 'GROUP';
  }
  /** What a space that somebody has been in says about a person: a name and a picture. */
  /** Yes or no to a suggestion. */
  judge(id: string, keep: boolean): void {
    if (this.judges?.(id, keep)) return;
    const { source, address } = split(id);
    void this.port.answerTo(source, this.port.send(source, address, keep ? 'keep' : 'skip', {})).then((how) => { if (how && how.state !== 'done') this.trouble?.(`${keep ? 'Keep' : 'Skip'}: ${how.text}`); else if (keep) this.onKept?.(id); });
  }
  /** Where a suggestion goes when it is kept, in words, and who changes that; and who keeps it there. False: it is only kept. Said by the page. */
  goes?: (id: string) => string;
  goesElse?: (id: string) => void;
  judges?: (id: string, keep: boolean) => boolean;
  trouble?: (why: string) => void;
  /** Something found in a call was kept: it stands on the place too, and can be taken back into the call. */
  onKept?: (id: string) => void;
  /** One thing after the other that is asked of a place: why it could not be done, or nothing. */
  does = async (source: string, address: string, action: string, values: Record<string, unknown> = {}): Promise<string> => {
    const how = await this.port.answerTo(source, this.port.send(source, address, action, values));
    return how?.state === 'done' ? '' : (how?.text ?? 'No answer');
  };
  /** Not on the place: it is in its call alone. */
  onlyInCall(id: string): void {
    const { source, address } = split(id);
    void this.port.answerTo(source, this.port.send(source, address, 'only', {})).then((how) => { if (how && how.state !== 'done') this.trouble?.(`Only in the call: ${how.text}`); });
  }
  /** Whether it was taken back into its call. */
  inCallOnly(id: string): boolean {
    const { source, address } = split(id);
    const home = this.tree(`${source}|`);
    if (!home || part(this.port.open(source, address) ?? HEAD, 'SUGGESTED') || !home[3].some((g) => g[0] === 'GROUP' && hangsOf(g).has(address))) return false;
    return !this.pinsAt(source, '', home).pins.has(id);
  }
  /** Onto the place, where nothing stands: by hand, and so for all. */
  toPlace(id: string): void {
    const { source, address } = split(id);
    const level = `${source}|`;
    const f = this.field;
    const there = this.links(level);
    const cards = there.filter((l) => (l.r ?? 1) < 1);
    const [w, h] = cards.length ? [Math.max(...cards.map((l) => l.d)) * 1.05, Math.max(...cards.map((l) => l.d * l.r!)) * 1.1] : [0.21, 0.11];
    const open = (x: number, y: number) => there.every((l) => Math.abs(l.x - x) >= (l.d + w) / 2 || Math.abs(l.y - y) >= (l.d * (l.r ?? 1) + h) / 2);
    const spots = Array.from({ length: 25 * 25 }, (_, i): Spot => [((i % 25) / 24 - 0.5) * Math.max(0, f.w - w), (Math.floor(i / 25) / 24 - 0.5) * Math.max(0, f.h - h)]).sort((a, b) => Math.hypot(...(a as [number, number])) - Math.hypot(...(b as [number, number])));
    this.move(level, `${source}|${coded(address)}`, spots.find(([x, y]) => open(x, y)) ?? spots[0]);
    this.told();
  }
  known(did: string): { name?: string; picture?: string } | undefined {
    for (const source of [...this.entered, ...this.setting.sources]) {
      const t = this.port.open(source, did);
      if (t?.[0] === 'RECORD' && textOf(t, 'NAME')) return { name: textOf(t, 'NAME'), picture: textOf(t, 'PICTURE') };
    }
    return undefined;
  }
  /** Whether where things stand here is only for me: by choice, or because the place has no way to keep it. */
  arrangement(id: string): { mode: string; depth?: number; most?: number; size: string; follows: boolean; /** Some of its things belong to others. */ ties: boolean; only: boolean; can: boolean; undo: boolean; folded: number; pins: number; things: number; /** All of it can be a map. */ map: boolean } | undefined {
    const at = this.at(id);
    if (!at?.tree || this.modeOf(id) !== 'data' || at.tree[0] === 'RECORD') return undefined;
    const { source, address } = at;
    const said = this.arrangeOf(source, address);
    const can = this.actionsOf(id).some((a) => a.name === 'place');
    this.links(id);
    const d = this.drawn.get(id);
    const map = this.hangsTogether(source, address, at.tree);
    return { map, mode: said.mode === 'tree' || said.mode === 'free' || (map && said.mode === 'map') ? said.mode : 'grow', depth: said.depth ?? said.follow?.[0]?.depth, most: said.room, size: said.size ?? '', follows: Boolean(said.follow?.length), ties: Boolean(d && (d.map || [...d.kids.values()].length)), only: !this.shares(id), can, undo: this.before.has(id), folded: d?.folded ?? 0, pins: d?.pins.size ?? 0, things: d?.map ? d.map.things.length : (d?.items.length ?? 0) };
  }
  setOnly(id: string, only: boolean): void {
    const { source, address } = split(id);
    this.keep(source, address, (m) => { m.only = only; if (!only) delete m.pins, delete m.arrange; });
    this.tidy(id);
  }

  /** The spaces, those that are shared first, then by name. */
  private sorted(): string[] {
    // The draft of what everybody can read is a place, and it is not one of the private places.
    const known = [...this.quiet].flatMap((source) => {
      const t = this.tree(`${source}|`);
      if (t && (part(t, 'DRAFT') || (t[0] !== 'NEIGHBOURHOOD' && textOf(t, 'NAME') === DRAFT_NAME))) return [];
      return [{ id: `${source}|`, alone: t?.[0] !== 'NEIGHBOURHOOD', name: (t && textOf(t, 'NAME')) ?? '' }];
    });
    return known.sort((a, b) => Number(a.alone) - Number(b.alone) || a.name.localeCompare(b.name)).map((s) => s.id);
  }
  private empties(id: string): string[] {
    const { source, address } = split(id);
    return this.actionsOf(id).filter((a) => a.kind === 'create').map((a) => `${source}|${coded(address)}/+${coded(a.name)}`);
  }

  hasContent(id: string): boolean {
    return split(id).word !== undefined || this.modeOf(id) === 'list' || (id !== this.root && !split(id).field && !split(id).make && (this.modeOf(id) === 'raw' || (this.modeOf(id) === 'view' && !this.hasLarge(id) && Boolean(this.viewOf(id)))));
  }
}
/** A point of the first level, as a spot of the land. */
const landAt = (s: Shore, at: Spot, v: ReturnType<Levels['window']>, f: Field): LandSpot => spotAt(s, at[0] * f.px + (v.w + v.left - v.right) / 2, at[1] * f.px + (v.h + v.top - v.bottom) / 2 + s.h - s.view);
/** Made once: a list asks for hundreds of days. */
const DAY = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short' });
const DAY_OF = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
/** So long a thing takes to where it stands from now on. */
const GLIDE = 320;
/** One step bigger is so much. */
const STEP = 0.08;
const later = (a: string | undefined, b: string): boolean => Boolean(a) && new Date(a!).getTime() > new Date(b).getTime();
/** The same place, as far as it can be kept: some keep whole numbers only. */
function samePin(a: string | undefined, b: string): boolean {
  if (a === undefined || a === b) return a === b;
  const [p, q] = [JSON.parse(a), JSON.parse(b)] as Record<string, number | string>[];
  return Object.keys(p).join() === Object.keys(q).join() && Object.entries(p).every(([k, v]) => v === q[k] || (typeof v === 'number' && Math.abs(v - Number(q[k])) < 0.005));
}
/** Nobody put it elsewhere since. */
const samePlace = (was: string | undefined, now: Pin | undefined): boolean => (was === undefined || now === undefined ? was === undefined && now === undefined : samePin(was, JSON.stringify(now)));
