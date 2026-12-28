/**
 * Faces on the map, at the thing each person looks at, and back and forward on a phone.
 * Who is where comes from `around:` through the port (`near`): a change moves the faces and does not draw the map again.
 */
import { CallWins, inCall, kinds, picturesNow, seats, shortOf, watchPictures, windowOf, type Kind } from './callwin'; // SEAM(call-map)
import { near, open, textOf } from './engine';
import { coded, type Levels, split } from './levels';
import { hueOf } from './names';
import { el } from './panel';
import type { Plane } from './plane';
import { EASE, fan, gathered, glide, peopleIn, type Person } from './who';

const AROUND = 'around:';

export class MapWho {
  private layer = el('div', 'map-who');
  private steps = el('div', 'map-steps');
  private faces = new Map<string, HTMLElement>();
  /** What each of them shows. */
  private said = new Map<string, string>();
  private dots = new Map<string, HTMLElement>();
  private more = new Map<string, HTMLElement>();
  /** SEAM(call-map): a dot, a face, or a small window, for somebody in a call. */
  private wins: CallWins;
  private kind = new Map<string, Kind>();
  private frame = { w: 1280, h: 800, top: 64 };
  private people: Person[] = [];
  private named = new Map<string, { name: string; picture?: string }>();
  private source = '';
  private stop?: () => void;
  private phone = false;
  /** Where a face was, so a change of thing eases from there. */
  private from = new Map<string, { address: string; dx: number; dy: number; at: number }>();
  private at = new Map<string, string>();
  private drawn = new Map<string, { x: number; y: number }>();
  private flying = false;

