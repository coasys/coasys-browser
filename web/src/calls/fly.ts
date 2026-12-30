/** What a model finds comes out of the picture of who said it, and goes to where it stands. Only something new, and only on the canvas of the call one is in. */
import { part, type Tree } from '../engine/tree';

export class Fly {
  private seen?: Set<string>;
  private at = '';
  /** `level`: the call's own, when one is there; `items` what stands on it. */
  look(level: string, call: string, items: string[], saidBy: (address: string) => Tree | null, frameOf: (address: string) => HTMLElement | undefined): void {
    if (level !== this.at) (this.at = level), (this.seen = undefined);
    if (!level || !call) return;
    // What is there when one comes does not fly.
    if (!this.seen) return void (this.seen = new Set(items));
    for (const address of items) {
      if (this.seen.has(address)) continue;
      const frame = frameOf(address);
      // Not drawn yet: it is looked for again.
      if (!frame) continue;
      this.seen.add(address);
      const tree = saidBy(address);
      const by = tree && part(part(tree, 'SAID') ?? tree, 'BY')?.[1];
      const tile = [...document.querySelectorAll<HTMLElement>(':is(.call, .call-people) figure')].find((f) => f.dataset.did === String(by ?? ''));
      if (tile) this.one(tile.getBoundingClientRect(), frame);
    }
  }
  private one(from: DOMRect, frame: HTMLElement): void {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const to = (frame.querySelector(':scope > .disc') ?? frame).getBoundingClientRect();
    if (!to.width) return;
    const e = document.createElement('div');
    e.className = 'flies';
    e.dataset.tint = frame.dataset.tint;
    e.textContent = frame.querySelector('.cap .t')?.textContent ?? '';
    Object.assign(e.style, { left: `${to.x}px`, top: `${to.y}px`, width: `${to.width}px`, height: `${to.height}px` });
    document.body.append(e);
    const [dx, dy, s] = [from.x + from.width / 2 - to.x - to.width / 2, from.y + from.height / 2 - to.y - to.height / 2, Math.min(1, from.width / to.width)];
    frame.animate([{ opacity: 0 }, { opacity: 0 }], { duration: 1050 });
    e.animate([{ transform: `translate(${dx}px, ${dy}px) scale(${s * 0.4})`, opacity: 0.2 }, { transform: `translate(${dx * 0.8}px, ${dy * 0.8 - 40}px) scale(${s})`, opacity: 1, offset: 0.3 }, { transform: 'none', opacity: 1 }], { duration: 1100, easing: 'cubic-bezier(.3,.1,.2,1)' }).finished.finally(() => e.remove());
  }
}
