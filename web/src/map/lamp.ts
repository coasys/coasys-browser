import type { Standing } from '../workspace/levels';
import { el } from '../panels/panel';

/** How a thing stands, as a point of its colour, or as a ring of those below it. */
export function lamp({ parts, worked }: Standing): HTMLElement {
  const e = el('i', worked ? 'lamp ring' : 'lamp');
  const all = parts.reduce((n, p) => n + p.n, 0);
  let from = 0;
  e.style.background = worked ? `conic-gradient(${parts.map((p) => { const a = from; from += (360 * p.n) / all; return `${p.css} ${a}deg ${from}deg`; }).join(', ')})` : parts[0]!.css;
  e.setAttribute('aria-hidden', 'true');
  return e;
}
