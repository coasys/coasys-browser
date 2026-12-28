/** Before a call: how one looks and sounds, with which devices, and the way in. Nothing leaves this computer yet. */
import type { Devices } from './devices';
import { Connection } from './ice';

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => { const e = document.createElement(tag); e.className = cls; e.textContent = text; return e; };
const SKIP = 'call-check';

/** Whether somebody wants to look first. */
export const looksFirst = (): boolean => localStorage.getItem(SKIP) !== 'no';

export class Lobby {
  readonly el = el('dialog', 'lobby');
  private video = el('video');
  private level = el('i');
  private rows = el('div', 'rows');
  private note = el('p', 'note');
  private title = el('h3');
  private go = el('button', 'go');
  private shown = '';
  private sound?: AudioContext;
  private heard?: { track: MediaStreamTrack; node: AnalyserNode };
  private timer?: ReturnType<typeof setInterval>;
  private done?: (go: boolean) => void;
  private devices?: Devices;

  constructor() {
    this.video.autoplay = this.video.muted = this.video.playsInline = true;
    const meter = el('div', 'level');
    meter.append(this.level);
    const never = el('label', 'never');
    const box = el('input');
    box.type = 'checkbox';
    box.onchange = () => localStorage.setItem(SKIP, box.checked ? 'no' : 'yes');
    never.append(box, ' Join at once the next time');
    const no = el('button', '', 'Not now');
    no.type = this.go.type = 'button';
    no.dataset.lobby = 'no';
    this.go.dataset.lobby = 'yes';
    no.onclick = () => this.end(false);
    this.go.onclick = () => this.end(true);
    const feet = el('div', 'feet');
    feet.append(never, no, this.go);
    const face = el('div', 'self');
    face.append(this.video, el('span', '', 'Your camera is off'));
    this.el.append(this.title, face, meter, this.rows, this.note, new Connection().el, feet);
    this.el.oncancel = (e) => (e.preventDefault(), this.end(false));
  }
  /** True when they want to go in. */
  ask(devices: Devices, title: string, go: string): Promise<boolean> {
    this.devices = devices;
    this.title.textContent = title;
    this.go.textContent = go;
    this.shown = '';
    document.body.append(this.el);
    this.el.showModal();
    this.look();
    this.timer = setInterval(this.listen, 80);
    return new Promise((ok) => (this.done = ok));
  }
  private end(go: boolean): void {
    clearInterval(this.timer);
    this.video.srcObject = null;
    this.heard = undefined;
    void this.sound?.close();
    this.sound = undefined;
    this.devices = undefined;
    this.el.close();
    this.el.remove();
    this.done?.(go);
  }
  /** The devices are others, or do something else now. */
  look(): void {
    const d = this.devices;
    if (!d) return;
    const { state } = d;
    if (this.video.srcObject !== d.stream) this.video.srcObject = d.stream;
    const on = state.camera === 'on';
    this.video.parentElement!.toggleAttribute('data-on', on);
    const now = JSON.stringify(state);
    if (now === this.shown) return;
    this.shown = now;
    const pick = (label: string, list: { id: string; label: string }[], id: string, choose: (id: string) => void) => {
      const s = el('select');
      s.setAttribute('aria-label', label);
      s.append(...list.map((x) => { const o = el('option', '', x.label); o.value = x.id; o.selected = x.id === id; return o; }));
      if (!list.length) s.append(el('option', '', `No ${label.toLowerCase()} found`)), (s.disabled = true);
      s.onchange = () => choose(s.value);
      return s;
    };
    const flip = (text: string, is: boolean, what: string, run: () => void) => { const b = el('button', is ? 'is' : '', text); b.type = 'button'; b.dataset.flip = what; b.setAttribute('aria-pressed', String(is)); b.onclick = run; return b; };
    const mic = state.mic === 'on';
    this.rows.replaceChildren(
      flip(mic ? 'Microphone on' : 'Microphone off', mic, 'mic', () => void d.mic(!mic)), pick('Microphone', state.mics, state.micId, (id) => void d.choose('audio', id)),
      flip(on ? 'Camera on' : 'Camera off', on, 'camera', () => void d.camera(!on)), pick('Camera', state.cameras, state.cameraId, (id) => void d.choose('video', id)));
    this.note.textContent = state.note;
  }
  private listen = (): void => {
    const track = this.devices?.outgoing().getAudioTracks()[0];
    if (this.heard?.track !== track) {
      this.heard = undefined;
      if (track) {
        this.sound ??= new AudioContext();
        const node = this.sound.createAnalyser();
        node.fftSize = 1024;
        this.sound.createMediaStreamSource(new MediaStream([track])).connect(node);
        this.heard = { track, node };
      }
    }
    let loud = 0;
    if (this.heard) {
      const data = new Float32Array(1024);
      this.heard.node.getFloatTimeDomainData(data);
      loud = Math.sqrt(data.reduce((s, v) => s + v * v, 0) / data.length);
    }
    this.level.style.scale = `${Math.min(1, loud * 6).toFixed(3)} 1`;
  };
}
