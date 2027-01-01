/**
 * Calls at a place. One is offered where the `CAN` has an action that makes a call here (its shape has
 * the interface the call view is FOR: a call has the same form as any event, so its form alone says
 * nothing) and the space says how it can carry one: by signals between people, or by this executor when
 * it serves everybody in the call.
 *
 * The call, when it began and ended and who came to it are records, written through the CAN like any other.
 * Who is in it now is something else. Where the space carries signals the source tells who is at the call
 * (`HERE`), and somebody whose machine goes off is not there any more. Where it does not, the list of the
 * record is all there is.
 *
 * The media is not in a tree: `media` gives a session of the backend, `devices.ts` what is sent into it,
 * and `tiles.ts` draws who is there.
 */
import './call.css';
import { offered, type Offered } from '../engine/can';
import { chosen, Devices, type Send } from './devices';
import { type Around, CallWindow, type Size } from './callwin';
import type { Went } from '../engine/can';
import { answerTo, engine, near, open, page, part, send, textOf, type Tree, watch } from '../engine/engine';
import { Connection, noWay } from './ice';
import { coded } from '../workspace/levels';
import { whoIs } from '../kinds/names';
import { everybody, presentIn } from './present';
import type { Place } from '../panels/side';
import { Lobby, looksFirst } from './lobby';
import { beginsAt, talkAt } from '../kinds/talk';
import { type Ears, Transcript } from './transcript';
import { node } from '../engine/tree';
import { after, awaits, type Because, type Going, misses, returns, together, wayLine, wayWords } from './ways';

/** What somebody says of their own sound and picture. */
export interface Says { muted: boolean; camera: boolean; screen: boolean }
export interface MediaSession {
  /** `up`: there is a line to them now, as far as that is known. */
  others(): { id: string; who: string; stream: MediaStream; says?: Says; up: boolean }[];
  changed(look: () => void): void;
  send: Send;
  say(now: Says): void;
  /** Whether a relay in between may be used. */
  relay: boolean;
  /** Those who say that they send something, and nothing of it has come over the relay. */
  unheard(): string[];
  /** Why it ended by itself, or nothing. */
  over(): string;
  leave(): Promise<void>;
}
/** `own`: what is sent into it. The line is made ready meanwhile, and nobody is told or hears anything before it is there. */
export type Media = (source: string, room: string, carries: string[], own: Promise<MediaStream>) => Promise<MediaSession>;
/** After leaving: so long it is looked whether anybody is left, and so long it has to be nobody. */
const LOOK = 60_000;
const EMPTY = 6000;
const AROUND = 'around:';
/** Whether the node serves some agents, asked of the source with their keys behind it. */
const SERVED = 'serves:';
/** So many of the last lines stand under a call. All of them are at its record. */
const LINES = 6;
/** The call one was in when the page went away, kept in this tab. */
interface Was { source: string; way: string[]; id: string; me: string; at: number }
const WAS = 'call-was';
/** So long after that one press leads back into it. */
const BACK = 10 * 60_000;
/** So long the call one is going back into may take to be read. */
const COMES = 15_000;
/** So long it may take till the sound is on its way before that is said. */
const SOON = 900;
/** So long a new line stands under the row of the call. */
const MOMENT = 6000;
/** So long nobody has to be heard till it is a pause, and what waits is said. */
const PAUSE = 4000;
/** So long somebody may be without a line: the client tries again four times in it. */
const NO_WAY = 25_000;
/** So long the browser may ask for microphone and camera before one goes into a call that runs without them. */
const UNASKED = 8000;
/** So long a call the others say they are in may take to come to this node. */
const ARRIVES = 90_000;
/** So long the others may take to say that they are here, before a new call is begun. */
const ANSWERS = 3000;
/** So long who began a call alone goes over to one that was there already. */
const ALONE = 5 * 60_000;
/** A call nobody is heard in may still run, when its last sign is not older: where its record says when it is over, and where it does not. */
const MAY_RUN = { ends: 2 * 3600_000, open: 10 * 60_000 };
const ON_ITS_WAY = 'the others are in it, and it has not come to your node yet. Leave this page open: you go in as soon as it is here.';
/** So long nothing may come over the relay of the node before all go from person to person. */
const SILENT = 8000;

/** A call as a chat tells of it. `until`: when it ended, or the last word in it; nothing where neither is known. */
export interface Held { source: string; id: string; title: string; since: string; until: string; live: boolean; who: string[]; lines: number; /** What was found in it and nobody has decided about. */ waits: number }
/** So many of the last calls are looked at whether they run. */
const RUNS = 6;
/** So many of its last lines say who was in a call, where its list names only those who are in it. */
const SPOKE = 50;
/** The one I am in, for who shows what is said in it. */
export interface Live { source: string; id: string; place: string; on: boolean; /** What is heard now and is not a line yet. */ now: string }

interface Here { place: Place; action: Offered; carries: string[]; words: { started: string; ended: string; present: string }; live?: Tree }
type In = Here & { id: string; since: number; /** The calls that could be read here when I went in: it was seen then which of them ran. */ knew: Set<string>; /** The node has the record with me in it, or has said no. Till then there is no sound. */ made?: Promise<Went | undefined>; way: string[]; own: Devices; session?: MediaSession; note: string; how: Going['how']; /** The number of the choice that is about. */ turn: number; /** Nothing came through the node. */ silent?: boolean; /** Whether the node serves everybody who is in the call: what it said last. */ served?: boolean; /** Of whom the node was asked last, and before that. */ asks?: string[]; /** Why it goes directly. */ because?: Because; /** So long the node was waited for before the way was chosen. */ waited?: number; /** Who has said by signals that they are in it. */ heard: Set<string>; /** It was to go through the node, and that can not be: by my node, or by somebody else in it. */ wished?: 'mine' | 'theirs'; /** Since when somebody in the call is not on the line. */ missed?: number; /** By person: since when they are in the call and there is no line to them. */ waits: Map<string, number>; /** Nothing comes over the relay, and there is no other way. */ dead?: boolean; asked?: string; no?: string; /** Whether it was read when it was looked at last, and whether that went wrong. */ read?: string; said: Transcript; /** The newest line there is, and it while it is new. */ newest?: string; latest?: string; fades?: ReturnType<typeof setTimeout>; /** Another call was going on here, and this one is to be another. */ apart?: boolean; view: ReturnType<CallWindow['mount']>; stop: () => void };

/** The place a call is at: the end of the way that is said with it. */
const lastOf = (way?: string): string | undefined => { try { const all = JSON.parse(way ?? '') as unknown; return Array.isArray(all) ? String(all.at(-1) ?? '') : undefined; } catch { return undefined; } };

/** What there is to choose from, as We lists it: what the system takes comes first. */
function devices(state: Devices['state']) {
  const of = (kind: 'audio' | 'video', all: { id: string; label: string }[]) => ({ all: all.length ? [{ value: '', label: 'System default' }, ...all.map((d) => ({ value: d.id, label: d.label }))] : [], now: all.some((d) => d.id === chosen(kind)) ? chosen(kind) : '' });
  const [mics, cameras] = [of('audio', state.mics), of('video', state.cameras)];
  return { mics: mics.all, micId: mics.now, cameras: cameras.all, cameraId: cameras.now };
}

