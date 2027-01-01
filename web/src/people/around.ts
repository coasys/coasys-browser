/**
 * The others, where they are: a face on the circle somebody is in, passed up to the outer ones; on the same level
 * their pointer, beside the thing they point at; a ring and names around a place with a call; and a row of who is
 * in this space, where one can follow somebody. All of it comes from `around:` of the space (`near` in `engine.ts`):
 * nothing is drawn for somebody who is not heard. It lies over the plane and changes nothing in it.
 */
import './around.css';
import { near, open, part, tell, textOf, type Tree } from '../engine/engine';
import { coded, type Levels, split } from '../workspace/levels';
import { hueOf, plainly } from '../kinds/names';
import type { Plane } from '../workspace/plane';

export const AROUND = 'around:';
/** A page nobody looks at says after this long that I am not there. A call keeps me. */
const AWAY = 60_000;
const POINT = 110;
/** Before the address of a thing that somebody has in the hand, where they would point at one. */
const CARRIED = 'carried ';
/** So many spaces are listened to at once. */
const SPACES = 40;

interface Who { source: string; did: string; path: string[]; /** The thing they look at. */ on?: string; /** They are on the other side of the space, at its DNA. */ back?: boolean; /** In a call, and where is not said. */ hidden?: boolean; call?: { id: string; at: string[] }; point?: { on: string; x: number; y: number } }
const el = (tag: string, cls = '', text = ''): HTMLElement => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
/** The level somebody is at. The way there may be another one: what a small group holds can stand on the level above it. */
const end = (path: string[]): string => path.at(-1) ?? '';

export class Others {
  readonly el = el('div', 'others');
  readonly row = el('div', 'whohere');
  private heard = new Map<string, () => void>();
  private told = '';
  private shown = new Map<string, HTMLElement>();
  private pointed = 0;
  private pointing = false;
  private following?: { source: string; did: string; path: string; on?: string; back?: boolean; name: string };
  /** What I look at here, when the map is at rest; and to look at something. */
  looks: () => string | undefined = () => undefined;
  lookAt: (source: string, address?: string) => void = () => {};
  /** Whether I am on the other side myself, or on the way there: then nothing of the map is drawn, and I point at nothing of it. And to turn with somebody. */
  behind: () => { back: boolean; still: boolean } = () => ({ back: false, still: false });
  turns: (source: string, back: boolean) => Promise<void> = () => Promise.resolve();
  /** Who is shown another way, and is no face here. */
  skips: (did: string) => boolean = () => false;
  private going = false;
  private hiding?: ReturnType<typeof setTimeout>;
  private away = false;
  private drawnRow = '';
  /** The call I am in, and the way to where it is. */
  private call?: { source: string; id: string; path: string[]; note?: string; how?: string; comes?: boolean; turn?: number };
  seen = localStorage.getItem('unseen') !== 'yes';

