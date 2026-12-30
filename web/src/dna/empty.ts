/**
 * A place with nothing in it, under its name: a few sets of kinds to take, the way to all of them, and the way past them.
 * Who took one can write the first thing at once, in the middle, in the box that asks for things everywhere (`hands.ts`).
 */
import { ofBundle } from './dna';
import { bareOf, type DnaFacts, type KindSet } from './dna-map';
import type { Ask } from '../workspace/hands';
import { icon } from '../appearance/icon';
import type { Kind } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { TITLES } from '../kinds/names';
import { el } from '../panels/panel';
import { part, textOf } from '../engine/tree';

/** The sets whose tree says `AT_HAND` stand in the empty place itself, in that order. The others are one press away. */
export const atHand = (sets: KindSet[]): KindSet[] => {
  const place = (s: KindSet) => Number((s.bundle && part(s.bundle, 'AT_HAND')?.[1]) ?? 0);
  return sets.filter((s) => place(s)).sort((a, b) => place(a) - place(b));
};
/** The place in the middle of the page: its source and its level on the plane. */
export interface Place { source: string; level: string }
export interface Around {
  /** The place one is at, when it can be filled by who is here. */
  at(): Place | undefined;
  sets(): KindSet[];
  facts(source: string): DnaFacts | undefined;
  /** What can be made at a level now. */
  kinds(level: string): Kind[];
  take(source: string, key: string): Promise<string>;
  /** The page with all sets. */
  all(): void;
  /** Open the talk of this place, where there is one. */
  talk(level: string): (() => void) | undefined;
  ask(ask: Ask, box: HTMLElement, over: () => void): void;
  /** The first thing was made, at this address: one goes on from there. */
  made(address: string): void;
  /** Somebody who only talked wants to begin after all. */
  asks?(): void;
}

const upper = (s: string): string => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
/** The first field of a new thing is asked in its own sentence; only what can not be left out comes after it. */
export function firstOf(ask: Ask): Ask {
  const first = TITLES.map((t) => ask.params.find((p) => p.name === t)).find(Boolean) ?? ask.params.find((p) => p.required) ?? ask.params[0];
  if (!first) return ask;
  return { ...ask, makes: false, go: 'Make', params: [{ ...first, label: upper(first.hint || first.label), hint: '', required: true }, ...ask.params.filter((p) => p.required && p !== first)] };
}

export class EmptyPlace {
  readonly el = el('div', 'emptyplace');
  private drawn = '';
  /** Where somebody said that they only talk for now. */
  private past = new Set<string>();
  /** A set was just taken: its first kind is asked for as soon as it is here. */
  private taken?: { source: string; kind: string };
  private writing?: { level: string; box: HTMLElement };

  constructor(private around: Around) {
    this.el.hidden = true;
  }

  /** Ask for the first thing of a kind, in the middle. False when it can not be made here (yet). */
  write(at: Place, name: string): boolean {
    const kind = this.around.kinds(at.level).find((k) => k.key === name);
    if (!kind) return false;
    const box = el('div', 'edit asking first');
    box.dataset.tint = tintOf(kind.hue);
    this.writing = { level: at.level, box };
    this.taken = undefined;
    this.drawn = '';
    this.el.hidden = false;
    this.el.replaceChildren(box);
    this.around.ask(firstOf(kind.ask((address) => this.around.made(address))), box, () => ((this.writing = undefined), this.look()));
    return true;
  }

  look(): void {
    const at = this.around.at();
    // Another box was opened, or one went elsewhere: then this one is gone.
    if (this.writing && (at?.level !== this.writing.level || !this.writing.box.isConnected)) this.writing = undefined;
    if (this.writing) return;
    if (this.taken && at?.source === this.taken.source && this.write(at, this.taken.kind)) return;
    // What the place is made of is read only where nothing can be made: a full place is not asked about with every change.
    const facts = at && !this.around.kinds(at.level).length ? this.around.facts(at.source) : undefined;
    const bare = Boolean(facts && !facts.guessed && bareOf(facts));
    this.el.hidden = !bare;
    if (!bare) return void (this.el.replaceChildren(), (this.drawn = ''));
    const past = this.past.has(at!.source);
    const now = `${at!.level} ${past}`;
    if (now === this.drawn) return;
    this.drawn = now;
    this.el.replaceChildren(...(past ? [this.button('yes', 'What do you want to work with?', () => (this.around.asks?.(), this.turn(at!.source, false)))] : this.offer(at!)));
  }

  private turn(source: string, past: boolean): void {
    if (past) this.past.add(source);
    else this.past.delete(source);
    this.look();
  }
  private button(cls: string, text: string, press: () => void): HTMLButtonElement {
    const b = el('button', cls, text);
    b.type = 'button';
    b.onclick = press;
    return b;
  }
  private offer(at: Place): HTMLElement[] {
    const why = el('output');
    why.setAttribute('role', 'status');
    const cards = el('div', 'cards');
    for (const set of atHand(this.around.sets())) {
      const card = this.button('card', '', () => void this.take(at, set, card, why));
      card.dataset.bundle = set.key;
      card.dataset.tint = tintOf(set.hue);
      const head = el('b', '', set.name);
      head.prepend(icon(set.icon));
      const chips = el('span', 'kinds');
      const kinds = ofBundle(set.bundle!, 'SHAPE');
      // A card shows what a set is about, and how many more are in it: five words stand under each other.
      const shown = kinds.length > 3 ? kinds.slice(0, 2) : kinds;
      for (const k of shown) {
        const chip = el('i', '', textOf(k, 'LABEL') ?? textOf(k, 'NAME') ?? '');
        chip.prepend(icon(textOf(k, 'ICON')));
        const hue = part(k, 'COLOUR')?.[1];
        if (typeof hue === 'number') chip.dataset.tint = tintOf(hue);
        chips.append(chip);
      }
      if (kinds.length > shown.length) chips.append(el('i', '', `+${kinds.length - shown.length} more`));
      card.append(head, chips, el('small', '', textOf(set.bundle!, 'WHAT_FOR') ?? ''));
      cards.append(card);
    }
    const more = el('div', 'more');
    more.append(this.button('', 'All sets', () => this.around.all()), this.button('', 'Only talk for now', () => {
      this.turn(at.source, true);
      // Where nothing can be said yet, the cards go and nothing else happens: a set would stay in the place for good.
      this.around.talk(at.level)?.();
    }));
    return [el('b', '', 'Nothing here yet'), el('span', '', 'What do you want to work with?'), cards, more, why];
  }
  private async take(at: Place, set: KindSet, card: HTMLButtonElement, why: HTMLElement): Promise<void> {
    why.textContent = '';
    const [kind] = ofBundle(set.bundle!, 'SHAPE');
    // Before it is sent: the kinds can be here before the answer is.
    const mine = { source: at.source, kind: textOf(kind!, 'NAME') ?? '' };
    card.disabled = true;
    this.taken = mine;
    const no = await this.around.take(at.source, set.key);
    card.disabled = false;
    if (no && this.taken === mine) this.taken = undefined;
    why.textContent = no === 'Nothing was changed' ? '' : no;
    this.look();
  }
}
