/**
 * What really moves between a shared perspective here and the others, and which way. The sign in the bar and the lights at home both
 * go by this, so that they never say two things.
 *
 * A link language looks for news every few seconds, also when there is none: `sync.lastAt`, `nextAt` and `inFlight` of the host's answer
 * change all the time, and they are no movement for a person. What counts is: a statement came from somebody or went out from me (an event of
 * the host), the host says that it is behind (an event too), and something of mine waits to go out (only the host's answer has that: it is
 * asked for when I wrote, and again with growing pauses as long as something waits).
 */
import { howOf, type Status } from './words';
import type { Over } from './signs';

export interface Move { in: boolean; out: boolean; /** Whose came last, when that is known. */ from?: string; /** It does not answer. */ off: boolean }
/** So long a movement is shown at least. */
export const SHOWN = 900;
const [SOON, MOST] = [700, 20_000];
interface One { in: number; out: number; from?: string; sync: string; waits: boolean; off: boolean; /** Tries with nothing to be told yet. */ pause: number; timer?: ReturnType<typeof setTimeout>; end?: ReturnType<typeof setTimeout> }

export class Flows {
  private all = new Map<string, One>();
  private heard = new Set<(id: string) => void>();
  /** `ask`: the host's answer for one, or nothing when it may not be asked. `seen`: somebody can see it now. */
  constructor(private ask: (id: string) => Promise<Status | undefined>, private seen: (id: string) => boolean, private now: () => number = Date.now) {}

  on(f: (id: string) => void): void { this.heard.add(f); }
  private one(id: string): One {
    let o = this.all.get(id);
    if (!o) this.all.set(id, (o = { in: 0, out: 0, sync: '', waits: false, off: false, pause: SOON }));
    return o;
  }
  private tell(id: string): void { for (const f of this.heard) f(id); }

  of(id: string): Move {
    const o = this.all.get(id);
    if (!o) return { in: false, out: false, off: false };
    const now = this.now();
    // What is behind gets something. When it does not answer nothing moves, however much waits.
    return { in: !o.off && (o.in > now || o.sync === 'coming' || o.sync === 'joining'), out: !o.off && (o.out > now || o.waits || o.sync === 'sharing'), off: o.off, ...(o.in > now && o.from ? { from: o.from } : {}) };
  }
  /** A statement came or went. `from`: who made it, or nothing when it was I. */
  passed(id: string, from?: string): void {
    const o = this.one(id);
    const was = JSON.stringify(this.of(id));
    if (from) (o.in = this.now() + SHOWN), (o.from = from), (o.off = false);
    else o.out = this.now() + SHOWN;
    clearTimeout(o.end);
    o.end = setTimeout(() => this.tell(id), Math.max(o.in, o.out) - this.now() + 20);
    if (!from) this.look(id, SOON);
    if (was !== JSON.stringify(this.of(id))) this.tell(id);
  }
  /** The word the page has for its state (`SYNC`): told by an event of the host. */
  sync(id: string, word: string): void {
    const o = this.one(id);
    if (o.sync === word) return;
    o.sync = word;
    if (word === 'in-order') o.off = false;
    // Behind can also mean that nobody answers.
    if (word === 'coming') this.look(id, 150);
    this.tell(id);
  }
  /** What the host answered, whoever asked. */
  said(id: string, s: Status, over?: Over): void {
    const o = this.one(id);
    const was = JSON.stringify([o.waits, o.off]);
    o.waits = (s.outbound?.queuedDiffs ?? 0) > 0;
    o.off = howOf(s, over ?? { way: 'server', name: '', host: '' }, o.sync).mood === 'off';
    if (was !== JSON.stringify([o.waits, o.off])) this.tell(id);
  }
  private look(id: string, ms: number): void {
    const o = this.one(id);
    clearTimeout(o.timer);
    if (ms <= SOON) o.pause = SOON;
    o.timer = setTimeout(() => {
      if (!this.seen(id)) return;
      void this.ask(id).then((s) => {
        if (!s) return;
        this.said(id, s);
        // Only what waits has no event of its own when it is over; and one that is behind may stop answering meanwhile.
        if (o.waits || (o.sync === 'coming' && !o.off)) this.look(id, (o.pause = Math.min(MOST, Math.max(SOON + 1, o.pause * 1.7))));
      }, () => {});
    }, ms);
  }
  /** Those that are gone. */
  keep(ids: Set<string>): void {
    for (const [id, o] of this.all) if (!ids.has(id)) clearTimeout(o.timer), clearTimeout(o.end), this.all.delete(id);
  }
}
