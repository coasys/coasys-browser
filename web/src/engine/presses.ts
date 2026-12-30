/** What the person pressed in a view. One press opens one thing. */
export class Presses {
  private last = -Infinity;
  /** How long a view may take to answer a press. */
  constructor(private now: () => number = () => performance.now(), private within = 1000) {}
  /** It was a hand, on something of the view. */
  heard = (): void => void (this.last = this.now());
  take(): boolean {
    const yes = this.now() - this.last <= this.within;
    this.last = -Infinity;
    return yes;
  }
  /** Listens at an element that holds only what is of the view. Enter in a field is a press too. */
  on(el: HTMLElement): () => void {
    const click = (e: Event) => { if (e.isTrusted) this.heard(); };
    const key = (e: KeyboardEvent) => { if (e.isTrusted && e.key === 'Enter') this.heard(); };
    el.addEventListener('click', click, true);
    el.addEventListener('keydown', key, true);
    return () => (el.removeEventListener('click', click, true), el.removeEventListener('keydown', key, true));
  }
}
