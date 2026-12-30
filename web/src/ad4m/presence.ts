/**
 * Who is at a place of a space now, over the signals of its link language. Each device writes into the online
 * status of its agent where it is, and a number that goes up as long as it is there. Whoever looks counts the
 * time since that number changed, by their own clock: a machine that went off says nothing any more.
 *
 * The client's own session writes there too who is in a call. That is not counted: it stays when a page dies, and only
 * those in the call can hear whether it is still true.
 *
 * Nothing of it is a record. The status is one for the whole agent, so what others wrote there is left as it is.
 */
import type { Status } from '../node/source';
export type { Status };

export interface Lines {
  me: string;
  /** This page, among the devices of its agent. */
  device: string;
  everybody(): Promise<{ did: string; links: Status[] }[]>;
  own(): Promise<Status[]>;
  set(links: Status[]): Promise<unknown>;
  changed(): void;
  now?(): number;
}
const HERE = 'https://coasys.org/sdna/presence#here';
const BEAT = 'https://coasys.org/sdna/presence#beat';
export const EVERY = { beat: 10_000, look: 15_000, /** Three beats and a bit: more than two looks, so one look that fails loses nobody. */ gone: 35_000, /** So long after somebody asked last it goes on looking. */ rest: 60_000 };

/** Who is at any place of a space now, for who is not in it: two looks are needed, some time apart, to know that somebody's number goes up. */
export class Glimpse {
  private beats = new Map<string, string>();
  read(all: { did: string; links: Status[] }[]): string[] {
    const now = new Map<string, string>();
    const there = new Set<string>();
    for (const { did, links } of all) for (const l of links) {
      if (l.predicate !== HERE) continue;
      const beat = links.find((b) => b.predicate === BEAT && b.source === l.source)?.target ?? '';
      const key = `${did} ${l.source}`;
      now.set(key, beat);
      if (this.beats.has(key) && this.beats.get(key) !== beat) there.add(did);
    }
    this.beats = now;
    return [...there];
  }
}

export class Presence {
  private mine = new Set<string>();
  private count = 0;
  private beating?: ReturnType<typeof setInterval>;
  private looking?: ReturnType<typeof setInterval>;
  private asked = 0;
  /** By place, or nothing when it is not known. */
  private known?: Map<string, string[]>;
  /** By device: its last number, and when that was new here. */
  private heard = new Map<string, { beat: string; at: number }>();
  private lastLook = 0;
  private busy?: Promise<void>;
  /** Writes to the status one after the other. */
  private queue: Promise<unknown> = Promise.resolve();

  constructor(private lines: Lines) {}
  private now = (): number => (this.lines.now ?? Date.now)();

  /** The DIDs of those who are there, or nothing as long as it is not known. */
  at(place: string): string[] | undefined {
    this.asked = Date.now();
    this.looking ??= (void this.look(), setInterval(() => (Date.now() - this.asked > EVERY.rest ? this.rest() : void this.look()), EVERY.look));
    const others = this.known?.get(place);
    if (this.mine.has(place)) return [...new Set([this.lines.me, ...(others ?? [])])];
    return this.known && (others ?? []);
  }

  /** Whether I am there, on this device. */
  mineAt = (place: string): boolean => this.mine.has(place);

  /** I am there, until `take`. Done when the others can know. */
  async put(place: string): Promise<void> {
    this.mine.add(place);
    this.beating ??= setInterval(() => void this.beat().catch(() => {}), EVERY.beat);
    try {
      await this.beat();
    } catch (e) {
      this.mine.delete(place);
      this.still();
      throw e;
    }
  }
  async take(place: string): Promise<void> {
    this.mine.delete(place);
    this.still();
    await this.beat();
  }
  private still(): void {
    if (this.mine.size) return;
    clearInterval(this.beating);
    this.beating = undefined;
  }

  beat(): Promise<void> {
    const work = this.queue.then(async () => {
      const { device } = this.lines;
      // Of my other devices those that went off are taken out: nobody else can.
      const off = (source: string) => { const h = this.heard.get(`${this.lines.me} ${source}`); return Boolean(h && this.now() - h.at >= EVERY.gone); };
      const kept = (await this.lines.own()).filter((l) => ![HERE, BEAT].includes(l.predicate ?? '') || (l.source !== device && !off(l.source)));
      const mine = [...this.mine].map((target): Status => ({ source: device, predicate: HERE, target }));
      await this.lines.set([...kept, ...mine, ...(mine.length ? [{ source: device, predicate: BEAT, target: `n:${++this.count}` }] : [])]);
    });
    this.queue = work.catch(() => {});
    return work;
  }

  look(): Promise<void> {
    return (this.busy ??= this.read().finally(() => (this.busy = undefined)));
  }
  private async read(): Promise<void> {
    const before = JSON.stringify([...(this.known ?? [['?']])]);
    try {
      const all = await this.lines.everybody();
      // My own other devices are not among the others.
      const own = (await this.lines.own()).filter((l) => l.source !== this.lines.device);
      const now = this.now();
      // While nobody could be asked nobody could be heard either.
      const blind = Math.max(0, now - this.lastLook - 2 * EVERY.look);
      if (this.lastLook && !this.known) for (const h of this.heard.values()) h.at += blind;
      this.lastLook = now;
      const known = new Map<string, string[]>();
      const seen = new Set<string>();
      const add = (place: string, did: string) => { const list = known.get(place) ?? known.set(place, []).get(place)!; if (!list.includes(did)) list.push(did); };
      for (const { did, links } of [...all.filter((a) => a.did !== this.lines.me), { did: this.lines.me, links: own }]) {
        for (const l of links) {
          if (l.predicate !== HERE) continue;
          const key = `${did} ${l.source}`;
          const beat = links.find((b) => b.predicate === BEAT && b.source === l.source)?.target ?? '';
          const had = this.heard.get(key);
          if (had?.beat !== beat) this.heard.set(key, { beat, at: now });
          seen.add(key);
          if (now - this.heard.get(key)!.at < EVERY.gone) add(l.target, did);
        }
      }
      for (const key of this.heard.keys()) if (!seen.has(key)) this.heard.delete(key);
      for (const list of known.values()) list.sort();
      this.known = known;
    } catch {
      this.known = undefined;
    }
    if (before !== JSON.stringify([...(this.known ?? [['?']])])) this.lines.changed();
  }

  private rest(): void {
    clearInterval(this.looking);
    this.looking = undefined;
    // What was known is old by the time somebody asks again.
    this.known = undefined;
  }
  stop(): void {
    this.mine.clear();
    this.still();
    this.rest();
  }
}
