/**
 * A space that is being made or joined. The node can take its time, and tells of a new space beside its answer: until it is
 * on the page, the page says that it is coming. When the answer is there and the space is not, the list is read again.
 */
export interface Around {
  /** Whether this space is on the page. */
  has(uuid: string): boolean;
  /** Reads the list of the spaces again. */
  again(): void;
  say(text: string): void;
  /** So long the news may come after the answer, in ms; then it is asked for, each time after twice as long. */
  wait?: number;
}
const TIMES = 4;

export class Making {
  private open = new Map<number, { text: string; uuid?: string; lost?: boolean; timer?: ReturnType<typeof setTimeout> }>();
  private next = 0;
  constructor(private around: Around) {}

  asked(what: 'make' | 'join', params: Record<string, unknown>, answer: Promise<unknown>): void {
    const key = this.next++;
    const name = String(params.name ?? '').trim();
    this.open.set(key, { text: what === 'join' ? 'Joining the space' : `Making “${name}”` });
    this.tell();
    answer.then(
      (result) => {
        const one = this.open.get(key);
        const uuid = (result as { uuid?: unknown } | null)?.uuid;
        if (!one || typeof uuid !== 'string') return this.end(key);
        one.uuid = uuid;
        this.look();
        this.later(key, what === 'join' ? 'The space is joined' : `“${name}” is made`, 0);
      },
      // Why is said where it was asked for.
      () => this.end(key),
    );
  }
  private later(key: number, done: string, times: number): void {
    const one = this.open.get(key);
    if (!one) return;
    one.timer = setTimeout(() => {
      if (times === TIMES) {
        one.lost = true;
        one.text = `${done}, and this page does not hear of it. Load it again`;
        return this.tell();
      }
      this.around.again();
      this.later(key, done, times + 1);
    }, (this.around.wait ?? 2000) * 2 ** times);
  }
  private end(key: number): void {
    clearTimeout(this.open.get(key)?.timer);
    this.open.delete(key);
    this.tell();
  }
  /** The list is another. */
  look(): void {
    for (const [key, { uuid }] of this.open) if (uuid !== undefined && this.around.has(uuid)) this.end(key);
  }
  private tell(): void {
    const [first, ...more] = this.open.values();
    this.around.say(first ? `${first.text}${more.length ? ` and ${more.length} more` : ''}${first.lost ? '.' : '…'}` : '');
  }
  close(): void {
    for (const { timer } of this.open.values()) clearTimeout(timer);
    this.open.clear();
    this.tell();
  }
}
