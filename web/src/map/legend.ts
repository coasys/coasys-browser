/**
 * The colour key of the map. The map holds one of these and asks it.
 * Which flow is said, what a row points at, and what the colours mean, live here.
 */
import { words } from '../kinds/names';
import type { Drawing } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { BANDS, DONE, flowSaid, HELD, NONE, NOT, WAY, YES } from './map';
import { cssOf, sumUp } from '../kinds/stand';
import { el } from '../panels/panel';

/** The ring of what hangs below begins with what is done, and goes on with the words of a field, in their order. */
const ROUND = [DONE, WAY, YES, HELD, NOT, NONE];
export const round = (m: Drawing): number[] => [...ROUND, ...m.marks.keys()].filter((b, k) => k < ROUND.length || b >= ROUND.length);
/** From here on a mark is a word of a field, and not of a flow. */
const B0 = BANDS.length;

type Stray = { from: string; to: string; sign: boolean; ids: string[]; send(): void };

export class Legend {
  readonly el = el('div', 'map-legend');
  /** The flow whose own words are said, by its number. */
  private words_?: number;
  /** The same flow, as it is found again when the map is another one. */
  private saying?: { name: string; at: number };
  /** Which things a word is pointed at for. */
  private lit?: (i: number, m: Drawing) => boolean;
  private legendOf = '';
  /** What hangs below each, of the one flow whose words are said. */
  private summed?: { map: Drawing; flow: number; sums: Int32Array };

  constructor(private need: {
    soon(): void;
    /** A view lies over the map. */
    whole(): boolean;
    hide(): void;
    side(): HTMLElement;
    look(name: string, colours: string[], said: string): void;
    byHand(): number;
    places(): boolean;
    letBack(): void;
    strays(): Stray | undefined;
  }) {}

