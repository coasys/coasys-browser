/**
 * What a view from a space draws over the page, after a yes: a sheet of the browser's, with a head that says which view it is from and has a
 * button to close it. The view fills the inside, and what it puts there is cut off at the edges: it can not reach the head.
 *
 * It is no dialog of the top layer, and that is on purpose: the questions of the browser, its sign-in and its pages are, so they are over it
 * whenever they come. It lies below the bar and above the line at the bottom, which stay as they are. It comes when the person pressed
 * something in that view, and not by itself. Esc closes the last one, whatever the view does with that.
 */
import { createSignal, createUniqueId, type JSX, onCleanup, onMount, Show } from 'solid-js';
import { Portal } from 'solid-js/web';

import { clip, plainly } from '../kinds/names';
import { Small } from './asked';
import { viewName } from './trust';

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
/** What a sheet has to know of the view it is from. */
export interface From { view: string; presses: Presses; /** What it is drawn in. */ box?: HTMLElement }

const open: (() => void)[] = [];
// Before anything else of the page hears it: a sheet of a view can always be closed.
if (typeof addEventListener !== 'undefined') addEventListener('keydown', (e) => {
  // A question of the browser lies over it, and has the key.
  if (e.key !== 'Escape' || !open.length || document.querySelector('dialog:modal')) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  open.at(-1)!();
}, true);

/** Tells when nobody looks at a view any more: the browser put it aside, or it is out of the window. */
function left(box: HTMLElement | undefined, gone: () => void): () => void {
  if (!box) return () => {};
  const aside = () => { if (box.closest('[inert]')) gone(); };
  const marks = new MutationObserver(aside);
  marks.observe(document.body, { subtree: true, attributeFilter: ['inert'] });
  const seen = new IntersectionObserver((all) => { if (!all.at(-1)!.isIntersecting) gone(); });
  seen.observe(box);
  return () => (marks.disconnect(), seen.disconnect());
}

let room: HTMLElement | undefined;
const roomFor = (): HTMLElement => {
  if (!room?.isConnected) (room = document.createElement('div')).className = 'theirs-room', document.body.append(room);
  return room;
};

export type Form = 'window' | 'side' | 'large' | 'beside';
export interface OverProps { from: From; form: Form; size?: string; /** What it is, for who does not see it. */ label?: string; /** Beside this. */ at?: () => Element | undefined; onClose: () => void; children: JSX.Element }
export function Over(props: OverProps): JSX.Element {
  const id = createUniqueId();
  let el!: HTMLElement;
  let body!: HTMLDivElement;
  const close = () => props.onClose();
  const before = document.activeElement as HTMLElement | null;
  onMount(() => {
    open.push(close);
    const stop = props.from.presses.on(body);
    const stay = left(props.from.box, close);
    const put = () => {
      const at = props.at?.()?.getBoundingClientRect();
      if (!at) return;
      const [r, w, h] = [roomFor().getBoundingClientRect(), el.offsetWidth, el.offsetHeight];
      el.style.left = `${Math.max(0, Math.min(r.width - w, at.x - r.x))}px`;
      const below = at.bottom + 8 - r.y;
      el.style.top = `${Math.max(0, Math.min(r.height - h, below + h <= r.height || at.y - r.y - h - 8 < 0 ? below : at.y - r.y - h - 8))}px`;
    };
    put();
    const grows = new ResizeObserver(put);
    grows.observe(el);
    addEventListener('resize', put);
    el.focus({ preventScroll: true });
    onCleanup(() => {
      stop();
      stay();
      grows.disconnect();
      removeEventListener('resize', put);
      open.splice(open.indexOf(close), 1);
    });
  });
  // It goes with the focus in it: back to where that was.
  onCleanup(() => { if (el.contains(document.activeElement) && before?.isConnected) before.focus({ preventScroll: true }); });
  return (
    <Portal mount={roomFor()}>
      <section ref={el} class="theirs" data-form={props.form} data-size={props.size} data-preview={/^preview \d/.test(props.from.view) || undefined} role="dialog" tabindex="-1" aria-label={props.label ? `${clip(plainly(props.label), 80)}, from a view` : undefined} aria-labelledby={props.label ? undefined : id}>
        <header>
          <span id={id}>From the view <q>{clip(plainly(viewName(props.from.view)), 60)}</q></span>
          <button type="button" name="close" onClick={close}>Close</button>
        </header>
        <div ref={body} class="theirs-body">{props.children}</div>
      </section>
    </Portal>
  );
}
/** One that is there as soon as the view has it: it comes by a press in the view, and else waits for one behind a line. */
export function Opens(props: OverProps & { what: string }): JSX.Element {
  const [is, setIs] = createSignal(props.from.presses.take());
  return (
    <Show when={is()} fallback={<Small words={`This view wants to ${props.what}.`} press="Open" name="open" onPress={() => setIs(true)} />}>
      <Over {...props} onClose={() => (setIs(false), props.onClose())} />
    </Show>
  );
}
