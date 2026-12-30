/**
 * One's own microphone, camera and screen in a call, and what of it is sent. What is shown of it has to be so:
 * "muted" is said when the call was told to send nothing and has done it, not when somebody pressed a button.
 *
 * The screen takes the place of the camera: a call has one picture of each person.
 */
export type DeviceAccess = Pick<MediaDevices, 'getUserMedia' | 'getDisplayMedia' | 'enumerateDevices'>;
type Kind = 'audio' | 'video';
export interface DeviceState {
  /** `unsure`: the call could not be told to stop sending. `none`: there is none, or it may not be used. */
  mic: 'on' | 'muting' | 'muted' | 'none' | 'unsure';
  camera: 'on' | 'off' | 'none';
  screen: boolean;
  mics: { id: string; label: string }[];
  cameras: { id: string; label: string }[];
  micId: string;
  cameraId: string;
  note: string;
}
/** Which ones somebody chose on this computer: the next call begins with them. */
export const chosen = (kind: Kind, id?: string): string => { if (id !== undefined) localStorage.setItem(`own-${kind}`, id); return localStorage.getItem(`own-${kind}`) ?? ''; };
/** Makes the call send this, or nothing. It fails when that is not sure. */
export type Send = (kind: Kind, track: MediaStreamTrack | null) => Promise<void>;
const NAMES = { audio: 'microphone', video: 'camera' };
/** So long the browser may take to give them before it is said that it asks. */
const ASKS = 2500;
export const ASKING = 'Your browser is waiting for your answer: allow the microphone and camera, mostly at the top of this window.';

/** The chosen one, or another when it is not there today. */
const wish = (kind: Kind): MediaTrackConstraints | boolean => { const id = globalThis.localStorage ? chosen(kind) : ''; return id ? { deviceId: { ideal: id } } : true; };

