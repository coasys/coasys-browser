/**
 * What stands beside the thing one has chosen on the map: how it stands, to be said with one press, and room for what else is done with a
 * thing most often. Four things at most: all the others are in the panel at the side. A part that has nothing to say is not there.
 */
import type { Sayings, Staged } from '../workspace/levels';
import { el } from '../panels/panel';

/** So many parts, with how it stands. */
export const MOST = 4;
/** So many steps of a flow at once. The others are in the panel. */
const STEPS = 3;
/** What else is in it: made anew for each thing, or nothing for one it is not for. */
export interface Part { key: string; make(id: string): HTMLElement | undefined }
export interface Box { x: number; y: number; w: number; h: number }

export class Strip {
  readonly el = el('div', 'map-strip');
  private shown = '';
  private more: Part[] = [];
  private refused = '';
  private id?: string;
  /** The step that waits for its words, and what is written so far. */
  private asks?: { key: string; text: string };
  /** `say`: what one press can say of a thing. `sent`: something was, or could not be. */
  constructor(private say: (id: string) => Sayings | undefined, private sent: () => void) {
    this.el.hidden = true;
    this.el.setAttribute('role', 'toolbar');
    // A press here is none on the map under it.
    for (const e of ['pointerdown', 'click', 'dblclick', 'wheel'] as const) this.el.addEventListener(e, (x) => x.stopPropagation(), { passive: true });
  }
  /** One more part, after how it stands: in the order they were put here. */
  add(part: Part): void {
    this.more = [...this.more.filter((p) => p.key !== part.key), part];
    this.shown = '';
  }
  look(id: string | undefined, name = ''): boolean {
    if (id !== this.id) (this.id = id), (this.refused = ''), (this.asks = undefined);
    const said = id === undefined ? undefined : this.say(id);
    const parts = id === undefined ? [] : this.more.flatMap((p) => { const e = p.make(id); return e ? [e] : []; }).slice(0, MOST - (said?.list.length || said?.stage ? 1 : 0));
    const { stage } = said ?? {};
    const on = Boolean(said?.list.length || stage || parts.length);
    this.el.hidden = !on;
    if (!on || !id) return (this.shown = ''), false;
    const note = this.refused || (said?.note === 'saving' ? '' : (said?.note ?? ''));
    const now = JSON.stringify([id, said?.of, said?.dots, said?.worked, said?.list.map((s) => [s.key, s.word, s.css, s.on]), stage && [stage.word, stage.css, stage.shown, stage.steps.map((s) => [s.key, s.word])], this.asks?.key, note, parts.map((p) => p.dataset.now ?? '')]);
    if (now === this.shown) return true;
    this.shown = now;
    this.el.setAttribute('aria-label', `${name}: what is done with it`);
    const had = this.el.contains(document.activeElement) ? (document.activeElement as HTMLElement).dataset.say : undefined;
    const group = el('div', said?.dots ? 'says dots' : 'says');
    group.setAttribute('role', said?.dots ? 'radiogroup' : 'group');
    group.setAttribute('aria-label', said?.of ?? '');
    for (const s of said?.dots ? said.list : (said?.list.slice(0, STEPS) ?? [])) {
      const b = el('button');
      b.type = 'button';
      b.dataset.say = s.key;
      b.title = s.word;
      b.style.setProperty('--mark', s.css);
      b.append(((i) => (s.sign && (i.dataset.sign = s.sign), i))(el('i')));
      if (said!.dots) b.setAttribute('role', 'radio'), b.setAttribute('aria-checked', String(s.on)), b.setAttribute('aria-label', s.word);
      else b.append(el('span', '', said!.worked ? (s.on ? s.word : `${s.word}?`) : s.word)), said!.worked && b.setAttribute('aria-pressed', String(s.on));
      b.onclick = () => { this.refused = s.press() ?? ''; this.sent(); };
      group.append(b);
    }
    this.el.toggleAttribute('data-staged', Boolean(stage));
    this.el.replaceChildren(...(stage ? this.staged(stage) : []), ...(said?.list.length ? [group] : []), ...parts, ...(note ? [((p) => (p.setAttribute('role', 'status'), p))(el('p', 'note', note))] : []));
    if (had !== undefined) [...this.el.querySelectorAll<HTMLElement>('[data-say]')].find((b) => b.dataset.say === had)?.focus({ preventScroll: true });
    return true;
  }
  /** Where it is in its flow, what somebody showed, and the steps from there: the one that leads on first. */
  private staged({ word, css, steps, shown }: Staged): HTMLElement[] {
    const at = el('span', 'stands', word);
    at.style.setProperty('--mark', css);
    const out: HTMLElement[] = word ? [at] : [];
    if (shown) {
      // What somebody wrote is words. Only an address that is one, and nothing else, can be pressed.
      const link = /^https?:\/\/[^\s<>"]+$/.test(shown.text) ? shown.text : '';
      const e = el(link ? 'a' : 'span', 'shown', shown.text ? `${shown.by}: ${link ? link.replace(/^https?:\/\//, '') : shown.text}` : `by ${shown.by}`);
      e.title = shown.text || shown.by;
      if (link) Object.assign(e, { href: link, target: '_blank', rel: 'noopener noreferrer' });
      out.push(e);
    }
    const ask = steps.find((s) => s.key === this.asks?.key);
    if (this.asks && ask) {
      const form = el('form', 'words');
      const field = el('input');
      field.placeholder = ask.asks!;
      field.setAttribute('aria-label', ask.asks!);
      field.maxLength = 300;
      field.value = this.asks.text;
      field.oninput = () => { if (this.asks) this.asks.text = field.value; };
      field.onkeydown = (e) => { e.stopPropagation(); if (e.key === 'Escape') (this.asks = undefined), this.sent(); };
      const go = el('button', 'go', ask.word);
      go.type = 'submit';
      form.onsubmit = (e) => { e.preventDefault(); const text = field.value.trim(); if (!text) return field.focus(); this.asks = undefined; this.refused = ask.press(text) ?? ''; this.sent(); };
      form.append(field, go);
      requestAnimationFrame(() => field.isConnected && field.focus({ preventScroll: true }));
      return [...out, form];
    }
    const group = el('div', 'steps');
    group.setAttribute('role', 'group');
    group.setAttribute('aria-label', 'What comes next');
    for (const s of steps.slice(0, STEPS)) {
      const b = el('button', s.back ? 'returns' : '', s.word);
      b.type = 'button';
      b.dataset.step = s.key;
      b.style.setProperty('--mark', s.css);
      b.onclick = () => { if (s.asks) this.asks = { key: s.key, text: '' }; else this.refused = s.press() ?? ''; this.sent(); };
      group.append(b);
    }
    return steps.length ? [...out, group] : out;
  }
  /** Under the thing, or over it where there is no room; never outside, and not over what lies on the map. */
  put(at: Box, w: number, h: number, top: number, covers: DOMRect[], /** What it rather stands on none of: cards, names and other things. */ words: [number, number, number, number][] = []): void {
    const [bw, bh] = [this.el.offsetWidth, this.el.offsetHeight];
    const x = Math.max(8, Math.min(w - bw - 8, at.x - bw / 2));
    const open = (l: number, y: number): boolean => l >= 8 && l + bw <= w - 8 && y >= top + 4 && y + bh <= h - 8 && !covers.some((q) => l < q.right + 4 && l + bw > q.x - 4 && y < q.bottom + 4 && y + bh > q.y - 4);
    const free = (y: number): boolean => open(x, y);
    const ways = [at.y + at.h / 2 + 12, at.y - at.h / 2 - bh - 12, at.y + at.h / 2 - bh - 12];
    // A sheet from below hides the thing itself: then it stands on the edge of that.
    // The line at the bottom is under it, so it need not reach the edge of the window itself.
    let sheet: DOMRect | undefined;
    for (let edge = h, q: DOMRect | undefined; (q = covers.find((c) => c.width > w * 0.9 && c.bottom >= edge - 2 && c.y < edge - 1)); edge = q.y) sheet = q;
    // Where nothing stands behind it: under, over, at either side, and then farther under and over. With a sheet, above its edge too.
    const sides = [at.x - at.w / 2 - bw - 10, at.x + at.w / 2 + 10];
    const far = [1, 2, 3].flatMap((k) => [at.y + at.h / 2 + 12 + k * (bh + 6), at.y - at.h / 2 - bh - 12 - k * (bh + 6)]);
    const edge = sheet ? [0, 1, 2, 3, 4, 5].flatMap((k) => [(w - bw) / 2, 8, w - bw - 8].map((l): [number, number] => [l, sheet.y - bh - 8 - k * (bh + 6)])) : [];
    const spots: [number, number][] = [...ways.map((y): [number, number] => [x, y]), ...sides.map((l): [number, number] => [l, at.y - bh / 2]), ...far.map((y): [number, number] => [x, y]), ...edge];
    const clear = spots.find(([l, y]) => open(l, y) && !words.some((q) => l < q[2] && l + bw > q[0] && y < q[3] && y + bh > q[1]));
    const [left, y] = clear ?? [x, ways.find(free) ?? (sheet ? Math.max(top + 4, sheet.y - bh - 8) : Math.max(top + 4, Math.min(h - bh - 8, ways[0]!)))];
    this.el.style.transform = `translate(${Math.round(left)}px, ${Math.round(y)}px)`;
  }
}
