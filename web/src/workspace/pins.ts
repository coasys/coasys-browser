/**
 * Where I put a thing for everybody, until the place says so too.
 * The levels hold one of these and ask it. The wait lives here.
 */
import type { Pin } from '../map/arrange';

export class Pins {
  /** By level: what I put somewhere for all, until the space says so too. */
  private putting = new Map<string, Map<string, { pin: string; had?: string; until: number }>>();

  constructor(private answerMs: number) {}

  /**
   * Put the ones still waiting over what the space says.
   * One whose time is up, or that the place now says, or that somebody else has moved, is forgotten.
   * Where `by` is given, it is cleared for each that still waits.
   */
  cover(level: string, pins: Map<string, Pin>, by?: Map<string, string>): void {
    for (const [i, p] of this.putting.get(level) ?? []) {
      if (Date.now() > p.until || samePlace(p.pin, pins.get(i)) || !samePlace(p.had, pins.get(i))) this.putting.get(level)!.delete(i);
      else {
        pins.set(i, JSON.parse(p.pin) as Pin);
        by?.delete(i);
      }
    }
  }
  /** Remember what I said, and what the place said before, until it answers. */
  hold(level: string, id: string, pin: string, had?: string): void {
    this.putting.set(level, (this.putting.get(level) ?? new Map()).set(id, { pin, ...(had ? { had } : {}), until: Date.now() + this.answerMs }));
  }
  drop(level: string, id: string): void {
    this.putting.get(level)?.delete(id);
  }
}

/** The same place, as far as it can be kept: some keep whole numbers only. */
export function samePin(a: string | undefined, b: string): boolean {
  if (a === undefined || a === b) return a === b;
  const [p, q] = [JSON.parse(a), JSON.parse(b)] as Record<string, number | string>[];
  return Object.keys(p).join() === Object.keys(q).join() && Object.entries(p).every(([k, v]) => v === q[k] || (typeof v === 'number' && Math.abs(v - Number(q[k])) < 0.005));
}
/** Nobody put it elsewhere since. */
export const samePlace = (was: string | undefined, now: Pin | undefined): boolean => (was === undefined || now === undefined ? was === undefined && now === undefined : samePin(was, JSON.stringify(now)));