export class Calls {
  private lobby = new Lobby();
  /** One's own servers. Another list counts when the call from person to person joins again. */
  private ice = new Connection(() => (this.in?.how !== 'mesh' ? undefined : this.joining || !(this.in.session || this.in.note) ? 'wait' : this.again()));
  private win: CallWindow;
  readonly el: HTMLElement;
  /** Who is in it, for whoever shows them elsewhere. */
  get tiles() { return this.win.tiles; }
  /** Those there was a line to: when it is gone it is being made again. */
  private had = new Set<string>();
  /** How much room the call takes: a row at the edge, a window, or the whole stage. */
  size: Size = 'small';
  /** Too little room for the call beside what else is open, and the size it had, if it is its strip only because of that. */
  private tight = false;
  private folded?: Size;
  /** `all`: what is open takes all the width, as a sheet on a phone does: then the whole stage gives way too. */
  fold(tight: boolean, all = false): void {
    if (tight === this.tight) return;
    this.tight = tight;
    if (!this.in) return;
    if (!tight) return void (this.folded && this.size === 'small' && this.set(this.folded));
    const was = this.size;
    if (!(was === 'middle' || (all && was === 'large'))) return;
    this.set('small');
    this.folded = was;
  }
  /** What was said is read elsewhere now: it does not hang open under the strip. */
  hush(): void {
    this.el.toggleAttribute('data-more', false);
  }
  /** Somebody wants it so: that holds, also where there is little room. */
  grow(size: Calls['size']): void {
    // The whole stage is for this call. The other two are how somebody likes it.
    if (size !== 'large') localStorage.setItem('call-size', size);
    this.set(size);
    if (size !== 'small') this.go.grown?.();
  }
  private set(size: Calls['size']): void {
    this.folded = undefined;
    this.size = size;
    this.win.sized(size);
    this.fill();
    this.changed();
  }
  private in?: In;
  /** Esc: what is set once closes, when it is open. */
  escape = (): boolean => this.win.shut();
  /** The one I am in, and the way to where it is, for those who look from elsewhere. */
  get where(): { source: string; id: string; path: string[]; note?: string; how?: string; comes?: boolean; turn?: number } | undefined {
    return this.in && { source: this.in.place.source, id: this.in.id, path: this.in.way, note: this.in.said.note, how: this.in.how, comes: !this.in.session, turn: this.in.turn };
  }
  /** Whether somebody is in a call now. */
  get on(): boolean {
    return Boolean(this.in);
  }
  private starting = false;
  /** How often somebody has left. What was on its way to a call since before the last time comes to nothing. */
  private left = 0;
  /** A call on its way: not in it yet, and with microphone and camera already. */
  private coming?: { own: Devices; done: Promise<void> };
  /** A start nobody knows the end of, by its place: tried again it is the same call, and not a second one. */
  private unsure = new Map<string, string>();
  why = '';
  private was = ((): Was | undefined => { try { return (JSON.parse(sessionStorage.getItem(WAS) ?? 'null') as Was | null) ?? undefined; } catch { return undefined; } })();
  private remember(was?: Was): void {
    this.was = was;
    if (was) sessionStorage.setItem(WAS, JSON.stringify(was));
    else sessionStorage.removeItem(WAS);
  }

  /** `refused`: a call that was not to be, with the reason. */
  constructor(private media: Media, private ears: Ears, private changed: () => void, private refused: (why: string) => void, private go: { setup(): void; /** What is said, where one reads it. */ read(): void; /** The transcript was switched on, by me or by somebody else. */ writes(why: string): void; /** Somebody made the call big. */ grown?(): void; /** All that was new is kept. */ kept?(ids: string[]): void; /** One is going through what was found in a call, one after the other. */ round?(source: string, id: string): void; /** What is said is being read now, or no more, or it can not be. */ reads?(why: string): void; /** The place at the end of a way from a space, as far as it is known. */ place?(source: string, way: string[]): Place | undefined; /** Whether a space is one that is connected. */ has?(source: string): boolean; /** The way to where a relay is set up, when this person may do that. */ relay(): (() => void) | undefined; to(source: string, address: string): void }, around: Around) {
    this.win = new CallWindow(this.ice, around, { size: (to) => this.grow(to), again: () => void this.again() });
    this.el = this.win.el;
    navigator.mediaDevices?.addEventListener('devicechange', () => void this.in?.own.list().then(() => this.fill()));
    // Best effort: a page that is closed says so, but may not be heard. Where there are signals it is missed soon.
    addEventListener('pagehide', () => {
      if (!this.in) return;
      this.remember({ source: this.in.place.source, way: this.in.way, id: this.in.id, me: this.in.place.me!, at: Date.now() });
      this.be(this.in, 'take');
      this.say(this.in, 'take');
    });
  }

  private present = (source: string, call: Tree, words: Here['words']) => presentIn(call, words.present, words.started, (address) => open(source, address), Date.now(), Boolean(words.ended));

  /** The fields of the interface, by their anchors: what they are called in this shape is its own matter. */
  private words(action: Offered): { started?: string; ended?: string; present?: string } {
    const interfaces = engine.fits('call');
    const base = action.is.find((i) => interfaces.includes(i))!.replace(/Shape$/, '');
    const word = (w: string) => action.params.find((p) => p.anchor === `${base}.${w}`)?.name;
    return { started: word('started'), ended: word('ended'), present: word('present') };
  }
  private late = (started?: string): Tree => node('ORDER', null, node('OBJECT', null, node('ENTRY', null, node('NAME', started ?? 'createdAt'), node('VALUE', 'desc'))));
  private isCall = (a: Offered): boolean => a.kind === 'add' && a.is.some((i) => engine.fits('call').includes(i));

  /** The one I am in. */
  /** Others see my screen. */
  get shares(): boolean {
    return Boolean(this.in?.own.state.screen);
  }
  get live(): Live | undefined {
    const at = this.in;
    return at && { source: at.place.source, id: at.id, place: at.place.id, on: Boolean(at.said.shared?.on), now: at.said.heard };
  }
  /** The calls there were at a place, the last ones first, also for who may only read. */
  held(place: Place | undefined, many: number): Held[] {
    const tree = place?.tree;
    const action = tree && (offered(tree).find(this.isCall) ?? offered(tree, 'SHOWS').find(this.isCall));
    if (!action) return [];
    const { started = 'AT', ended = '', present = '' } = this.words(action);
    const { source } = place;
    const rows = open(source, action.into, page(0, many, ...(action.which ? [action.which] : []), this.late(started === 'AT' ? undefined : started)))?.[3] ?? [];
    return rows.filter((r) => r[0] === 'RECORD' && textOf(r, started)).map((r) => this.tells(source, r, { started, ended, present }));
  }
  /** All of them, from one question: nothing is asked of each, for a place can have hundreds. Whether one runs is looked at for the last ones. */
  known(place: Place | undefined, many = 300): { /** The kind they are of. */ of: string; list: Omit<Held, 'lines' | 'waits'>[]; waits: boolean } | undefined {
    const tree = place?.tree;
    const action = tree && (offered(tree).find(this.isCall) ?? offered(tree, 'SHOWS').find(this.isCall));
    if (!action) return undefined;
    const { started = 'AT', ended = '', present = '' } = this.words(action);
    const { source } = place;
    const g = open(source, action.into, page(0, many, ...(action.which ? [action.which] : []), this.late(started === 'AT' ? undefined : started)));
    const list = (g?.[3] ?? []).filter((r) => r[0] === 'RECORD' && textOf(r, started)).map((r, i) => {
      const id = String(r[1]);
      const over = textOf(r, ended) ?? '';
      const live = !over && (this.in?.id === id || (i < RUNS && this.present(source, open(source, id) ?? r, { started, ended, present }).who.length > 0));
      const listed = (r[3].find((x) => x[0] === 'GROUP' && textOf(x, 'NAME') === present)?.[3] ?? []).filter((x) => x[0] === 'REF').map((x) => String(x[1]));
      return { source, id, title: textOf(r, 'title') ?? textOf(r, 'name') ?? '', since: textOf(r, started) ?? '', until: live ? '' : over, live, who: [...new Set([...listed, textOf(r, 'BY') ?? ''])].filter(Boolean) };
    });
    return { of: action.of || action.into, list, waits: !g || Boolean(part(g, 'PENDING')) };
  }
  /** New things nobody has kept or skipped, and changes nobody has looked at. */
  private waits(source: string, id: string): number {
    const found = this.found(source, id);
    return found ? Number(textOf(found, 'OPEN') ?? 0) + Number(textOf(found, 'CHANGES') ?? 0) : 0;
  }
  private tells(source: string, r: Tree, words: Here['words']): Held {
    const id = String(r[1]);
    const call = open(source, id) ?? r;
    const line = talkAt(call, engine.fits('chat')).lines[0];
    const said = line && open(source, line.action.into, page(0, SPOKE));
    const last = (said?.[3] ?? []).filter((l) => l[0] === 'RECORD');
    const over = textOf(call, words.ended) ?? '';
    // Where who is there now can not be asked, a call that has an end is open till it is written, and any other one is over.
    const live = !over && (this.in?.id === id || this.present(source, call, words).who.length > 0);
    const listed = (r[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === words.present)?.[3] ?? []).filter((x) => x[0] === 'REF').map((x) => String(x[1]));
    const who = [...new Set([...listed, textOf(r, 'BY') ?? '', ...last.map((l) => textOf(l, 'BY') ?? '').reverse()])].filter(Boolean);
    return { source, id, title: textOf(r, 'title') ?? textOf(r, 'name') ?? '', since: textOf(r, words.started) ?? '', until: live ? '' : over || (last[0] && textOf(last[0], 'AT')) || '', live, who, lines: Number((said && part(said, 'COUNT')?.[1]) ?? 0), waits: this.waits(source, id) };
  }
  /** One of them by its address, as far as it is known: for its own level. */
  heldAt(source: string, id: string, places: (Place | undefined)[]): Held | undefined {
    const r = open(source, id);
    const action = places.flatMap((p) => (p?.tree ? [...offered(p.tree), ...offered(p.tree, 'SHOWS')] : [])).find(this.isCall);
    if (!r || r[0] !== 'RECORD' || part(r, 'PENDING') || !action) return undefined;
    const { started = 'AT', ended = '', present = '' } = this.words(action);
    return this.tells(source, r, { started, ended, present });
  }

