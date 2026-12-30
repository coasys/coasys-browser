/**
 * Where one has been, as a browser's back and forward. The page holds one of these and asks it.
 * The places, which one is current, and whether a walk through them is under way, live here.
 */
import type { Aim } from '../dna/aside';
import type { Mode } from '../workspace/world';

/** Where somebody was: the place, as a map or a list, from where they looked at it, and what was chosen; or its other side, at a word. */
export interface Was {
  path: string[];
  back?: Aim;
  mode: Mode;
  /** The view that was open over the map. */
  view?: string;
  eye?: { x: number; y: number; k: number };
  chosen?: string;
}

const sideOf = (w: Was): string => (w.back ? `${w.back.word} ${w.back.of ?? ''}` : '');

export class Visited {
  private went: Was[];
  private at = 0;
  private moving = false;
  /** Where the last press wants to be: pressed three times one goes three steps, and not through each of them. */
  private goal?: number;

  constructor(private need: {
    /** Where one is now. */
    now(): Was;
    /** Show a place one was at. The walk stops when `still` says the person has done something else. */
    visit(to: Was, still?: () => boolean): Promise<void>;
    /** The bar is told that back and forward changed. */
    told(): void;
  }) {
    this.went = [need.now()];
  }

  /** A walk through the places is under way. */
  busy(): boolean { return this.moving; }
  index(): number { return this.at; }
  here(): Was { return this.went[this.at]; }
  length(): number { return this.went.length; }

  /** What is so where one is now is kept with it, before one leaves. */
  keep(): void {
    const here = this.need.now();
    if (!this.moving && this.went[this.at].path.join('/') === here.path.join('/') && sideOf(this.went[this.at]) === sideOf(here)) this.went[this.at] = here;
  }

  /** One is somewhere else from here on. */
  step(): void {
    this.went = [...this.went.slice(0, this.at + 1), this.need.now()].slice(-200);
    this.at = this.went.length - 1;
  }

  async walk(by: number): Promise<void> {
    const to = Math.max(0, Math.min(this.went.length - 1, (this.goal ?? this.at) + by));
    if (this.goal !== undefined) return void (this.goal = to);
    if (to === this.at) return;
    this.goal = to;
    this.keep();
    this.moving = true;
    try {
      while (this.goal !== this.at) (this.at = this.goal), await this.need.visit(this.went[this.at]);
    } finally {
      this.goal = undefined;
      this.moving = false;
    }
    this.need.told();
  }
}