  constructor(private plane: Plane, private world: Levels, private sources: () => string[], private on: () => boolean, private say: (text: string) => void) {
    document.addEventListener('pointermove', this.move, { passive: true });
    document.documentElement.addEventListener('pointerleave', () => this.unpoint());
    // My own first move ends following, and nothing else has to be done for it.
    for (const e of ['pointerdown', 'wheel', 'keydown'] as const) document.addEventListener(e, (x) => { if (this.following && x.isTrusted && !this.row.contains(x.target as Node) && !(x.target as Element).closest?.('.call, .call-people')) this.unfollow(); }, { capture: true, passive: true });
    document.addEventListener('visibilitychange', () => {
      clearTimeout(this.hiding);
      if (document.hidden) this.hiding = setTimeout(() => { if (!this.call) (this.away = true), this.be(); }, AWAY);
      else (this.away = false), this.be();
    });
    addEventListener('pagehide', () => { for (const s of this.heard.keys()) tell(s, AROUND, 'leave', {}); });
    setInterval(() => this.look(), 100);
    const frame = () => { if (plane.moving && this.shown.size) this.draw(); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }

  /** The spaces there are, or the level one is in, are others. */
  arrived(): void {
    const now = this.on() ? this.sources().slice(0, SPACES) : [];
    for (const [s, stop] of this.heard) if (!now.includes(s)) stop(), this.heard.delete(s);
    for (const s of now) if (!this.heard.has(s)) this.heard.set(s, near(s, () => this.changed()));
    this.unpoint();
    this.be();
    this.look();
  }
  inCall(call?: { source: string; id: string; path: string[]; note?: string; how?: string; comes?: boolean; turn?: number }): void {
    this.call = call;
    this.be();
  }
  /** The way of a level inside its space, as the space calls it: other machines have the same one. */
  private wayOf(ids: string[]): { source: string; path: string[] } | undefined {
    const at = ids.findIndex((id) => this.heard.has(split(id).source) && split(id).address === '' && !split(id).field && !split(id).make && split(id).word === undefined);
    if (at < 0) return undefined;
    const { source } = split(ids[at]);
    const path: string[] = [];
    for (const id of ids.slice(at + 1)) { const s = split(id); if (s.source !== source || !s.address || s.field || s.make || s.word !== undefined) break; path.push(s.address); }
    return { source, path };
  }
  private be(): void {
    const here = this.wayOf(this.plane.currentPath);
    const say = new Map<string, Record<string, unknown>>();
    if (here && this.seen && !this.away) say.set(here.source, { path: here.path, ...(this.behind().back ? { back: true } : this.looking(here.path) ? { on: this.last!.on } : {}) });
    // Whoever is in a call is known to be there by all who are in it.
    if (this.call) say.set(this.call.source, { ...(say.get(this.call.source) ?? { path: this.call.path, ...(this.seen ? {} : { hidden: true }) }), call: this.call.id, at: JSON.stringify(this.call.path), ...(this.call.note ? { note: this.call.note } : {}), ...(this.call.how ? { how: this.call.how === 'relay' && this.call.comes ? 'comes' : this.call.how } : {}), ...(this.call.turn ? { turn: this.call.turn } : {}) });
    const now = JSON.stringify([...say]);
    // A space that was not ready to be told is told as soon as it is.
    const ready = [...say.keys()].filter((s) => part(open(s, AROUND) ?? ['', null, false, []], 'CAN')).join();
    if (now + ready === this.told) return;
    for (const s of this.heard.keys()) if (!say.has(s) && this.told.includes(s)) tell(s, AROUND, 'leave', {});
    for (const [s, values] of say) tell(s, AROUND, 'be', values);
    this.told = now + ready;
  }

  private last?: { at: string; on: string; since: number };
  /** What I look at is said when it has been so for a moment: not everything the map goes over. */
  private looking(path: string[]): boolean {
    const on = this.looks();
    const at = path.join('/');
    if (!on || on === end(path)) { this.last = undefined; return false; }
    if (this.last?.on !== on || this.last.at !== at) this.last = { at, on, since: Date.now() };
    return Date.now() - this.last.since > 250;
  }

  // ---- who there is ----

  /** One for each person: the device that is in a call, else the last that was heard. */
  private everybody(source: string): { who: Who[]; missing: string } {
    const tree = open(source, AROUND);
    const me = this.world.me(source);
    const all = new Map<string, Who>();
    for (const w of tree?.[3] ?? []) {
      if (w[0] !== 'WHO' || w[1] === me) continue;
      const [call, point] = [part(w, 'CALL'), part(w, 'POINT')];
      const at = ((): string[] => { try { const v = JSON.parse(call ? (textOf(call, 'AT') ?? '[]') : '[]') as unknown; return Array.isArray(v) ? v.map(String) : []; } catch { return []; } })();
      const one: Who = { source, did: String(w[1]), path: (part(w, 'PATH')?.[3] ?? []).map((v) => String(v[1])), ...(part(w, 'ON') ? { on: String(part(w, 'ON')![1]) } : {}), ...(part(w, 'BACK') ? { back: true } : {}), ...(part(w, 'HIDDEN') ? { hidden: true } : {}), ...(call ? { call: { id: String(call[1]), at } } : {}), ...(point ? { point: { on: String(point[1]), x: Number(part(point, 'X')?.[1]), y: Number(part(point, 'Y')?.[1]) } } : {}) };
      if (!all.get(one.did)?.call) all.set(one.did, one);
    }
    return { who: [...all.values()].sort((a, b) => (a.did < b.did ? -1 : 1)), missing: (tree && textOf(tree, 'MISSING')) ?? '' };
  }
  /** Where somebody is in a space, as far as it is said. */
  of = (source: string, did: string): { path: string[]; on?: string; back?: boolean; hidden?: boolean } | undefined => this.everybody(source).who.find((w) => w.did === did);
  private person(w: { source: string; did: string }): { name: string; picture?: string } {
    const t: Tree | null = open(w.source, w.did);
    return { name: (t && textOf(t, 'NAME')) || plainly(w.did), picture: (t && textOf(t, 'PICTURE')) || undefined };
  }
  private nameOf = (source: string, address: string): string => this.world.label(`${source}|${coded(address)}`).name;

  // ---- drawing ----

  /** Somebody came, went, or looks elsewhere. */
  moved: () => void = () => {};
  private due = false;
  private changed(): void {
    if (this.due) return;
    this.due = true;
    requestAnimationFrame(() => { this.due = false; this.look(); this.moved(); });
  }
  private look(): void {
    this.be();
    this.follow();
    this.draw();
    this.drawRow();
  }
  private draw(): void {
    if (this.behind().still) return;
    const ids = this.plane.currentPath;
    const here = this.wayOf(ids);
    const base = ids.join('/');
    let frames: Map<string, DOMRect> | undefined;
    /** Where the circle of something stands on the screen, if it is on this level. */
    const boxOf = (source: string, address: string): DOMRect | undefined => {
      frames ??= new Map([...document.querySelectorAll<HTMLElement>('.frame')].filter((f) => f.dataset.path?.startsWith(`${base}/`)).map((f) => [f.dataset.path!.slice(base.length + 1), f] as const)
        .filter(([id]) => split(id).word === undefined && !split(id).field && !split(id).make).map(([id, f]) => { const s = split(id); return [`${s.source}|${s.address}`, (f.querySelector(':scope > .disc') ?? f).getBoundingClientRect()] as const; }));
      return frames.get(`${source}|${address}`);
    };
    /** What stands on this level that somebody's way goes through. Undefined when they are here, or not inside of it. */
    const through = (source: string, path: string[]): string | undefined => {
      if (here?.source !== source) return here ? undefined : '';
      const from = path.lastIndexOf(end(here.path));
      if (end(path) === end(here.path) || (here.path.length && from < 0)) return undefined;
      return path.slice(from + 1).find((a) => boxOf(source, a));
    };
    const keep = new Set<string>();
    const place = (key: string, x: number, y: number, make: () => HTMLElement, fill?: (e: HTMLElement) => void) => {
      keep.add(key);
      let e = this.shown.get(key);
      if (!e) this.shown.set(key, (e = make())), this.el.append(e);
      e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      fill?.(e);
    };
    const at = new Map<string, Who[]>();
    const calls = new Map<string, { box: DOMRect; names: string[] }>();
    for (const source of this.heard.keys()) {
      for (const w of this.everybody(source).who) {
        if (w.hidden) continue;
        const into = through(source, w.path);
        if (into !== undefined && !this.skips(w.did)) at.set(`${source}|${into}`, [...(at.get(`${source}|${into}`) ?? []), w]);
        const sits = w.call && through(source, w.call.at);
        const box = sits === undefined ? undefined : boxOf(source, sits);
        if (box) { const key = `${source}|${sits}`; const c = calls.get(key) ?? calls.set(key, { box, names: [] }).get(key)!; c.names.push(this.person(w).name); }
        if (w.point && here?.source === source && end(w.path) === end(here.path)) {
          const on = boxOf(source, w.point.on);
          if (on) place(`point ${w.did}`, on.x + on.width * w.point.x, on.y + on.height * w.point.y, () => this.arrow(w));
        }
      }
    }
    for (const [key, list] of at) {
      const cut = key.indexOf('|');
      const box = boxOf(key.slice(0, cut), key.slice(cut + 1));
      if (!box || box.width < 24) continue;
      list.slice(0, 4).forEach((w, i) => place(`face ${key} ${w.did}`, box.x + 6 + i * 20, box.y + box.height - 12, () => this.face(w), (e) => { const p = this.person(w); if (e.dataset.say !== p.name || e.hasAttribute('data-back') !== Boolean(w.back)) this.fillFace(e, w); }));
      if (list.length > 4) place(`more ${key}`, box.x + 6 + 80, box.y + box.height - 12, () => el('span', 'who more'), (e) => (e.textContent = `+${list.length - 4}`));
    }
    for (const [key, { box, names }] of calls) {
      place(`call ${key}`, box.x, box.y, () => { const e = el('div', 'ringing'); e.append(el('span')); return e; }, (e) => {
        e.style.width = `${box.width}px`;
        e.style.height = `${box.height}px`;
        e.style.borderRadius = Math.abs(box.width - box.height) < 3 ? '50%' : '18px';
        const say = `Call · ${names.slice(0, 3).join(', ')}${names.length > 3 ? ` +${names.length - 3}` : ''}`;
        if (e.firstElementChild!.textContent !== say) e.firstElementChild!.textContent = say;
      });
    }
    for (const [key, e] of this.shown) if (!keep.has(key)) e.remove(), this.shown.delete(key);
  }
  private fillFace(e: HTMLElement, w: Who): HTMLElement {
    const p = this.person(w);
    e.style.setProperty('--h', String(hueOf(w.did)));
    e.dataset.say = p.name;
    e.dataset.did = w.did;
    e.toggleAttribute('data-back', Boolean(w.back));
    e.title = `${p.name}${w.back ? ', on the other side: at the DNA' : ''}\n${w.did}`;
    e.textContent = p.picture ? '' : ([...p.name.replace(/^did:key:/, '')][0] ?? '?').toUpperCase();
    e.style.backgroundImage = p.picture ? `url(${JSON.stringify(p.picture)})` : '';
    return e;
  }
  private face = (w: Who): HTMLElement => this.fillFace(el('span', 'who'), w);
  private arrow(w: Who): HTMLElement {
    const e = el('div', 'points');
    e.style.setProperty('--h', String(hueOf(w.did)));
    e.dataset.did = w.did;
    e.innerHTML = '<svg viewBox="0 0 16 16" width="18" height="18"><path d="M2 1.5 13.5 7 8.3 8.6 6 14z"/></svg>';
    e.append(el('b', '', this.person(w).name));
    return e;
  }

  /** Who is in this space, and what one can do about it. */
  private drawRow(): void {
    const here = this.wayOf(this.plane.currentPath);
    const { who, missing } = here ? this.everybody(here.source) : { who: [], missing: '' };
    const shared = Boolean(here && missing !== 'Only you are in this space.');
    const places = who.map((w) => (w.back ? 'its DNA, on the other side' : w.path.length ? w.path.slice(-2).map((a) => this.nameOf(w.source, a)).join(' › ') : 'the space itself'));
    // In a call of this space: how many of those who are in it are here, and who of them is not in the call.
    const call = here && this.call?.source === here.source ? this.call.id : undefined;
    const members = call ? new Set((open(here!.source, '')?.[3] ?? []).filter((m) => m[0] === 'MEMBER').map((m) => String(m[1]))) : undefined;
    const of = members ? Math.max(members.size, who.length + 1) : 0;
    const without = (w: Who): boolean => Boolean(call) && w.call?.id !== call;
    const now = JSON.stringify([call, of, who.map(without), shared, here?.source, missing, this.seen, this.following?.did, who.map((w, i) => [w.did, this.person(w), places[i], Boolean(w.back), Boolean(w.call), here && end(w.path) === end(here.path)])]);
    if (now === this.drawnRow) return;
    this.drawnRow = now;
    this.row.hidden = !shared;
    if (!shared) return;
    const kids: HTMLElement[] = [];
    if (missing) kids.push(el('span', 'none', missing));
    else if (call) {
      const tally = el('span', 'tally', `${who.length + 1} of ${of} here`);
      const out = who.filter(without).map((w) => this.person(w).name);
      tally.title = `${of} are in this space, ${who.length + 1} of them are here now, and ${who.length + 1 - out.length} of those are in the call.${out.length ? ` Not in it: ${out.join(', ')}.` : ''}`;
      kids.push(tally);
    }
    // Who is here and not in the call comes first: those are the ones one looks for.
    [...who].sort((a, b) => Number(without(b)) - Number(without(a))).slice(0, 8).forEach((w) => {
      const p = this.person(w);
      const b = el('button', end(w.path) === end(here!.path) ? 'here' : '') as HTMLButtonElement;
      const name = this.following?.did === w.did ? `Following ${p.name}` : p.name;
      b.type = 'button';
      b.dataset.who = w.did;
      b.setAttribute('aria-pressed', String(this.following?.did === w.did));
      b.append(this.face(w), el('span', '', name), ...(without(w) ? [el('em', '', 'not in the call')] : []));
      if (without(w)) b.dataset.without = 'yes';
      b.title = `${p.name} is ${without(w) ? 'not in the call, and ' : w.call ? 'in a call, and ' : ''}in ${places[who.indexOf(w)]}.\n${this.following?.did === w.did ? 'Press to stop following. So does your own first move.' : 'Press to go there and follow.'}\n${w.did}`;
      if (w.call) b.dataset.call = 'yes';
      b.onclick = () => (this.following?.did === w.did ? this.unfollow() : this.startFollowing(w));
      kids.push(b);
    });
    if (who.length > 8) kids.push(el('span', 'none', `+${who.length - 8}`));
    if (!missing) {
      const eye = el('button', 'eye', this.seen ? (who.length ? '' : 'Only you are here now') : 'You are not seen') as HTMLButtonElement;
      eye.type = 'button';
      eye.dataset.eye = this.seen ? 'open' : 'shut';
      eye.insertAdjacentHTML('afterbegin', `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>${this.seen ? '' : '<path d="M4 4l16 16"/>'}</svg>`);
      eye.title = this.seen ? 'The people of this space see where you are, and where you point. Nobody else does, and it is not kept. Press to not be seen.' : 'Nobody sees where you are. In a call the others still know that you are in it. Press to be seen.';
      eye.setAttribute('aria-label', eye.title);
      eye.onclick = () => this.see(!this.seen);
      kids.push(eye);
    }
    this.row.replaceChildren(...kids);
  }

  /** Whether the others see where I am. */
  see(on: boolean): void {
    this.seen = on;
    localStorage.setItem('unseen', on ? 'no' : 'yes');
    if (!on) this.unpoint();
    this.be();
    this.look();
    this.moved();
  }

  // ---- pointing ----

  private move = (e: PointerEvent): void => {
    if (e.pointerType === 'touch' || performance.now() - this.pointed < POINT) return;
    const here = this.wayOf(this.plane.currentPath);
    if (!here || !this.seen || this.plane.moving) return;
    if (this.behind().still) return this.unpoint();
    if (!this.everybody(here.source).who.some((w) => end(w.path) === end(here.path))) return;
    this.pointed = performance.now();
    // Over a panel I point at nothing the others see.
    if ((e.target as Element).closest?.('.bar, .dock, .call, .tools, .zoomer, .my-corner, .writer, .kinds-all, .aim, .rail, .saybar, .viewswitch, .viewswitch-all, .map-side, .whohere, .hello, .edit, dialog')) return this.unpoint();
    const base = `${this.plane.currentPath.join('/')}/`;
    let best: { on: string; box: DOMRect; d: number } | undefined;
    for (const f of document.querySelectorAll<HTMLElement>('.frame')) {
      if (!f.dataset.path?.startsWith(base)) continue;
      const s = split(f.dataset.path.slice(base.length));
      if (s.source !== here.source || !s.address || s.field || s.make || s.word !== undefined) continue;
      const box = (f.querySelector(':scope > .disc') ?? f).getBoundingClientRect();
      const d = Math.hypot(Math.max(box.x - e.clientX, 0, e.clientX - box.right), Math.max(box.y - e.clientY, 0, e.clientY - box.bottom));
      if (box.width && (!best || d < best.d)) best = { on: s.address, box, d };
    }
    if (!best) return;
    this.pointing = true;
    tell(here.source, AROUND, 'point', { on: best.on, x: (e.clientX - best.box.x) / best.box.width, y: (e.clientY - best.box.y) / best.box.height });
  };
  private unpoint(): void {
    if (!this.pointing) return;
    this.pointing = false;
    const here = this.wayOf(this.plane.currentPath);
    if (here) tell(here.source, AROUND, 'point', {});
  }

  // ---- in the hand ----

  private had = 0;
  /** What I have in the hand on the map of this level, and where: the others see it go. It goes the way a pointer does, and is kept by nobody. */
  carries(address: string, how: string, at?: { x: number; y: number }): void {
    const here = this.wayOf(this.plane.currentPath);
    if (!here || !this.seen) return;
    if (at && (performance.now() - this.had < POINT || !this.everybody(here.source).who.some((w) => end(w.path) === end(here.path)))) return;
    this.had = this.pointed = at ? performance.now() : 0;
    this.pointing = false;
    tell(here.source, AROUND, 'point', at ? { on: `${CARRIED}${how} ${address}`, ...at } : {});
  }
  /** What the others on this level have in the hand now. */
  carried(how: string, as: (id: string, x: number, y: number) => { id: string; x: number; y: number }): Map<string, { x: number; y: number }> {
    const here = this.wayOf(this.plane.currentPath);
    const out = new Map<string, { x: number; y: number }>();
    if (here) for (const w of this.everybody(here.source).who) {
      if (!w.point?.on.startsWith(`${CARRIED}${how} `) || end(w.path) !== end(here.path) || Math.abs(w.point.x) > 2 || Math.abs(w.point.y) > 2) continue;
      const it = as(`${here.source}|${coded(w.point.on.slice(CARRIED.length + how.length + 1))}`, w.point.x, w.point.y);
      out.set(it.id, { x: it.x, y: it.y });
    }
    return out;
  }

  // ---- following ----

  get follows(): string | undefined { return this.following?.did; }
  /** To where somebody is, once. */
  async goTo(source: string, did: string): Promise<boolean> {
    const w = this.everybody(source).who.find((x) => x.did === did);
    if (!w || w.hidden) return false;
    this.unfollow();
    await this.goes(w);
    return true;
  }
  /** Along with somebody until I move myself; asked again, not any more. */
  along(source: string, did: string): void {
    if (this.following?.did === did) return this.unfollow();
    const w = this.everybody(source).who.find((x) => x.did === did);
    if (w && !w.hidden) this.startFollowing(w);
  }
  private startFollowing(w: Who): void {
    this.following = { source: w.source, did: w.did, path: '?', name: this.person(w).name };
    this.follow();
    this.drawRow();
  }
  private unfollow(why = ''): void {
    if (!this.following) return;
    this.following = undefined;
    if (why) this.say(why);
    this.drawRow();
  }
  private follow(): void {
    const f = this.following;
    if (!f || this.going || this.plane.moving) return;
    const w = this.everybody(f.source).who.find((x) => x.did === f.did);
    if (!w) return this.unfollow(`${f.name} is not here any more. You do not follow anybody now.`);
    const path = JSON.stringify(w.path);
    if (path === f.path && w.on === f.on && w.back === f.back) return;
    [f.path, f.on, f.back] = [path, w.on, w.back];
    this.going = true;
    void this.goes(w).finally(() => (this.going = false));
  }
  /** The place somebody is at, and on its map the thing they look at. */
  private async goes(w: Who): Promise<void> {
    const ids = this.plane.currentPath;
    const at = ids.findIndex((id) => split(id).source === w.source && split(id).address === '');
    const to = [...(at < 0 ? this.world.wayTo(`${w.source}|`) : ids.slice(0, at + 1)), ...w.path.map((a) => `${w.source}|${coded(a)}`)];
    if (to.join('/') !== ids.join('/')) await Promise.resolve(this.plane.go(to)).catch(() => {});
    await this.turns(w.source, Boolean(w.back));
    if (!w.back) this.lookAt(w.source, w.on);
  }
}