  /** What a place offers, or nothing. `why` says what is missing. */
  at(place: Place | undefined): Here | undefined {
    const can = place?.tree && part(place.tree, 'CAN');
    const no = (why: string) => void (this.why = why);
    if (!place?.tree || !can) return no('nothing can be done here');
    const action = offered(place.tree).find(this.isCall);
    if (!action) return no('nothing that can be added here says it is a call');
    const carries = can[3].filter((c) => c[0] === 'CARRIES').map((c) => String(c[1]));
    if (!carries.length) return no('this space can carry neither signals nor media');
    const { started, ended, present } = this.words(action);
    const signals = carries.includes('signals');
    if (!present || (!ended && !signals)) return no('its call has no end or no list of who is in it');
    // Without a start of its own it began when it was written. Without an end it is over when nobody is there.
    const words = { started: started ?? 'AT', ended: ended ?? '', present };
    const all = (this.unended({ place, action, words })?.[3] ?? []).filter((r) => r[0] === 'RECORD' && textOf(r, words.started) && !textOf(r, words.ended));
    const seen = all.map((r) => {
      // With what is said of the record itself: who is there now.
      const call = open(place.source, String(r[1])) ?? r;
      return { call, ...this.present(place.source, call, words) };
    });
    this.why = `by ${carries.join(' or ')}`;
    return { place, action, carries, words, live: seen.find((s) => s.who.length)?.call };
  }

  /** The calls others say they are in at this place, those with the most people first. */
  private said(place: Place): [id: string, who: string[]][] {
    const all = new Map<string, string[]>();
    for (const w of open(place.source, AROUND)?.[3] ?? []) {
      const call = part(w, 'CALL');
      if (!call || w[1] === place.me || lastOf(textOf(call, 'AT')) !== place.address) continue;
      const who = all.get(String(call[1])) ?? [];
      if (!who.includes(String(w[1]))) all.set(String(call[1]), [...who, String(w[1])]);
    }
    return [...all].sort((a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1));
  }
  /** Who is in one that can not be read here yet: what is said is faster than what a space holds. */
  private far(place: Place | undefined): string[] | undefined {
    return place && this.said(place).find(([id]) => { const r = open(place.source, id); return !r || r[0] !== 'RECORD' || part(r, 'PENDING'); })?.[1];
  }
  /** Who came to a call, by its record. */
  private listed = (call: Tree, words: Here['words']): string[] => (call[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === words.present)?.[3] ?? []).filter((x) => x[0] === 'REF').map((x) => String(x[1]));
  /** Who is on the list of a call and may be in it, though nothing is heard of them. Whoever is heard elsewhere is not, and once somebody was heard to leave the list says nothing. */
  private silent(place: Place, call: Tree, words: Here['words']): string[] {
    const { source, me } = place;
    if (part(open(source, String(part(call, 'HERE')?.[1] ?? '')) ?? node(''), 'BEEN')) return [];
    const heard = (open(source, AROUND)?.[3] ?? []).filter((w) => w[0] === 'WHO').map((w) => String(w[1]));
    return this.listed(call, words).filter((d) => d !== me && !heard.includes(d));
  }
  /**
   * A call that has people on its list, no end, and a sign of life of the last minutes, while nobody in it is heard: signals can be late or not come
   * at all, and the record is what everybody has. The one with the most people, and then the first.
   */
  private unheard(here: Here, besides?: Set<string>): { call: Tree; who: string[] } | undefined {
    const { place: { source }, place, words } = here;
    const all = (this.unended(here)?.[3] ?? []).filter((r) => r[0] === 'RECORD' && !besides?.has(String(r[1])) && textOf(r, words.started) && !textOf(r, words.ended));
    const since = Date.now() - (words.ended ? MAY_RUN.ends : MAY_RUN.open);
    return all.flatMap((r) => {
      const call = open(source, String(r[1])) ?? r;
      const line = this.talk(source, String(r[1]));
      const last = line && open(source, line.action.into, page(0, LINES))?.[3].find((l) => l[0] === 'RECORD');
      const who = this.silent(place, call, words);
      return who.length && Math.max(Date.parse(textOf(call, words.started)!), Date.parse((last && textOf(last, 'AT')) || '') || 0) > since ? [{ call, who }] : [];
    }).sort((a, b) => b.who.length - a.who.length || (this.before(a.call, b.call, words) ? -1 : 1))[0];
  }
  /** Those nobody has ended, the last to start first. */
  private unended({ place, action, words }: Pick<Here, 'place' | 'action' | 'words'>): Tree | null {
    const which = action.which ?? node('WHERE', null, node('OBJECT', null, node('ENTRY', null, node('NAME', words.ended), node('OBJECT', null, node('ENTRY', null, node('NAME', 'exists'), node('VALUE', false))))));
    return open(place.source, action.into, page(0, 20, which, this.late(words.started === 'AT' ? undefined : words.started)));
  }
  /** Which of two calls began first: the same for everybody. */
  private before = (a: Tree, b: Tree, words: Here['words']): boolean => { const [x, y] = [a, b].map((c) => Date.parse(textOf(c, words.started) ?? '') || Infinity); return x === y ? String(a[1]) < String(b[1]) : x < y; };
  /** What a press leads to: the call that runs, or one that may, though nobody in it is heard. */
  private now(place: Place | undefined): Here | undefined {
    const here = this.at(place);
    const silent = here && !here.live ? this.unheard(here) : undefined;
    if (!silent) return here;
    const who = whoIs(silent.who[0], (d) => open(here!.place.source, d), here!.place.me);
    this.refused(`This is the call of ${who}${silent.who.length > 1 ? ` and ${silent.who.length - 1} more` : ''}, though nobody in it is heard yet. If it is over: “Leave and start a new call”, in its menu.`);
    return { ...here!, live: silent.call };
  }

  /** Why there is no call at a shared place, for the person: what is missing, and what to do. Nothing where none is to be expected. */
  private lacks(place: Place | undefined): string {
    const shows = place?.tree && part(place.tree, 'SHOWS');
    if (!shows) return '';
    if (!offered(place.tree!, 'SHOWS').some(this.isCall)) {
      if (!part(shows, 'PENDING')) return '';
      // The place may know better what it waits for.
      const waits = textOf(place.tree!, 'WAITS');
      return waits ? `${waits} Then press again.` : 'this place has not come to your node yet. Leave this page open, and press again in a minute.';
    }
    if (!offered(place.tree!).some((a) => a.kind === 'add')) return 'this sign-in may only look. To go into a call, log out and press “Continue with Coasys ID”.';
    return textOf(open(place.source, AROUND) ?? node(''), 'MISSING') ? 'your node has no connection to the others in this place. It tries again by itself: if this stays for some minutes, load the page again.' : '';
  }

