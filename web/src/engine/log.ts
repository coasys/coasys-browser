/**
 * What changed in a source, by number, for everybody who asks from the number they had last. It keeps the
 * latest only. Who was away for longer is told that everything may be different: the space itself, at `''`.
 */
import { type Change, node, type Tree } from './tree';

/** With `last` the answer to a ticket, with `gone` the shape of a record that is not there any more. */
export interface Entry { address: string; gone?: string; last?: Tree }

export class Log {
  private list: Entry[] = [];
  private base = 0;
  /** The latest answers to tickets, with their numbers: somebody may still wait for one of them. */
  private answers: [number, Entry][] = [];

  constructor(private keep = 1000) {}
  get length(): number {
    return this.list.length;
  }

  push(...entries: Entry[]): void {
    for (const e of entries) {
      if (e.last) this.answers.push([this.base + this.list.length, e]);
      this.list.push(e);
    }
    if (this.list.length > 2 * this.keep) {
      this.base += this.list.length - this.keep;
      this.list = this.list.slice(-this.keep);
    }
    if (this.answers.length > 100) this.answers = this.answers.slice(-50);
  }
  /** Nothing of it is kept: whoever asks next is told that everything may be different. */
  clear(): void {
    this.push({ address: '' });
    this.base += this.list.length;
    this.list = [];
  }

  /** `now` is what is at an address at this moment. */
  since(since: number, now: (address: string) => Tree | null): [number, Change[]] {
    const next = this.base + this.list.length;
    const early = since < this.base;
    const log = early ? this.answers.filter(([at]) => at >= since).map(([, e]) => e) : this.list.slice(since - this.base);
    // Each answer to a ticket is told; of an address only what it is now.
    const last = new Map(log.filter((e) => !e.last).map((e) => [e.address, e]));
    const told = log.filter((e) => e.last).map((e): Change => [e.address, e.last!]);
    if (early) return [next, [...told, ['', node('SPACE')]]];
    return [next, [...told, ...[...last.values()].map((e): Change => {
      const tree = e.gone === undefined ? now(e.address) : null;
      return tree ? [e.address, tree] : [e.address, null, e.gone ?? ''];
    })]];
  }
}
