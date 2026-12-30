/**
 * In the place of a part a view from a space gets only when the person says yes: a quiet line of the browser's, with the three answers. The
 * part is not made before the yes, so nothing of it is loaded, drawn or asked for. One answer counts for all of the same part in that view.
 *
 * The line stands inside of the view, which somebody else wrote. So it has a root of its own, that takes no style and no colour of what is
 * around it, and a press on “Allow” counts there only when the page is sure that the line was seen as it is drawn: nothing over it, not faded,
 * not shrunk, not just moved under the pointer. Else the same question comes up over everything (`askPart` in `trust.ts`).
 */
import { type Accessor, createSignal, type JSX, Match, onCleanup, onMount, type Setter, Switch, untrack } from 'solid-js';

import { APP } from '../app/brand';
import { ALWAYS, type Choice, type Wish } from './trust';

/** What an answer is kept by, and the question over everything. For one view in one place. */
export interface Asker {
  mayShow(name: string): Promise<boolean>;
  show(wish: Wish): Promise<void>;
  /** Whether it was no, or that it is now. */
  refused(name: string, now?: boolean): Promise<boolean>;
  ask(wish: Wish): Promise<Choice>;
  onRevoke(f: () => void): () => void;
}
type State = 'look' | 'ask' | 'no' | 'once' | 'always';

/** The answer about one part, for all who wait for it. */
class Answer {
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

const CSS = `
:host { all: initial !important; display: block !important; box-sizing: border-box !important; direction: ltr !important; unicode-bidi: isolate !important; min-width: min(220px, 100%) !important; max-width: 560px !important; contain: layout paint !important; isolation: isolate !important; padding: 11px 14px 12px !important; border: 1px solid var(--asks-line) !important; border-radius: 14px !important; background: var(--asks-surface) !important; color: var(--asks-text) !important; font: 13px/1.45 var(--asks-font) !important; }
:host([data-asks='small']) { padding: 6px 8px 6px 14px !important; }
p { margin: 0; overflow-wrap: anywhere; }
.who { margin-bottom: 3px; font-size: 11px; font-weight: 700; letter-spacing: 0.08em; text-transform: uppercase; color: var(--asks-dim); }
.end { display: flex; flex-wrap: wrap; gap: 6px; margin: 9px 0 0; }
.says { margin-top: 8px; font-size: 11.5px; color: var(--asks-dim); }
.small { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 4px 12px; color: var(--asks-dim); }
.small p { flex: 1 1 150px; }
button { box-sizing: border-box; min-height: 30px; padding: 0 13px; border-radius: 15px; border: 1px solid var(--asks-line); background: var(--asks-surface); color: var(--asks-text); font: 600 12.5px/1.2 var(--asks-font); cursor: pointer; }
button:hover { border-color: var(--asks-strong); background: var(--asks-raised); }
button:focus-visible { outline: 2px solid var(--asks-focus); outline-offset: 2px; }
@media (pointer: coarse) { button { min-height: 40px; border-radius: 20px; padding: 0 16px; } }
`;
let sheet: CSSStyleSheet | undefined;
/** What would tell the view around it of a press, or make that one of its own. A label of the view finds no button in a root that is not its own. */
const KEPT = ['click', 'dblclick', 'auxclick', 'pointerdown', 'pointerup', 'mousedown', 'mouseup', 'touchstart', 'touchend', 'keyup'];
function rooted(kind: 'question' | 'small'): { host: HTMLElement; root: ShadowRoot } {
  const host = document.createElement('div');
  host.dataset.asks = kind;
  const root = host.attachShadow({ mode: 'open' });
  if (!sheet) (sheet = new CSSStyleSheet()).replaceSync(CSS);
  root.adoptedStyleSheets = [sheet];
  for (const name of KEPT) host.addEventListener(name, (e) => { e.stopPropagation(); if (name === 'click') e.preventDefault(); });
  // Esc goes on: it leads out of the view.
  host.addEventListener('keydown', (e) => { if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation(); });
  return { host, root };
}
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = ''): HTMLElementTagNameMap[K] => Object.assign(document.createElement(tag), { className: cls, textContent: text });
/** Only a hand presses it: not the view, and not a script. */
function button(text: string, name: string, press: () => void): HTMLButtonElement {
  const b = make('button', '', text);
  b.type = 'button';
  b.name = name;
  b.addEventListener('click', (e) => { if (e.isTrusted) press(); });
  return b;
}