  /** For the bar: nothing, a call to start, or one to join. */
  button(place: Place | undefined): { label: string; live: boolean; /** It can not be: why, and what to do. */ no?: string; /** It is mine, and says so itself wherever I am. */ mine?: boolean; /** A press leads back into the call I was in. */ back?: boolean } | null {
    if (this.in) return { label: 'In a call', live: true, mine: true };
    if (this.starting) return { label: this.arrives ? 'On its way…' : 'Calling…', live: true };
    // At the first level, and in the space of that call.
    if (this.was && this.recent() && (!place || place.source === this.was.source) && this.go.has?.(this.was.source)) return { label: 'Join again', live: true, mine: true, back: true };
    const here = this.at(place);
    const far = here?.live ? undefined : this.far(place);
    if (far) return { label: `Join · ${far.length}`, live: true };
    if (this.kindsFirst(place)) return { label: 'Call', live: false };
    if (!here) { const no = this.lacks(place); return no ? { label: 'Call', live: false, no: `Call: ${no}` } : null; }
    return here.live ? { label: `Join · ${this.present(here.place.source, here.live, here.words).who.length}`, live: true } : { label: 'Call', live: false };
  }

  /** The call I was in when the page was loaded again, while it is not long ago. */
  private recent(): boolean {
    if (this.was && Date.now() - this.was.at > BACK) this.remember();
    return Boolean(this.was);
  }
  /** Where it is, for who goes there with it. */
  get lost(): { source: string; way: string[] } | undefined {
    return this.recent() ? this.was : undefined;
  }
  /** That call, once it has been read here: with what is needed to go into it. */
  private lookUp(): (Here & { way: string[] }) | undefined {
    const was = this.was!;
    const here = this.at(this.go.place?.(was.source, was.way));
    if (!here || here.place.me !== was.me) return undefined;
    const call = open(here.place.source, was.id);
    if (!call || call[0] !== 'RECORD' || part(call, 'PENDING')) return undefined;
    if (here.words.ended && textOf(call, here.words.ended)) return void this.remember();
    return { ...here, live: call, way: was.way };
  }
  /** Back into it, at once: one was in it, and has nothing to look at first. */
  async back(): Promise<void> {
    if (this.in || this.starting || !this.recent()) return;
    this.starting = true;
    this.changed();
    const left = this.left;
    let found: ReturnType<Calls['lookUp']>;
    for (const since = Date.now(); this.was && this.left === left && !(found = this.lookUp()) && Date.now() - since < COMES; ) await new Promise((r) => setTimeout(r, 150));
    if (this.left === left) {
      this.remember();
      if (found) await this.begin(found, found.way, false).finally(() => (this.starting = false));
      else this.refused('Call: that one is over, or can not be found any more');
    }
    this.starting = false;
    this.changed();
  }

  /** Where no kind is a call yet its kinds are put in first: the action that does it, which only the browser asks for. */
  private kindsFirst(place: Place | undefined): string | undefined {
    const can = place?.tree && part(place.tree, 'CAN');
    if (!can || offered(place.tree!).some(this.isCall) || !can[3].some((c) => c[0] === 'CARRIES')) return undefined;
    return beginsAt(place.tree, engine.fits('call'))?.name;
  }
  /** Puts them in, and gives the place as it is with them: or nothing, and why is said. */
  private async kinds(place: Place, action: string): Promise<Place | undefined> {
    const { source, address } = place;
    const how = await answerTo(source, send(source, '', action, {}));
    for (const since = Date.now(); how?.state === 'done' && Date.now() - since < COMES; await new Promise((r) => setTimeout(r, 150))) {
      const tree = open(source, address);
      if (tree && offered(tree).some(this.isCall)) return { ...place, tree };
    }
    this.refused(how?.state === 'done' ? 'Call: this place is not ready for calls yet. Press once more in a moment.' : `Call: ${how?.text ?? 'the connection is gone'}`);
    return undefined;
  }

  /** `way`: the addresses from the space to the place. */
  async press(place: Place | undefined, way: string[] = place?.address ? [place.address] : []): Promise<void> {
    if (this.in || this.starting) return;
    const no = this.button(place)?.no;
    if (no) return this.refused(no);
    if (!this.kindsFirst(place) && !this.at(place)?.place.me && !this.far(place)) return;
    this.starting = true;
    this.changed();
    const left = this.left;
    await (async () => {
      place = await this.heard(place!, left);
      if (!place) return;
      const first = this.kindsFirst(place);
      // The camera takes its time too: it is opened while the kinds are put in, when nobody looks at it first.
      const early = first && !looksFirst() ? this.devices() : undefined;
      const started = early?.start();
      const ready = first ? await this.kinds(place!, first) : place;
      const here = this.left === left ? this.now(ready) : undefined;
      if (here?.place.me) await this.begin(here, way, looksFirst(), false, early && { own: early, started: started! });
      else early?.stop();
    })().finally(() => (this.starting = false));
    this.changed();
  }

  /** The call they say they are in is not here yet, and it is waited for. */
  private arrives = false;
  /**
   * The place, once it is known whether there is a call: a second one beside it would leave everybody alone. Those who are here are given
   * the time to say so, and a call they are in the time to come to this node. Nothing: it did not come, and that was said.
   */
  private async heard(place: Place, left: number): Promise<Place | undefined> {
    const { source, address } = place;
    const now = (): Place => ({ ...place, tree: open(source, address) ?? place.tree });
    const until = async (done: () => unknown, ms: number) => { for (const since = Date.now(); this.left === left && !done() && Date.now() - since < ms; ) await new Promise((r) => setTimeout(r, 150)); };
    await until(() => { const all = open(source, AROUND); const here = this.at(now()); return here?.live || ((!all || !part(all, 'PENDING')) && !(here && part(this.unended(here) ?? node(''), 'PENDING'))); }, ANSWERS);
    if (this.at(now())?.live || !this.far(place)) return this.left === left ? now() : undefined;
    this.arrives = true;
    this.changed();
    this.refused(`Call: ${ON_ITS_WAY}`);
    await until(() => this.at(now())?.live || !this.said(place).length, ARRIVES);
    this.arrives = false;
    if (this.left !== left) return undefined;
    if (this.at(now())?.live) return now();
    this.refused(this.said(place).length ? 'Call: it did not come to your node, so you can not go in. Look at “How it is shared” in the bar, and press Join again when it is in step.' : 'Call: the others have left it.');
    return undefined;
  }