  constructor(host: HTMLElement, private plane: Plane, private world: Levels, private spot: (address: string) => { x: number; y: number; r: number; reach?: number } | undefined, /** Somebody came, moved or went. */ private moved: () => void = () => {}) {
    this.layer.hidden = true;
    const go = (by: -1 | 1, label: string) => {
      const b = el('button', '', by < 0 ? '‹' : '›');
      b.type = 'button';
      b.dataset.went = by < 0 ? 'back' : 'forward';
      b.setAttribute('aria-label', label);
      b.title = label;
      b.onclick = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: by < 0 ? 'ArrowLeft' : 'ArrowRight', altKey: true, bubbles: true, cancelable: true }));
      return b;
    };
    this.steps.append(go(-1, 'Back to where I was'), go(1, 'Forward again'));
    host.append(this.layer, this.steps);
    this.wins = new CallWins(host); // SEAM(call-map)
    watchPictures(() => this.paint());
  }

  /** The map is on, or not. Faces follow the camera; the buttons are only on a phone, and there for the list too. */
  follow(on: boolean, frame?: { w: number; h: number; top: number }): void {
    if (frame) this.frame = frame; // SEAM(call-map)
    const phone = innerWidth < 700 && (on || this.world.modeOf(this.plane.current) === 'list');
    if (phone !== this.phone) this.steps.classList.toggle('on', (this.phone = phone));
    if (!on) return this.clear();
    const source = split(this.plane.current).source;
    if (source && source !== this.source) this.listen(source);
    if (this.people.length) this.paint();
  }

  private listen(source: string): void {
    this.stop?.();
    this.source = source;
    this.people = [];
    this.named.clear();
    this.from.clear();
    this.at.clear();
    this.kind.clear();
    this.stop = near(source, () => { this.read(); this.paint(); this.kick(); this.moved(); });
    this.read();
  }
  private read(): void {
    this.people = peopleIn(open(this.source, AROUND), this.world.me(this.source));
    for (const p of this.people) this.named.set(p.did, this.about(p.did));
  }
  /** A name and a picture, as the rest of the page reads them: the record, or what the space says of a member. */
  private about(did: string): { name: string; picture?: string } {
    const t = open(this.source, did);
    const member = open(this.source, '')?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === did);
    const known = this.world.known(did);
    const name = known?.name || (t && textOf(t, 'NAME')) || (member && textOf(member, 'NAME')) || this.world.nameFor(`${this.source}|`, did);
    const picture = known?.picture || (t && textOf(t, 'PICTURE')) || (member && textOf(member, 'PICTURE')) || undefined;
    return { name, picture };
  }
  /** The way from the space to this level, the same one a presence word carries. */
  private here(): string[] {
    const path = this.plane.currentPath;
    const source = split(this.plane.current).source;
    const at = path.findIndex((id) => { const s = split(id); return s.source === source && !s.address && !s.field && !s.make && s.word === undefined; });
    if (at < 0) return [];
    const out: string[] = [];
    for (const id of path.slice(at + 1)) { const s = split(id); if (s.source !== source || !s.address || s.field || s.make || s.word !== undefined) break; out.push(s.address); }
    return out;
  }
  private paint(): void {
    const here = this.here();
    const there = (address: string) => Boolean(this.spot(address));
    const callers = new Set(inCall(this.people).map((p) => p.did)); // SEAM(call-map)
    const groups = gathered(this.people.filter((p) => !callers.has(p.did) && !p.hidden), here, there);
    const calls = gathered(this.people.filter((p) => callers.has(p.did)), here, there);
    const keep = new Set<string>();
    const keepDot = new Set<string>();
    const keptMore = new Set<string>();
    let moving = false;
    const now = performance.now();
    const put = (did: string, address: string, to: { x: number; y: number }): { x: number; y: number } => {
      const at = this.step(did, address, to, now);
      if (at.moving) moving = true;
      return at;
    };
    for (const g of groups) {
      const anchor = this.spot(g.address);
      if (!anchor) continue;
      const spots = fan(anchor.x, anchor.y, anchor.r, g.people.length, anchor.y - anchor.r > 78);
      const faces = spots.filter((s) => !s.more);
      g.people.slice(0, faces.length).forEach((p, i) => {
        const { x, y } = put(p.did, g.address, faces[i]!);
        keep.add(p.did);
        const e = this.face(p.did);
        e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      });
      const more = spots.find((s) => s.more);
      if (more) {
        keptMore.add(g.address);
        let e = this.more.get(g.address);
        if (!e) this.more.set(g.address, (e = el('span', 'more'))), this.layer.append(e);
        const say = `+${more.more}`;
        if (e.textContent !== say) e.textContent = say;
        e.style.translate = `${more.x.toFixed(1)}px ${more.y.toFixed(1)}px`;
      }
    }
    // SEAM(call-map): far a dot, nearer a face, near a window on the free side. The few live ones are across the whole map.
    const pics = new Map(picturesNow().map((p) => [p.did, p]));
    const short = shortOf(this.frame);
    const win = windowOf(short);
    const rows = calls.flatMap((g) => {
      const anchor = this.spot(g.address);
      return anchor ? g.people.map((p) => {
        const pic = pics.get(p.did);
        const camera = Boolean(pic?.camera && pic.stream?.getVideoTracks().some((t) => t.readyState === 'live' && !t.muted));
        return { did: p.did, reach: anchor.reach ?? anchor.r, was: this.kind.get(p.did) ?? 'dot' as Kind, camera, address: g.address, anchor };
      }) : [];
    });
    const decided = kinds(rows, short, this.plane.moving);
    const by = new Map<string, number[]>();
    decided.forEach((d, i) => { const id = rows[i]!.address; const list = by.get(id); if (list) list.push(i); else by.set(id, [i]); });
    const windows: { did: string; x: number; y: number; name: string; picture?: string; stream?: MediaStream; win: { w: number; h: number } }[] = [];
    for (const [address, ix] of by) {
      const anchor = rows[ix[0]!]!.anchor;
      const spots = seats(anchor.x, anchor.y, anchor.r, ix.map((i) => decided[i]!.show), anchor.y - anchor.r > 78, win);
      ix.forEach((i, n) => {
        const d = decided[i]!;
        this.kind.set(d.did, d.kind);
        const { x, y } = put(d.did, address, spots[n]!);
        if (d.show === 'dot') { keepDot.add(d.did); const e = this.dot(d.did); e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; }
        else if (d.show === 'face') { keep.add(d.did); const e = this.face(d.did); e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`; }
        else { const named = this.named.get(d.did); windows.push({ did: d.did, x, y, name: named?.name || d.did, picture: named?.picture, stream: d.show === 'live' ? pics.get(d.did)?.stream : undefined, win }); }
      });
    }
    this.wins.show(windows);
    const shown = new Set([...keep, ...keepDot, ...windows.map((w) => w.did)]);
    for (const [did, e] of this.faces) if (!keep.has(did)) e.remove(), this.faces.delete(did), this.said.delete(did);
    for (const [did, e] of this.dots) if (!keepDot.has(did)) e.remove(), this.dots.delete(did);
    for (const did of this.at.keys()) if (!shown.has(did)) this.at.delete(did), this.from.delete(did), this.drawn.delete(did), this.kind.delete(did);
    for (const [id, e] of this.more) if (!keptMore.has(id)) e.remove(), this.more.delete(id);
    this.layer.hidden = !keep.size && !keepDot.size && !keptMore.size;
    if (moving) this.kick();
  }
  /** Where a face is this picture, on the way from where it was. */
  private step(did: string, address: string, to: { x: number; y: number }, now: number): { x: number; y: number; moving: boolean } {
    let [x, y] = [to.x, to.y];
    const was = this.at.get(did);
    if (was && was !== address) {
      const old = this.spot(was);
      const last = this.drawn.get(did);
      if (old && last) this.from.set(did, { address: was, dx: last.x - old.x, dy: last.y - old.y, at: now });
      else this.from.delete(did);
    }
    this.at.set(did, address);
    const fly = this.from.get(did);
    let moving = false;
    if (fly && fly.address !== address) {
      const old = this.spot(fly.address);
      const t = (now - fly.at) / EASE;
      if (old && t < 1) (x = glide(old.x + fly.dx, to.x, t)), (y = glide(old.y + fly.dy, to.y, t)), (moving = true);
      else this.from.delete(did);
    }
    this.drawn.set(did, { x, y });
    return { x, y, moving };
  }
  private face(did: string): HTMLElement {
    let e = this.faces.get(did);
    if (!e) this.faces.set(did, (e = el('span', 'face'))), (e.dataset.did = did), this.said.delete(did), this.layer.append(e);
    const p = this.named.get(did);
    // The picture may come after the name.
    const say = p && `${p.name}\n${p.picture ?? ''}`;
    if (p && this.said.get(did) !== say) {
      this.said.set(did, say!);
      e.style.setProperty('--h', String(hueOf(did)));
      e.title = p.name;
      e.textContent = p.picture ? '' : ([...p.name][0] ?? '?').toUpperCase();
      e.style.backgroundImage = p.picture ? `url(${JSON.stringify(p.picture)})` : '';
    }
    return e;
  }
  private dot(did: string): HTMLElement {
    let e = this.dots.get(did);
    if (!e) this.dots.set(did, (e = el('span', 'dot'))), (e.dataset.did = did), this.layer.append(e);
    const p = this.named.get(did);
    e.style.setProperty('--h', String(hueOf(did)));
    if (p && e.title !== p.name) e.title = p.name;
    return e;
  }
  private kick(): void {
    if (this.flying) return;
    this.flying = true;
    requestAnimationFrame(() => { this.flying = false; if (this.people.length) this.paint(); });
  }
  private clear(): void {
    for (const e of this.faces.values()) e.remove();
    for (const e of this.more.values()) e.remove();
    for (const e of this.dots.values()) e.remove();
    this.faces.clear();
    this.more.clear();
    this.dots.clear();
    this.wins.clear();
    this.layer.hidden = true;
  }
}

/** The id of a thing, as the map keeps it. Used by the seam. */
export const thingId = (source: string, address: string): string => `${source}|${coded(address)}`;
