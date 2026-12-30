/**
 * The one line at the bottom of every place: what one wants to say, and to whom. A switch at its left says whether it goes to the people
 * of the place or to the agent; that is kept for each place, on this device. What was said opens above it as a sheet, or stands in the
 * column at the side for who pins it there. On a phone it is the row at the bottom, with what makes something new behind the plus.
 *
 * It draws the line and the edge of the sheet. What is in the sheet is the talk (`side.ts`) and the agent (`agent/panel.ts`).
 */
import { icon } from '../appearance/icon';
import { el } from './panel';

export type To = 'chat' | 'agent';
export type Tab = To | 'transcript';
/** How much of what was said one sees: the last lines, or as much as there is room for. Closed is the third. */
export type Size = 'some' | 'large';
export interface AskHost {
  /** What the choice is kept by, where there is something to write to. */
  place(): string | undefined;
  /** The chat here. `why` says why nobody can write in it, where that is so. */
  chat(): { may: boolean; hint: string; why: string; draft: string; news: boolean; /** The thing and the place around it, where a line can go to either. */ where: { name: string; at: boolean; on: boolean; news: boolean }[] } | undefined;
  /** To the place around the thing, or to the thing. */
  aim(whole: boolean): void;
  /** The agent here. Without `ready` it says why not, and what one can do about it. */
  agent(): { ready: boolean; busy: boolean; hint: string; /** The same where there is little room. */ brief: string; why: string; way?: { text: string; go: () => void } } | undefined;
  type(text: string): void;
  send(to: To, text: string): void;
  stop(): void;
  /** What can be read in the sheet now, and what of it is. */
  tabs(): Tab[];
  tab(): Tab;
  turn(tab: Tab): void;
  open(): boolean;
  setOpen(on: boolean): void;
  pinned(): boolean;
  pin(on: boolean): void;
  phone(): boolean;
  /** What can be made here from the row, on a phone. */
  makes(): boolean;
  undo(): (() => void) | undefined;
  /** Something stands elsewhere now. */
  changed(): void;
}

const TO = 'ask-to';
const SIZE = 'ask-size';
/** So many places are remembered, the last ones. */
const MOST = 300;
const called = (t: Tab): string => t.replace(/^./, (c) => c.toUpperCase());
const SIGNS: Record<To, string> = { chat: 'chat-circle', agent: 'sparkle' };
/** So wide the line has to be for the longer hint. */
const ROOM = 345;
/** So far a finger pulls the edge of the sheet until it is of another height. */
const PULL = 36;
const typing = (e: Event): boolean => e.composedPath().some((n) => n instanceof HTMLElement && (/^(input|textarea|select)$/i.test(n.tagName) || n.isContentEditable));

export class Ask {
  readonly el = el('section', 'askline');
  /** Where the talk and the agent stand while they are not at the side. */
  readonly body = el('div', 'ask-body');
  private sheet = el('div', 'ask-sheet');
  private tabs = el('div', 'ask-tabs');
  private head = el('header');
  private row = el('form', 'ask-row');
  /** Where a line of the chat goes, while there are two places it could go to. */
  private where = el('div', 'ask-where');
  private to = el('div', 'ask-to');
  private why = el('p', 'ask-why');
  private plus = this.button('plus', 'New: what can be made here', 'plus', () => this.more(!document.documentElement.hasAttribute('data-plus')));
  private back = this.button('undo', 'Undo', 'arrow-counter-clockwise', () => this.host.undo()?.());
  private show = this.button('show', 'Show what was said', 'caret-up', () => this.host.setOpen(!this.host.open()));
  private bigger = this.button('size', 'Larger', 'arrows-out-simple', () => this.grow(this.size === 'large' ? 'some' : 'large'));
  private hold = this.button('pin', 'Keep it at the side', 'push-pin', () => this.host.pin(!this.host.pinned()));
  private halt = this.button('stop', 'Stop', 'stop', () => this.host.stop());
  private go = this.button('send', 'Send', 'arrow-up', () => {});
  private kbd = el('kbd', '', '/');
  readonly field = el('textarea');
  private kept: Record<string, To>;
  /** What was typed for the agent and not sent, by place. That of the chat is kept with the chat. */
  private drafts = new Map<string, string>();
  private at = '';
  private drawn = '';
  /** How wide the words have it, and how high the line and its sheet were last. */
  private room = 0;
  private high = '';
  size: Size = localStorage.getItem(SIZE) === 'large' ? 'large' : 'some';

