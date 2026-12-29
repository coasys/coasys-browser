/**
 * How the perspective one is in stands with the others: for the sign in the top bar, and for the page behind it. The host tells by
 * itself when the state changes and when something is written. What waits to go out it does not tell, so that is asked for: a moment after I wrote,
 * again as long as something waits, and else seldom. At home nothing is asked here.
 */
import { type HowAsks, howPage, type HowNow } from './page';
import type { Flows } from './flow';
import { signOf, wordsOf } from './signs';
import { howOf, type Status } from './words';

export interface HowHost extends Omit<HowAsks, 'status' | 'again' | 'now'> {
  /** The perspective one is in, when it is shared. */
  now(): HowNow | undefined;
  /** Undefined: this sign-in may not read it. */
  status(id: string): Promise<Status | undefined>;
  changed(): void;
  /** What moves, for the bar as at home. */
  flows: Flows;
}
const [SOON, SELDOM, MOST] = [900, 45_000, 20_000];

export class HowShared {
  readonly page;
  private id = '';
  private sync = '';
  private said?: Status;
  private may = true;
  private timer = 0;
  private wait = SOON;
  private asking?: Promise<void>;

  constructor(private host: HowHost) {
    this.page = howPage({ ...host, now: () => host.now(), status: () => ({ said: this.said, may: this.may }), again: () => this.ask() });
    document.body.append(this.page.el);
    // The signs are drawn in the bar as masks, so that they have the colour of the text there.
    for (const way of ['server', 'holochain', 'unknown'] as const) document.documentElement.style.setProperty(`--how-${way}`, `url("data:image/svg+xml,${encodeURIComponent(signOf(way).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke="#000" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" ').replaceAll('class="spray"', 'fill="#000" stroke="none"').replace('class="ring"', 'stroke-width="2.4"'))}")`);
    document.addEventListener('visibilitychange', () => { if (!document.hidden && this.id) this.again(0); });
  }
  private again(ms: number): void {
    clearTimeout(this.timer);
    this.timer = window.setTimeout(() => void (document.hidden ? undefined : this.ask()), ms);
  }
  private ask(): Promise<void> {
    const { id } = this;
    if (!id) return Promise.resolve();
    return (this.asking ??= (async () => {
      const was = this.mood();
      const got = await this.host.status(id).then((s) => ({ s, may: s !== undefined }), () => ({ s: this.said, may: this.may }));
      this.asking = undefined;
      if (id !== this.id) return;
      [this.said, this.may] = [got.s, got.may];
      if (got.s) this.host.flows.said(id, got.s, this.host.now()?.over);
      const busy = this.mood() !== 'ok';
      // Something waits, or it does not answer: sooner, and each time a little later.
      this.wait = busy ? Math.min(MOST, this.wait * 1.6) : SOON;
      if (this.may) this.again(busy ? this.wait : SELDOM);
      if (was !== this.mood()) this.host.changed();
    })());
  }
  /** The host was asked by somebody else in the page: then it is not asked again for this. */
  stated(id: string, said: Status): void {
    if (id !== this.id) return;
    const was = this.mood();
    [this.said, this.may] = [said, true];
    this.host.flows.said(id, said, this.host.now()?.over);
    if (this.mood() === 'ok') this.again(SELDOM);
    if (was !== this.mood()) this.host.changed();
  }
  private mood(): string { const n = this.host.now(); return n ? howOf(this.said, n.over, n.sync).mood : ''; }
  /** Something was written in a perspective, by me or by somebody. */
  passed(id: string, mine: boolean): void {
    if (id === this.id && mine) (this.wait = SOON), this.again(SOON);
  }
  /** What the bar shows, or nothing where nothing is shared. */
  bar(): { way: string; mood: string; label: string; name: string } | undefined {
    const n = this.host.now();
    if (n?.id !== this.id) {
      [this.id, this.said, this.may, this.wait, this.asking] = [n?.id ?? '', undefined, true, SOON, undefined];
      clearTimeout(this.timer);
      if (this.id) this.again(300);
      else if (this.page.opened) this.page.close();
    } else if (n && n.sync !== this.sync) this.again(0);
    if (n && n.sync !== this.sync) queueMicrotask(() => this.host.flows.sync(n.id, n.sync));
    this.sync = n?.sync ?? '';
    if (this.page.opened) this.page.draw();
    if (!n) return undefined;
    const how = howOf(this.said, n.over, n.sync);
    const { in: comes, out: goes } = this.host.flows.of(n.id);
    // Something that came or went a moment ago is shown for a moment: the host counts it as done already.
    if (how.mood === 'ok' && (comes || goes)) (how.mood = 'busy'), (how.say = comes ? 'Something is coming in.' : 'Something of yours is going out.');
    const way = !n.over ? 'unknown' : n.over.way === 'other-server' ? 'server' : n.over.way;
    return { way, mood: how.mood, name: way === 'unknown' ? (n.over?.name ?? '') : '', label: `Shared ${n.over ? wordsOf(n.over) : ''}. ${how.say}`.replace(' .', '.') };
  }
}
