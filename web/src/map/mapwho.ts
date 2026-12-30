/**
 * Faces on the map, at the thing each person looks at, and back and forward on a phone.
 * Who is where comes from `around:` through the port (`near`): a change moves the faces and does not draw the map again.
 */
import { botName, botSign, botWords } from '../kinds/botof';
import { near, open, textOf } from '../engine/engine';
import { coded, type Levels, split } from '../workspace/levels';
import { hueOf } from '../kinds/names';
import { el } from '../panels/panel';
import type { Plane } from '../workspace/plane';
import { icon } from '../appearance/icon';
import { EASE, FACE, fan, gathered, glide, lookedAt, peopleIn, type Person } from './who';

const AROUND = 'around:';

export class MapWho {
  private layer = el('div', 'map-who');
  private steps = el('div', 'map-steps');
  private faces = new Map<string, HTMLElement>();
  /** What each of them shows. */
  private said = new Map<string, string>();
  private more = new Map<string, HTMLElement>();
  /** Where something new was said, by the address of the thing. */
  private signs = new Map<string, HTMLElement>();
  private news = (): ReadonlySet<string> => this.world.unreadIn?.(split(this.plane.current).source) ?? new Set();
  private people: Person[] = [];
  private named = new Map<string, { name: string; picture?: string; ofName?: string }>();
  private source = '';
  private stop?: () => void;
  private phone = false;
  /** Where a face was, so a change of thing eases from there. */
  private from = new Map<string, { address: string; dx: number; dy: number; at: number }>();
  private at = new Map<string, string>();
  private drawn = new Map<string, { x: number; y: number }>();
  private flying = false;

  /** Who is shown another way. */
  skips: (did: string) => boolean = () => false;
  constructor(host: HTMLElement, private plane: Plane, private world: Levels, private spot: (address: string) => { x: number; y: number; r: number; half?: number; corner?: { x: number; y: number } } | undefined, /** Somebody came, moved or went. */ private moved: () => void = () => {}) {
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
  }

  /** The map is on, or not. Faces follow the camera; the buttons are only on a phone, and there for the list too. */
  follow(on: boolean): void {
    const phone = innerWidth < 700 && (on || this.world.modeOf(this.plane.current) === 'list');
    if (phone !== this.phone) this.steps.classList.toggle('on', (this.phone = phone));
    if (!on) return this.clear();
    const source = split(this.plane.current).source;
    if (source && source !== this.source) this.listen(source);
    if (this.people.length || this.signs.size || this.news().size) this.paint();
  }