  private devices = (): Devices => new Devices(navigator.mediaDevices, () => (this.lobby.look(), this.told()));
  private begin(here: Here, way: string[], look = looksFirst(), apart = false, early?: { own: Devices; started: Promise<void> }): Promise<void> {
    const own = early?.own ?? this.devices();
    const done = this.enter(own, this.left, here, way, look, apart, early?.started);
    this.coming = { own, done };
    return done;
  }
  private async enter(own: Devices, left: number, here: Here, way: string[], look: boolean, apart: boolean, started = own.start()): Promise<void> {
    if (look) {
      const yes = this.lobby.ask(own, here.live ? `Join the call in ${here.place.name}` : `Start a call in ${here.place.name}`, here.live ? 'Join' : 'Start the call');
      // Not after the devices: the browser may ask for them for as long as nobody answers.
      if (!(await yes)) return own.stop();
      // Meanwhile somebody may have begun one.
      if (!here.live && !apart) {
        const place = await this.heard(here.place, left);
        if (!place) return own.stop();
        here = this.now(place) ?? here;
      }
    }
    if (this.left !== left) return own.stop();
    const { source, address, me, name } = here.place;
    const { started: when, present } = here.words;
    const key = `${source}|${here.action.into}`;
    const at = this.unsure.get(key) ?? new Date().toISOString();
    // It is seen at once, and nobody is called before microphone and camera are there: the browser may still ask for them, and who
    // goes meanwhile never was in it.
    // Into one that runs one goes without them after a while: they come in when the browser gives them.
    const until = (here.live ? Promise.race([started, new Promise((r) => setTimeout(r, UNASKED))]) : started).then(() => this.in === now);
    const answer = here.live
      ? this.say({ ...here, id: String(here.live[1]) }, 'put', until)
      : send(source, address, here.action.name, { ...(when === 'AT' ? {} : { [when]: at }), [present]: [me] }, until);
    if (answer[0] === 'REFUSAL') return own.stop(), this.refused(`Call: ${(await answerTo(source, answer))?.text ?? 'it could not be begun'}`);
    const id = here.live ? String(here.live[1]) : String(answer[1]);
    const view = this.win.mount(source, {
      'call.leave': () => void this.leave(),
      'call.again': () => void this.again(),
      'call.find': () => void this.find(id, source, 'flip'),
      'call.keepAll': () => void this.find(id, source, 'all'),
      'call.write': () => (now.said.flip(!now.said.shared?.on, me!), this.changed()),
      'call.me': () => now.said.leaveOut(now.said.own !== 'out'),
      'call.tryModel': () => now.said.again(),
      'call.relay': () => { const to = this.go.relay(); if (to) this.grow('small'), to(); },
      'call.servers': () => (this.win.settings(true), requestAnimationFrame(() => this.ice.show())),
      'call.setup': () => (this.grow('small'), this.go.setup()),
      'call.round': () => this.go.round?.(source, id),
      'call.kind': (name: unknown) => void this.find(id, source, String(name)),
      'call.lines': () => this.go.to(source, id),
      'call.read': () => this.go.read(),
      'call.fresh': () => void this.fresh(),
      'call.via': () => this.flip(now),
      'call.mic': () => void own.mic(!['on', 'muting'].includes(own.state.mic)),
      'call.camera': () => void own.camera(own.state.camera !== 'on'),
      'call.screen': () => void own.screen(!own.state.screen),
      'call.useMic': (id: unknown) => typeof id === 'string' && id !== chosen('audio') && (chosen('audio', id), void own.choose('audio', id)),
      'call.useCamera': (id: unknown) => typeof id === 'string' && id !== chosen('video') && (chosen('video', id), void own.choose('video', id)),
    });
    const said = new Transcript(this.ears, (text) => this.line_(source, id, text), () => (this.fill(), this.changed()));
    const heard = near(source, () => (this.others(now), this.agree(now)));
    const looks = setInterval(() => (this.agree(now), void this.meet(now), (now.waits.size || now.read || !now.session?.others().length) && this.fill()), 2000);
    const hears = () => (heard(), clearInterval(looks));
    const now: In = { ...here, since: Date.now(), knew: new Set([id, ...(this.unended(here)?.[3] ?? []).map((r) => String(r[1]))]), waits: new Map(), heard: new Set(), ...this.begins(here, id), way, said, place: { ...here.place, name }, id, own, note: '', made: answerTo(source, answer), apart, view, stop: ((off) => () => (off(), hears()))(watch(source, () => this.fill())) };
    this.in = now;
    this.coming = undefined;
    this.toldOn = undefined;
    this.had.clear();
    const middle = localStorage.getItem('call-size') === 'middle';
    this.set(middle && !this.tight ? 'middle' : 'small');
    this.folded = middle && this.tight ? 'middle' : undefined;
    view.setLive(true);
    this.el.hidden = false;
    this.others(now);
    this.fill();
    this.changed();
    setTimeout(() => this.in === now && !now.session && this.fill(), SOON);
    // The line is made ready meanwhile. Media only for a call that is there and has me in it: the others are offered the record, not the
    // sound. So it goes in when the node has the record.
    const ready = (async () => {
      const how = await now.made;
      this.unsure.delete(key);
      if (how?.state === 'unknown' && !here.live) this.unsure.set(key, at);
      // Who left meanwhile takes it back there (`leave`).
      if (this.in !== now) throw new Error('left');
      if (how?.state !== 'done') {
        this.away(now);
        this.refused(`Call: ${how?.text ?? 'the connection is gone'}`);
        this.changed();
        throw new Error('refused');
      }
      now.made = undefined;
      this.remember({ source, way, id, me: me!, at: Date.now() });
      return own.outgoing();
    })();
    ready.catch(() => {});
    await this.decides(now);
    if (this.in !== now) return;
    await this.line(now, ready);
    if (this.in !== now) return;
    // After the session, which writes into the same status when it begins.
    this.be(now, 'put');
    this.told();
  }
  /** Its window goes, and microphone and camera go off. */
  private away(at: In): void {
    if (this.in === at) this.in = undefined;
    at.stop();
    at.said.end();
    clearTimeout(at.fades);
    at.view.dispose();
    this.win.tiles.clear();
    this.el.hidden = true;
    at.own.stop();
  }

