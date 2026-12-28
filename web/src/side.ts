/**
 * Beside the plane: the talk of the level one is in, there while its `CAN` offers it or it says that others may. The host places
 * and mounts it; what it looks like is a view like any other (`trees/chat.tree`).
 *
 * What is written goes to the place it was written at, and nowhere else. Where nothing can hold a line yet, this panel has what is
 * needed put in with the first one: that is the browser's own to ask for, and no view can.
 */
import { answerTo, engine, mountView, open, page, part, send, textOf, type Tree, watch } from './engine';
import { clip, plainly, titleOf, whoIs } from './names';
import { beginsAt, type Line, nameOf, type Talk, talkAt } from './talk';

/** So many of the last lines are read at first, and so many more with each step back. */
const LINES = 50;
/** So deep an answer to an answer is followed. */
const DEEP = 4;
/** So long the first line waits for the kinds it needs to be there. */
const COMES = 20_000;

/** `person` is what an agent is called there. */
export interface Place { id: string; source: string; address: string; tree: Tree | null; name: string; me?: string; person(did: string): string }
interface Said { id: string; text: string; did: string; at: string; re: string }

export class Side {
  readonly el = document.createElement('div');
  private body = document.createElement('div');
  private why = document.createElement('div');
  private shut = true;
  private at?: Place;
  private talk: Talk = { lines: [], why: '' };
  private view?: ReturnType<typeof mountView> & { source: string };
  private stop?: () => void;
  /** By place: which kind of line, how many are read, and what was typed and not sent. */
  private chosen = new Map<string, string>();
  private many = new Map<string, number>();
  private drafts = new Map<string, string>();
  private refused = new Map<string, string>();
  /** What was sent and has no answer yet, by the same. */
  private sending = new Map<string, string[]>();

  constructor(private place: (id: string) => Place | undefined, tellWhy: boolean, private visit: (address: string) => void = () => {}) {
    this.el.className = 'side';
    this.body.className = 'panel';
    this.why.className = 'why';
    this.el.append(this.body, ...(tellWhy ? [this.why] : []));
    // Who reads back to the first line that is here gets the ones before it.
    this.body.addEventListener('scroll', (e) => {
      const list = e.target instanceof HTMLElement && e.target.matches('[data-lines]') ? e.target : undefined;
      if (list && list.scrollHeight - list.clientHeight + list.scrollTop < 200) this.earlier();
    }, true);
  }

  private talkOf = (p: Place | undefined): Talk => talkAt(p?.tree ?? null, engine.fits('chat'));
  /** A shared space has a chat whatever is in it. A thing has one where something can hang on it. */
  private has = (p: Place | undefined): boolean => Boolean(p?.tree && (this.talkOf(p).lines.length || (!p.address && part(p.tree, 'SHOWS'))));
  /** Whether one can talk at a level, before one is there. */
  offers = (id: string): boolean => this.has(this.place(id));
  /** Somebody opened or shut it: the talk is drawn only while it can be seen. */
  open(on: boolean): void {
    if (this.shut === !on) return;
    this.shut = !on;
    this.show();
  }

  /** One is at a level now, or what is known of it changed. */
  look(id: string): void {
    this.at = this.place(id);
    this.talk = this.talkOf(this.at);
    this.show();
  }
  /** For the check: what is offered here, and why. */
  get says(): { shown: boolean; kinds: string[]; why: string } {
    return { shown: Boolean(this.view), kinds: this.talk.lines.filter((l) => l.may).map(nameOf), why: this.talk.why };
  }

  private show(): void {
    const here = this.at;
    const some = this.has(here);
    this.why.textContent = `${some ? 'chat' : 'no chat'}: ${this.talk.why}`;
    if (this.view && (!some || this.shut || this.view.source !== here!.source)) {
      this.view.dispose();
      this.stop?.();
      this.view = undefined;
    }
    this.body.hidden = !some || this.shut;
    if (this.body.hidden) return;
    if (!this.view) {
      const { source } = here!;
      const calls = {
        'chat.choose': (name: string) => (this.chosen.set(this.at!.id, name), this.fill()),
        'chat.person': (did: string) => this.visit(did),
        'chat.type': (text: unknown) => (this.drafts.set(this.key(), String(text ?? '')), this.fill()),
        'chat.send': () => void this.write(),
        'chat.earlier': () => this.earlier(),
      };
      this.view = { ...mountView(this.body, 'chat', source, '', '', calls), source };
      this.view.setLive(true);
      this.stop = watch(source, () => this.fill());
    }
    this.fill();
  }

  private line(): Line | undefined {
    const name = this.chosen.get(this.at!.id);
    return this.talk.lines.find((l) => l.action.name === name) ?? this.talk.lines[0];
  }
  /** Of the place and the kind somebody chose there. The first kind has no name in it: it may be put in with the first line. */
  private key = (): string => `${this.at!.id}>${this.line() === this.talk.lines[0] ? '' : this.line()!.action.name}`;

