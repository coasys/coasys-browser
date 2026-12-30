/**
 * The room key, for the one place that is open. The space holds one of these and asks it.
 * The line and the timers live here.
 */
import { KEY_WAIT, POLL_MS, QUIET_MS, stopAsking, waitingForKey, type KeyWaitStatus } from '../app/keywait';

export class RoomKey {
  private keyLine = '';
  private keyOpened = 0;
  private keyHold = false;
  private keyGen = 0;
  private keyStatus?: KeyWaitStatus;
  private keyTimer: ReturnType<typeof setInterval> | 0 = 0;
  private keyArm: ReturnType<typeof setTimeout> | 0 = 0;

  constructor(private need: {
    /** The shared address, when the place has one. */
    shared(): string | undefined;
    uuid(): string;
    /** How the place stands, when this one can say it. */
    status(): ((uuid: string) => Promise<unknown>) | undefined;
    stated(raw: unknown): void;
    /** The line the page shows changed. */
    changed(): void;
  }) {}

  /** What the page shows while the key is waited for. Empty when it is not. */
  line(): string {
    return this.keyLine;
  }

  watch(open: boolean): void {
    if (!open) return this.stopKey();
    if (this.keyHold || !this.need.shared() || !this.need.status()) return;
    this.keyHold = true;
    this.keyOpened = Date.now();
    if (typeof document !== 'undefined') document.addEventListener('visibilitychange', this.onKeyShow);
    this.pullKey();
    this.pace();
  }
  /** Asked again only while a key is awaited, or while the place has just opened and its status may not say so yet. */
  private pace(): void {
    const awaited = Date.now() - this.keyOpened < QUIET_MS || waitingForKey(this.keyStatus, this.keyOpened, this.keyOpened + QUIET_MS);
    if (awaited && !this.keyTimer) this.keyTimer = setInterval(() => this.pullKey(), POLL_MS);
    if (!awaited && this.keyTimer) clearInterval(this.keyTimer), (this.keyTimer = 0);
  }
  private onKeyShow = (): void => { if (this.keyHold && !document.hidden) this.pullKey(); };
  private pullKey(): void {
    if (!this.keyHold || (typeof document !== 'undefined' && document.hidden)) return;
    const gen = ++this.keyGen;
    void this.need.status()!(this.need.uuid()).then((raw) => {
      if (!this.keyHold || gen !== this.keyGen) return;
      this.keyStatus = raw as KeyWaitStatus;
      if (raw) this.need.stated(raw);
      this.applyKey();
      this.pace();
    }, (error: unknown) => { if (this.keyHold && gen === this.keyGen && stopAsking(error)) this.stopKey(); });
  }
  private applyKey(): void {
    const line = waitingForKey(this.keyStatus, this.keyOpened, Date.now()) ? KEY_WAIT : '';
    clearTimeout(this.keyArm);
    if (!line && this.keyStatus && waitingForKey(this.keyStatus, this.keyOpened, this.keyOpened + QUIET_MS)) this.keyArm = setTimeout(() => this.keyHold && this.applyKey(), Math.max(0, this.keyOpened + QUIET_MS - Date.now()));
    if (line === this.keyLine) return;
    this.keyLine = line;
    this.need.changed();
  }
  private stopKey(): void {
    const had = this.keyLine;
    this.keyHold = false;
    this.keyOpened = 0;
    this.keyGen++;
    this.keyStatus = undefined;
    this.keyLine = '';
    clearInterval(this.keyTimer);
    clearTimeout(this.keyArm);
    this.keyTimer = this.keyArm = 0;
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', this.onKeyShow);
    if (!had) return;
    this.need.changed();
  }
}