  /** The place changed: what was said of the last one is gone. */
  forget(): void {
    this.saying = this.words_ = this.lit = undefined;
  }
  /** Which flow is said on this drawing. */
  sync(m: Drawing): void {
    this.words_ = flowSaid(m.flows, this.saying);
  }
  /** The flow whose own words are said, by its number. */
  get flow(): number | undefined { return this.words_; }
  /** What a row points at, when a pointer is over it. */
  get pointed(): ((i: number, m: Drawing) => boolean) | undefined { return this.lit; }
  /** What hangs below each, of the one flow whose words are said. */
  sums(m: Drawing): Int32Array {
    if (this.words_ === undefined) return m.sums;
    if (this.summed?.map !== m || this.summed.flow !== this.words_) {
      const { sums } = sumUp(m.things.map((x) => (x.flow === this.words_ ? x.band : NONE)), m.by, m.order, m.marks.length);
      this.summed = { map: m, flow: this.words_, sums };
    }
    return this.summed!.sums;
  }
  /** In the words every flow shares, or in those of one: of all that hangs below where one is. */
  show(m: Drawing, on: boolean): void {
    // Of a place with nothing in it there is nothing to say yet.
    // Nor beside a view that is open: it is of the map.
    if (!on || !m.things.length || this.need.whole()) return this.need.hide();
    this.need.side().hidden = this.el.hidden = false;
    const B = m.marks.length;
    const flows = m.flows.map((_, f) => m.things.reduce((n, x) => n + (x.flow === f ? 1 : 0), 0));
    const some = m.flows.map((_, f) => f).filter((f) => flows[f]);
    const now = JSON.stringify([m.name, m.guess, Boolean(m.hung), m.things.length, this.words_, m.flows.map((f) => f.name), m.tops.map((i) => Array.from(m.sums.subarray(i * B, (i + 1) * B))), m.loose, m.missing, m.things.reduce((k, x) => k + (x.off ? 1 : 0), 0), this.need.byHand(), this.need.places()]);
    if (now === this.legendOf) return;
    this.legendOf = now;
    // Where all are in one flow there is nothing to share: its own words say more.
    if (some.length === 1 && this.words_ === undefined && flows[some[0]!] === m.things.length) { this.words_ = some[0]; this.saying = { name: m.flows[some[0]!]!.name, at: some[0]! }; this.need.soon(); }
    const row = (colour: string, word: string, n: number, fits: (i: number, m: Drawing) => boolean) => {
      const e = el('div', 'row');
      const dot = el('i');
      dot.style.background = colour;
      e.append(dot, el('span', '', word), el('b', '', n.toLocaleString('en-GB')));
      e.title = `${word}: ${n}`;
      e.onpointerenter = () => { this.lit = fits; this.need.soon(); };
      e.onpointerleave = () => { this.lit = undefined; this.need.soon(); };
      return e;
    };
    const press = (text: string, run: () => void) => { const b = el('button', '', text); b.type = 'button'; b.onclick = () => { this.lit = undefined; run(); this.need.soon(); }; return b; };
    // One that takes it from what is below it is not counted a second time.
    const own = (i: number, d: Drawing): boolean => !d.worked[i];
    const count = (fits: (x: Drawing['things'][number]) => boolean) => m.things.reduce((n, x, i) => n + (own(i, m) && fits(x) ? 1 : 0), 0);
    const f = this.words_;
    const rows: HTMLElement[] = [];
    const colour = (b: number) => (b === WAY ? 'linear-gradient(90deg, var(--map-way), var(--map-way-far))' : `var(--map-${['not', 'way', 'yes', 'held', 'done', 'none'][b]})`);
    if (f === undefined) {
      const plain = m.things.every((x) => x.mark === NONE || x.mark < 0);
      const field = m.things.some((x) => x.mark >= B0);
      rows.push(el('h4', '', plain ? 'What is here' : 'How it stands'));
      // Where nothing goes through a flow the colour is that of the kind.
      if (plain) for (const kind of new Set(m.things.map((x) => x.kind).filter(Boolean))) { const of = m.things.filter((x) => x.kind === kind); const e = row('var(--h)', kind, of.length, (i, d) => d.things[i]!.kind === kind); e.dataset.tint = tintOf(of[0]!.tint); rows.push(e); }
      else for (const b of field && !some.length ? round(m).filter((b) => b !== NONE).concat(NONE) : m.marks.keys()) {
        const n = count((x) => x.mark === b);
        const sign = m.marks[b]!.sign;
        if (n) rows.push(row(b < B0 ? colour(b) : cssOf(m.marks[b], b), b === NONE && field && !some.length ? 'other things' : m.marks[b]!.word, n, (i, d) => own(i, d) && d.things[i]!.mark === b)), sign && (rows.at(-1)!.querySelector('i')!.dataset.sign = sign);
      }
      if (some.length) { const own = el('div', 'own'); own.append(el('span', '', 'In its own words'), ...some.map((k) => press(words(m.flows[k]!.name), () => { this.saying = { name: m.flows[k]!.name, at: k }; }))); rows.push(own); }
    } else {
      const { name, way } = m.flows[f]!;
      rows.push(el('h4', '', words(name)));
      for (const s of way.states) {
        const v = way.value.get(s)!;
        const band = v === 1 ? DONE : v === 0 ? NOT : way.left.has(s) ? WAY : HELD;
        rows.push(row(band === WAY ? `color-mix(in oklab, var(--map-way-far) ${Math.round(Math.round(v * 4) * 25)}%, var(--map-way))` : colour(band), s, count((x) => x.flow === f && x.state === s && x.band !== YES), (i, d) => own(i, d) && d.things[i]!.flow === f && d.things[i]!.state === s && d.things[i]!.band !== YES));
      }
      const yes = count((x) => x.flow === f && x.band === YES);
      if (yes) rows.push(row(colour(YES), BANDS[YES], yes, (i, d) => d.things[i]!.flow === f && d.things[i]!.band === YES));
      const rest = count((x) => x.flow !== f);
      if (rest) rows.push(row(colour(NONE), 'another flow, or none', rest, (i, d) => d.things[i]!.flow !== f));
      if (some.length > 1 || rest) { const own = el('div', 'own'); own.append(press(some.length > 1 ? `All ${some.length} flows` : 'The words all flows share', () => { this.saying = undefined; this.legendOf = ' '; })); rows.push(own); }
    }
    const above = m.things.filter((x, i) => m.worked[i] && (f === undefined || x.flow === f)).length;
    if (above) rows.push(el('p', '', `${above} more take${above === 1 ? 's' : ''} it from what is below`));
    if (m.guess) rows.push(el('p', '', m.hung ? `What nobody put below another stands by: ${m.guess}.` : `Nothing here says what belongs to what. It stands by: ${m.guess}.`));
    if (m.loose) rows.push(el('p', '', `${m.loose} hang on nothing here`));
    for (const why of m.missing) rows.push(el('p', 'left-out', why));
    const stray = this.need.strays();
    if (stray) { const box = el('div', 'own'); const b = press(stray.ids.length === 1 ? `Make it ${stray.sign ? 'a ' : ''}${stray.to}` : `Make all ${stray.ids.length} ${stray.sign ? `a ${stray.to}` : stray.to}`, () => stray.send()); b.dataset.say = 'strays'; box.append(el('span', '', stray.ids.length === 1 ? `1 is ${stray.from}, and nothing is below it.` : `${stray.ids.length} are ${stray.from}, and nothing is below them.`), b); rows.push(box); }
    const n = this.need.byHand();
    if (n && this.need.places()) {
      const b = press('Tidy up', () => { this.need.letBack(); });
      b.append(el('small', '', ` ${n} put by hand`));
      b.className = 'tidy';
      b.title = `${n} ${n === 1 ? 'thing was' : 'things were'} put somewhere by hand. Press to let ${n === 1 ? 'it' : 'them all'} go back to where the map has ${n === 1 ? 'it' : 'them'}`;
      const place = el('div', 'own place'); // SEAM(map-m2)
      place.append(b);
      rows.push(place);
    }
    // The one that was pressed by a key is made anew: the keys stay on it, or on the one that leads back.
    const had = this.el.contains(document.activeElement) ? document.activeElement!.textContent : undefined;
    this.el.replaceChildren(...rows);
    if (had !== undefined) { const all = [...this.el.querySelectorAll('button')]; (all.find((b) => b.textContent === had) ?? all.at(-1))?.focus({ preventScroll: true }); }
    this.need.look(rows[0]!.textContent!, [...this.el.querySelectorAll<HTMLElement>('.row > i')].map((i) => i.style.background), m.missing.join(' '));
  }

}
