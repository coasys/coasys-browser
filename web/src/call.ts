/**
 * Calls at a place. One is offered where the `CAN` has an action that makes a call here (its shape has
 * the interface the call view is FOR: a call has the same form as any event, so its form alone says
 * nothing) and the space says how it can carry one: by signals between people, or by this executor when
 * everybody is at it.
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
import { offered, type Offered } from './can';
import { chosen, Devices, type Send } from './devices';
import { type Around, CallWindow, type Size } from './callwin';
import './strip.css';
import { answerTo, engine, near, open, page, part, send, textOf, type Tree, watch } from './engine';
import { Connection, noWay } from './ice';
import { coded } from './levels';
import { whoIs } from './names';
import { presentIn } from './present';
import type { Place } from './side';
import { Lobby, looksFirst } from './lobby';
import { talkAt } from './talk';
import { see, type Picture } from './mapcall'; // SEAM(call-map)
import { type Ears, Transcript } from './transcript';
import { node } from './tree';
import { facesIn, goingAlong, keyOf, movedAway, resize, stepAlong, stood, type Face, type Tail } from './strip';
import { after, type Going, together, wayWords } from './ways';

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
export type Media = (source: string, room: string, carries: string[], own: MediaStream) => Promise<MediaSession>;
/** After leaving: so long it is looked whether anybody is left, and so long it has to be nobody. */
const LOOK = 60_000;
const EMPTY = 6000;
const AROUND = 'around:';
/** So many of the last lines stand under a call. All of them are at its record. */
const LINES = 6;
/** So long somebody may be without a line: the client tries again four times in it. */
const NO_WAY = 25_000;
/** So long nothing may come over the relay of the node before all go from person to person. */
const SILENT = 8000;

