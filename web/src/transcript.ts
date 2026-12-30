/**
 * What is said in a call, written down. Whether it is on is one thing for all who are in the call: each of them says
 * what they know of it with their being there, and the latest word counts, so it stays when the one who switched it on
 * leaves. Everybody's own node writes down their own microphone and nobody else's, so who said a line is who wrote it.
 * Somebody can leave themselves out. The sound goes to one's own node; We's code tells speech from silence.
 */
import { LEVEL_EVERY_FRAMES, VAD } from './own/vad';
import { WORKLET_NAME } from './own/workletSource';

export interface Ears {
  hears(): Promise<{ model?: string; name?: string; why?: string }>;
  transcribe(model: string, text: (t: string) => void): Promise<{ feed(sound: Float32Array): Promise<void>; close(): Promise<unknown> }>;
}
/** `n`: when it was said, in ms. The later one counts. */
export interface Switch { on: boolean; by: string; n: number }
export type Own = 'off' | 'starting' | 'listening' | 'speaking' | 'writing' | 'muted' | 'out' | 'no-model' | 'failed';

export const readSwitch = (note: unknown): Switch | undefined => {
  try {
    const v = JSON.parse(String(note)) as Partial<Switch>;
    return typeof v?.on === 'boolean' && typeof v.by === 'string' && v.by.length < 200 && Number.isFinite(v.n) ? { on: v.on, by: v.by, n: v.n! } : undefined;
  } catch {
    return undefined;
  }
};
/** The later of two; at the same moment the same one for everybody. */
export const later = (a?: Switch, b?: Switch): Switch | undefined => (!a || !b ? (a ?? b) : b.n > a.n || (b.n === a.n && b.by > a.by) ? b : a);
/** Pieces said so close together are one line, and a line has an end. */
const TOGETHER = 1500;
const LONG = 400;
/** So often it is looked whether my sound still arrives where it is listened to. */
const BEAT = 4000;

export class Transcript {
  shared?: Switch;
  own: Own = 'off';
  why = '';
  /** What was heard and is not a line yet. */
  heard = '';
  private out = false;
  private track?: MediaStreamTrack;
  private context?: AudioContext;
  private worklet?: AudioWorkletNode;
  private from?: MediaStreamAudioSourceNode;
  private stream?: Awaited<ReturnType<Ears['transcribe']>>;
  private run = 0;
  private timer?: ReturnType<typeof setTimeout>;
  private open = 0;
  private pulse?: ReturnType<typeof setInterval>;
  /** How often the listener said how loud it is: it does as long as sound reaches it, also when nobody speaks. */
  private beats = 0;
  private built = 0;

  /** `save`: a line of mine. False when it could not be kept. */
  constructor(private ears: Ears, private save: (text: string) => Promise<boolean>, private changed: () => void, private beat = BEAT) {}

