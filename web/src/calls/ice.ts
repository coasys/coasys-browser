/**
 * Somebody's own servers between callers (STUN and TURN), for calls from person to person. They stand on this device alone, in
 * one key of its storage: no space, no host and no other person gets them, and nothing here prints them. A call uses them
 * beside those of the host. How a relay is tried is that host's own way (`node/relay.ts`).
 */
import './ice.css';
import { overRelay, relayUrls, relayWords } from '../node/relay';

/** As it was typed. `address`: one or several, with a space between them. */
export interface Own { address: string; name: string; password: string }
type Server = { urls: string[]; username?: string; credential?: string };
const KEY = 'own-ice-servers';
/** What the client takes when it is given none. A list of one's own would replace it. */
const STUN: Server[] = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] }];
/** A browser makes no connection at all when it is given too many. */
const MOST = 20;
const isTurn = (u: string): boolean => /^turns?:/i.test(u);
const NOT = 'This is no address of a server. It looks like turn:turn.example.org:3478 or stun:stun.example.org:3478, without a name or a password in it.';

function urlsOf(address: string): string[] {
  const all = address.split(/[\s,;]+/).filter(Boolean);
  if (!all.length) throw new Error('An address is missing. It looks like turn:turn.example.org:3478.');
  return [...new Set(all.flatMap((one) => {
    if (/^stun:/i.test(one)) {
      const m = /^stun:(?:\/\/)?(\[[0-9a-f:]+\]|[a-z0-9.-]+)(?::(\d{1,5}))?$/i.exec(one);
      if (!m || (m[2] && !(Number(m[2]) > 0 && Number(m[2]) < 65536))) throw new Error(NOT);
      return [`stun:${m[1].toLowerCase()}:${m[2] ?? 3478}`];
    }
    try { return relayUrls(one); } catch { throw new Error(NOT); }
  }))];
}
/** What the browser takes, or a mistake with a sentence that has nothing of what was typed in it. */
export function serverOf(own: Own): Server {
  const urls = urlsOf(own.address);
  if (!urls.some(isTurn)) return { urls };
  if (!own.name || !own.password) throw new Error('A TURN server asks for a name and a password. Only a STUN server (stun:) goes without.');
  return { urls, username: own.name, credential: own.password };
}
/** What is kept here. What is not right in it is left out, so that it stops no call. */
export function ownServers(): Own[] {
  try {
    const all = JSON.parse(localStorage.getItem(KEY) ?? '[]') as Partial<Own>[];
    return all.map((s) => ({ address: String(s.address ?? ''), name: String(s.name ?? ''), password: String(s.password ?? '') })).filter((s) => { try { return Boolean(serverOf(s)); } catch { return false; } });
  } catch { return []; }
}
/** Checks all of it first: what is not right is not kept. */
export function keepServers(all: Own[]): void {
  const clean = all.map((s) => ({ address: s.address.trim().split(/[\s,;]+/).join(' '), name: s.name.trim(), password: s.password.trim() }));
  if (clean.flatMap((s) => serverOf(s).urls).length > MOST) throw new Error('These are more addresses than a call can use. Remove one first.');
  try {
    if (clean.length) localStorage.setItem(KEY, JSON.stringify(clean));
    else localStorage.removeItem(KEY);
  } catch { throw new Error('This browser keeps nothing for this page, so the server could not be saved.'); }
}
const ownTurn = (): boolean => ownServers().some((s) => serverOf(s).urls.some(isTurn));

/** The setting of a call with one's own servers beside those of the host. Without own ones it is the host's, unchanged. */
export function withOwn<C extends { iceServers?: Server[] }>(node: C | undefined) {
  const own = ownServers().map(serverOf);
  if (!own.length) return node;
  const near = node?.iceServers?.length ? node.iceServers : own.some((s) => s.urls.some((u) => !isTurn(u))) ? [] : STUN;
  return { mode: 'mesh' as const, fallback: 'mesh' as const, maxMeshParticipants: 8, ...node, iceServers: [...own, ...near] };
}

/** Said when somebody in the call is not reached. `relay`: one could be used, of the host or one's own. */
export function noWay(who: string, how: 'relay' | 'mesh', relay: boolean): string {
  const mine = how === 'mesh' && ownTurn();
  const why = how === 'relay' ? 'this host could not carry the call either' : mine ? 'your own TURN server did not help' : relay ? 'the relay of your host did not help' : 'your host has no relay';
  const next = how === 'relay' ? '' : mine ? 'Try it under “STUN and TURN servers”. ' : relay ? 'Under “STUN and TURN servers” you can give a TURN server of your own. ' : 'A relay at one of you is enough: give a TURN server under “STUN and TURN servers”. ';
  return `No way to ${who} was found: the two networks let nothing through directly, and ${why}. You do not hear or see each other. ${next}Another network, a phone's for example, can help too.`;
}

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const button = (text: string, what: string, run: () => void): HTMLButtonElement => { const b = el('button', '', text); b.type = 'button'; b.dataset.ice = what; b.onclick = run; return b; };

/** Before a call and in it there is one each, and other windows have theirs: all of them show what is kept now. */
const shown = new Set<() => void>();
const same = (a: Own, b?: Own): boolean => a.address === b?.address && a.name === b.name && a.password === b.password;

/** `wait`: the call is not ready to join again. Nothing: there is no call that would use them. */
export type Again = () => Promise<void> | 'wait' | undefined;

