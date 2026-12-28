/**
 * A person in a call, on the map. Far they are a dot. Nearer, a face. Near, a small live window at the
 * edge of the place they look at, on the free side the faces already use. A window waits until one is
 * clearly that near, and stays until one is clearly out of it, the same way a view does. At most a few
 * are live at once: the rest stay a face, so the page keeps its frames. Nothing here knows a kind.
 */
import './mapcall.css';
import { ROOM } from './map';
import { hueOf } from './names';
import { FACE, type Person } from './who';

/** A face once the place is this much of the short side; a live window at the same line a view goes live. Each lets go lower. */
export const NEAR = { face: 0.06, back: 0.04, live: 0.48, liveBack: 0.34 };
/** So many live windows at once. The rest stay a face. */
export const MOST = 3;
/** A dot, in pixels. */
export const DOT = 8;
const GAP = 6;
/** Past the words, so a window does not sit on them. */
const PAD = 8;

/** `tile`: near, with no camera, so a letter instead of a video. */
export type Kind = 'dot' | 'face' | 'live' | 'tile';
export interface Frame { w: number; h: number; top?: number }
export interface Picture { did: string; stream?: MediaStream; camera: boolean }

/** The short side under the bar, the same measure a view uses. */
export const shortOf = (frame: Frame): number => Math.max(1, Math.min(frame.w, frame.h - (frame.top ?? 0)));

/** How big a live window is. A phone has a smaller one. */
export function windowOf(short: number): { w: number; h: number } {
  const w = short < 520 ? 84 : 112;
  return { w, h: Math.round(w * 0.75) };
}

/**
 * `was`: what they were, so a window does not flicker on the line. Without a camera, near is a letter tile
 * and never a video.
 */
export function kindOf(was: Kind, reach: number, short: number, camera: boolean): Kind {
  const t = reach / Math.max(1, short);
  const held = was === 'live' || was === 'tile';
  if (t >= (held ? NEAR.liveBack : NEAR.live)) return camera ? 'live' : 'tile';
  if (t >= (was === 'dot' ? NEAR.face : NEAR.back)) return 'face';
  return 'dot';
}

export interface One { did: string; reach: number; was: Kind; camera: boolean }

/**
 * What each person shows. `kind` is what they are, and what they stay: while the camera moves a live one
 * is drawn as a face (`show`) and is live again when it stops. Of those who would be live, at most `most`
 * are: who already was, then who is nearest. The rest are a face.
 */
export function kinds(list: One[], short: number, moving = false, most = MOST): { did: string; kind: Kind; show: Kind }[] {
  const want = list.map((p) => ({ ...p, kind: kindOf(p.was, p.reach, short, p.camera) }));
  const live = want.filter((p) => p.kind === 'live').sort((a, b) => Number(b.was === 'live') - Number(a.was === 'live') || b.reach - a.reach || (a.did < b.did ? -1 : 1));
  const keep = new Set(live.slice(0, most).map((p) => p.did));
  return want.map((p) => {
    const kind = p.kind === 'live' && !keep.has(p.did) ? 'face' : p.kind;
    return { did: p.did, kind, show: moving && (kind === 'live' || kind === 'tile') ? 'face' : kind };
  });
}

/** Who in a call is drawn. Hidden, or not in a call: no mark of this kind. A place is still required. */
export const inCall = (people: Person[]): Person[] => people.filter((p) => Boolean(p.call) && !p.hidden);

/** The box the words of a place take. A card stops growing: a big body is not all words, or the window would leave the screen. */
export function wordsOf(x: number, y: number, r: number): { x: number; y: number; w: number; h: number } {
  const slot = Math.max(0, r) * ROOM;
  const w = Math.min(330, Math.max(84, slot * 1.55, r * 1.5));
  const h = Math.min(260, Math.max(52, slot * 0.95, r * 1.4));
  return { x: x - w / 2, y: y - h / 2, w, h };
}

const sizeOf = (kind: Kind, win: { w: number; h: number }): { w: number; h: number } => (kind === 'live' || kind === 'tile' ? win : kind === 'face' ? { w: FACE, h: FACE } : { w: DOT, h: DOT });

/**
 * Marks along the free side, centres clear of each other and of the words. `above`: over the place;
 * else under it, when the top of the window is in the way. The same choice the faces make.
 */
