/**
 * The window on a conversation with the agent of the node, beside a place. What it shows stands at the node and is read from
 * there each time: a reply goes on when this is closed. When an answer holds proposals the page checks them, sends what is
 * wrong back a few times, draws a view beside the level, and shows each thing that would come: the person takes all of it, or some.
 * What one writes to it stands in the line at the bottom of the place (`ask.ts`).
 */
import { open } from '../engine/engine';
import { keptIn, VIEWS } from '../dna/dna';
import { mayKinds } from '../dna/dna-page';
import { el } from '../panels/panel';
import type { Preview } from '../workspace/preview';
import { icon } from '../appearance/icon';
import { tintOf } from '../appearance/look';
import { titleOf } from '../kinds/names';
import { textOf, type Tree } from '../engine/tree';
import type { Views } from '../kinds/views';
import type { Agents, Talk, Turn } from './port';
import { gone, type Hangs, keyOf, only, type Piece, type Plan } from './pieces';
import { before, type Done, kindsAt, plan, setsFor, use } from './use';
import { bits, correction, type Here, message, proposals, said } from './words';

/** So often an answer that does not work is sent back by itself. After that the person decides. */
export const ROUNDS = 3;
const USED = 'agent-used';
/** What its tab is called. */
export const NAME = 'agent'.replace(/^a/, 'A');
export interface Spot { source: string; /** What the node calls this space. */ space: string; place: string; at: string }

export class AgentPanel {
  readonly el = el('div', 'agent');
  private list = el('div', 'turns');
  private note = el('p', 'for');
  private spot?: Spot;
  private on = false;
  private model = '';
  private talk?: Talk;
  private turns: Turn[] = [];
  private busy = false;
  private wrong = '';
  /** What can be done about it, as a button. */
  private way?: { text: string; go: () => void };
  private again = 0;
  /** Replies to what this page sent: only these are sent back by themselves. */
  private rounds = 0;
  private waiting = false;
  private plans = new Map<string, Plan>();
  private done = new Map<string, Done>();
  /** What of a proposal somebody does not want, by its answer. */
  private off = new Map<string, Set<string>>();
  private drawn = '';
  private stopHearing?: () => void;
  private loading = 0;

  constructor(private agents: (source: string) => Agents | undefined, private views: Views, private preview: Preview, private ways: { /** To where the node is given a model. */ setup(at: string): void; /** To connect once more. */ connect(): void; /** To the things of one kind. */ show(source: string, kind: string): void; /** To one thing. */ thing(source: string, address: string): void; hangs: Hangs; /** What the person looks at, what is chosen, and what is in the place. */ sees(source: string): Pick<Here, 'as' | 'chosen' | 'things' | 'many'>; /** The form for a new kind, begun with this one. */ form?(source: string, shape: Tree): void }) {
    this.list.setAttribute('role', 'log');
    this.el.append(this.note, this.list);
    this.el.hidden = true;
  }
  /** What the line at the bottom has to know (`ask.ts`). Until the node has answered nobody is told that it can not be. */
  get state(): { ready: boolean; busy: boolean; why: string; way?: { text: string; go: () => void } } {
    return { ready: Boolean(this.model) || !this.wrong, busy: this.busy, why: this.model ? '' : this.wrong, way: this.model ? undefined : this.way };
  }
  /** Something of that is another now. */
  told: () => void = () => {};
  /** What could not be sent goes back to where it was written. */
  back: (text: string) => void = () => {};
  /** Whether there could be one at a place: a space of a node one is connected to. */
  offers = (spot: Spot | undefined): boolean => Boolean(spot && this.agents(spot.source));