  private listen(source: string): void {
    this.stop?.();
    this.source = source;
    this.people = [];
    this.named.clear();
    this.from.clear();
    this.at.clear();
    this.stop = near(source, () => { this.read(); this.paint(); this.kick(); this.moved(); });
    this.read();
  }
  private read(): void {
    this.people = peopleIn(open(this.source, AROUND), this.world.me(this.source));
    for (const p of this.people) this.named.set(p.did, this.about(p.did));
  }
  /** A name and a picture, as the rest of the page reads them: the record, or what the space says of a member. */
  private about(did: string): { name: string; picture?: string; ofName?: string } {
    const t = open(this.source, did);
    const member = open(this.source, '')?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === did);
    const known = this.world.known(did);
    const name = known?.name || (t && textOf(t, 'NAME')) || (member && textOf(member, 'NAME')) || this.world.nameFor(`${this.source}|`, did);
    const picture = known?.picture || (t && textOf(t, 'PICTURE')) || (member && textOf(member, 'PICTURE')) || undefined;
    const who = open(this.source, AROUND)?.[3].find((w) => w[0] === 'WHO' && String(w[1]) === did);
    const ofDid = (who && textOf(who, 'BOT_OF')) || (member && textOf(member, 'BOT_OF')) || (t && textOf(t, 'BOT_OF')) || '';
    const owner = ofDid ? open(this.source, ofDid) : null;
    const ownerMember = ofDid ? open(this.source, '')?.[3].find((m) => m[0] === 'MEMBER' && String(m[1]) === ofDid) : undefined;
    const ofName = ofDid ? botName((owner && textOf(owner, 'NAME')) || (ownerMember && textOf(ownerMember, 'NAME')) || '') : '';
    return { name, picture, ...(ofName ? { ofName } : {}) };
  }
  /** Who looks at this thing of the level one is in. */
  lookers(address: string): { did: string; name: string }[] {
    const here = this.here();
    return this.people.filter((p) => lookedAt(p.path, here, p.point, (a) => a === address)).map((p) => {
      const known = this.named.get(p.did);
      const name = known?.ofName ? `${known.name || 'Somebody'}, ${botWords(known.ofName)}` : (known?.name || 'Somebody');
      return { did: p.did, name };
    });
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
    const groups = gathered(this.people.filter((p) => !this.skips(p.did)), here, (address) => Boolean(this.spot(address)));
    const keep = new Set<string>();
    const keptMore = new Set<string>();
    let moving = false;
    const now = performance.now();
    for (const g of groups) {
      const anchor = this.spot(g.address);
      if (!anchor) continue;
      // On a box they sit on its own upper edge: higher or lower they would lie on another one, or on its name.
      const r = anchor.half === undefined ? anchor.r : anchor.half - FACE;
      const spots = fan(anchor.x, anchor.y, r, g.people.length, anchor.y - r > 78);
      const faces = spots.filter((s) => !s.more);
      g.people.slice(0, faces.length).forEach((p, i) => {
        const to = faces[i]!;
        keep.add(p.did);
        let [x, y] = [to.x, to.y];
        const was = this.at.get(p.did);
        if (was && was !== g.address) {
          const old = this.spot(was);
          const last = this.drawn.get(p.did);
          if (old && last) this.from.set(p.did, { address: was, dx: last.x - old.x, dy: last.y - old.y, at: now });
          else this.from.delete(p.did);
        }
        this.at.set(p.did, g.address);
        const fly = this.from.get(p.did);
        if (fly && fly.address !== g.address) {
          const old = this.spot(fly.address);
          const t = (now - fly.at) / EASE;
          if (old && t < 1) (x = glide(old.x + fly.dx, to.x, t)), (y = glide(old.y + fly.dy, to.y, t)), (moving = true);
          else this.from.delete(p.did);
        }
        this.drawn.set(p.did, { x, y });
        const e = this.face(p.did);
        e.dataset.of = thingId(this.source, g.address);
        e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
      });
      const more = spots.find((s) => s.more);
      if (more) {
        keptMore.add(g.address);
        let e = this.more.get(g.address);
        if (!e) this.more.set(g.address, (e = el('span', 'more'))), this.layer.append(e);
        const say = `+${more.more}`;
        if (e.textContent !== say) e.textContent = say;
        e.dataset.of = thingId(this.source, g.address);
        e.dataset.name = g.people.slice(faces.length).map((p) => this.named.get(p.did)?.name ?? '').filter(Boolean).join(', ');
        e.style.translate = `${more.x.toFixed(1)}px ${more.y.toFixed(1)}px`;
      }
    }
    for (const [did, e] of this.faces) if (!keep.has(did)) e.remove(), this.faces.delete(did), this.at.delete(did), this.from.delete(did), this.drawn.delete(did);
    for (const [id, e] of this.more) if (!keptMore.has(id)) e.remove(), this.more.delete(id);
    const told = this.tellNews();
    this.layer.hidden = !keep.size && !keptMore.size && !told;
    if (moving) this.kick();
  }
  /** At the thing itself, or at the one that holds it here. */
  private tellNews(): number {
    const { source } = split(this.plane.current);
    const keep = new Set<string>();
    for (const address of this.news()) {
      let id: string | undefined = address ? thingId(source, address) : undefined;
      for (let n = 0; id && n < 20 && !this.spot(split(id).address); n++) id = this.world.above(this.plane.current, id);
      const at = id ? split(id).address : '';
      const spot = at && !keep.has(at) ? this.spot(at) : undefined;
      if (!spot) continue;
      keep.add(at);
      let e = this.signs.get(at);
      if (!e) {
        this.signs.set(at, (e = el('span', 'news')));
        e.dataset.news = at;
        e.title = 'Something new was said here';
        e.append(icon('chat-circle'));
        this.layer.append(e);
      }
      const { x, y } = spot.corner ?? { x: spot.x + spot.r * 0.72, y: spot.y - spot.r * 0.72 };
      e.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    }
    for (const [at, e] of this.signs) if (!keep.has(at)) e.remove(), this.signs.delete(at);
    return keep.size;
  }
  private face(did: string): HTMLElement {
    let e = this.faces.get(did);
    if (!e) this.faces.set(did, (e = el('span', 'face'))), e.setAttribute('role', 'img'), this.said.delete(did), this.layer.append(e);
    const p = this.named.get(did);
    // The picture may come after the name.
    const say = p && `${p.name}\n${p.picture ?? ''}\n${p.ofName ?? ''}`;
    if (p && this.said.get(did) !== say) {
      this.said.set(did, say!);
      e.style.setProperty('--h', String(hueOf(did)));
      const title = p.ofName ? `${p.name || 'Somebody'}, ${botWords(p.ofName)}` : (p.name || 'Somebody');
      e.dataset.name = title;
      e.title = title;
      e.setAttribute('aria-label', title);
      e.textContent = p.picture ? '' : ([...p.name][0] ?? '?').toUpperCase();
      e.style.backgroundImage = p.picture ? `url(${JSON.stringify(p.picture)})` : '';
      if (p.ofName) e.append(botSign(p.ofName));
    }
    return e;
  }
  private kick(): void {
    if (this.flying) return;
    this.flying = true;
    requestAnimationFrame(() => { this.flying = false; if (this.people.length || this.signs.size) this.paint(); });
  }
  private clear(): void {
    for (const e of this.signs.values()) e.remove();
    this.signs.clear();
    if (!this.faces.size && !this.more.size) return void (this.layer.hidden = true);
    for (const e of this.faces.values()) e.remove();
    for (const e of this.more.values()) e.remove();
    this.faces.clear();
    this.more.clear();
    this.layer.hidden = true;
  }
}

/** The id of a thing, as the map keeps it. Used by the seam. */
export const thingId = (source: string, address: string): string => `${source}|${coded(address)}`;
