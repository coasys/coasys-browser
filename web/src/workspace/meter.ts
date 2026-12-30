/** Frame times, read from requestAnimationFrame. On the page for a person, and for the measure script. */
import type { Motion } from './plane';

export interface Stats { n: number; median: number; p95: number; worst: number; dropped: number }

/** The screen's own interval: a fast frame out of many, so that a busy moment does not count as the screen. */
let interval = 1000 / 60;

export function calibrate(): Promise<number> {
  return new Promise((resolve) => {
    const d: number[] = [];
    let last = 0;
    const step = (t: number) => {
      if (last) d.push(t - last);
      last = t;
      if (d.length < 90) requestAnimationFrame(step);
      else {
        d.sort((a, b) => a - b);
        interval = d[Math.floor(d.length * 0.25)];
        resolve(interval);
      }
    };
    requestAnimationFrame(step);
  });
}
export const screenInterval = (): number => interval;

export function stats(frames: number[]): Stats {
  const s = [...frames].sort((a, b) => a - b);
  const at = (q: number) => s[Math.min(s.length - 1, Math.floor(q * s.length))] ?? 0;
  return {
    n: s.length,
    median: at(0.5),
    p95: at(0.95),
    worst: s[s.length - 1] ?? 0,
    // A frame that took n intervals means n - 1 the screen did not get.
    dropped: s.reduce((sum, ms) => sum + Math.max(0, Math.round(ms / interval) - 1), 0),
  };
}

export const motions: Motion[] = [];