  /** One is at a place now. `on`: one writes to it here, so what it says is followed; `seen`: that is what is shown. */
  look(spot: Spot | undefined, on: boolean, seen: boolean): void {
    const other = spot?.source !== this.spot?.source;
    this.spot = spot;
    this.on = on && this.offers(spot);
    this.el.hidden = !seen;
    if (!this.on) return void clearTimeout(this.again);
    if (other || !this.stopHearing) {
      this.stopHearing?.();
      const port = this.port;
      this.stopHearing = port.watch((id) => { if (!id || id === this.talk?.id) void this.read(); });
      Object.assign(this, { talk: undefined, turns: [], wrong: '', waiting: false, rounds: 0, drawn: '' });
      this.show();
      void this.begin();
    }
  }
  private get port(): Agents {
    return this.agents(this.spot!.source)!;
  }
  private async begin(): Promise<void> {
    const spot = this.spot!;
    clearTimeout(this.again);
    try {
      if (!(await this.ask())) return void (this.again = window.setTimeout(() => this.on && this.spot?.source === spot.source && void this.begin(), 3000));
      if (this.spot?.source !== spot.source) return;
      [this.talk] = await this.port.list(spot.space);
    } catch (e) {
      this.wrong = e instanceof Error ? e.message : String(e);
    }
    this.show();
    if (this.talk) await this.read();
  }
  /** Which model answers now: somebody may have chosen another, or set one up meanwhile. */
  private async ask(): Promise<boolean> {
    const { source } = this.spot!;
    const ready = await this.port.ready();
    if (this.spot?.source !== source) return false;
    this.model = ready.open ? ready.model : '';
    this.wrong = ready.open ? '' : ready.why;
    const { at, rights } = ready.open ? { at: undefined, rights: undefined } : ready;
    this.way = at ? { text: 'Set up the AI', go: () => this.ways.setup(at) } : rights ? { text: 'Connect again', go: () => this.ways.connect() } : undefined;
    this.show();
    return ready.open;
  }
  /** What the node has of it now. Only the last question counts. */
  private async read(): Promise<void> {
    const [talk, turn] = [this.talk, ++this.loading];
    if (!talk || !this.spot) return;
    let turns: Turn[];
    try {
      turns = await this.port.turns(talk.id);
    } catch (e) {
      this.wrong = e instanceof Error ? e.message : String(e);
      return this.show();
    }
    if (turn !== this.loading || talk !== this.talk) return;
    this.turns = turns;
    this.busy = turns.some((t) => t.who === 'agent' && t.state === 'running');
    const last = turns.filter((t) => t.who === 'agent').at(-1);
    if (this.waiting && last && !this.busy) {
      this.waiting = false;
      this.came(last);
    }
    this.show();
  }
  /** An answer to something this page sent is there. */
  private came(t: Turn): void {
    if (t.state !== 'done') return;
    const { list } = proposals(t.text);
    if (!list.length) return;
    const it = this.planOf(t);
    const errors = [...it.errors, ...(it.errors.length ? [] : this.draw(t, it))];
    if (errors.length && this.rounds < ROUNDS) {
      this.rounds++;
      void this.send(correction(errors));
    } else if (errors.length) this.plans.set(t.id, { ...it, errors });
  }
  private planOf(t: Turn): Plan {
    let p = this.plans.get(t.id);
    if (!p) this.plans.set(t.id, (p = plan(this.spot!.source, proposals(t.text).list)));
    return p;
  }
  /** Beside the level, over what is there. Answers what went wrong. */
  private draw(t: Turn, it: Plan): string[] {
    const v = it.views[0];
    if (!v) return [];
    const shape = it.shapes.find((s) => textOf(s, 'NAME') === v.it.fits[0]) as Tree | undefined;
    const { errors } = this.preview.show(this.spot!.source, v.text, shape, this.buttons(t, it));
    if (errors.length) this.preview.close();
    return errors.map((e) => `view “${v.it.name}”: ${e}`);
  }
  private button(text: string, run: () => void, yes = false): HTMLButtonElement {
    const b = el('button', yes ? 'yes' : '', text);
    b.type = 'button';
    b.onclick = run;
    return b;
  }
  private buttons(t: Turn, it: Plan): HTMLButtonElement[] {
    const { source } = this.spot!;
    const rules = it.sets.length + it.shapes.length + it.flows.length + it.views.length;
    const left = it.pieces.length - gone(it, this.off.get(t.id) ?? new Set()).size;
    const words = it.pieces.length < 2 ? 'Put it in' : left === it.pieces.length ? 'Put all of it in' : `Put ${left} of ${it.pieces.length} in`;
    const put = this.button(words, () => void this.take(t, it), true);
    put.disabled = !left;
    put.dataset.do = 'put';
    const all = mayKinds(source) || !rules ? [put] : [];
    // A kind by itself can be changed before it comes.
    if (all.length && it.shapes.length === 1 && it.pieces.length === 1 && it.pieces[0]!.brings && this.ways.form) all.push(this.button('Change it first', () => this.ways.form!(source, it.shapes[0]!)));
    // For me alone a view needs no word of anybody, when the kind is there.
    return it.views.length === 1 && it.pieces.length === 1 ? [...all, this.button('Only for me', () => { const was = this.views.mine(); this.end(t, { failed: false, text: this.views.keep(source, it.views[0].text, this.model) || 'It is there for you, on this device', undo: async () => (this.views.putBack(was), this.changed(), 'Taken back') }); this.preview.close(); this.changed(); })] : all;
  }
  /** What is kept on this device changed: the levels are looked at again. */
  changed = (): void => {};
  private async take(t: Turn, it: Plan): Promise<void> {
    const { source } = this.spot!;
    this.end(t, { failed: false, text: 'Working on it…' });
    const how = await use(source, only(it, this.off.get(t.id) ?? new Set()), this.model, this.ways.hangs).catch((e: unknown): Done => ({ failed: true, text: e instanceof Error ? e.message : String(e) }));
    if (!how.failed) this.preview.close();
    this.end(t, how);
  }
  private end(t: Turn, how: Done): void {
    if (how.text === 'Nothing was changed') this.done.delete(t.id);
    else this.done.set(t.id, how);
    if (!how.failed && how.text === 'Done') localStorage.setItem(USED, JSON.stringify([...(JSON.parse(localStorage.getItem(USED) ?? '[]') as string[]).slice(-200), t.id]));
    this.drawn = '';
    this.show();
  }
  private here(): Here {
    const { source, place, at } = this.spot!;
    return { place, at, ...this.ways.sees(source), sets: setsFor(source).map((x) => ({ key: x.key, name: x.name, whatFor: (textOf(x.bundle!, 'WHAT_FOR') ?? '').replace(/[.]$/, ''), kinds: x.bundle![3].filter((c) => c[0] === 'SHAPE').map((k) => textOf(k, 'LABEL') ?? textOf(k, 'NAME') ?? '') })), kinds: kindsAt(source), views: keptIn(open(source, VIEWS)).filter((k) => !k.now.gone && k.now.body).slice(0, 6).map(({ now }) => ({ name: now.name, fits: this.views.list(source).find((b) => b.version?.id === now.id)?.fits ?? [], body: now.body! })) };
  }