export function seats(x: number, y: number, r: number, kinds: Kind[], above: boolean, win = windowOf(800)): { x: number; y: number }[] {
  if (!kinds.length) return [];
  const boxes = kinds.map((k) => sizeOf(k, win));
  const total = boxes.reduce((n, b) => n + b.w, 0) + GAP * (kinds.length - 1);
  const words = wordsOf(x, y, Math.max(0, r));
  const dir = above ? -1 : 1;
  let left = x - total / 2;
  return boxes.map((b) => {
    const cx = left + b.w / 2;
    left += b.w + GAP;
    const cy = y + dir * (words.h / 2 + PAD + b.h / 2);
    return { x: cx, y: cy };
  });
}

/** The pictures of the call, for the windows. The session sets them. A check may too. */
let pictures: Picture[] = [];
const lookers = new Set<() => void>();
export function see(list: Picture[]): void {
  if (list.length === pictures.length && list.every((p, i) => p.did === pictures[i]!.did && p.stream === pictures[i]!.stream && p.camera === pictures[i]!.camera)) return;
  pictures = list;
  for (const f of lookers) f();
}
export const picturesNow = (): Picture[] => pictures;
export const watchPictures = (look: () => void): (() => void) => (lookers.add(look), () => lookers.delete(look));

const letter = (name: string): string => ([...name][0] ?? '?').toUpperCase();

/**
 * The live windows. One `<video>` for a person, and only while they are near and have a camera.
 * Without a camera, a face with their letter. At most as many as were asked for.
 */
export class CallWins {
  readonly el = document.createElement('div');
  private shown = new Map<string, HTMLElement>();

  constructor(host: HTMLElement) {
    this.el.className = 'call-wins';
    host.append(this.el);
  }

  show(list: { did: string; x: number; y: number; name: string; picture?: string; stream?: MediaStream; win: { w: number; h: number } }[]): void {
    const keep = new Set(list.map((p) => p.did));
    for (const [did, e] of this.shown) if (!keep.has(did)) this.drop(did, e);
    for (const p of list) this.one(p);
    this.el.hidden = !list.length;
  }
  clear(): void {
    this.show([]);
  }
  private drop(did: string, e: HTMLElement): void {
    const video = e.querySelector('video');
    if (video) video.srcObject = null;
    e.remove();
    this.shown.delete(did);
  }
  private one(p: { did: string; x: number; y: number; name: string; picture?: string; stream?: MediaStream; win: { w: number; h: number } }): void {
    let e = this.shown.get(p.did);
    if (!e) (e = document.createElement('div')), (e.className = 'call-win'), (e.dataset.did = p.did), this.shown.set(p.did, e), this.el.append(e);
    const track = p.stream?.getVideoTracks().find((t) => t.readyState === 'live' && !t.muted);
    let video = e.querySelector('video');
    // One video for this person. It is muted: the call itself plays the sound.
    if (track && p.stream) {
      if (!video) (video = document.createElement('video')), (video.autoplay = video.muted = video.playsInline = true), (video.dataset.did = p.did), e.append(video);
      if (video.srcObject !== p.stream) video.srcObject = p.stream;
      e.dataset.live = '';
    } else if (video) video.srcObject = null, video.remove(), delete e.dataset.live;
    let face = e.querySelector<HTMLElement>('.face');
    if (!track) {
      if (!face) (face = document.createElement('span')), (face.className = 'face'), e.append(face);
      const say = `${p.name}\n${p.picture ?? ''}`;
      if (face.dataset.say !== say) {
        face.dataset.say = say;
        face.textContent = p.picture ? '' : letter(p.name);
        face.style.backgroundImage = p.picture ? `url(${JSON.stringify(p.picture)})` : '';
      }
    } else face?.remove();
    e.title = p.name;
    e.style.setProperty('--h', String(hueOf(p.did)));
    e.style.width = `${p.win.w}px`;
    e.style.height = `${p.win.h}px`;
    e.style.margin = `${-p.win.h / 2}px 0 0 ${-p.win.w / 2}px`;
    e.style.translate = `${p.x.toFixed(1)}px ${p.y.toFixed(1)}px`;
  }
}
