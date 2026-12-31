/**
 * Beside the plane: the talk of the level one is in, there while its `CAN` offers it or it says that others may. The host places
 * and mounts it; what it looks like is a view like any other (`trees/chat.tree`).
 *
 * What is written goes to the place it was written at, and nowhere else. Where nothing can hold a line yet, this panel has what is
 * needed put in with the first one: that is the browser's own to ask for, and no view can.
 *
 * Beside the chat stands what is said in a call: while one is in it as a tab, and later behind its entry in the chat of its place.
 *
 * What one says is written in the line at the bottom of the place (`ask.ts`): here is only what was said, over that line or at the side.
 */
import { botMark, botName } from '../kinds/botof';
import type { Held, Live } from '../calls/call';
import { documentOf, fileOf } from '../calls/export';
import { answerTo, engine, mountView, open, page, part, send, textOf, type Tree, watch } from '../engine/engine';
import { coded } from '../workspace/levels';
import { clip, plainly, titleOf, whoIs } from '../kinds/names';
import { beginsAt, type Line, nameOf, type Talk, talkAt } from '../kinds/talk';

/** So many of the last lines are read at first, and so many more with each step back. */
const LINES = 50;
/** So many are asked for at once when a call is exported: no more are answered. Each step begins before the one before it ends, so a line that arrives meanwhile pushes none out. */
const [PAGE, STEP] = [1000, 900];
/** So many of its calls are looked at for each fifty lines. */
const CALLS = 12;
/** So many things with something new are named under the chat of their place. */
const NEW = 4;
/** So deep an answer to an answer is followed. */
const DEEP = 4;
/** So long the first line waits for the kinds it needs to be there. */
const COMES = 20_000;

/** `person` is what an agent is called there. */
export interface Place { id: string; source: string; address: string; tree: Tree | null; name: string; me?: string; person(did: string): string }
interface Said { id: string; text: string; did: string; at: string; re: string; /** How it came to be, where a line says so. */ how: string; /** It stands here and is not saved yet, for no long time. */ quick?: boolean; /** The person this line was written by a bot of. */ ofDid?: string }
/** What the calls say of themselves. */
export interface Spoken { live?: Live; held(place: Place | undefined, many: number): Held[]; heldAt(source: string, id: string, places: (Place | undefined)[]): Held | undefined }
interface Which { source: string; id: string }

/** How long it was, in words. */
export const longOf = (c: Pick<Held, 'since' | 'until' | 'live'>): string => {
  const min = Math.max(1, Math.round((Date.parse(c.until) - Date.parse(c.since)) / 60_000));
  return c.live ? 'now' : Number.isNaN(min) ? '' : min < 60 ? `${min} min` : `${Math.floor(min / 60)} h ${min % 60} min`;
};
export const peopleIn = (c: Pick<Held, 'who'>, person: (did: string) => string): string => {
  const all = c.who.map(person).map((name, i) => (i && name === 'You' ? 'you' : name));
  return all.length > 3 ? `${all.slice(0, 2).join(', ')} and ${all.length - 2} more` : [all.slice(0, -1).join(', '), all.at(-1)].filter(Boolean).join(' and ');
};
/** “Call, 28 Dec 21:50, 34 min, Nico and Josh, 212 lines”. */
export const callLine = (c: Held, person: (did: string) => string): string => [c.title || 'Call', plainly(c.since).replace(',', ''), longOf(c), peopleIn(c, person), c.lines ? `${c.lines.toLocaleString('en-GB')} line${c.lines === 1 ? '' : 's'}` : c.live ? '' : 'nothing written down'].filter(Boolean).join(', ');