  /** What the person wrote. */
  async say(text: string): Promise<void> {
    this.rounds = 0;
    this.preview.close();
    // From the press on: another one meanwhile would send it twice.
    this.busy = true;
    this.show();
    try {
      if (!(await this.ask())) return void ((this.busy = false), this.back(text), this.show(), this.begin());
      this.talk ??= await this.port.start(this.spot!.space, text);
      await this.send(message(text, this.here(), this.turns));
    } catch (e) {
      this.busy = false;
      this.wrong = e instanceof Error ? e.message : String(e);
      this.back(text);
      this.show();
    }
  }
  private async send(text: string): Promise<void> {
    this.wrong = '';
    this.busy = this.waiting = true;
    this.show();
    try {
      await this.port.send(this.talk!.id, text);
    } catch (e) {
      this.busy = this.waiting = false;
      this.wrong = e instanceof Error ? e.message : String(e);
      this.show();
      throw e;
    }
    await this.read();
  }
  /** Also what would be sent back by itself. */
  async stop(): Promise<void> {
    this.waiting = false;
    this.rounds = ROUNDS;
    if (this.talk) await this.port.stop(this.talk.id).catch((e: Error) => { this.wrong = e.message; });
    await this.read();
  }
  private async forget(): Promise<void> {
    if (this.talk) await this.port.remove(this.talk.id).catch(() => {});
    Object.assign(this, { talk: undefined, turns: [], busy: false, waiting: false, rounds: 0 });
    this.preview.close();
    this.show();
  }

  /** For the check. */
  get says(): { busy: boolean; rounds: number; model: string; wrong: string; turns: Turn[] } {
    return { busy: this.busy, rounds: this.rounds, model: this.model, wrong: this.wrong, turns: this.turns };
  }