export class Devices {
  readonly state: DeviceState = { mic: 'none', camera: 'none', screen: false, mics: [], cameras: [], micId: '', cameraId: '', note: '' };
  /** What one sees of oneself. */
  readonly stream = new MediaStream();
  private microphone?: MediaStreamTrack;
  private picture?: MediaStreamTrack;
  /** The camera comes back when the screen goes. */
  private back = false;
  private muted = false;
  private send?: Send;
  private over = false;
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private access: DeviceAccess, private changed: () => void) {}

  /** One thing after the other: two that open a device at once would leave one open. */
  private turn(work: () => Promise<void>): Promise<void> {
    const now = this.queue.then(() => (this.over ? undefined : work())).catch((e) => this.say(e instanceof Error ? e.message : String(e)));
    this.queue = now;
    return now.then(() => this.changed());
  }
  settled = async (): Promise<void> => void (await this.queue);
  private say(note: string): void {
    this.state.note = note;
  }

  private async ask(what: MediaStreamConstraints): Promise<MediaStreamTrack[]> {
    const tracks = (await this.access.getUserMedia(what)).getTracks();
    // One left while the browser was still asking.
    if (this.over) {
      for (const t of tracks) t.stop();
      throw new Error('left');
    }
    return tracks;
  }
  private async open(kind: Kind, id = ''): Promise<MediaStreamTrack> {
    const tracks = await this.ask({ [kind]: id ? { deviceId: { exact: id } } : true });
    for (const t of tracks) if (t.kind !== kind) t.stop();
    const track = tracks.find((t) => t.kind === kind);
    if (!track) throw new Error(`no ${NAMES[kind]}`);
    return track;
  }
  private hold(kind: Kind, track: MediaStreamTrack): void {
    if (kind === 'audio') {
      this.microphone = track;
      this.state.micId = track.getSettings().deviceId ?? '';
    } else {
      this.picture = track;
      if (!this.state.screen) this.state.cameraId = track.getSettings().deviceId ?? '';
      for (const t of this.stream.getVideoTracks()) this.stream.removeTrack(t);
      this.stream.addTrack(track);
    }
    // Pulled out, or stopped by the browser's own button.
    track.addEventListener('ended', () => void this.lost(kind, track));
  }
  private lost(kind: Kind, track: MediaStreamTrack): Promise<void> {
    if (kind === 'video' && this.state.screen && track === this.picture) return this.screen(false);
    return this.turn(async () => {
      if (track !== (kind === 'audio' ? this.microphone : this.picture)) return;
      this.say(`The ${NAMES[kind]} is gone`);
      if (kind === 'audio') (this.microphone = undefined), (this.state.mic = 'none');
      else this.dropPicture('none');
      await this.send?.(kind, null);
    });
  }
  private dropPicture(state: 'off' | 'none'): void {
    const track = this.picture;
    this.picture = undefined;
    this.state.camera = state;
    if (!track) return;
    this.stream.removeTrack(track);
    track.stop();
  }

  /** The browser has not given them yet, nor said no: it may be asking the person, and nobody knows for how long. */
  asks = false;
  /** Both, or the one there is. */
  start(): Promise<void> {
    this.asks = true;
    const late = setTimeout(() => { if (!this.over) this.say(ASKING), this.changed(); }, ASKS);
    return this.turn(async () => {
      // Together, so that the browser asks the person once.
      const both = await this.ask({ audio: wish('audio'), video: wish('video') }).catch(() => []);
      for (const kind of ['audio', 'video'] as const) {
        const track = both.find((t) => t.kind === kind) ?? (this.over ? undefined : await this.open(kind).catch(() => undefined));
        if (!track) continue;
        this.hold(kind, track);
        if (kind === 'video') this.state.camera = 'on';
        else (this.state.mic = this.muted ? 'muted' : 'on'), (track.enabled = !this.muted);
      }
      this.answered(late);
      if (!this.microphone && !this.picture && !this.over) this.say('No microphone and no camera: you can hear and see the others.');
      await this.list();
    });
  }
  private answered(late: ReturnType<typeof setTimeout>): void {
    this.asks = false;
    clearTimeout(late);
    if (this.state.note === ASKING) this.say('');
  }
  /** What the call begins with: nothing that is off. */
  outgoing(): MediaStream {
    return new MediaStream([this.microphone, this.picture].filter((t): t is MediaStreamTrack => Boolean(t) && !(t === this.microphone && this.muted)));
  }
  /** The call is there. What was switched while it was made is so in it too. */
  /** My sound, as far as the others get it. */
  get voice(): MediaStreamTrack | undefined {
    return this.muted || this.state.mic !== 'on' ? undefined : this.microphone;
  }
  /** The call goes over to another line. Until that is there what is switched is so here, and `sendTo` brings it over. */
  rest(): void {
    this.send = undefined;
  }
  sendTo(send: Send): Promise<void> {
    return this.turn(async () => {
      this.send = send;
      await send('audio', this.microphone && !this.muted ? this.microphone : null);
      await send('video', this.picture ?? null);
    });
  }

  mic(on: boolean): Promise<void> {
    this.muted = !on;
    if (!on && this.microphone) {
      // Silence at once. The call may send a copy of it, which this does not reach.
      this.microphone.enabled = false;
      this.state.mic = 'muting';
      this.changed();
    }
    return this.turn(async () => {
      this.say('');
      if (on && !this.microphone) this.hold('audio', await this.open('audio').catch(() => { throw new Error('No microphone could be opened'); }));
      const track = this.microphone;
      if (!track || this.muted === on) return;
      if (on) {
        track.enabled = true;
        await this.send?.('audio', track).catch((e) => ((track.enabled = false), (this.muted = true), Promise.reject(e)));
        this.state.mic = 'on';
        return void (await this.list());
      }
      try {
        await this.send?.('audio', null);
        this.state.mic = 'muted';
      } catch {
        this.state.mic = 'unsure';
        this.say('It is not sure that your sound has stopped. Leave the call to be sure.');
      }
    });
  }

  camera(on: boolean): Promise<void> {
    return this.turn(async () => {
      this.say('');
      if (!on) {
        this.state.screen = false;
        // Let go of, so that nothing looks: also when the call can not be told.
        this.dropPicture('off');
        return this.send?.('video', null);
      }
      await this.on();
    });
  }
  private async on(): Promise<void> {
    const track = await this.open('video', this.state.cameraId).catch(() => this.open('video')).catch(() => { throw new Error('No camera could be opened'); });
    this.state.screen = false;
    this.dropPicture('off');
    this.hold('video', track);
    this.state.camera = 'on';
    await this.send?.('video', track);
    await this.list();
  }

  screen(on: boolean): Promise<void> {
    return this.turn(async () => {
      if (on === this.state.screen) return;
      this.say('');
      if (!on) {
        this.state.screen = false;
        this.dropPicture('off');
        if (this.back) return this.on();
        return this.send?.('video', null);
      }
      let shown: MediaStream;
      try {
        shown = await this.access.getDisplayMedia({ video: true });
      } catch (e) {
        // Closing the choice of the browser is no mistake.
        if ((e as Error).name === 'NotAllowedError') return;
        throw new Error('The screen could not be shared', { cause: e });
      }
      const [track] = shown.getVideoTracks();
      if (this.over) return track.stop();
      this.back = this.state.camera === 'on';
      this.dropPicture('off');
      this.state.screen = true;
      this.hold('video', track);
      await this.send?.('video', track);
    });
  }

  /** The new one is opened before the old one is let go: one that can not be opened changes nothing. */
  choose(kind: Kind, id: string): Promise<void> {
    return this.turn(async () => {
      this.say('');
      const track = await this.open(kind, id).catch(() => { throw new Error(`This ${NAMES[kind]} could not be opened`); });
      if (kind === 'audio') {
        const old = this.microphone;
        track.enabled = !this.muted;
        this.hold('audio', track);
        if (!this.muted) await this.send?.('audio', track);
        this.state.mic = this.muted ? 'muted' : 'on';
        old?.stop();
      } else {
        this.state.screen = false;
        this.dropPicture('off');
        this.hold('video', track);
        this.state.camera = 'on';
        await this.send?.('video', track);
      }
      await this.list();
    });
  }

  /** The names are empty until the browser was allowed to open one. */
  async list(): Promise<void> {
    const all = await this.access.enumerateDevices().catch(() => []);
    const of = (kind: string, name: string) => all.filter((d) => d.kind === kind && d.deviceId).map((d, i) => ({ id: d.deviceId, label: d.label || `${name} ${i + 1}` }));
    this.state.mics = of('audioinput', 'Microphone');
    this.state.cameras = of('videoinput', 'Camera');
  }

  stop(): void {
    this.over = true;
    this.microphone?.stop();
    this.picture?.stop();
  }
}