export class Side {
  readonly el = document.createElement('div');
  private body = document.createElement('div');
  private why = document.createElement('div');
  private shut = true;
  private at?: Place;
  private talk: Talk = { lines: [], why: '' };
  private view?: ReturnType<typeof mountView> & { source: string };
  /** The sources that are shown, and how to stop hearing of them. */
  private hears = new Map<string, () => void>();
  /** By place: which kind of line, how many are read, and what was typed and not sent. */
  private chosen = new Map<string, string>();
  private many = new Map<string, number>();
  private drafts = new Map<string, string>();
  private refused = new Map<string, string>();
  /** What was sent and has no answer yet, by the same. */
  private sending = new Map<string, string[]>();
  private tab: 'chat' | 'transcript' = 'chat';
  /** The transcript of a call somebody opened from its entry, and the call one was in last. */
  private opened?: Which;
  private last?: Live;
  /** The record of a call is the level one is at: what is said in it is all there is to read. */
  private atCall?: Place;
  /** The call somebody is taking out of the app, and what became of it. */
  private out?: { id: string; said: string };

  constructor(private place: (id: string) => Place | undefined, tellWhy: boolean, private visit: (address: string) => void = () => {}, private spoken: () => Spoken | undefined = () => undefined, /** Somebody has seen the last line of a place. */ private saw: (source: string, address: string, at: string) => void = () => {}, /** To a call as a level, where what was found in it lies. */ private lead: (source: string, id: string) => void = () => {}) {
    this.el.className = 'side';
    this.body.className = 'panel';
    this.why.className = 'why';
    this.el.append(this.body, ...(tellWhy ? [this.why] : []));
    document.addEventListener('visibilitychange', () => this.fill());
    // Who reads back to the first line that is here gets the ones before it.
    this.body.addEventListener('scroll', (e) => {
      const list = e.target instanceof HTMLElement && e.target.matches('[data-lines]') ? e.target : undefined;
      if (list && list.scrollHeight - list.clientHeight + list.scrollTop < 200) this.earlier();
    }, true);
  }

  private talkOf = (p: Place | undefined): Talk => talkAt(p?.tree ?? null, engine.fits('chat'));
  /** A shared space has a chat whatever is in it. A thing has one where something can hang on it. */
  private has = (p: Place | undefined): boolean => Boolean(p?.tree && (this.talkOf(p).lines.length || beginsAt(p.tree, engine.fits('chat')) || (!p.address && part(p.tree, 'SHOWS'))));
  /** Whether one can talk at a level, before one is there. */
  offers = (id: string): boolean => { const p = this.place(id); return this.has(p) || this.isCall(p) || Boolean(p && this.spoken()?.live); };
  /** Whether something is said about this very thing, and not only in the place it is in. */
  chats = (id: string): boolean => { const p = this.place(id); return this.has(p) || this.isCall(p); };
  private isCall = (p: Place | undefined): boolean => Boolean(p?.tree && part(p.tree, 'TRANSCRIPT'));
  /** Whether the chat of a level is what is shown now. */
  shows = (id: string): boolean => Boolean(this.view && !this.shut && !this.shown && this.at?.id === id);
  /** Somebody opened or shut it: the talk is drawn only while it can be seen. */
  open(on: boolean): void {
    if (this.shut === !on) return;
    this.shut = !on;
    this.show();
  }

