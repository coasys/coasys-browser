/** Before a call: how one looks and sounds, with which devices, and the way in. Nothing leaves this computer yet. */
import { chosen, type Devices } from './devices';
import { Connection } from './ice';
import { we } from './tiles';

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
  private go = we('button', { variant: 'solid' });
  private keys = { mic: we('button'), camera: we('button') };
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
    const no = we('button', { variant: 'ghost' });
    no.textContent = 'Not now';
    no.dataset.lobby = 'no';
    this.go.dataset.lobby = 'yes';
    no.onclick = () => this.end(false);
    this.go.onclick = () => this.end(true);
    const feet = el('div', 'feet');
    feet.append(never, no, this.go);
    const face = el('div', 'self');
    face.append(this.video, el('span', '', 'Your camera is off'), el('span', 'me', 'You'));
    // The keys of the call itself.
    const keys = el('div', 'keys');
    for (const [what, key] of Object.entries(this.keys)) {
      Object.assign(key, { square: true, height: '46px' });
      key.dataset.flip = what;
      key.append(we('icon', { size: '24px' }));
      keys.append(key);
    }
    this.keys.mic.onclick = () => void this.devices?.mic(this.devices.state.mic !== 'on');
    this.keys.camera.onclick = () => void this.devices?.camera(this.devices.state.camera !== 'on');
    this.keys.mic.after(meter);
    this.el.append(this.title, face, keys, this.rows, this.note, new Connection().el, feet);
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
  /** Nobody is going in any more. */
  cancel(): void {
    if (this.el.open) this.end(false);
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
    const pick = (label: string, kind: 'audio' | 'video', list: { id: string; label: string }[]) => {
      const row = el('label', '', label);
      const s = el('select');
      s.append(...(list.length ? [{ id: '', label: 'System default' }, ...list] : [{ id: '', label: `No ${label.toLowerCase()} found on this computer` }]).map((x) => { const o = el('option', '', x.label); o.value = x.id; o.selected = x.id === chosen(kind); return o; }));
      s.disabled = !list.length;
      s.onchange = () => (chosen(kind, s.value), void d.choose(kind, s.value));
      row.append(s);
      return row;
    };
    const key = (b: HTMLElement, is: boolean, icon: string, label: string) => { Object.assign(b, { variant: is ? 'soft' : 'ghost', label }); b.title = label; Object.assign(b.firstElementChild!, { name: is ? icon : `${icon}-slash` }); };
    key(this.keys.mic, state.mic === 'on', 'microphone', state.mic === 'on' ? 'Mute' : 'Unmute');
    key(this.keys.camera, on, 'video-camera', on ? 'Turn camera off' : 'Turn camera on');
    this.rows.replaceChildren(pick('Microphone', 'audio', state.mics), pick('Camera', 'video', state.cameras));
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