  /**
   * All have to go one way. Who has not heard of the others thinks that the node serves all who are in the call: then one goes by
   * its relay and the other from person to person, and they never meet. So each says which way they go. The way from person to
   * person is there for everybody: one who goes it takes the others along, and so does one who is in the call and not on the relay.
   * A node may also say that it passes the call on and nobody gets to it from outside. Then nothing comes, and they go the other way too.
   */
  private agree(now: In): void {
    if (this.in !== now || !now.session || this.joining) return;
    this.serves(now);
    const there = this.ways(now.place, now.id);
    if (returns(now, now.because, now.served, this.inIt(now).length === 1 && !now.session.others().length)) return this.over(now, { how: 'relay', turn: 0 });
    const next = together(now, there.map((w) => w.going), this.can(now));
    if (next.how !== now.how) return this.over(now, next, now.how === 'relay' && now.turn > 0 && next.turn === now.turn ? 'theirs' : undefined, now.served === false ? 'elsewhere' : next.turn > now.turn ? 'chosen' : 'theirs');
    if (next.turn !== now.turn) (now.turn = next.turn), this.changed();
    if (now.how !== 'relay') return;
    const line = now.session.others().map((o) => o.who);
    const silent = now.session.unheard().length > 0;
    now.missed = silent || misses(there, line) ? (now.missed ?? Date.now()) : undefined;
    if (!(now.missed && Date.now() - now.missed > SILENT)) return void (now.dead = false);
    if (!now.carries.includes('signals')) return void (now.dead = true);
    now.silent = silent;
    this.over(now, { how: 'mesh', turn: now.turn }, now.turn > 0 ? (silent ? 'mine' : 'theirs') : undefined, silent ? 'silent' : 'apart');
  }
  /** Which way the others in a call go. */
  private ways(place: Place, id: string): { who: string; going: Going }[] {
    return (open(place.source, AROUND)?.[3] ?? []).flatMap((w) => {
      const call = part(w, 'CALL');
      return call?.[1] === id && w[1] !== place.me ? [{ who: String(w[1]), going: { how: textOf(call, 'HOW') === 'mesh' ? 'mesh' : 'relay', turn: Number(textOf(call, 'TURN') ?? 0), ...(textOf(call, 'HOW') === 'comes' ? { comes: true } : {}) } }] : [];
    });
  }
  /** Whether my node can carry it, as far as that is known. */
  private can = (at: { carries: string[]; silent?: boolean; served?: boolean }): boolean => !at.carries.includes('signals') || (at.carries.includes('relay') && !at.silent && at.served !== false);
  /** Everybody who is in the call, as far as anything says so. */
  private inIt(at: In): string[] {
    const { source, me } = at.place;
    const call = open(source, at.id);
    return everybody(me!, call ? this.present(source, call, at.words).who : [], call ? this.listed(call, at.words) : [], open(source, AROUND), at.id, at.heard);
  }
  /** Whether my node serves everybody who is in the call now. Till it has answered for those, what it said before holds. */
  private serves(at: In): boolean | undefined {
    if (!at.carries.includes('signals') || !at.carries.includes('relay')) return undefined;
    const answer = (who?: string) => who && part(open(at.place.source, SERVED + who) ?? node(''), 'SERVED')?.[1];
    const who = JSON.stringify(this.inIt(at));
    if (who !== at.asks?.at(-1)) at.asks = [...(at.asks ?? []).slice(-1), who];
    // Somebody came while it had not answered yet: what it says of those before is its word till it has answered anew.
    const said = answer(who) ?? (at.served === undefined ? answer(at.asks![0]) : undefined);
    if (said !== undefined && Boolean(said) !== at.served) (at.served = Boolean(said)), this.changed();
    return said === undefined ? undefined : Boolean(said);
  }
  /** Before the line is opened: which way it goes, by the node's first answer. Without one in time it goes from person to person. */
  private async decides(now: In): Promise<void> {
    const others = () => this.ways(now.place, now.id).map((w) => w.going);
    const since = Date.now();
    const asks = now.carries.includes('signals') && now.carries.includes('relay');
    while (asks && this.in === now && awaits(this.serves(now), others(), Date.now() - since)) await new Promise((r) => setTimeout(r, 50));
    if (this.in !== now) return;
    now.waited = Date.now() - since;
    const direct = together({ how: 'relay', turn: 0 }, others(), true).how === 'mesh';
    const late = asks && now.served === undefined;
    Object.assign(now, late ? together({ how: 'mesh', turn: 0 }, others(), false) : this.begins(now, now.id));
    now.because = now.how === 'relay' ? undefined : now.served === false ? 'elsewhere' : direct ? 'theirs' : late ? 'late' : undefined;
    this.chose(now);
  }
  /** Who joins goes the way the others go. */
  private begins(here: Here, id: string): Going {
    const can = this.can(here) && ['relay', 'shut'].some((c) => here.carries.includes(c));
    return together({ how: can ? 'relay' : 'mesh', turn: 0 }, this.ways(here.place, id).map((w) => w.going), can);
  }
  /** The facts of the choice, for who looks into the console. */
  private chose = (now: In): void => console.info(wayLine(now, this.inIt(now).length, now.waited ?? 0));
  /** The running call goes the other way, with the same sound and picture. */
  private over(now: In, to: Going, wished?: In['wished'], because?: Because): void {
    Object.assign(now, { how: to.how, turn: to.turn }, { missed: undefined, dead: false, wished, because: to.how === 'mesh' ? because : undefined });
    this.chose(now);
    this.changed();
    void this.again();
  }
  /** Through the node or not, for everybody in the call. */
  private flip(now: In): void {
    if (this.in !== now || this.joining || !now.session) return;
    if (wayWords(now.how, now.carries, undefined, undefined, now.served).viaFixed) return;
    const how = now.how === 'relay' ? 'mesh' : 'relay';
    now.wished = how === 'relay' && !this.can(now) ? 'mine' : undefined;
    if (now.wished) return this.fill();
    this.over(now, after(how, now, this.ways(now.place, now.id).map((w) => w.going)), undefined, 'chosen');
  }
  /** What the others in it say of the transcript. */
  private others(now?: In): void {
    if (!now || this.in !== now) return;
    for (const w of open(now.place.source, AROUND)?.[3] ?? []) {
      const call = part(w, 'CALL');
      if (call?.[1] === now.id) now.said.hear(textOf(call, 'NOTE'));
    }
  }
  /**
   * Two calls at one place, as when two press “Call” at the same moment or one did not know of the call yet: whoever is alone goes over to
   * the one that has two in it. Of two that are alone the one in the call that began later goes, and both decide the same. Where nothing is
   * heard of the others their records say the same.
   */
  private async meet(now: In): Promise<void> {
    if (this.in !== now || now.apart || this.starting || Date.now() - now.since > (now.live ? 30_000 : ALONE) || now.session?.others().length) return;
    const { source } = now.place;
    const way = JSON.stringify(now.way);
    const all = (open(source, AROUND)?.[3] ?? []).map((w) => part(w, 'CALL')).filter((c): c is Tree => Boolean(c));
    if (all.some((c) => c[1] === now.id)) return;
    const mine = open(source, now.id);
    // Not before it is known when mine began.
    if (!mine || part(mine, 'PENDING') || !textOf(mine, now.words.started)) return;
    const there = [...new Set(all.filter((c) => textOf(c, 'AT') === way).map((c) => String(c[1])))].map((id) => ({ call: open(source, id), two: all.filter((c) => c[1] === id).length > 1 }));
    // One I began, while another ran that had not come here yet. One I could read then is not asked about again: who was in it may only have gone since.
    const silent = there.length || now.live ? undefined : this.unheard(now, now.knew);
    if (silent) there.push({ call: silent.call, two: silent.who.length > 1 });
    const live = (there.find((t) => t.two) ?? there.find((t) => t.call && this.before(t.call, mine, now.words)))?.call;
    // On its way from the other node: this is asked again when it is there.
    if (!live || live[0] !== 'RECORD' || part(live, 'PENDING')) return;
    this.starting = true;
    const { place, action, carries, words, way: to } = now;
    await this.out().then((still) => {
      // Nobody was in it, and nobody is to look for me there.
      if (!now.live) this.say(now, 'take');
      return still ? this.begin({ place, action, carries, words, live }, to, false) : undefined;
    }).finally(() => (this.starting = false));
    this.changed();
  }
  /** Where the lines of a call are written: an action of its record that adds a message. */
  private talk(source: string, id: string) {
    const call = open(source, id);
    return call ? talkAt(call, engine.fits('chat')).lines[0] : undefined;
  }
  /** One line of mine, kept as a record of the call. */
  private async line_(source: string, id: string, text: string): Promise<boolean> {
    const line = this.talk(source, id);
    if (!line) return false;
    // That somebody said it and did not type it, where a line can tell.
    const how = line.action.params.find((p) => p.anchor.endsWith('.source') && p.options.some((o) => o.value === 'spoken'));
    const answer = send(source, id, line.action.name, { [line.text.name]: text, ...(how ? { [how.name]: 'spoken' } : {}) });
    return (await answerTo(source, answer))?.state === 'done';
  }
  /** The last lines, the oldest first, and how many there are. A new one stands alone for a moment. */
  private lines(at: In): { list: { id: string; who: string; text: string }[]; count: number } {
    const { source, me } = at.place;
    const line = this.talk(source, at.id);
    const group = line && open(source, line.action.into, page(0, LINES));
    const list = (group?.[3] ?? []).filter((r) => r[0] === 'RECORD').map((r) => ({ id: String(r[1]), who: whoIs(textOf(r, 'BY') ?? '', (d) => open(source, d), me), text: textOf(r, line!.text.name) ?? '' })).reverse();
    const last = list.at(-1);
    // What was there when one came is not new.
    if (group && !part(group, 'PENDING') && (last?.id ?? '') !== at.newest) {
      if (at.newest !== undefined && last) {
        at.latest = `${last.who}: ${last.text}`;
        clearTimeout(at.fades);
        at.fades = setTimeout(() => ((at.latest = ''), this.fill()), MOMENT);
      }
      at.newest = last?.id ?? '';
    }
    return { list, count: Number((group && part(group, 'COUNT')?.[1]) ?? list.length) };
  }
  /** The line of a call for sound and pictures. */
  private async line(now: In, own: Promise<MediaStream> = Promise.resolve(now.own.outgoing())): Promise<void> {
    try {
      const session = await this.media(now.place.source, now.id, [...now.carries.filter((c) => c !== 'relay'), ...(now.how === 'relay' ? ['relay'] : [])], own);
      if (this.in !== now) return void session.leave();
      now.session = session;
      now.note = '';
      session.changed(() => this.fill());
      // The others are told that I have a line now.
      this.changed();
      // What the browser has not given yet is sent when it does: that is not waited for.
      const sent = now.own.sendTo(session.send);
      if (!now.own.asks) await sent;
    } catch (e) {
      if (this.in === now && now.how === 'relay' && now.carries.includes('signals')) {
        Object.assign(now, { how: 'mesh', silent: true, because: 'failed' });
        this.chose(now);
        this.changed();
        return this.line(now, own);
      }
      now.note = `No sound or picture: ${e instanceof Error ? e.message : String(e)}`;
    }
  }
  /** The client makes a broken line again by itself. When it gave up, this makes a new one: the call stays the same one. */
  async again(): Promise<void> {
    const now = this.in;
    if (!now || this.joining) return;
    this.joining = true;
    const old = now.session;
    now.session = undefined;
    now.own.rest();
    now.note = 'Joining again…';
    this.changed();
    now.waits.clear();
    this.fill();
    await Promise.race([old?.leave(), new Promise((r) => setTimeout(r, 3000))]);
    await this.line(now).finally(() => (this.joining = false));
    if (this.in === now) this.be(now, 'put');
    this.told();
  }
  private joining = false;

  /** I came, or I went: one entry of the list, my own. */
  private say(at: Here & { id: string }, how: 'put' | 'take', until?: Promise<boolean>): Tree {
    return send(at.place.source, at.id, `${at.words.present}.${how}`, { [at.words.present]: at.place.me }, until);
  }
  /** I am there now, or not any more, where the space can tell the others. */
  private be(at: Here & { id: string }, how: 'put' | 'take'): Tree | undefined {
    const here = part(open(at.place.source, at.id) ?? node(''), 'HERE')?.[1];
    return here ? send(at.place.source, String(here), how, {}) : undefined;
  }
  private end(at: Here & { id: string }): void {
    if (!at.words.ended) return;
    send(at.place.source, at.id, 'edit', { [at.words.ended]: new Date().toISOString() });
  }