  /** The thing somebody chose, and whether they asked for the chat of the place instead. */
  private thing?: string;
  private whole = false;
  /** What one can write at here: the thing, and the place around it. Nothing where there is only one of them. */
  private both?: { thing: Place; place: Place };
  private get chosenThing(): Place | undefined { const p = this.thing ? this.place(this.thing) : undefined; return p?.tree?.[0] === 'RECORD' && this.has(p) ? p : undefined; }
  /** One is at a level now, or has chosen a thing there, or what is known of it changed. */
  look(id: string, chosen?: string): void {
    if (chosen !== this.thing || id !== this.level) (this.thing = chosen), (this.whole = false);
    const here = this.place(id);
    const { live } = this.spoken() ?? {};
    this.atCall = this.isCall(here) ? here : undefined;
    // Who goes to a call wants to know what is said in it.
    if (this.level !== id) (this.level = id), (this.opened = undefined), this.atCall && live && (this.tab = 'transcript');
    const thing = this.chosenThing ?? here;
    // In a thing the place around it is the space, on the map of a place it is that.
    const place = thing?.id !== id ? here : here?.address ? this.place(`${here.source}|`) : undefined;
    this.both = !this.atCall && thing && place && place.id !== thing.id && this.has(thing) && this.has(place) ? { thing, place } : undefined;
    // What is typed at the call one is in goes into the chat of its place, and not between the spoken lines.
    this.at = !this.atCall ? (this.both && this.whole ? this.both.place : this.chosenThing) ?? here : live && live.id === here!.address && live.source === here!.source ? this.place(live.place) : undefined;
    this.talk = this.talkOf(this.at);
    this.show();
  }
  private level = '';
  /** Where a line can go from here, and where it goes now. */
  get where(): { source: string; address: string; name: string; at: boolean; on: boolean }[] {
    return this.both ? [this.both.thing, this.both.place].map((p) => ({ source: p.source, address: p.address, name: p.name, at: Boolean(p.address), on: p.id === this.at?.id })) : [];
  }
  /** To the thing, or to the place around it. */
  aim(whole: boolean): void {
    this.whole = whole;
    // Who reads a call goes back to what is said here.
    (this.tab = 'chat'), (this.opened = undefined);
    this.look(this.level, this.thing);
    this.told();
  }
  /** The things of a place where something new was said, the last first, and the way to one of them. */
  news: (source: string) => { address: string; many: string }[] = () => [];
  leads: (source: string, address: string) => void = () => {};
  private newsHere(source: string, address: string): { news: { id: string; text: string }[]; newsMore: string } {
    const all = address ? [] : this.news(source).flatMap(({ address: id, many }) => { const name = this.place(`${source}|${coded(id)}`)?.name; return name ? [{ id, text: `${many} new at ${clip(name, 40)}` }] : []; });
    return { news: all.slice(0, NEW), newsMore: all.length > NEW ? `and at ${all.length - NEW} more` : '' };
  }
  /** Something of the call I am in is another now. */
  heard(): void {
    const { live } = this.spoken() ?? {};
    if (live?.id !== this.last?.id) {
      // I left it: what was read goes on being read.
      if (!live && this.tab === 'transcript' && this.last) this.opened = { source: this.last.source, id: this.last.id };
      this.tab = live && this.tab === 'transcript' ? 'transcript' : 'chat';
      this.last = live;
      if (this.level) return this.look(this.level, this.thing);
    }
    this.last = live;
    this.fill();
  }
  /** What is said now, or was said in a call. */
  read(which?: Which): void {
    if (which) this.opened = which;
    else (this.tab = 'transcript'), (this.opened = undefined);
    this.show();
  }
  /** What the line at the bottom has to know: whether one can write here, to whom, and what was typed and not sent. */
  get line(): { may: boolean; hint: string; why: string; draft: string } | undefined {
    const at = this.at;
    if (!at?.tree || !this.has(at)) return undefined;
    const line = this.kind();
    const may = Boolean(line ? line.may : beginsAt(at.tree, engine.fits('chat')));
    const kinds = this.talk.lines.filter((l) => l.may);
    return {
      may, hint: kinds.length > 1 ? `Write a ${nameOf(line!).toLowerCase()} ${at.address ? 'at' : 'to'} ${at.name}` : `Write ${at.address ? 'at' : 'to'} ${at.name}`, draft: this.drafts.get(this.key()) ?? '',
      why: line ? 'You can only read here.' : 'This place has nothing to write with yet. Who may change what it holds can write the first message.',
    };
  }
  type(text: string): void { this.drafts.set(this.key(), text); }
  send(): void { void this.write(); }
  /** Something the line shows is another now. */
  told: () => void = () => {};
  /** Over the line at the bottom: that has the tabs, and says to whom one writes. */
  over = false;
  /** Whether what was said in a call is what is shown. */
  get reads(): boolean { return Boolean(this.shown); }
  turn(tab: 'chat' | 'transcript'): void { (this.tab = tab), (this.opened = undefined), this.show(), this.told(); }
  /** For the check: what is offered here, and why. */
  get says(): { shown: boolean; of: string; kinds: string[]; why: string } {
    return { shown: Boolean(this.view) && this.has(this.at), of: this.at?.address ?? '', kinds: this.talk.lines.filter((l) => l.may).map(nameOf), why: this.talk.why };
  }