/** So long the line has to have stood there in plain sight. */
const STOOD = 500;
/** Whether something was seen as it is drawn. A browser that can not say so (all but Chromium by now) is one in which it was not. */
class Seen {
  private since = 0;
  private at = '';
  private look?: IntersectionObserver;
  private timer?: ReturnType<typeof setInterval>;
  constructor(private el: HTMLElement) {
    if (typeof IntersectionObserverEntry === 'undefined' || !('isVisible' in IntersectionObserverEntry.prototype)) return;
    const how = { threshold: [0, 0.5, 0.98, 1], trackVisibility: true, delay: 100 };
    this.look = new IntersectionObserver((all) => this.hear(all), how as IntersectionObserverInit);
    this.look.observe(el);
  }
  private hear(all: IntersectionObserverEntry[]): void {
    const last = all.at(-1);
    if (!last) return;
    const plain = (last as IntersectionObserverEntry & { isVisible: boolean }).isVisible && last.intersectionRatio >= 0.98;
    if (plain === Boolean(this.since)) return;
    this.since = plain ? performance.now() : 0;
    clearInterval(this.timer);
    if (plain) (this.at = this.place()), (this.timer = setInterval(() => this.still(), 200));
  }
  private place(): string {
    const r = this.el.getBoundingClientRect();
    return [r.x, r.y, r.width, r.height].map((n) => Math.round(n / 3)).join(' ');
  }
  private still(): void {
    const now = this.place();
    if (now !== this.at) (this.at = now), (this.since = performance.now());
  }
  /** Now, and for a moment already. */
  get plain(): boolean {
    if (!this.look) return false;
    this.hear(this.look.takeRecords());
    if (!this.since) return false;
    this.still();
    const zoom = (this.el as HTMLElement & { currentCSSZoom?: number }).currentCSSZoom ?? 1;
    return performance.now() - this.since >= STOOD && zoom >= 0.99 && this.el.getBoundingClientRect().width >= 200;
  }
  end(): void {
    this.look?.disconnect();
    clearInterval(this.timer);
  }
}

let voice: HTMLElement | undefined;
/** For who does not see that a line came up. */
function tell(words: string): void {
  if (!voice) {
    voice = make('div');
    voice.setAttribute('role', 'status');
    voice.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
    document.body.append(voice);
  }
  // Said into a place that was there before, or it is not read out.
  setTimeout(() => (voice!.textContent = words), 60);
}

/** The one that had the focus in a line that went: the next one takes it. */
let had = false;
const takesFocus = (host: HTMLElement, b: HTMLElement): void => {
  onMount(() => { if (had) (had = false), b.focus({ preventScroll: true }); });
  onCleanup(() => { had = document.activeElement === host; setTimeout(() => (had = false)); });
};

function Question(props: { wish: Wish; answer: Answer; pressed: () => void }): JSX.Element {
  const { host, root } = rooted('question');
  const { wish, answer } = props;
  const seen = new Seen(host);
  onCleanup(() => seen.end());
  const say = (choice: Choice) => { if (choice !== 'no') props.pressed(); answer.answer(wish, choice); };
  const yes = (choice: Choice) => () => (seen.plain ? say(choice) : void answer.ask(wish).then(say));
  const sentence = make('p', 'sentence', wish.sentence);
  sentence.id = 'sentence';
  host.setAttribute('role', 'group');
  host.setAttribute('aria-label', `${APP} asks`);
  const row = make('div', 'end');
  const first = button('Allow once', 'do', yes('do'));
  row.append(first, button('Always for this view', 'always', yes('always')), button('No', 'no', () => say('no')));
  for (const b of row.children) b.setAttribute('aria-describedby', 'sentence');
  root.append(make('p', 'who', `${APP} asks · not the view`), sentence, row, make('p', 'says', ALWAYS));
  takesFocus(host, first);
  onMount(() => tell(`${APP} asks: ${wish.sentence}`));
  return host;
}
/** One line of the browser's in a view, with one thing to press. */
export function Small(props: { words: string; press: string; name: string; onPress: () => void }): JSX.Element {
  const { host, root } = rooted('small');
  const row = make('div', 'small');
  const b = button(props.press, props.name, () => props.onPress());
  const words = make('p', '', props.words);
  words.id = 'words';
  b.setAttribute('aria-describedby', 'words');
  row.append(words, b);
  root.append(row);
  takesFocus(host, b);
  return host;
}

/** The part, once the person said yes to `wish`, and until then the question. `pressed`: the yes is a press of the person, too. */
export function Asked(props: { wish: Wish; answers: Answers; pressed: () => void; children: JSX.Element }): JSX.Element {
  // Who asks for another name is another one of these (`renderer.tsx`).
  const { wish } = props;
  const answer = props.answers.of(wish.name);
  const me = Symbol(wish.name);
  onCleanup(untrack(() => answer.join(me)));
  const is = (...states: State[]) => states.includes(answer.state());
  return (
    <Switch>
      <Match when={is('once', 'always')}>{props.children}</Match>
      <Match when={is('ask') && answer.first() === me}><Question wish={wish} answer={answer} pressed={props.pressed} /></Match>
      <Match when={is('ask') && answer.first() !== undefined}><Small words={`This view wants to ${wish.short}.`} press="Show the question" name="show" onPress={() => answer.lead(me)} /></Match>
      <Match when={is('no')}><Small words={`You said no: this view may not ${wish.short}.`} press="Ask again" name="again" onPress={() => answer.lead(me)} /></Match>
    </Switch>
  );
}