/** The part “STUN and TURN servers”: before a call, in it, and under This app. */
export class Connection {
  readonly el = el('details', 'ice');
  private head = el('summary');
  private list = el('div', 'servers');
  private form = el('form');
  private note = el('p', 'note');
  private address = el('input');
  private name = el('input');
  private password = el('input');
  /** The one that is being changed. */
  private had?: Own;
  private taking = false;
  private redraw = (): void => this.draw();
  private onStore = (e: StorageEvent): void => { if (e.key === KEY || e.key === null) this.draw(); };

  constructor(private again: Again = () => undefined) {
    this.note.setAttribute('role', 'status');
    const field = (input: HTMLInputElement, label: string, what: string, hint = '') => {
      const l = el('label', '', label);
      Object.assign(input, { autocomplete: 'off', spellcheck: false, placeholder: hint });
      input.setAttribute('autocapitalize', 'none');
      input.dataset.ice = what;
      l.append(input);
      return l;
    };
    this.password.type = 'password';
    const save = button('Save', 'save', () => {});
    save.type = 'submit';
    save.className = 'yes';
    const feet = el('div', 'feet');
    feet.append(save, button('Cancel', 'cancel', () => { this.say(''); this.edit(null); }));
    this.form.noValidate = true;
    this.form.append(field(this.address, 'Address', 'address', 'turn:turn.example.org:3478'), field(this.name, 'Name, for TURN', 'name'), field(this.password, 'Password, for TURN', 'password'), feet);
    this.form.onsubmit = (e) => { e.preventDefault(); this.save(); };
    // What is typed here is no key of the stage.
    this.el.onkeydown = (e) => e.stopPropagation();
    this.el.ontoggle = () => this.el.open && !this.form.contains(document.activeElement) && this.draw();
    this.el.append(this.head,
      el('p', 'why', 'Your own servers for calls from person to person, beside those of your host. A TURN server passes sound and picture on when two networks let nothing through directly: one, at one of the two, is enough. Several addresses of one server go with a space between them.'),
      this.list, this.form, this.note,
      el('p', 'kept', 'Kept on this device only, for every host you use: never written into a space, or sent to a host or to another person.'));
    this.edit(null);
    shown.add(this.redraw);
    addEventListener('storage', this.onStore);
  }
  /** Drop the listeners. A settings page makes one of these each time it opens. */
  stop(): void {
    shown.delete(this.redraw);
    removeEventListener('storage', this.onStore);
  }
  /** From the sentence that says there is no way. */
  show(): void {
    this.el.open = true;
    this.draw();
    if (!ownServers().length) this.edit();
    this.el.scrollIntoView({ block: 'nearest' });
  }
  private say(text: string, bad = false): void {
    this.note.textContent = text;
    this.note.toggleAttribute('data-bad', bad);
  }
  /** One of them, a new one, or with null none. */
  private edit(had?: Own | null): void {
    this.form.hidden = had === null;
    this.had = had ?? undefined;
    this.address.value = had?.address ?? '';
    this.name.value = had?.name ?? '';
    // The one that is kept is not put on the page again.
    this.password.value = '';
    this.password.placeholder = had?.password ? 'Kept. Leave it empty to keep it' : '';
    this.draw();
    if (had !== null) this.address.focus();
  }
  private draw(): void {
    const all = ownServers();
    this.head.textContent = all.length ? `STUN and TURN servers · ${all.length} server${all.length === 1 ? '' : 's'} of your own` : 'STUN and TURN servers';
    this.list.replaceChildren(...all.map((s) => {
      const row = el('div', 'server');
      const what = el('span');
      what.append(el('b', '', s.address), el('small', '', s.name ? `${s.name} · password kept` : 'no password'));
      row.append(what, ...(serverOf(s).urls.some(isTurn) ? [button('Try', 'try', () => void this.attempt(s))] : []), button('Change', 'change', () => { this.say(''); this.edit(s); }), button('Remove', 'remove', () => this.put(ownServers().filter((x) => !same(x, s)), 'Removed.')));
      return row;
    }), ...(this.form.hidden ? [button('Add a server', 'add', () => { this.say(''); this.edit(); })] : []));
  }
  private save(): void {
    const all = ownServers();
    const { had } = this;
    const next = { address: this.address.value, name: this.name.value, password: this.password.value.trim() || had?.password || '' };
    this.put(all.some((s) => same(s, had)) ? all.map((s) => (same(s, had) ? next : s)) : [...all, next], 'Saved.');
  }
  private put(all: Own[], done: string): void {
    try { keepServers(all); } catch (e) { return this.say((e as Error).message, true); }
    this.edit(null);
    for (const draw of shown) draw();
    this.say(done);
    void this.take(done);
  }
  /** A line that is there keeps the servers it was made with, so the call joins again. */
  private async take(done: string): Promise<void> {
    if (this.taking) return;
    this.taking = true;
    let how = this.again();
    for (; how === 'wait'; how = this.again()) await new Promise((r) => setTimeout(r, 300));
    // Changed once more from here on, it joins once more.
    this.taking = false;
    if (!how) return;
    this.say(`${done} The call joins again by itself…`);
    await how;
    if (this.note.textContent?.endsWith('by itself…')) this.say(`${done} The call has joined again and uses what stands here now.`);
  }
  private async attempt(s: Own): Promise<void> {
    this.say('Trying it: this takes up to ten seconds…');
    try {
      const { urls, ...login } = serverOf(s);
      const { good, words } = relayWords(await overRelay({ urls: urls.filter(isTurn), ...login }));
      this.say(`${words}.`.replace(/([?.])\.$/, '$1'), !good);
    } catch { this.say('This browser could not try it.', true); }
  }
}