  /** Whether I am in one. */
  get joined(): boolean {
    return Boolean(this.in);
  }

  /** `on`: into another call right away, and not out of it. */
  async leave(on = false): Promise<void> {
    this.left++;
    const at = this.in;
    if (!at) return this.drop();
    const open_ = !on && this.waits(at.place.source, at.id) > 0;
    this.remember();
    this.away(at);
    // Gone while the node had not answered: what it did with it is taken back, as far as it can still be told.
    if (at.made) {
      this.changed();
      if ((await at.made)?.state === 'done') await this.undo(at);
      return this.changed();
    }
    // The same person in another window or on another device stays in it.
    const others = at.session?.others() ?? [];
    const alsoMe = others.some((o) => o.who === at.place.me);
    const source = at.place.source;
    const call = open(source, at.id);
    // Somebody I had a line to and the signals do not know of: then they do not see everybody, and only the list is asked.
    const there = call ? this.present(source, call, at.words).who : [];
    const blind = others.some((o) => o.up && !there.includes(o.who));
    const gone = this.be(at, 'take');
    this.changed();
    // Before everybody goes: what nobody has decided about.
    if (open_) this.go.round?.(source, at.id);
    // One after the other: both take something out of the same status. A line that is broken does not keep the media.
    if (gone) await Promise.race([answerTo(source, gone), new Promise((r) => setTimeout(r, 2000))]);
    await at.session?.leave();
    // Where the list says who came, and not who is there, it stays as it is.
    if (alsoMe || !at.words.ended) return void this.changed();
    await answerTo(source, this.say(at, 'take'));
    this.changed();
    if (at.words.ended) await this.last(at, blind);
  }

  /** Before I am in: the microphone and camera go off at once, and nothing of the call comes up later. */
  private async drop(): Promise<void> {
    const coming = this.coming;
    if (!coming) return;
    this.coming = undefined;
    coming.own.stop();
    this.lobby.cancel();
    await coming.done;
  }
  /** I never was in it: I am not on its list, and one that was made for this is over. */
  private async undo(at: Here & { id: string }): Promise<void> {
    // Who was on the list of a running call before stays on it.
    const list = at.live?.[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === at.words.present)?.[3] ?? [];
    if (list.some((r) => r[0] === 'REF' && r[1] === at.place.me)) return;
    // One that was made a moment ago is not read yet, and offers nothing till it is.
    for (const since = Date.now(); Date.now() - since < 4000; await new Promise((r) => setTimeout(r, 100))) {
      open(at.place.source, at.id);
      if ((await answerTo(at.place.source, this.say(at, 'take')))?.state !== 'refused') break;
    }
    if (!at.live) this.end(at);
  }

  /** Out of this one to go into another: not so when somebody left for good in the meantime. */
  private async out(): Promise<boolean> {
    const leaving = this.leave(true);
    const left = this.left;
    await leaving;
    return this.left === left;
  }

  /** Out of this one, and into a new one at the same place. The others stay where they are. */
  private async fresh(): Promise<void> {
    const now = this.in;
    if (!now || this.starting) return;
    this.starting = true;
    const { place, action, carries, words, way } = now;
    await this.out().then((still) => (still ? this.begin({ place, action, carries, words }, way, false, true) : undefined)).finally(() => (this.starting = false));
    this.changed();
  }

  /**
   * The last one out ends it. When two leave at once each still sees the other, so whoever left looks on for a
   * while: both may write that it ended, and that is the same thing twice.
   */
  private async last(at: In, blind: boolean): Promise<void> {
    const { source } = at.place;
    const since = Date.now();
    let empty = 0;
    while (Date.now() - since < LOOK) {
      const call = open(source, at.id);
      if (!call || textOf(call, at.words.ended) || this.in?.id === at.id) return;
      const { who, sure } = part(call, 'PENDING') ? { who: ['?'], sure: false } : (blind ? presentIn(call, at.words.present, at.words.started, () => null) : this.present(source, call, at.words));
      // Just begun and nobody there any more: then the list is asked, and I took myself out of it.
      empty = who.filter((d) => d !== at.place.me).length ? 0 : empty || Date.now();
      // The list is exact. Who is there takes a moment to be heard: somebody may be on the way in.
      if (empty && (!sure || Date.now() - empty >= EMPTY)) return this.end(at);
      await new Promise((r) => setTimeout(r, 500));
    }
  }

  /** What I send is another: the others are told. */
  private told(): void {
    const at = this.in;
    if (!at) return;
    const { mic, camera, screen } = at.own.state;
    at.session?.say({ muted: ['muted', 'none'].includes(mic), camera: camera === 'on', screen });
    this.fill();
  }

  /** Reading what is said switched on or off for the call, or all that it found kept. */
  private async find(id: string, source: string, what: string): Promise<void> {
    const now = this.in;
    const at = this.found(source, id);
    if (!now || !at || now.asked) return;
    const on = textOf(at, 'STATE') === 'off';
    const fresh = what !== 'all' ? [] : at[3].filter((r) => r[0] === 'REF').map((r) => String(r[1])).filter((a) => { const r = open(source, a); return r && part(r, 'SUGGESTED')?.[1] === 'create'; }).map((a) => `${source}|${coded(a)}`);
    now.asked = what === 'all' ? 'Keeping them…' : what !== 'flip' ? 'A moment…' : on ? 'Switching it on…' : 'Switching it off…';
    this.fill();
    const how = await answerTo(source, send(source, String(part(at, 'CAN')![1]), what !== 'flip' ? what : on ? 'on' : 'off', {}));
    now.asked = '';
    now.no = how?.state === 'done' ? '' : (how?.text ?? 'No answer');
    if (!now.no && what === 'all') this.go.kept?.(fresh);
    // Without what is said there is nothing to read.
    if (!now.no && what === 'flip' && on && !now.said.shared?.on) now.said.flip(true, now.place.me!);
    this.fill();
    this.changed();
  }
  /** Whether I am in this call and it is read. */
  interprets = (id: string): boolean => this.in?.id === id && (textOf(this.found(this.in.place.source, id) ?? node(''), 'STATE') ?? 'off') !== 'off';
  private found(source: string, id: string): Tree | undefined {
    const call = open(source, id);
    const at = call && part(call, 'FOUND')?.[1];
    return (at && open(source, String(at))) || undefined;
  }
  private findings(at: In, person: (did: string) => { name: string }): Record<string, unknown> {
    const f = this.found(at.place.source, at.id);
    if (!f) return { finds: false, finding: false, findSays: '', findNo: '', brain: false, open: 0, found: 0, kinds: [], wait: '', bad: '' };
    const [state, behind, by] = [textOf(f, 'STATE') ?? 'off', Number(textOf(f, 'BEHIND') ?? 0), textOf(f, 'BY')];
    const who = by ? (by === at.place.me ? 'Your node' : `The node of ${person(by).name}`) : 'A node';
    const lines = (n: number) => `${n} line${n === 1 ? '' : 's'}`;
    const seeks = f[3].filter((c) => c[0] === 'SEEKS').map((c) => String(c[1]).replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase().replace(/ block$/, ''));
    const say: Record<string, string> = {
      off: '', waiting: behind ? `${lines(behind)} not read yet: it reads after three, or after two minutes.` : `Everything said is read. It looks for: ${seeks.join(', ')}.`,
      working: `${who} is reading. ${lines(behind)} to go.`, slow: `No answer for more than three minutes. ${lines(behind)} not read.`,
      found: `Read. ${behind ? `${lines(behind)} to go.` : 'Nothing is left to read.'}`, nothing: `${who} read it and found nothing. ${behind ? `${lines(behind)} to go.` : ''}`, failed: `It went wrong: ${textOf(f, 'WHAT') || 'the node does not say why'}. ${lines(behind)} not read.`,
    };
    const changes = Number(textOf(f, 'CHANGES') ?? 0);
    const waits = this.waits(at.place.source, at.id);
    // Whether it is on is everybody's: who did not press it is told too. And so is that nothing comes of it.
    const now = state === 'off' ? 'off' : state === 'failed' ? 'bad' : 'on';
    if (!part(f, 'PENDING') && at.read !== now) {
      if (now === 'bad') this.go.reads?.(`Interpret: ${textOf(f, 'WHAT') || 'it went wrong'}. It is tried again. ${lines(behind)} not read.`);
      else if (now === 'on' && at.read !== 'bad') this.go.reads?.('Interpret is on, for everybody in this call. What it suggests stands dashed on the map, and nothing counts before somebody keeps it.');
      else if (now === 'off' && at.read) this.go.reads?.('Interpret is off, for everybody in this call.');
      at.read = now;
    }
    const pause = Date.now() - Math.max(this.win.tiles.spoke, at.since) > PAUSE && !at.said.heard;
    const kinds = (part(f, 'CAN')?.[3] ?? []).flatMap((a) => { const m = /^with(out)?\.(.*)$/.exec(textOf(a, 'NAME') ?? ''); return m ? [{ do: textOf(a, 'NAME'), name: m[2], label: textOf(a, 'LABEL') ?? m[2], on: Boolean(m[1]) }] : []; });
    return { finds: true, finding: state !== 'off', findState: state, findSays: at.asked || [say[state], changes ? `${changes} suggested change${changes === 1 ? '' : 's'} to what was there: look at each.` : ''].filter(Boolean).join(' '), open: Number(textOf(f, 'OPEN') ?? 0), found: f[3].filter((c) => c[0] === 'REF').length, kinds, waits, wait: waits && pause ? `${waits} suggestion${waits === 1 ? ' waits' : 's wait'}` : '', bad: state === 'failed' ? say.failed : '',
      // A model that is not set up can be, on the page of the node. One that does not answer is there already.
      brain: state !== 'off' && /no language model/.test(textOf(f, 'LACKS') ?? ''),
      findNo: [at.no, state !== 'off' && textOf(f, 'LACKS') ? `${textOf(f, 'LACKS')} Another one in this space can do it.` : ''].filter(Boolean).join(' ') };
  }