  constructor(private host: AskHost) {
    try { this.kept = JSON.parse(localStorage.getItem(TO) ?? '{}') as Record<string, To>; } catch { this.kept = {}; }
    this.el.hidden = true;
    this.el.setAttribute('aria-label', 'Write to this place');
    this.to.setAttribute('role', 'group');
    this.to.setAttribute('aria-label', 'To whom');
    this.field.rows = 1;
    this.field.autocomplete = 'off';
    this.field.name = 'say';
    this.go.type = 'submit';
    this.why.setAttribute('role', 'status');
    const x = this.button('close', 'Close', 'x', () => this.host.setOpen(false));
    this.head.append(this.tabs, this.bigger, this.hold, x);
    this.sheet.append(this.head, this.body);
    this.row.append(this.plus, this.back, this.to, this.field, this.why, this.kbd, this.halt, this.show, this.go);
    this.where.setAttribute('role', 'group');
    this.where.setAttribute('aria-label', 'Where it is said');
    this.el.append(this.sheet, this.where, this.row);
    this.row.onsubmit = (e) => { e.preventDefault(); this.send(); };
    this.field.oninput = () => { this.keep(this.field.value); this.fit(); this.look(); };
    this.field.onfocus = this.field.onblur = () => this.el.toggleAttribute('data-writes', document.activeElement === this.field);
    this.field.onkeydown = (e) => this.key(e);
    // A press beside the words is for them too.
    this.row.onpointerdown = (e) => { if (e.target === this.row) e.preventDefault(), this.field.focus(); };
    this.pulls();
    // How wide it is comes from here, and is never asked for in `look`: the browser would lay the whole page out for the answer.
    new ResizeObserver((all) => {
      const wide = Math.round(all[0].borderBoxSize[0].inlineSize);
      if (wide === this.room) return;
      this.room = wide;
      if (!this.el.hidden) this.fit(), this.look();
    }).observe(this.field);
    // So high it is now: what stands over it goes by that.
    const high = new ResizeObserver(() => {
      // First all that is read, then what is another now: each of these styles the whole page anew.
      const [all, sheet] = [this.el.offsetHeight, this.sheet.offsetHeight];
      // In a wide window only what stands over an open sheet goes by them.
      if (`${all} ${sheet}` === this.high || (!sheet && !this.host.phone())) return;
      this.high = `${all} ${sheet}`;
      const { style } = document.documentElement;
      style.setProperty('--line-high', `${all}px`);
      style.setProperty('--row-high', `${all - sheet}px`);
    });
    for (const e of [this.el, this.sheet]) high.observe(e);
    addEventListener('keydown', (e) => {
      if (e.key !== '/' || e.ctrlKey || e.metaKey || e.altKey || typing(e) || this.el.hidden || this.el.hasAttribute('inert') || document.querySelector('dialog[open], :popover-open')) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.focus();
    }, true);
    addEventListener('pointerdown', (e) => { if (e.target instanceof Element && !e.target.closest('.tools, .kinds-all, [data-do=plus]')) this.more(false); }, true);
    // The keys of a phone come up over the page: the row stands on them.
    const seen = window.visualViewport;
    const lift = () => document.documentElement.style.setProperty('--keys', `${Math.max(0, Math.round(innerHeight - seen!.height - seen!.offsetTop))}px`);
    seen?.addEventListener('resize', lift);
    seen?.addEventListener('scroll', lift);
  }
  private button(what: string, label: string, sign: string, run: () => void): HTMLButtonElement {
    const b = el('button');
    b.type = 'button';
    b.dataset.do = what;
    b.title = label;
    b.setAttribute('aria-label', label);
    b.append(icon(sign));
    b.onclick = run;
    return b;
  }

  // ---- to whom ----

