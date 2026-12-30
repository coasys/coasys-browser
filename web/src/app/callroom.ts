/**
 * The room a call takes. The page holds one of these and asks it.
 * Which page was shut, and the room the strip already took, live here.
 */

export class CallRoom {
  /** The call whose page somebody shut. */
  private shutId = '';
  /** What the strip last took, so the same room is not laid out again. */
  private besideNow = '';

  constructor(private need: {
    /** The place itself is open at the right, so a shut page still stands beside. */
    about(): boolean;
  }) {}

  /** Somebody shut the page of the call that stands here. */
  shut(id: string): void { this.shutId = id; }

  /** The page of this call was not shut, or the place itself is open beside it. */
  stands(id: string): boolean { return this.shutId !== id || this.need.about(); }

  /**
   * The call took this much room beside and under. The page lays that out only when it changed.
   * Returns whether it changed.
   */
  took(beside: number, under: number): boolean {
    const now = `${beside} ${under}`;
    if (this.besideNow === now) return false;
    this.besideNow = now;
    // At once, and not when the level is drawn again: what stands at the top makes room for it.
    document.documentElement.toggleAttribute('data-strip', under > 0);
    document.documentElement.style.setProperty('--beside-call', `${beside}px`);
    return true;
  }
}
