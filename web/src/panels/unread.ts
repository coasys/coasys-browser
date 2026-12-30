/**
 * Where something was said while one was elsewhere: known on this device alone. A space tells when somebody else said something last,
 * and at which of its places (`NEWS`); here is kept how far one has read each. What was there before this device saw the space for the
 * first time is not new.
 */
import { part, textOf, type Tree } from '../engine/tree';

const KEEP = 'talk-read';
/** So many places are remembered, the last ones that were read. */
const MOST = 500;
/** So many new lines at one thing are counted, and one more says that there are more. */
export const COUNTED = 20;
/** From when on a space is known here, beside its places. */
const SINCE = '*';

export class Unread {
  private read = new Map<string, string>();
  private now = new Map<string, Set<string>>();

  /** `news`: the head of a source, without waking it. */
  constructor(private store: Pick<Storage, 'getItem' | 'setItem'>, private news: (source: string) => Tree | null, private clock = () => new Date().toISOString()) {
    this.again();
  }
  /** Another tab of this device read something. */
  again(): void {
    try {
      this.read = new Map(Object.entries(JSON.parse(this.store.getItem(KEEP) ?? '{}') as Record<string, string>).filter(([, v]) => typeof v === 'string'));
    } catch {
      this.read = new Map();
    }
  }
  private keep(key: string, at: string): void {
    this.read.delete(key);
    this.read.set(key, at);
    this.read = new Map([...this.read].slice(-MOST));
    try { this.store.setItem(KEEP, JSON.stringify(Object.fromEntries(this.read))); } catch { /* Full, or shut: then it is known until the page goes. */ }
  }
  /** What is new in a source now. Whether that is another than before. */
  look(source: string): boolean {
    const tree = this.news(source);
    const news = tree && part(tree, 'NEWS');
    if (!news) return false;
    let since = this.read.get(`${source}|${SINCE}`);
    if (since === undefined) this.keep(`${source}|${SINCE}`, (since = this.clock()));
    const now = new Set(news[3].filter((c) => (textOf(c, 'AT') ?? '') > (this.read.get(`${source}|${String(c[1])}`) ?? since!)).map((c) => String(c[1])));
    const had = this.now.get(source) ?? new Set();
    this.now.set(source, now);
    return had.size !== now.size || [...now].some((a) => !had.has(a));
  }
  /** Read up to here, the last line that is seen. Who has the chat of a place before them has read what is new there, also where it stands further up. */
  saw(source: string, address: string, last: string): boolean {
    const told = this.is(source, address) ? this.news(source)?.[3].find((c) => c[0] === 'NEWS')?.[3].find((c) => c[1] === address) : undefined;
    const at = [last, (told && textOf(told, 'AT')) ?? ''].sort().at(-1)!;
    const key = `${source}|${address}`;
    if (!at || at <= (this.read.get(key) ?? this.read.get(`${source}|${SINCE}`) ?? '')) return false;
    this.keep(key, at);
    return this.look(source);
  }
  /** How many lines of others are new there, as words: a space tells of so many of the last ones. */
  many(source: string, address: string): string {
    const told = this.news(source)?.[3].find((c) => c[0] === 'NEWS')?.[3].find((c) => c[1] === address);
    const since = this.read.get(`${source}|${address}`) ?? this.read.get(`${source}|${SINCE}`) ?? '';
    const many = told?.[3].filter((c) => c[0] === 'WHEN' && String(c[1]) > since).length ?? 0;
    return many > COUNTED ? `${COUNTED}+` : String(Math.max(1, many));
  }
  /** When something was said there last. */
  last = (source: string, address: string): string => { const told = this.news(source)?.[3].find((c) => c[0] === 'NEWS')?.[3].find((c) => c[1] === address); return (told && textOf(told, 'AT')) ?? ''; };
  is = (source: string, address: string): boolean => this.now.get(source)?.has(address) ?? false;
  places = (source: string): ReadonlySet<string> => this.now.get(source) ?? new Set();
}