  flip(on: boolean, by: string): void {
    this.shared = { on, by, n: Math.max(Date.now(), (this.shared?.n ?? 0) + 1) };
    if (on) this.out = false;
    this.think();
  }
  /** What somebody else says of it. */
  hear(note: unknown): void {
    const now = later(this.shared, readSwitch(note));
    // A clock that is far ahead would decide for ever.
    if (!now || now === this.shared || now.n > Date.now() + 120_000) return;
    this.shared = now;
    this.think();
  }
  get note(): string {
    return this.shared ? JSON.stringify(this.shared) : '';
  }
  /** Not me: the others go on. */
  leaveOut(out: boolean): void {
    this.out = out;
    this.think();
  }
  /** What the call sends of my sound: nothing while I am muted. */
  sound(track?: MediaStreamTrack): void {
    if (track === this.track) return;
    this.track = track;
    this.wire();
    this.changed();
  }
  again(): void {
    this.halt('off');
    this.think();
  }
  private think(): void {
    const want = Boolean(this.shared?.on) && !this.out;
    const runs = ['starting', 'listening', 'no-model', 'failed'].includes(this.own);
    if (want && !runs) void this.start();
    else if (!want) this.halt(this.shared?.on ? 'out' : 'off');
    this.changed();
  }
  private async start(): Promise<void> {
    const run = ++this.run;
    this.own = 'starting';
    this.why = '';
    const mine = () => run === this.run;
    try {
      const { model, why } = await this.ears.hears();
      if (!mine()) return;
      if (!model || why) return this.stop('no-model', why ?? 'This node has no speech model yet.');
      const context = new AudioContext();
      await context.audioWorklet.addModule(new URL('speech.js', document.baseURI).href);
      const stream = await this.ears.transcribe(model, (t) => mine() && this.text(t));
      if (!mine()) return void (stream.close(), context.close());
      const worklet = new AudioWorkletNode(context, WORKLET_NAME, { numberOfOutputs: 1 });
      worklet.port.postMessage({ ...VAD, levelEveryFrames: LEVEL_EVERY_FRAMES });
      worklet.port.onmessage = ({ data }: MessageEvent<{ kind: string; audio?: Float32Array; speaking?: boolean }>) => {
        if (!mine()) return;
        this.beats++;
        if (data.kind === 'utterance' && data.audio) void this.feed(data.audio, run);
      };
      Object.assign(this, { context, stream, worklet });
      void context.resume();
      // It is only worked out while it leads somewhere. Nothing comes out of it.
      worklet.connect(context.destination);
      this.own = 'listening';
      this.wire();
      this.watch();
      this.changed();
    } catch (e) {
      if (mine()) this.stop('failed', `It can not be written down: ${(e as { message?: string }).message ?? String(e)}`);
    }
  }
  /**
   * It says "on", and nothing of me arrives: the sound of the page can stand still while the call goes on. It is woken, and
   * when that does not help all of it is made anew. After some times it is said, and tried on.
   */
  private watch(): void {
    let [last, still] = [this.beats, 0];
    this.pulse = setInterval(() => {
      const due = this.track?.readyState === 'live' && this.track.enabled;
      const came = this.beats !== last;
      last = this.beats;
      if (came) this.built = 0;
      if (!due || came) return void (still = 0);
      if (++still === 1) return void this.context?.resume().catch(() => {});
      const why = ++this.built > 2 ? 'Your sound does not reach the transcript: nothing of you is written. It is tried again.' : '';
      this.halt('off');
      void this.start().then(() => { if (why && this.own === 'listening') (this.why = why), this.changed(); });
    }, this.beat);
  }
  private wire(): void {
    this.from?.disconnect();
    this.from = undefined;
    if (!this.context || !this.worklet || !this.track) return;
    this.from = this.context.createMediaStreamSource(new MediaStream([this.track]));
    this.from.connect(this.worklet);
  }
  /** One piece of speech. One that did not arrive is sent once more, over a new stream: a node closes one that was still for long. */
  private async feed(audio: Float32Array, run: number, again = true): Promise<void> {
    if (again) this.open++;
    this.changed();
    try {
      await this.stream?.feed(audio);
      if (this.why && this.own === 'listening') this.why = '';
    } catch (e) {
      if (run !== this.run) return;
      if (again) {
        const { model } = await this.ears.hears().catch(() => ({ model: undefined }));
        const next = model && (await this.ears.transcribe(model, (t) => run === this.run && this.text(t)).catch(() => undefined));
        if (next && run === this.run) {
          const had = this.stream;
          this.stream = next;
          void had?.close();
          return await this.feed(audio, run, false).finally(() => (this.open--, this.changed()));
        }
      }
      this.why = `Something you said was not written down: ${(e as { message?: string }).message ?? String(e)}`;
    }
    if (again) this.open--;
    this.changed();
  }
  get busy(): boolean {
    return this.open > 0;
  }
  private text(t: string): void {
    const said = t.replace(/\s+/g, ' ').trim();
    if (!said) return;
    this.heard = this.heard ? `${this.heard} ${said}` : said;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.keep(), this.heard.length > LONG ? 0 : TOGETHER);
    this.changed();
  }
  private async keep(): Promise<void> {
    clearTimeout(this.timer);
    const line = this.heard;
    if (!line) return;
    this.heard = '';
    if (!(await this.save(line).catch(() => false))) {
      // It stays, and goes with the next one.
      this.heard = this.heard ? `${line} ${this.heard}` : line;
      this.why = 'What you said is not saved yet. It is tried again.';
      this.timer = setTimeout(() => void this.keep(), 5000);
    } else if (this.why.startsWith('What you said is not saved')) this.why = '';
    this.changed();
  }
  private stop(own: Own, why = ''): void {
    this.halt(own);
    this.why = why;
    this.changed();
  }
  private halt(own: Own): void {
    this.run++;
    clearInterval(this.pulse);
    this.own = own;
    this.why = '';
    this.open = 0;
    this.from?.disconnect();
    this.worklet?.disconnect();
    void this.stream?.close();
    void this.context?.close().catch(() => {});
    this.from = this.worklet = this.stream = this.context = undefined;
    void this.keep();
  }
  /** I leave the call: what is still to be written is written. */
  end(): void {
    this.halt('off');
    this.shared = undefined;
    this.track = undefined;
  }
}
