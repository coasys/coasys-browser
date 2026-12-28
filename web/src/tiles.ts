/** Who is in a call, one tile each: the picture they send, or their face, their name, and whether one hears them speak. */
import { plainly } from './names';
import type { Says } from './call';
import { speaking } from './strip';

export interface Tile { id: string; did: string; name: string; picture?: string; stream?: MediaStream; says?: Says; own?: boolean; /** Why there is no sound and no picture yet. */ waiting?: string }

interface Shown { el: HTMLElement; video: HTMLVideoElement; name: HTMLElement; face: HTMLElement; ears?: { track: MediaStreamTrack; node: AnalyserNode; from: MediaStreamAudioSourceNode }; heard: number }

export class Tiles {
  readonly el = document.createElement('div');
  /** SEAM(call-strip) A press on a tile, and not on its own button. */
  onFace?: (did: string) => void;
  /** SEAM(call-strip) Who is speaking, and only when that set changes. */
  onSpeak?: (ids: string[]) => void;
  private shown = new Map<string, Shown>();
  private sound?: AudioContext;
  private timer?: ReturnType<typeof setInterval>;
  private data = new Float32Array(1024);
  private said = '';

  constructor() {
    this.el.className = 'tiles';
  }

  show(list: Tile[]): void {
    for (const [id, s] of this.shown) if (!list.some((t) => t.id === id)) this.drop(id, s);
    for (const t of list) this.one(t);
    this.timer ??= setInterval(this.listen, 120);
  }
  clear(): void {
    for (const [id, s] of this.shown) this.drop(id, s);
    clearInterval(this.timer);
    this.timer = undefined;
    this.said = '';
    void this.sound?.close();
    this.sound = undefined;
  }
  private drop(id: string, s: Shown): void {
    s.ears?.from.disconnect();
    s.video.srcObject = null;
    s.el.remove();
    this.shown.delete(id);
  }

  private one(t: Tile): void {
    let s = this.shown.get(t.id);
    if (!s) {
      const [el, video, face, name] = [document.createElement('figure'), document.createElement('video'), document.createElement('div'), document.createElement('figcaption')];
      video.dataset.id = el.dataset.tile = t.id;
      video.autoplay = video.playsInline = true;
      video.muted = Boolean(t.own);
      face.className = 'face';
      // A screen somebody shares can be read only when it is big.
      const big = document.createElement('button');
      big.type = 'button';
      big.className = 'big';
      big.title = 'Full screen';
      big.setAttribute('aria-label', 'Full screen');
      big.innerHTML = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>';
      big.onclick = () => void (document.fullscreenElement ? document.exitFullscreen() : el.requestFullscreen()).catch(() => {});
      el.ondblclick = () => big.click();
      el.onclick = (e) => { if ((e.target as Element | null)?.closest?.('button')) return; const did = el.dataset.did; if (did) this.onFace?.(did); };
      el.append(video, face, name, big);
      this.el.append(el);
      this.shown.set(t.id, (s = { el, video, face, name, heard: 0 }));
    }
    // Only a video element plays the sound, so it is there without a picture too.
    if (s.video.srcObject !== (t.stream ?? null)) s.video.srcObject = t.stream ?? null;
    const track = t.stream?.getVideoTracks().find((v) => v.readyState === 'live');
    // Somebody whose program says nothing about it is taken by what comes.
    // Without a line there is nothing to see: a face, and no black picture.
    const seen = !t.waiting && Boolean(track) && (t.says ? t.says.camera || t.says.screen : !track!.muted);
    const { el, face, name } = s;
    el.dataset.did = t.did;
    el.title = t.did;
    el.toggleAttribute('data-seen', seen);
    el.toggleAttribute('data-screen', Boolean(t.says?.screen));
    el.toggleAttribute('data-own', Boolean(t.own));
    el.toggleAttribute('data-muted', Boolean(t.says?.muted));
    face.textContent = t.picture ? '' : [...t.name.replace(/^did:key:/, '')][0]?.toUpperCase() ?? '';
    face.style.backgroundImage = t.picture ? `url(${JSON.stringify(t.picture)})` : '';
    const text = [t.name || plainly(t.did), t.says?.muted ? 'muted' : '', t.says?.screen ? 'screen' : '', t.waiting ?? ''].filter(Boolean).join(' · ');
    if (name.textContent !== text) name.textContent = text;
    this.hear(s, t.stream?.getAudioTracks().find((a) => a.readyState === 'live'));
  }

  private hear(s: Shown, track?: MediaStreamTrack): void {
    if (s.ears?.track === track) return;
    s.ears?.from.disconnect();
    s.ears = undefined;
    if (!track) return;
    this.sound ??= new AudioContext();
    void this.sound.resume();
    const from = this.sound.createMediaStreamSource(new MediaStream([track]));
    const node = this.sound.createAnalyser();
    node.fftSize = this.data.length;
    from.connect(node);
    s.ears = { track, node, from };
  }
  /** By what is heard here, and not by what anybody says. The strip is told only when who is speaking changes. */
  private listen = (): void => {
    const now = Date.now();
    const ids: string[] = [];
    for (const s of this.shown.values()) {
      let level = 0;
      if (s.ears) {
        s.ears.node.getFloatTimeDomainData(this.data);
        let sum = 0;
        for (const v of this.data) sum += v * v;
        level = Math.sqrt(sum / this.data.length);
      }
      const next = speaking(s.el.hasAttribute('data-muted'), level, s.heard, now);
      s.heard = next.heard;
      s.el.toggleAttribute('data-speaks', next.speaks);
      if (next.speaks && s.el.dataset.did) ids.push(s.el.dataset.did);
    }
    ids.sort();
    const key = ids.join('\n');
    if (key === this.said) return;
    this.said = key;
    this.onSpeak?.(ids);
  };
}