  private show(): void {
    const here = this.at ?? this.atCall;
    const chat = this.has(this.at);
    const some = Boolean(here) && (chat || Boolean(this.atCall) || Boolean(this.spoken()?.live));
    this.why.textContent = `${chat ? 'chat' : 'no chat'}: ${this.talk.why}`;
    if (this.view && (!some || this.shut || this.view.source !== here!.source)) {
      this.view.dispose();
      this.unhear();
      this.view = undefined;
    }
    this.body.hidden = !some || this.shut;
    if (this.body.hidden) return;
    if (!this.view) {
      const { source } = here!;
      const calls = {
        'chat.choose': (name: string) => (this.chosen.set(this.at!.id, name), this.fill(), this.told()),
        'chat.person': (did: string) => this.visit(did),
        'chat.there': (address: string) => this.leads(this.at!.source, address),
        'chat.earlier': () => this.earlier(),
        'chat.tab': (tab: unknown) => this.turn(tab === 'transcript' ? 'transcript' : 'chat'),
        'chat.read': (id: string) => this.read({ source: this.at!.source, id }),
        'chat.decide': (id: string) => this.lead(this.at!.source, id),
        'chat.export': () => { const id = this.shown!.id; this.out = this.out?.id === id ? undefined : { id, said: '' }; this.fill(); },
        'chat.copy': () => this.copy(),
        'chat.save': () => this.save(),
        'chat.back': () => ((this.opened = undefined), (this.tab = 'chat'), this.fill()),
      };
      this.view = { ...mountView(this.body, 'chat', source, '', '', calls), source };
      this.view.setLive(true);
    }
    this.fill();
  }

  private hear(sources: string[]): void {
    for (const [s, stop] of this.hears) if (!sources.includes(s)) stop(), this.hears.delete(s);
    for (const s of sources) if (!this.hears.has(s)) this.hears.set(s, watch(s, () => this.fill()));
  }
  private unhear = (): void => this.hear([]);
  /** The call whose lines are shown, if it is one. */
  private get shown(): Which | undefined {
    const { live } = this.spoken() ?? {};
    if (this.opened) return this.opened;
    if (live && (this.tab === 'transcript' || !this.has(this.at) && !this.atCall)) return { source: live.source, id: live.id };
    return this.atCall && !this.has(this.at) ? { source: this.atCall.source, id: this.atCall.address } : undefined;
  }

  private kind(): Line | undefined {
    const name = this.chosen.get(this.at!.id);
    return this.talk.lines.find((l) => l.action.name === name) ?? this.talk.lines[0];
  }
  /** Of the place and the kind somebody chose there. The first kind has no name in it: it may be put in with the first line. */
  private key = (): string => `${this.at!.id}>${this.kind() === this.talk.lines[0] ? '' : this.kind()!.action.name}`;

  /** The answer can come when somebody has gone on to another place: it belongs to where it was sent. */
  private async write(): Promise<void> {
    const [at, line, key] = [this.at!, this.kind(), this.key()];
    const text = (this.drafts.get(key) ?? '').trim();
    const begin = line ? undefined : beginsAt(at.tree, engine.fits('chat'));
    if (!text || !(line?.may || begin)) return;
    this.sending.set(key, [...(this.sending.get(key) ?? []), text]);
    this.drafts.delete(key);
    this.refused.delete(key);
    this.fill();
    this.told();
    const why = await this.sent(at, text, line, begin?.name);
    const list = this.sending.get(key) ?? [];
    this.sending.set(key, list.filter((_, i) => i !== list.indexOf(text)));
    if (why === undefined) this.refused.delete(key);
    else {
      // The text comes back, unless another is being written.
      this.refused.set(key, why);
      if (!this.drafts.get(key)) this.drafts.set(key, text);
    }
    this.fill();
    this.told();
  }
  /** Why it was not kept, or nothing. */
  private async sent({ source, address }: Place, text: string, line?: Line, begin?: string): Promise<string | undefined> {
    if (begin) {
      const how = await answerTo(source, send(source, '', begin, {}));
      if (how?.state !== 'done') return how?.text ?? 'The connection is gone';
      line = await this.comes(source, address);
      if (!line) return 'This place is not ready for messages yet. Send it once more in a moment.';
    }
    const how = await answerTo(source, send(source, address, line!.action.name, { [line!.text.name]: text }));
    return how?.state === 'done' ? undefined : (how?.text ?? 'The connection is gone');
  }
  private comes = (source: string, address: string): Promise<Line | undefined> => new Promise((done) => {
    const look = () => { const line = talkAt(open(source, address), engine.fits('chat')).lines.find((l) => l.may); if (line) end(line); };
    const end = (line?: Line) => (stop(), clearTimeout(late), clearInterval(again), done(line));
    const stop = watch(source, look);
    const again = setInterval(look, 300);
    const late = setTimeout(end, COMES);
  });