  /** Who is in the call and could not be reached: said in a sentence, for a black picture says nothing. */
  private unreached(at: In, present: string[], up: Set<string>, person: (did: string) => { name: string }): string {
    const now = Date.now();
    for (const did of [...at.waits.keys()]) if (up.has(did) || !present.includes(did)) at.waits.delete(did);
    for (const did of present) if (did !== at.place.me && !up.has(did) && !at.waits.has(did)) at.waits.set(did, now);
    if (!at.session || this.joining) return '';
    const lost = [...at.waits].filter(([, since]) => now - since > NO_WAY).map(([did]) => person(did).name);
    if (!lost.length) return '';
    const who = lost.length > 2 ? `${lost.slice(0, 2).join(', ')} and ${lost.length - 2} more` : lost.join(' and ');
    return noWay(who, at.how, at.session.relay);
  }

  /** Alone in a call that others are on the list of, while nothing is heard of them: no picture and no name would say so. */
  private alone(at: In, call: Tree | null, present: string[], person: (did: string) => { name: string }): string {
    if (!call || !at.session || this.joining || present.length > 1 || Date.now() - at.since < NO_WAY || !at.carries.includes('signals')) return '';
    const who = this.silent(at.place, call, at.words).map((d) => person(d).name);
    if (!who.length) return '';
    return `You are alone here, and nothing is heard of ${who.length > 1 ? `${who[0]} and ${who.length - 1} more` : who[0]} on the list of this call. Ask them whether they are in it: then load this page again, and they theirs.`;
  }

  private goes = (at: In): string => `It goes into the chat of ${at.place.name}.`;
  /** The transcript, in words. */
  private written(at: In, person: (did: string) => { name: string }): Record<string, unknown> {
    const { said, place } = at;
    const on = Boolean(said.shared?.on);
    const can = Boolean(this.talk(place.source, at.id));
    const { list, count } = can ? this.lines(at) : { list: [], count: 0 };
    const me = { off: '', starting: 'Getting ready…', listening: said.busy ? 'Writing down what you said…' : at.own.voice ? 'You are heard' : 'You are muted: nothing of you is written', speaking: '', writing: '', muted: '', out: 'You are left out: nothing of you is written', 'no-model': '', failed: '' }[said.own];
    return {
      writes: can, writing: on, mine: said.own === 'out', me, trouble: said.why, model: said.own === 'no-model', failed: said.own === 'failed',
      switched: said.shared ? `${said.shared.by === place.me ? 'You' : person(said.shared.by).name} switched it ${on ? 'on' : 'off'}${on ? `. ${this.goes(at).replace(/\.$/, '')}` : ''}` : '',
      lines: list, count, latest: at.latest ?? '', now: said.heard,
    };
  }

  /** Who switched it on last, as far as it was told here. */
  private toldOn?: Transcript['shared'];
  private fill(): void {
    const at = this.in;
    if (!at) return;
    const { shared } = at.said;
    if (shared?.on && !(this.toldOn?.on && this.toldOn.by === shared.by)) this.go.writes(`${shared.by === at.place.me ? 'You' : whoIs(shared.by, (d) => open(at.place.source, d), at.place.me)} switched the transcript on. ${this.goes(at)}`);
    this.toldOn = shared;
    void this.meet(at);
    this.agree(at);
    const { source, me } = at.place;
    const call = open(source, at.id);
    const { who, sure } = call ? this.present(source, call, at.words) : { who: [], sure: false };
    // Whose sound can come is in it, whatever is known otherwise. Who is not there and has no line is gone.
    const all = at.session?.others() ?? [];
    // Somebody who loaded the page again is there once: what is left of the page before has no line any more.
    const others = all.filter((o) => o.up || ((!sure || who.includes(o.who)) && o.who !== me && !all.some((x) => x.up && x.who === o.who)));
    const present = [...new Set([me!, ...who, ...others.map((o) => o.who)])];
    const person = (did: string) => ({ did, name: whoIs(did, (d) => open(source, d), me), picture: textOf(open(source, did) ?? node(''), 'PICTURE') });
    const { state } = at.own;
    const signals = at.carries.includes('signals');
    at.said.sound(at.own.voice);
    this.win.tiles.show([
      { id: 'own', ...person(me!), stream: at.own.stream, says: { muted: ['muted', 'none'].includes(state.mic), camera: state.camera === 'on', screen: state.screen }, own: true },
      ...others.map((o) => { if (o.up) this.had.add(o.id); return { id: o.id, ...person(o.who), stream: o.stream, says: o.says, ...(o.up ? {} : { waiting: this.had.has(o.id) ? 'the line is being repaired' : 'connecting' }) }; }),
      ...present.filter((d) => d !== me && !others.some((o) => o.who === d)).map((d) => ({ id: d, ...person(d), waiting: at.session ? 'no connection yet' : 'connecting' })),
    ]);
    at.view.session.provide('call', {
      servers: Boolean(at.session) && at.how === 'mesh' && [...at.waits.values()].some((since) => Date.now() - since > NO_WAY),
      ...state,
      ...this.written(at, person), ...this.findings(at, person), ...wayWords(at.how, at.carries, at.because, at.wished, at.served),
      place: at.place.name, size: this.size, relay: at.session && [...at.waits.values()].some((since) => Date.now() - since > NO_WAY) && this.go.relay() ? (at.session.relay ? 'Look at the relay' : 'Set up a relay') : '', broken: Boolean(at.session?.over() || at.dead || [...at.waits.values()].some((since) => Date.now() - since > NO_WAY) || (at.note && !this.joining)), by: at.how === 'relay' ? 'By this node, which everybody is at' : 'From person to person', present: present.map((d) => person(d).name),
      note: at.session?.over() || (at.dead ? 'You do not hear or see each other: nothing comes through your node, its address for calls can not be reached from here. This space carries no signals, so there is no direct way either.' : '') || this.unreached(at, present, new Set(others.filter((o) => o.up).map((o) => o.who)), person) || this.alone(at, call, present, person) || at.note || state.note || (!at.session && !this.joining && Date.now() - at.since >= SOON ? 'Your sound is not on its way yet…' : '') || (textOf(call ?? node(''), at.words.ended) ? 'Somebody ended this call. You are still connected.' : ''),
      // By the list alone somebody can be in it who is not.
      list: signals ? (sure ? '' : 'Who is here now is not known at the moment: this is the list of who came.') : 'This space carries no signals: somebody whose machine went off stays in this list.',
      ...devices(state),
    });
    at.view.session.flush();
  }
}