interface Here { place: Place; action: Offered; carries: string[]; words: { started: string; ended: string; present: string }; live?: Tree }
type In = Here & { id: string; since: number; way: string[]; own: Devices; session?: MediaSession; note: string; how: Going['how']; /** The number of the choice that is about. */ turn: number; /** Nothing came through the node. */ silent?: boolean; /** It was to go through the node, and that can not be: by my node, or by somebody else in it. */ wished?: 'mine' | 'theirs'; /** Since when somebody in the call is not on the line. */ missed?: number; /** By person: since when they are in the call and there is no line to them. */ waits: Map<string, number>; /** Nothing comes over the relay, and there is no other way. */ dead?: boolean; asked?: string; no?: string; said: Transcript; /** Another call was going on here, and this one is to be another. */ apart?: boolean; view: ReturnType<CallWindow['mount']>; stop: () => void };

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
  /** Those there was a line to: when it is gone it is being made again. */
  private had = new Set<string>();
  /** How much room the call takes: a row at the edge, a window, or the whole stage. */
  size: Size = 'small';
  /** SEAM(call-strip) The size to come back to from the whole stage, the face last pressed, and who is being followed. */
  private sizeBefore: Size = 'small';
  private picked?: string;
  private tail?: Tail;
  private alongSaid = '';
  private speaking = new Set<string>();
  /** Too little room for the window beside what else is open, and whether it is its strip only because of that. */
  private tight = false;
  private folded = false;
  fold(tight: boolean): void {
    if (tight === this.tight) return;
    this.tight = tight;
    if (!this.in || !(tight ? this.size === 'middle' : this.folded && this.size === 'small')) return;
    this.set(tight ? 'small' : 'middle');
    this.folded = tight;
  }
  /** Somebody wants it so: that holds, also where there is little room. `back` leaves the whole stage for the size it had. */
  grow(size: Size | 'back'): void {
    const next = resize(this.size, size, this.sizeBefore);
    this.sizeBefore = next.before;
    // The whole stage is for this call. The other two are how somebody likes it.
    if (next.size !== 'large') localStorage.setItem('call-size', next.size);
    this.set(next.size);
  }
  private set(size: Calls['size']): void {
    this.folded = false;
    this.size = size;
    this.win.sized(size);
    this.fill();
    this.changed();
  }
  private in?: In;
  /** The one I am in, and the way to where it is, for those who look from elsewhere. */
  get where(): { source: string; id: string; path: string[]; note?: string; how?: string; turn?: number } | undefined {
    return this.in && { source: this.in.place.source, id: this.in.id, path: this.in.way, note: this.in.said.note, how: this.in.how, turn: this.in.turn };
  }
  /** Whether somebody is in a call now. */
  get on(): boolean {
    return Boolean(this.in);
  }
  private starting = false;
  /** A start nobody knows the end of, by its place: tried again it is the same call, and not a second one. */
  private unsure = new Map<string, string>();
  why = '';

  /** `refused`: a call that was not to be, with the reason. */
  constructor(private media: Media, private ears: Ears, private changed: () => void, private refused: (why: string) => void, private go: { setup(): void; /** All that was new is kept. */ kept?(ids: string[]): void; /** The way to where a relay is set up, when this person may do that. */ relay(): (() => void) | undefined; to(source: string, address: string): void; /** SEAM(call-strip) */ fly?(source: string, path: string[], frame?: string): void; own?(hear: () => void): void; whereOn?(source: string): boolean; setWhere?(source: string, on: boolean): void; here?(): string[]; placeName?(source: string, address: string): string }, around: Around) {
    this.win = new CallWindow(this.ice, around, { size: (to) => this.grow(to), again: () => void this.again() });
    this.el = this.win.el;
    this.go.own?.(() => this.ownMove());
    // His pictures already say who speaks. The strip is told only when that set changes.
    this.win.tiles.speaks = (did, on) => {
      if (on === this.speaking.has(did)) return;
      if (on) this.speaking.add(did);
      else this.speaking.delete(did);
      this.fill();
    };
    navigator.mediaDevices?.addEventListener('devicechange', () => void this.in?.own.list().then(() => this.fill()));
    // Best effort: a page that is closed says so, but may not be heard. Where there are signals it is missed soon.
    addEventListener('pagehide', () => {
      if (!this.in) return;
      this.be(this.in, 'take');
      this.say(this.in, 'take');
    });
  }

  private present = (source: string, call: Tree, words: Here['words']) => presentIn(call, words.present, words.started, (address) => open(source, address), Date.now(), Boolean(words.ended));

  /** What a place offers, or nothing. `why` says what is missing. */
  at(place: Place | undefined): Here | undefined {
    const can = place?.tree && part(place.tree, 'CAN');
    const no = (why: string) => void (this.why = why);
    if (!place?.tree || !can) return no('nothing can be done here');
    const interfaces = engine.fits('call');
    const action = offered(place.tree).find((a) => a.kind === 'add' && a.is.some((i) => interfaces.includes(i)));
    if (!action) return no('nothing that can be added here says it is a call');
    const carries = can[3].filter((c) => c[0] === 'CARRIES').map((c) => String(c[1]));
    if (!carries.length) return no('this space can carry neither signals nor media');
    // The fields of the interface, by their anchors: what they are called in this shape is its own matter.
    const base = action.is.find((i) => interfaces.includes(i))!.replace(/Shape$/, '');
    const word = (w: string) => action.params.find((p) => p.anchor === `${base}.${w}`)?.name;
    const [started, ended, present] = ['started', 'ended', 'present'].map(word);
    const signals = carries.includes('signals');
    if (!present || (!ended && !signals)) return no('its call has no end or no list of who is in it');
    // Without a start of its own it began when it was written. Without an end it is over when nobody is there.
    const words = { started: started ?? 'AT', ended: ended ?? '', present };
    // Those nobody has ended, the last to start first.
    const open_ = action.which ?? node('WHERE', null, node('OBJECT', null, node('ENTRY', null, node('NAME', ended), node('OBJECT', null, node('ENTRY', null, node('NAME', 'exists'), node('VALUE', false))))));
    const late = node('ORDER', null, node('OBJECT', null, node('ENTRY', null, node('NAME', started ?? 'createdAt'), node('VALUE', 'desc'))));
    const all = (open(place.source, action.into, page(0, 20, open_, late))?.[3] ?? []).filter((r) => r[0] === 'RECORD' && textOf(r, words.started) && !textOf(r, words.ended));
    const seen = all.map((r) => {
      // With what is said of the record itself: who is there now.
      const call = open(place.source, String(r[1])) ?? r;
      return { call, ...this.present(place.source, call, words) };
    });
    this.why = `by ${carries.join(' or ')}`;
    return { place, action, carries, words, live: seen.find((s) => s.who.length)?.call };
  }

  /** For the bar: nothing, a call to start, or one to join. */
  button(place: Place | undefined): { label: string; live: boolean } | null {
    if (this.in) return { label: 'In a call', live: true };
    if (this.starting) return { label: 'Calling…', live: true };
    const here = this.at(place);
    if (!here) return null;
    return here.live ? { label: `Join · ${this.present(here.place.source, here.live, here.words).who.length}`, live: true } : { label: 'Call', live: false };
  }

  /** `way`: the addresses from the space to the place. */
  async press(place: Place | undefined, way: string[] = place?.address ? [place.address] : []): Promise<void> {
    if (this.in || this.starting) return;
    const here = this.at(place);
    if (!here?.place.me) return;
    this.starting = true;
    this.changed();
    await this.begin(here, way).finally(() => (this.starting = false));
    this.changed();
  }

  private async begin(here: Here, way: string[], look = looksFirst(), apart = false): Promise<void> {
    const own = new Devices(navigator.mediaDevices, () => (this.lobby.look(), this.told()));
    if (look) {
      const yes = this.lobby.ask(own, here.live ? `Join the call in ${here.place.name}` : `Start a call in ${here.place.name}`, here.live ? 'Join' : 'Start the call');
      await own.start();
      if (!(await yes)) return own.stop();
    } else await own.start();
    const { source, address, me, name } = here.place;
    const { started, present } = here.words;
    const key = `${source}|${here.action.into}`;
    const at = this.unsure.get(key) ?? new Date().toISOString();
    const answer = here.live
      ? this.say({ ...here, id: String(here.live[1]) }, 'put')
      : send(source, address, here.action.name, { ...(started === 'AT' ? {} : { [started]: at }), [present]: [me] });
    // Media only for a call that is there and has me in it: the others are offered the record, not the sound.
    const how = await answerTo(source, answer);
    this.unsure.delete(key);
    if (how?.state === 'unknown' && !here.live) this.unsure.set(key, at);
    if (how?.state !== 'done') {
      own.stop();
      return this.refused(`Call: ${how?.text ?? 'the connection is gone'}`);
    }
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
      'call.lines': () => this.go.to(source, id),
      'call.fresh': () => void this.fresh(),
      'call.face': (did: unknown) => typeof did === 'string' && this.pressFace(did),
      'call.along': () => this.goAlong(),
      'call.where': () => this.showWhere(),
      'call.via': () => this.flip(now),
      'call.mic': () => void own.mic(!['on', 'muting'].includes(own.state.mic)),
      'call.camera': () => void own.camera(own.state.camera !== 'on'),
      'call.screen': () => void own.screen(!own.state.screen),
      'call.useMic': (id: unknown) => typeof id === 'string' && id !== chosen('audio') && (chosen('audio', id), void own.choose('audio', id)),
      'call.useCamera': (id: unknown) => typeof id === 'string' && id !== chosen('video') && (chosen('video', id), void own.choose('video', id)),
    });
    const said = new Transcript(this.ears, (text) => this.line_(source, id, text), () => (this.fill(), this.changed()));
    const heard = near(source, () => { this.others(now); this.agree(now); this.fill(); });
    const looks = setInterval(() => (this.agree(now), now.waits.size && this.fill()), 2000);
    const hears = () => (heard(), clearInterval(looks));
    const now: In = { ...here, since: Date.now(), waits: new Map(), ...this.begins(here, id), way, said, place: { ...here.place, name }, id, own, note: '', apart, view, stop: ((off) => () => (off(), hears()))(watch(source, () => this.fill())) };
    this.in = now;
    this.had.clear();
    const middle = localStorage.getItem('call-size') === 'middle';
    this.sizeBefore = middle ? 'middle' : 'small';
    this.set(middle && !this.tight ? 'middle' : 'small');
    this.folded = middle && this.tight;
    view.setLive(true);
    this.el.hidden = false;
    this.others(now);
    this.fill();
    this.changed();
    await this.line(now);
    // After the session, which writes into the same status when it begins.
    if (this.in === now) this.be(now, 'put');
    this.told();
  }

  /**
   * All have to go one way. A node thinks that everybody is at it as long as it has not heard of the others: then one goes by
   * its relay and the other from person to person, and they never meet. So each says which way they go. The way from person to
   * person is there for everybody: one who goes it takes the others along, and so does one who is in the call and not on the relay.
   * A node may also say that it passes the call on and nobody gets to it from outside. Then nothing comes, and they go the other way too.
   */
  private agree(now: In): void {
    if (this.in !== now || !now.session || this.joining) return;
    const there = this.ways(now.place, now.id);
    const next = together(now, there.map((w) => w.going), this.can(now));
    if (next.how !== now.how) return this.over(now, next, now.how === 'relay' && now.turn > 0 && next.turn === now.turn ? 'theirs' : undefined);
    if (next.turn !== now.turn) (now.turn = next.turn), this.changed();
    if (now.how !== 'relay') return;
    const line = now.session.others().map((o) => o.who);
    const silent = now.session.unheard().length > 0;
    now.missed = silent || there.some((w) => !line.includes(w.who)) ? (now.missed ?? Date.now()) : undefined;
    if (!(now.missed && Date.now() - now.missed > SILENT)) return void (now.dead = false);
    if (!now.carries.includes('signals')) return void (now.dead = true);
    now.silent = silent;
    this.over(now, { how: 'mesh', turn: now.turn }, now.turn > 0 ? (silent ? 'mine' : 'theirs') : undefined);
  }
  /** Which way the others in a call go. */
  private ways(place: Place, id: string): { who: string; going: Going }[] {
    return (open(place.source, AROUND)?.[3] ?? []).flatMap((w) => {
      const call = part(w, 'CALL');
      return call?.[1] === id && w[1] !== place.me ? [{ who: String(w[1]), going: { how: textOf(call, 'HOW') === 'mesh' ? 'mesh' : 'relay', turn: Number(textOf(call, 'TURN') ?? 0) } }] : [];
    });
  }
  /** Whether my node can carry it, as far as that is known. */
  private can = (at: { carries: string[]; silent?: boolean }): boolean => !at.carries.includes('signals') || (at.carries.includes('relay') && !at.silent);
  /** Who joins goes the way the others go. */
  private begins(here: Here, id: string): Going {
    const can = this.can(here) && ['relay', 'shut'].some((c) => here.carries.includes(c));
    return together({ how: can ? 'relay' : 'mesh', turn: 0 }, this.ways(here.place, id).map((w) => w.going), can);
  }
  /** The running call goes the other way, with the same sound and picture. */
  private over(now: In, to: Going, wished?: In['wished']): void {
    Object.assign(now, to, { missed: undefined, dead: false, wished });
    this.changed();
    void this.again();
  }
  /** Through the node or not, for everybody in the call. */
  private flip(now: In): void {
    if (this.in !== now || this.joining || !now.session) return;
    if (wayWords(now.how, now.carries, false).viaFixed) return;
    const how = now.how === 'relay' ? 'mesh' : 'relay';
    now.wished = how === 'relay' && !this.can(now) ? 'mine' : undefined;
    if (now.wished) return this.fill();
    this.over(now, after(how, now, this.ways(now.place, now.id).map((w) => w.going)));
  }
  /** What the others in it say of the transcript. */
  private others(now?: In): void {
    if (!now || this.in !== now) return;
    for (const w of open(now.place.source, AROUND)?.[3] ?? []) {
      const call = part(w, 'CALL');
      if (call?.[1] === now.id) now.said.hear(textOf(call, 'NOTE'));
    }
  }
  /** Two pressed “Call” at the same moment: whoever is alone in the later one goes over to the other, and both decide the same. */
  private async meet(now: In): Promise<void> {
    if (this.in !== now || now.apart || this.starting || Date.now() - now.since > 30_000 || now.session?.others().length) return;
    const way = JSON.stringify(now.way);
    const all = (open(now.place.source, AROUND)?.[3] ?? []).map((w) => part(w, 'CALL')).filter((c): c is Tree => Boolean(c));
    if (all.some((c) => c[1] === now.id)) return;
    const other = all.find((c) => c[1] !== now.id && textOf(c, 'AT') === way && String(c[1]) < now.id);
    const live = other && open(now.place.source, String(other[1]));
    // On its way from the other node: this is asked again when it is there.
    if (!live || live[0] !== 'RECORD' || part(live, 'PENDING')) return;
    this.starting = true;
    const { place, action, carries, words, way: to } = now;
    await this.leave();
    await this.begin({ place, action, carries, words, live }, to, false).finally(() => (this.starting = false));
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
  private lines(at: In): { id: string; who: string; text: string }[] {
    const { source, me } = at.place;
    const line = this.talk(source, at.id);
    const group = line && open(source, line.action.into, page(0, LINES));
    return (group?.[3] ?? []).filter((r) => r[0] === 'RECORD').map((r) => ({ id: String(r[1]), who: whoIs(textOf(r, 'BY') ?? '', (d) => open(source, d), me), text: textOf(r, line!.text.name) ?? '' })).reverse();
  }
  /** The line of a call for sound and pictures. */
  private async line(now: In): Promise<void> {
    try {
      const session = await this.media(now.place.source, now.id, [...now.carries.filter((c) => c !== 'relay'), ...(now.how === 'relay' ? ['relay'] : [])], now.own.outgoing());
      if (this.in !== now) return void session.leave();
      now.session = session;
      now.note = '';
      session.changed(() => this.fill());
      await now.own.sendTo(session.send);
    } catch (e) {
      if (this.in === now && now.how === 'relay' && now.carries.includes('signals')) {
        Object.assign(now, { how: 'mesh', silent: true });
        this.changed();
        return this.line(now);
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
    now.waits.clear();
    this.fill();
    await Promise.race([old?.leave(), new Promise((r) => setTimeout(r, 3000))]);
    await this.line(now).finally(() => (this.joining = false));
    if (this.in === now) this.be(now, 'put');
    this.told();
  }
  private joining = false;

  /** I came, or I went: one entry of the list, my own. */
  private say(at: Here & { id: string }, how: 'put' | 'take'): Tree {
    return send(at.place.source, at.id, `${at.words.present}.${how}`, { [at.words.present]: at.place.me });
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

  async leave(): Promise<void> {
    const at = this.in;
    if (!at) return;
    this.in = undefined;
    this.tail = undefined;
    this.picked = undefined;
    this.alongSaid = '';
    this.speaking.clear();
    see([]); // SEAM(call-map)
    at.stop();
    at.said.end();
    at.view.dispose();
    this.win.tiles.clear();
    this.el.hidden = true;
    at.own.stop();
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
    // One after the other: both take something out of the same status. A line that is broken does not keep the media.
    if (gone) await Promise.race([answerTo(source, gone), new Promise((r) => setTimeout(r, 2000))]);
    await at.session?.leave();
    // Where the list says who came, and not who is there, it stays as it is.
    if (alsoMe || !at.words.ended) return void this.changed();
    await answerTo(source, this.say(at, 'take'));
    this.changed();
    if (at.words.ended) await this.last(at, blind);
  }

  /** Out of this one, and into a new one at the same place. The others stay where they are. */
  private async fresh(): Promise<void> {
    const now = this.in;
    if (!now || this.starting) return;
    this.starting = true;
    const { place, action, carries, words, way } = now;
    await this.leave();
    await this.begin({ place, action, carries, words }, way, false, true).finally(() => (this.starting = false));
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
  private async find(id: string, source: string, what: 'flip' | 'all'): Promise<void> {
    const now = this.in;
    const at = this.found(source, id);
    if (!now || !at || now.asked) return;
    const on = textOf(at, 'STATE') === 'off';
    const fresh = what !== 'all' ? [] : at[3].filter((r) => r[0] === 'REF').map((r) => String(r[1])).filter((a) => { const r = open(source, a); return r && part(r, 'SUGGESTED')?.[1] === 'create'; }).map((a) => `${source}|${coded(a)}`);
    now.asked = what === 'all' ? 'Keeping them…' : on ? 'Switching it on…' : 'Switching it off…';
    this.fill();
    const how = await answerTo(source, send(source, String(part(at, 'CAN')![1]), what === 'all' ? 'all' : on ? 'on' : 'off', {}));
    now.asked = '';
    now.no = how?.state === 'done' ? '' : (how?.text ?? 'No answer');
    if (!now.no && what === 'all') this.go.kept?.(fresh);
    // Without what is said there is nothing to read.
    if (!now.no && what === 'flip' && on) {
      if (!now.said.shared?.on) now.said.flip(true, now.place.me!);
      this.go.to(source, id);
    }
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
    if (!f) return { finds: false, finding: false, findSays: '', findNo: '', open: 0 };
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
    return { finds: true, finding: state !== 'off', findState: state, findSays: at.asked || [say[state], changes ? `${changes} suggested change${changes === 1 ? '' : 's'} to what was there: look at each.` : ''].filter(Boolean).join(' '), open: Number(textOf(f, 'OPEN') ?? 0),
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

  /** The transcript, in words. */
  private written(at: In, person: (did: string) => { name: string }): Record<string, unknown> {
    const { said, place } = at;
    const on = Boolean(said.shared?.on);
    const can = Boolean(this.talk(place.source, at.id));
    const me = { off: '', starting: 'Getting ready…', listening: said.busy ? 'Writing down what you said…' : at.own.voice ? 'You are heard' : 'You are muted: nothing of you is written', speaking: '', writing: '', muted: '', out: 'You are left out: nothing of you is written', 'no-model': '', failed: '' }[said.own];
    return {
      writes: can, writing: on, mine: said.own === 'out', me, trouble: said.why, model: said.own === 'no-model', failed: said.own === 'failed',
      switched: said.shared ? `${said.shared.by === place.me ? 'You' : person(said.shared.by).name} switched it ${on ? 'on' : 'off'}` : '',
      lines: can ? this.lines(at) : [], now: said.heard,
    };
  }

  /** SEAM(call-strip) The faces in this call, from the list and from who is where. */
  private faceList(at: In): Face[] {
    const me = at.place.me ?? '';
    const call = open(at.place.source, at.id);
    const present = (call ? this.present(at.place.source, call, at.words).who : []).filter((d) => d !== me);
    const person = (did: string) => whoIs(did, (d) => open(at.place.source, d), me);
    const says = new Map((at.session?.others() ?? []).map((o) => [o.who, o.says]));
    return facesIn({
      me, meName: person(me), mePath: this.go.here?.() ?? at.way, meMuted: ['muted', 'none'].includes(at.own.state.mic),
      present: present.map((d) => ({ did: d, name: person(d) })), around: stood(open(at.place.source, AROUND)), callId: at.id,
      nameOfDid: person, muted: (did) => Boolean(says.get(did)?.muted), speaks: [...this.speaking], alongDid: this.tail?.did,
      nameOfPlace: (address) => this.go.placeName?.(at.place.source, address) ?? address,
    });
  }
  private pressFace(did: string): void {
    const at = this.in;
    if (!at) return;
    const face = this.faceList(at).find((f) => f.did === did);
    if (!face) return;
    if (this.tail && this.tail.did !== did) {
      this.alongSaid = stepAlong(this.tail, this.tail, true).said ?? movedAway;
      this.tail = undefined;
    } else if (this.tail) this.tail = { did, name: face.name, key: keyOf(face), open: face.open, frame: face.frame };
    this.picked = did;
    this.go.fly?.(at.place.source, face.open, face.frame);
    this.fill();
  }
  private goAlong(): void {
    const at = this.in;
    if (!at) return;
    if (this.tail) {
      this.tail = undefined;
      this.alongSaid = '';
      this.fill();
      return;
    }
    const face = this.faceList(at).find((f) => f.did === this.picked);
    if (!face) return;
    this.tail = { did: face.did, name: face.name, key: keyOf(face), open: face.open, frame: face.frame };
    this.alongSaid = goingAlong(face.name);
    this.go.fly?.(at.place.source, face.open, face.frame);
    this.fill();
  }
  private showWhere(): void {
    const source = this.in?.place.source;
    if (!source || !this.go.setWhere || !this.go.whereOn) return;
    this.go.setWhere(source, !this.go.whereOn(source));
    this.fill();
  }
  private ownMove(): void {
    if (!this.tail) return;
    this.alongSaid = stepAlong(this.tail, this.tail, true).said ?? movedAway;
    this.tail = undefined;
    this.fill();
  }
  /** SEAM(call-strip) When the person being followed changes place, go there. The same place is not flown to again. */
  private follow(): void {
    const at = this.in;
    if (!at || !this.tail) return;
    const person = this.faceList(at).find((f) => f.did === this.tail!.did);
    const step = stepAlong(this.tail, person, false);
    if (step.said) {
      this.tail = undefined;
      this.alongSaid = step.said;
      return;
    }
    if (step.tail) this.tail = step.tail;
    if (step.go) this.go.fly?.(at.place.source, step.go.open, step.go.frame);
  }
  private stripOf(at: In): Record<string, unknown> {
    const faces = this.faceList(at);
    if (this.picked && !faces.some((f) => f.did === this.picked)) this.picked = undefined;
    return {
      faces: faces.map((f) => ({ did: f.did, name: f.name, where: f.where, speaks: f.speaks, along: f.along })),
      picked: Boolean(this.picked), following: Boolean(this.tail), alongSays: this.alongSaid,
      where: this.go.whereOn?.(at.place.source) !== false,
    };
  }

  /** SEAM(call-map): pictures for the windows on the map. A check may set them when no call is running. */
  mapPictures(list: Picture[]): void {
    if (!this.in) see(list);
  }
  private forMap(others: { who: string; stream: MediaStream; says?: Says; up: boolean }[]): void {
    see(others.map((o) => {
      const track = o.stream.getVideoTracks().find((t) => t.readyState === 'live');
      const camera = Boolean(o.up && track && (o.says ? o.says.camera || o.says.screen : !track.muted));
      return { did: o.who, stream: o.stream, camera };
    }));
  }
  private fill(): void {
    const at = this.in;
    if (!at) return;
    this.follow();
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
    this.forMap(others); // SEAM(call-map)
    this.win.tiles.show([
      { id: 'own', ...person(me!), stream: at.own.stream, says: { muted: ['muted', 'none'].includes(state.mic), camera: state.camera === 'on', screen: state.screen }, own: true },
      ...others.map((o) => { if (o.up) this.had.add(o.id); return { id: o.id, ...person(o.who), stream: o.stream, says: o.says, ...(o.up ? {} : { waiting: this.had.has(o.id) ? 'the line is being repaired' : 'connecting' }) }; }),
      ...present.filter((d) => d !== me && !others.some((o) => o.who === d)).map((d) => ({ id: d, ...person(d), waiting: at.session ? 'no connection yet' : 'connecting' })),
    ]);
    at.view.session.provide('call', {
      servers: Boolean(at.session) && at.how === 'mesh' && [...at.waits.values()].some((since) => Date.now() - since > NO_WAY),
      ...state,
      ...this.written(at, person), ...this.findings(at, person), ...wayWords(at.how, at.carries, Boolean(at.silent), at.wished),
      place: at.place.name, size: this.size, ...this.stripOf(at), relay: at.session && [...at.waits.values()].some((since) => Date.now() - since > NO_WAY) && this.go.relay() ? (at.session.relay ? 'Look at the relay' : 'Set up a relay') : '', broken: Boolean(at.session?.over() || at.dead || [...at.waits.values()].some((since) => Date.now() - since > NO_WAY) || (at.note && !this.joining)), by: at.how === 'relay' ? 'By this node, which everybody is at' : 'From person to person', present: present.map((d) => person(d).name),
      note: at.session?.over() || (at.dead ? 'You do not hear or see each other: nothing comes through your node, its address for calls can not be reached from here. This space carries no signals, so there is no direct way either.' : '') || this.unreached(at, present, new Set(others.filter((o) => o.up).map((o) => o.who)), person) || at.note || state.note || (textOf(call ?? node(''), at.words.ended) ? 'Somebody ended this call. You are still connected.' : ''),
      // By the list alone somebody can be in it who is not.
      list: signals ? (sure ? '' : 'Who is here now is not known at the moment: this is the list of who came.') : 'This space carries no signals: somebody whose machine went off stays in this list.',
      ...devices(state),
    });
    at.view.session.flush();
  }
}
