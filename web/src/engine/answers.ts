/** What the person said about the parts of a view: one answer for all of the same part, however often the view has it. */
import { type Accessor, createSignal, type Setter } from 'solid-js';

import type { Choice, Wish } from './trust';

/** What an answer is kept by, and the question over everything. For one view in one place. */
export interface Asker {
  mayShow(name: string): Promise<boolean>;
  show(wish: Wish): Promise<void>;
  /** Whether it was no, or that it is now. */
  refused(name: string, now?: boolean): Promise<boolean>;
  ask(wish: Wish): Promise<Choice>;
  onRevoke(f: () => void): () => void;
}
export type State = 'look' | 'ask' | 'no' | 'once' | 'always';

/** The answer about one part, for all who wait for it. */
export class Answer {
  readonly state: Accessor<State>;
  readonly set: Setter<State>;
  /** The one that shows the question. The others wait, and say so. */
  readonly first: Accessor<symbol | undefined>;
  private setFirst: Setter<symbol | undefined>;
  private waiting: symbol[] = [];
  constructor(readonly name: string, private asker: Asker) {
    [this.state, this.set] = createSignal<State>('look');
    [this.first, this.setFirst] = createSignal<symbol>();
    this.look();
  }
  look(): void {
    this.set('look');
    void Promise.all([this.asker.mayShow(this.name), this.asker.refused(this.name)]).then(([yes, no]) => {
      if (this.state() === 'look') this.set(yes ? 'always' : no ? 'no' : 'ask');
    });
  }
  join(id: symbol): () => void {
    this.waiting.push(id);
    if (!this.first()) this.setFirst(id);
    return () => {
      this.waiting = this.waiting.filter((x) => x !== id);
      if (this.first() === id) this.setFirst(this.waiting[0]);
    };
  }
  lead(id: symbol): void {
    this.setFirst(id);
    if (this.state() === 'no') this.set('ask');
  }
  answer(wish: Wish, choice: Choice): void {
    this.set(choice === 'do' ? 'once' : choice);
    void this.asker.refused(this.name, choice === 'no');
    if (choice === 'always') void this.asker.show(wish);
  }
  ask = (wish: Wish): Promise<Choice> => this.asker.ask(wish);
}
/** The answers about one view in one place, as long as it is drawn somewhere: a card is drawn once for each thing. */
export class Answers {
  private all = new Map<string, Answer>();
  private users = 0;
  private stop?: () => void;
  constructor(private asker: Asker, private gone: () => void = () => {}) {}
  use(): () => void {
    if (!this.users++) this.stop = this.asker.onRevoke(() => { for (const a of this.all.values()) if (a.state() === 'always') a.look(); });
    return () => { if (!--this.users) this.stop?.(), this.gone(); };
  }
  of(name: string): Answer {
    let a = this.all.get(name);
    if (!a) this.all.set(name, (a = new Answer(name, this.asker)));
    return a;
  }
}