  private earlier(): void {
    if (!this.view || !this.shown && !this.at) return;
    const key = this.shown?.id ?? this.key();
    const many = this.many.get(key) ?? LINES;
    if (this.total <= many) return;
    this.many.set(key, many + LINES);
    this.fill();
  }
  private total = 0;

  /** The lines of a kind here, with what was answered to them, the newest first. */
  private said(source: string, me: string | undefined, line: Line, many: number, from = 0): { list: Said[]; total: number; waits: boolean } {
    const how = line.action.params.find((p) => p.anchor.endsWith('.source'))?.name;
    const groups = [line.action.into, line.action.also].filter(Boolean).map((a) => open(source, a, page(from, many)));
    const out = new Map<string, Said>();
    const add = (r: Tree, re: string, deep: number): void => {
      const id = String(r[1]);
      const text = textOf(r, line.text.name) ?? (deep ? textOf(r, 'text') : titleOf(r));
      if (r[0] !== 'RECORD' || text === undefined || out.has(id)) return;
      const did = textOf(r, 'BY') ?? '';
      const ofDid = textOf(r, 'BOT_OF');
      out.set(id, { id, text, did, at: textOf(r, 'AT') ?? '', re, how: (how && textOf(r, how)) ?? '', ...(ofDid ? { ofDid } : {}), ...(part(r, 'SENDING') && !textOf(r, 'SENDING') ? { quick: true } : {}) });
      const answers = line.action.answers && deep < DEEP ? r[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === line.action.answers) : undefined;
      for (const a of answers?.[3] ?? []) if (a[0] === 'REF') { const one = open(source, String(a[1])); if (one) add(one, `${whoIs(did, (d) => open(source, d), me)}: ${clip(text, 60)}`, deep + 1); }
    };
    for (const g of groups) for (const r of g?.[3] ?? []) add(r, '', 0);
    return { list: [...out.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)), total: groups.reduce((s, g) => s + Number((g && part(g, 'COUNT')?.[1]) ?? 0), 0), waits: groups.some((g) => g && part(g, 'PENDING')) };
  }

  private entry = callLine;
  private dress(source: string, me: string | undefined, person: (did: string) => string, l: Said) {
    const who = l.did.startsWith('did:') ? open(source, l.did) : null;
    const owner = l.ofDid ? open(source, l.ofDid) : null;
    const member = l.ofDid ? open(source, '')?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === l.ofDid) : undefined;
    const named = (owner && textOf(owner, 'NAME')) || (member && textOf(member, 'NAME')) || '';
    return { ...l, call: '', by: person(l.did), bot: l.ofDid ? botName(named) : '', picture: (who && textOf(who, 'PICTURE')) ?? '', mine: l.did === me, at: plainly(l.at) };
  }
  /** The last lines of a call, the first one first: for its own page. */
  linesOf(source: string, id: string, many: number): { list: { who: string; did: string; at: string; text: string }[]; total: number; waits: boolean } {
    const place = this.place(`${source}|`);
    const line = talkAt(open(source, id), engine.fits('chat')).lines[0];
    if (!line) return { list: [], total: 0, waits: true };
    const { list, total, waits } = this.said(source, place?.me, line, many);
    return { list: list.map((l) => ({ who: whoIs(l.did, (d) => open(source, d), place?.me), did: l.did, at: plainly(l.at), text: l.text })).reverse(), total, waits };
  }
  /** The whole call as a document, or nothing while not all of it is here: what is asked for is told, and then this is looked at again. */
  private exported({ source, id }: Which): { name: string; text: string } | undefined {
    const { live } = this.spoken() ?? {};
    const now = live && live.source === source && live.id === id ? live : undefined;
    const place = this.place(now?.place ?? `${source}|`);
    const me = this.place(`${source}|`)?.me ?? place?.me;
    const line = talkAt(open(source, id), engine.fits('chat')).lines[0];
    if (!line) return undefined;
    const all = new Map<string, Said>();
    let waits = false;
    for (let from = 0, total = 1; from < total; from += STEP) {
      const some = this.said(source, me, line, PAGE, from);
      for (const l of some.list) all.set(l.id, l);
      (total = some.total), (waits ||= some.waits);
    }
    // In the order of the panel, turned round: also lines of the same moment stand as they are read there.
    const lines = [...all.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)).reverse();
    const held = this.spoken()?.heldAt(source, id, [place, this.at, this.place(`${source}|`)]);
    // Who spoke is in it too: the list of a call may name only those who are in it now.
    const dids = [...new Set([...(held?.who ?? []), ...lines.map((l) => l.did)])].filter(Boolean);
    // A name is read when it is first asked for.
    for (const did of dids) { const who = did.startsWith('did:') ? open(source, did) : null; waits ||= Boolean(who && part(who, 'PENDING')); }
    if (waits) return undefined;
    const person = (did: string) => whoIs(did, (d) => open(source, d), me);
    const since = held?.since || lines[0]?.at || '';
    return {
      name: fileOf(place?.name ?? '', since),
      text: documentOf({ title: held?.title ?? '', place: place?.name ?? '', since, until: now ? '' : held?.until || lines.at(-1)?.at || '', who: dids.map(person), lines: lines.map((l) => ({ did: l.did, by: person(l.did), at: l.at, text: l.text, written: l.how === 'typed' })) }),
    };
  }
  private tell(said: string): void { if (this.out) (this.out.said = said), this.fill(); }
  /** At once in the press: a browser lets a page copy only then. */
  private copy(): void {
    const doc = this.shown && this.exported(this.shown);
    if (!doc) return;
    const no = () => this.tell('This browser does not let the page copy. Save it as a file instead.');
    if (!navigator.clipboard) return no();
    void navigator.clipboard.writeText(doc.text).then(() => this.tell('Copied'), no);
  }
  private save(): void {
    const doc = this.shown && this.exported(this.shown);
    if (!doc) return;
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([doc.text], { type: 'text/markdown;charset=utf-8' }));
    a.download = doc.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 60_000);
    this.tell('');
  }

  /** All that was said in one call, the newest first. */
  private script({ source, id }: Which): Record<string, unknown> {
    const { live } = this.spoken() ?? {};
    const now = live && live.source === source && live.id === id ? live : undefined;
    const place = [this.atCall, this.at].find((p) => p?.source === source) ?? this.place(`${source}|`);
    const me = place?.me;
    const person = (did: string) => whoIs(did, (d) => open(source, d), me);
    const line = talkAt(open(source, id), engine.fits('chat')).lines[0];
    const many = this.many.get(id) ?? LINES;
    const { list, total, waits } = line ? this.said(source, me, line, many) : { list: [], total: 0, waits: true };
    this.total = total;
    const out = this.out?.id === id ? this.out : undefined;
    const held = this.spoken()?.heldAt(source, id, [this.place(live?.place ?? ''), this.at, this.place(`${source}|`)]);
    return {
      call: held ? this.entry(held, person) : 'Call', lines: list.map((l) => this.dress(source, me, person, l)), hears: now?.now ?? '',
      more: total > many ? `Show earlier ones: ${many} of ${total.toLocaleString('en-GB')} are here` : '',
      empty: waits ? 'loading' : now ? (now.on ? 'It is on. What is said stands here in a moment.' : 'Nothing is written down yet. “Transcript” in the call switches it on, for everybody in it.') : 'Nothing was written down in this call.',
      state: now ? (now.on ? 'On, for everybody in this call' : 'Off') : '', back: Boolean(this.opened) && this.has(this.at),
      some: list.length > 0, exporting: Boolean(out), ready: Boolean(out && this.exported({ source, id })), told: out?.said ?? '',
    };
  }

  private fill(): void {
    if (!this.view) return;
    const { live } = this.spoken() ?? {};
    const { shown } = this;
    const chat = this.has(this.at);
    this.hear([...new Set([this.view.source, ...(shown ? [shown.source] : [])])]);
    this.view.session.provide('talk', { over: this.over, tabs: Boolean(live) && chat && !this.opened && !this.over, transcript: Boolean(shown), on: Boolean(live?.on), script: shown ? this.script(shown) : null });
    if (!shown && this.at?.tree) this.fillChat(this.at, this.at.tree);
    this.view.session.flush();
    this.markBots();
  }
  /** The tree cannot hold the drawn sign. It is put on after the view is drawn, and only from the helper. */
  private markBots(): void {
    for (const old of this.body.querySelectorAll('.bot-of')) old.remove();
    for (const el of this.body.querySelectorAll<HTMLElement>('[data-bot]')) {
      const name = el.getAttribute('data-bot') ?? '';
      if (name) el.append(botMark(name));
    }
  }
  private fillChat({ source, me, person, name, address }: Place, tree: Tree): void {
    const line = this.kind();
    const key = this.key();
    const may = Boolean(line ? line.may : beginsAt(tree, engine.fits('chat')));
    const many = this.many.get(key) ?? LINES;
    const { list, total, waits } = line ? this.said(source, me, line, many) : { list: [], total: 0, waits: Boolean(part(part(tree, 'SHOWS') ?? tree, 'PENDING')) };
    this.total = total;
    // Seen is what is on a page somebody looks at.
    if (!document.hidden && this.first(line) && list[0]) this.saw(source, address, list[0].at);
    // The calls of the place stand between the lines by when they began. Those from before the first line that is here come with it.
    const from = total > many ? list.at(-1)?.at ?? '' : '';
    const calls = this.first(line) ? (this.spoken()?.held(this.at, Math.ceil(many / LINES) * CALLS) ?? []).filter((c) => c.since >= from) : [];
    const lines = [...list.map((l) => ({ when: l.at, ...this.dress(source, me, person, l) })), ...calls.map((c) => ({ when: c.since, id: c.id, call: c.id, text: this.entry(c, person), live: c.live, waits: c.waits ? `${c.waits} suggestion${c.waits === 1 ? ' waits' : 's wait'}` : '' }))].sort((a, b) => (a.when < b.when ? 1 : a.when > b.when ? -1 : 0));
    const kinds = this.talk.lines.filter((l) => l.may);
    this.view!.session.provide('chat', {
      action: line?.action.name ?? '', place: name, ...this.newsHere(source, address), about: address ? 'Chat about' : 'Chat of this place', lines,
      kinds: kinds.length > 1 ? kinds.map((l) => ({ name: l.action.name, label: nameOf(l) })) : [],
      more: total > many ? `Show earlier ones: ${many} of ${total.toLocaleString('en-GB')} are here` : '',
      empty: waits ? 'loading' : line || may ? 'Nobody has written here yet.' : 'Nobody has written here yet, and this place has nothing to write with. Who may change what it holds can write the first message.',
      last: this.refused.get(key) ?? '',
      // The line itself is there at once. That it is still on its way is said only when that takes long.
      sending: (this.sending.get(key) ?? []).filter((text) => !list.some((l) => l.quick && l.text === text)),
    });
  }
  /** Calls stand in the talk itself, and not among the steps of a thing. */
  private first = (line?: Line): boolean => !line || line === this.talk.lines[0];
}