  /** Whom one writes to here: what was chosen last, else the people. Who may only read is told so there, with the agent beside it. */
  get target(): To {
    const [chat, agent, place] = [this.host.chat(), this.host.agent(), this.host.place()];
    const chosen = place ? this.kept[place] : undefined;
    if (chosen === 'agent' ? agent : chosen === 'chat' ? chat : undefined) return chosen!;
    return chat || !agent ? 'chat' : 'agent';
  }
  choose(to: To): void {
    const place = this.host.place();
    if (!place) return;
    delete this.kept[place];
    this.kept[place] = to;
    this.kept = Object.fromEntries(Object.entries(this.kept).slice(-MOST));
    localStorage.setItem(TO, JSON.stringify(this.kept));
    this.at = '';
    this.host.changed();
  }
  private keep(text: string): void {
    if (this.target === 'chat') this.host.type(text);
    else this.drafts.set(this.host.place()!, text);
  }
  private get draft(): string {
    return this.target === 'chat' ? (this.host.chat()?.draft ?? '') : (this.drafts.get(this.host.place() ?? '') ?? '');
  }
  /** What could not be sent stands in the line again, unless something else is written there by now. */
  again(text: string): void {
    const place = this.host.place();
    if (place && !this.drafts.get(place)) this.drafts.set(place, text);
    this.look();
  }
  /** The cursor goes there. */
  focus(to?: To): void {
    if (to && to !== this.target) this.choose(to);
    this.field.focus({ preventScroll: true });
  }
  private send(): void {
    const text = this.draft.trim();
    const to = this.target;
    if (!text || (to === 'agent' && this.host.agent()?.busy)) return;
    if (to === 'agent') this.drafts.delete(this.host.place()!);
    this.host.send(to, text);
    this.host.setOpen(true);
    this.look();
  }
  private key(e: KeyboardEvent): void {
    if (e.isComposing) return;
    if (e.key === 'Enter' && !e.shiftKey) e.preventDefault(), this.send();
    // Shift and Tab go back to the switch, as anywhere. Where there is nobody else to write to Tab goes on as well.
    else if (e.key === 'Tab' && !e.shiftKey && this.both()) e.preventDefault(), this.choose(this.target === 'chat' ? 'agent' : 'chat'), this.field.focus({ preventScroll: true });
    else if (e.key === 'Escape') {
      e.preventDefault();
      this.field.blur();
      if (this.host.open() && !this.host.pinned()) this.host.setOpen(false);
    } else if (e.key.length > 1 && !/^(Arrow|Home|End|Back|Del|Page)/.test(e.key)) return;
    // What is typed here is no key of the map.
    e.stopPropagation();
  }
  private both = (): boolean => Boolean(this.host.chat() && this.host.agent());

  // ---- the sheet ----

  grow(size: Size): void {
    this.size = size;
    localStorage.setItem(SIZE, size);
    this.host.changed();
  }
  /** Its edge is pulled up and down with a finger, and pressed to be larger. */
  private pulls(): void {
    this.head.onpointerdown = (e) => {
      if (e.button || (e.target instanceof Element && e.target.closest('button'))) return;
      const from = e.clientY;
      const up = (u: PointerEvent) => {
        removeEventListener('pointerup', up);
        removeEventListener('pointercancel', up);
        const by = u.clientY - from;
        if (u.type === 'pointercancel' || Math.abs(by) < PULL) return;
        if (by < 0) this.grow('large');
        else if (this.size === 'large') this.grow('some');
        else this.host.setOpen(false);
      };
      addEventListener('pointerup', up);
      addEventListener('pointercancel', up);
    };
  }
  /** What can be made, over the row of a phone. */
  more(on: boolean): void {
    const root = document.documentElement;
    if (root.hasAttribute('data-plus') === on) return;
    root.toggleAttribute('data-plus', on);
    this.plus.setAttribute('aria-expanded', String(on));
  }

  // ---- what stands there ----