  private show(): void {
    this.told();
    const now = JSON.stringify([this.turns, this.busy, this.model, this.wrong, [...this.off].map(([k, v]) => [k, [...v]]), [...this.done].map(([k, v]) => [k, v.text])]);
    if (now === this.drawn) return;
    this.drawn = now;
this.note.textContent = !this.model ? '' : this.turns.length ? `${this.model}, on your node. Others here do not see this.` : `${this.model}, on your node. It can read this place and change nothing: what it proposes goes in when you say so. Your node keeps this conversation; others here do not see it.`;
    const used = JSON.parse(localStorage.getItem(USED) ?? '[]') as string[];
    const low = this.list.scrollTop + this.list.clientHeight >= this.list.scrollHeight - 40;
    const out: HTMLElement[] = [];
    let tools: Turn[] = [];
    // The node writes the row of an answer before the steps it took: they are shown before it.
    let answer: Turn | undefined;
    /** So many answers in a row were sent back: they are one line, and not what the person reads. */
    let back = 0;
    const steps = (next?: boolean) => {
      if (tools.length) {
        const d = el('details', 'steps');
        d.append(el('summary', '', `Looked at this place, ${tools.length} ${tools.length === 1 ? 'step' : 'steps'}`), ...tools.map((t) => el('div', t.why ? 'step no' : 'step', `${t.text.replace(/_/g, ' ')}${t.why ? `: refused. ${t.why.slice(0, 120)}` : ''}`)));
        out.push(d);
      }
      tools = [];
      if (answer && next) back++;
      else if (answer) {
        if (back) out.push(el('p', 'check', `The browser found something wrong in ${back === 1 ? 'the first proposal' : `${back} proposals`} and sent ${back === 1 ? 'it' : 'them'} back`));
        back = 0;
        out.push(...this.answer(answer, used));
      }
      answer = undefined;
    };
    for (const t of this.turns) {
      if (t.who === 'tool') tools.push(t);
      else if (t.who === 'agent') steps(), (answer = t);
      else {
        const { text, check } = said(t.text);
        steps(check);
        if (!check) (back = 0), out.push(el('p', 'mine-said', text));
      }
    }
    steps();
    // That there is no model is said in the line at the bottom, with what one can do about it.
    if (this.wrong && this.model) out.push(el('p', 'bad', this.wrong));
    if (this.turns.length && !this.busy) out.push(this.button('Begin anew', () => void this.forget()));
    if (!this.turns.length && this.model) out.push(...this.first());
    if (!this.model && this.wrong) out.push(el('p', 'for', 'With a language model it says what is here, and proposes kinds, views, and tasks out of a text. Nothing of it goes in without your yes.'));
    this.list.replaceChildren(...out);
    if (low) this.list.scrollTop = this.list.scrollHeight;
  }
  /** Before anything was said: what one can ask it for, and what not. A press writes it into the line. */
  private first(): HTMLElement[] {
    const tries = el('div', 'tries');
    for (const text of ['What is here, and what is still to be done?', 'We want to plan the roof', 'A kind for plants, with a photo, a place and when to water', 'Show the tasks as cards, the late ones first', 'Make tasks out of this text: …']) {
      const b = this.button(text, () => this.back(text));
      tries.append(b);
    }
    return [tries, el('p', 'for', 'It can not write to the others, call, invite, change rights or take a kind away.')];
  }
  /** Its words, with the things it names as buttons that lead there. What it names and is not here is only words. */
  private words(text: string): HTMLElement {
    const p = el('p', 'said');
    const { source } = this.spot!;
    for (const b of bits(text)) {
      if (b.strong) { p.append(el('b', '', b.text)); continue; }
      const there = b.to === undefined ? undefined : open(source, b.to);
      if (there?.[0] === 'RECORD' && textOf(there, 'OF')) {
        const go = this.button(b.text, () => this.ways.thing(source, b.to!));
        go.className = 'thing';
        go.title = titleOf(there);
        p.append(go);
      } else p.append(b.text, ...(b.to && /^https?:/.test(b.to) ? [` (${b.to})`] : []));
    }
    return p;
  }
  /** One thing that would come, with a mark that it is wanted. */
  private piece(t: Turn, it: Plan, p: Piece): HTMLElement {
    const [key, out] = [keyOf(p), gone(it, this.off.get(t.id) ?? new Set())];
    const l = el('label', 'piece');
    l.dataset.piece = p.of;
    if (p.deep) l.style.setProperty('--deep', String(p.deep));
    const box = el('input');
    box.type = 'checkbox';
    box.checked = !out.has(key);
    // It is of a kind that was left out.
    box.disabled = !box.checked && !this.off.get(t.id)?.has(key);
    box.onchange = () => { const off = new Set(this.off.get(t.id)); if (box.checked) off.delete(key); else off.add(key); this.off.set(t.id, off); this.show(); };
    const words = el('span', 'what');
    const name = el('b', '', p.say);
    words.append(name, ...(p.why ? [el('small', '', p.why)] : []));
    if (p.kinds?.length) {
      const kinds = el('span', 'kinds');
      for (const k of p.kinds) { const i = el('i', '', k.label); i.prepend(icon(k.icon)); if (k.hue !== undefined) i.dataset.tint = tintOf(k.hue); kinds.append(i); }
      words.append(kinds);
    }
    const sign = el('span', 'sign');
    sign.append(icon(p.icon));
    if (p.hue !== undefined) sign.dataset.tint = tintOf(p.hue);
    l.append(...(it.pieces.length > 1 ? [box] : []), sign, words);
    return l;
  }
  private answer(t: Turn, used: string[]): HTMLElement[] {
    if (t.state === 'running') return [el('p', 'works', 'Thinking…')];
    if (t.state !== 'done') return [el('p', 'bad', t.state === 'stopped' ? 'Stopped' : `It did not work: ${t.why ?? 'nobody knows why'}`)];
    const { words, list } = proposals(t.text);
    const out: HTMLElement[] = words ? [this.words(words)] : [];
    const last = this.turns.filter((x) => x.who === 'agent').at(-1) === t;
    const how = this.done.get(t.id);
    if (!list.length) return out;
    const card = el('div', 'proposal');
    // Of an old answer it is only said that there was something: its text may not fit any more.
    if (!last && !how) return [...out, el('p', 'check', used.includes(t.id) ? 'You put this in' : 'An earlier proposal')];
    if (how) {
      card.append(el('p', how.failed ? 'bad' : '', how.text === 'Done' ? 'It is in.' : how.text));
      const kind = how.undo && !how.failed ? this.plans.get(t.id)?.views[0]?.it.fits[0] : undefined;
      if (how.notes?.length && !how.failed) card.append(el('p', 'for', `${how.notes.join('. ')}.`));
      if (how.made?.length && how.undo) { const list = el('div', 'made'); for (const m of how.made) { const b = this.button(m.name, () => this.ways.thing(this.spot!.source, m.id)); b.className = 'thing'; list.append(b); } card.append(list); }
      if (kind) card.append(this.button('Show it', () => this.ways.show(this.spot!.source, kind), true));
      if (how.undo) card.append(this.button('Undo all of it', () => { const f = how.undo!; this.end(t, { failed: false, text: 'Taking it back…' }); void f().then((text) => this.end(t, { failed: false, text })); }));
      // Nothing of it went in: it can be tried again.
      else if (how.failed) card.append(...this.buttons(t, this.planOf(t)));
      return [...out, card];
    }
    if (used.includes(t.id)) return [...out, el('p', 'check', 'You put this in')];
    const it = this.planOf(t);
    if (it.pieces.length) { const all = el('div', 'pieces'); all.append(...it.pieces.map((p) => this.piece(t, it, p))); card.append(all); }
    if (it.errors.length) {
      card.append(el('p', 'bad', `This does not work yet: ${it.errors.slice(0, 3).join('. ')}`));
      if (!this.waiting && !this.busy) card.append(this.button('Ask for a better one', () => { this.rounds = ROUNDS - 1; void this.send(correction(it.errors)).catch(() => {}); }));
    } else if (!it.pieces.length) card.append(el('p', '', 'All of this is here already.'));
    else {
      const row = el('div', 'row');
      if (it.views.length) row.append(this.button('Look at it', () => { const no = this.draw(t, it); if (no.length) this.plans.set(t.id, { ...it, errors: no }), (this.drawn = ''), this.show(); }));
      row.append(...this.buttons(t, it));
      card.append(row);
      if (it.views[0] && before(this.spot!.source, it.views[0].it)) card.append(el('p', 'for', 'The view that is there now stays as an earlier version.'));
    }
    return [...out, card];
  }
}