  /** The answer can come when somebody has gone on to another place: it belongs to where it was sent. */
  private async write(): Promise<void> {
    const [at, line, key] = [this.at!, this.line(), this.key()];
    const text = (this.drafts.get(key) ?? '').trim();
    const begin = line ? undefined : beginsAt(at.tree, engine.fits('chat'));
    if (!text || !(line?.may || begin)) return;
    this.sending.set(key, [...(this.sending.get(key) ?? []), text]);
    this.drafts.delete(key);
    this.refused.delete(key);
    this.fill();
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
  }
  /** Why it was not kept, or nothing. */
  private async sent({ source, address }: Place, text: string, line?: Line, begin?: string): Promise<string | undefined> {
    if (begin) {
      const how = await answerTo(source, send(source, '', begin, {}));
      if (how?.state !== 'done') return how?.text ?? 'The connection is gone';
      line = await this.comes(source);
      if (!line) return 'This place is not ready for messages yet. Send it once more in a moment.';
    }
    const how = await answerTo(source, send(source, address, line!.action.name, { [line!.text.name]: text }));
    return how?.state === 'done' ? undefined : (how?.text ?? 'The connection is gone');
  }
  private comes = (source: string): Promise<Line | undefined> => new Promise((done) => {
    const look = () => { const line = talkAt(open(source, ''), engine.fits('chat')).lines.find((l) => l.may); if (line) end(line); };
    const end = (line?: Line) => (stop(), clearTimeout(late), clearInterval(again), done(line));
    const stop = watch(source, look);
    const again = setInterval(look, 300);
    const late = setTimeout(end, COMES);
  });

  private earlier(): void {
    if (!this.view || !this.at || !this.view.session) return;
    const key = this.key();
    const many = this.many.get(key) ?? LINES;
    if (this.total <= many) return;
    this.many.set(key, many + LINES);
    this.fill();
  }
  private total = 0;

  /** The lines of a kind here, with what was answered to them, the newest first. */
  private said(line: Line, many: number): { list: Said[]; total: number; waits: boolean } {
    const { source, me } = this.at!;
    const groups = [line.action.into, line.action.also].filter(Boolean).map((a) => open(source, a, page(0, many)));
    const out = new Map<string, Said>();
    const add = (r: Tree, re: string, deep: number): void => {
      const id = String(r[1]);
      const text = textOf(r, line.text.name) ?? (deep ? textOf(r, 'text') : titleOf(r));
      if (r[0] !== 'RECORD' || text === undefined || out.has(id)) return;
      const did = textOf(r, 'BY') ?? '';
      out.set(id, { id, text, did, at: textOf(r, 'AT') ?? '', re });
      const answers = line.action.answers && deep < DEEP ? r[3].find((g) => g[0] === 'GROUP' && textOf(g, 'NAME') === line.action.answers) : undefined;
      for (const a of answers?.[3] ?? []) if (a[0] === 'REF') { const one = open(source, String(a[1])); if (one) add(one, `${whoIs(did, (d) => open(source, d), me)}: ${clip(text, 60)}`, deep + 1); }
    };
    for (const g of groups) for (const r of g?.[3] ?? []) add(r, '', 0);
    return { list: [...out.values()].sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0)), total: groups.reduce((s, g) => s + Number((g && part(g, 'COUNT')?.[1]) ?? 0), 0), waits: groups.some((g) => g && part(g, 'PENDING')) };
  }

  private fill(): void {
    if (!this.view || !this.at?.tree) return;
    const { source, me, person, tree, name, address } = this.at;
    const line = this.line();
    const key = this.key();
    const may = Boolean(line ? line.may : beginsAt(tree, engine.fits('chat')));
    const many = this.many.get(key) ?? LINES;
    const { list, total, waits } = line ? this.said(line, many) : { list: [], total: 0, waits: Boolean(part(part(tree, 'SHOWS') ?? tree, 'PENDING')) };
    this.total = total;
    const lines = list.map((l) => {
      const who = l.did.startsWith('did:') ? open(source, l.did) : null;
      return { ...l, by: person(l.did), picture: (who && textOf(who, 'PICTURE')) ?? '', mine: l.did === me, at: plainly(l.at) };
    });
    const kinds = this.talk.lines.filter((l) => l.may);
    this.view.session.provide('chat', {
      action: line?.action.name ?? '', place: name, about: address ? 'Chat about' : 'Chat of this place', lines, draft: this.drafts.get(key) ?? '', may,
      kinds: kinds.length > 1 ? kinds.map((l) => ({ name: l.action.name, label: nameOf(l) })) : [],
      more: total > many ? `Show earlier ones: ${many} of ${total.toLocaleString('en-GB')} are here` : '',
      hint: kinds.length > 1 ? `Write a ${nameOf(line!).toLowerCase()}` : `Write to ${name}`,
      empty: waits ? 'loading' : line || may ? 'Nobody has written here yet.' : 'Nobody has written here yet, and this place has nothing to write with. Who may change what it holds can write the first message.',
      last: this.refused.get(key) ?? '', only: line && !may ? 'You can only read here.' : '',
      sending: this.sending.get(key) ?? [],
    });
    this.view.session.flush();
  }
}