  /** As high as what is written in it, up to some lines. */
  private fit(): void {
    this.field.style.height = 'auto';
    this.field.style.height = `${Math.min(this.field.scrollHeight, 132)}px`;
  }
  /** One is somewhere now, or something of it changed. */
  look(): void {
    const place = this.host.place();
    this.el.hidden = !place;
    document.documentElement.toggleAttribute('data-ask', Boolean(place));
    if (!place) return document.documentElement.removeAttribute('data-where'), this.more(false);
    const [chat, agent, phone, open] = [this.host.chat(), this.host.agent(), this.host.phone(), this.host.open() && !this.host.pinned()];
    const to = this.target;
    this.sheet.hidden = !open;
    this.el.toggleAttribute('data-open', open);
    this.el.dataset.size = this.size;
    this.el.dataset.to = to;
    this.el.toggleAttribute('data-phone', phone);
    // The words in the line change only when one is elsewhere, or when they came back. Else the cursor would jump.
    const at = `${place} ${to}`;
    const { draft } = this;
    if (this.field.value !== draft) (this.field.value = draft), this.fit();
    else if (at !== this.at) this.fit();
    this.at = at;
    const where = to === 'chat' ? (chat?.where ?? []) : [];
    this.where.hidden = !where.length;
    document.documentElement.toggleAttribute('data-where', Boolean(where.length));
    const why = to === 'chat' ? (chat?.may ? '' : (chat?.why ?? '')) : agent?.ready ? '' : (agent?.why ?? '');
    const way = to === 'agent' && !agent?.ready ? agent?.way : undefined;
    const busy = to === 'agent' && Boolean(agent?.busy);
    const tabs = this.host.tabs();
    const tab = this.host.tab();
    const makes = phone && this.host.makes();
    const undo = phone && Boolean(this.host.undo());
    this.field.hidden = Boolean(why);
    // On a phone that is a line more, and what stands above the row goes by it.
    document.documentElement.toggleAttribute('data-why', Boolean(why));
    this.go.hidden = Boolean(why) || busy;
    this.go.disabled = !draft.trim();
    this.halt.hidden = !busy;
    this.kbd.hidden = phone || Boolean(why) || Boolean(draft);
    this.plus.hidden = !makes;
    if (!makes) this.more(false);
    this.back.hidden = !undo;
    // On a phone the talk of the bar at the top does that: the row has no room for another.
    this.show.hidden = this.host.pinned() || phone || !tabs.length;
    this.show.setAttribute('aria-expanded', String(open));
    this.show.setAttribute('aria-label', (this.show.title = open ? 'Put away what was said' : 'Show what was said'));
    const { room } = this;
    const hint = (to === 'chat' ? chat?.hint : room && room < ROOM ? agent?.brief : agent?.hint) ?? '';
    if (this.field.placeholder !== hint) (this.field.placeholder = hint), this.field.setAttribute('aria-label', hint);
    const now = JSON.stringify([to, Boolean(chat), Boolean(agent), chat?.news, where, why, way?.text, tabs, tab, this.size, this.host.pinned(), phone]);
    if (now === this.drawn) return;
    this.drawn = now;
    const had = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset : undefined;
    const pick = (t: To, on: boolean) => {
      const b = el('button');
      b.type = 'button';
      b.dataset.to = t;
      b.title = t === 'chat' ? 'To the people here' : 'To the agent of your node';
      b.setAttribute('aria-pressed', String(on));
      b.append(icon(SIGNS[t]), el('span', '', called(t)));
      if (t === 'chat' && chat?.news) b.dataset.news = 'yes', (b.title = 'To the people here. Something new was said');
      b.onclick = () => (this.choose(t), this.field.hidden || this.field.focus({ preventScroll: true }));
      return b;
    };
    this.to.replaceChildren(...(chat ? [pick('chat', to === 'chat')] : []), ...(agent ? [pick('agent', to === 'agent')] : []));
    this.where.replaceChildren(...where.map((w, i) => {
      const b = el('button');
      b.type = 'button';
      b.dataset.where = i ? 'place' : 'thing';
      b.title = w.on ? `What you write is said ${w.at ? 'at' : 'to'} ${w.name}` : `Write ${w.at ? 'at' : 'to'} ${w.name}${w.news ? '. Something new was said there' : ''}`;
      b.setAttribute('aria-pressed', String(w.on));
      if (w.news) b.dataset.news = 'yes';
      b.append(el('span', '', `${w.at ? 'At' : 'To'} ${w.name}`));
      b.onclick = () => (this.host.aim(i > 0), this.field.hidden || phone || this.field.focus({ preventScroll: true }));
      return b;
    }));
    this.why.hidden = !why;
    this.why.replaceChildren(el('span', '', why));
    if (way) {
      const b = el('button', 'yes', way.text);
      b.type = 'button';
      b.onclick = () => way.go();
      this.why.append(b);
    }
    this.tabs.setAttribute('role', 'group');
    this.tabs.replaceChildren(...tabs.map((t) => {
      const b = el('button', '', called(t));
      b.type = 'button';
      b.dataset.tab = t;
      b.setAttribute('aria-pressed', String(t === tab));
      b.onclick = () => this.host.turn(t);
      return b;
    }));
    const larger = this.size !== 'large';
    this.bigger.replaceChildren(icon(larger ? 'arrows-out-simple' : 'arrows-in-simple'));
    this.bigger.setAttribute('aria-label', (this.bigger.title = larger ? 'Larger' : 'Smaller'));
    this.hold.hidden = phone;
    // Drawn anew, a button that had the keys has them still.
    if (had?.to) this.to.querySelector<HTMLElement>(`[data-to=${to}]`)?.focus({ preventScroll: true });
    else if (had?.where) this.where.querySelector<HTMLElement>(`[data-where=${had.where}]`)?.focus({ preventScroll: true });
    else if (had?.tab) this.tabs.querySelector<HTMLElement>(`[data-tab=${tab}]`)?.focus({ preventScroll: true });
  }
}
