/**
 * The key log as linked rings: one for each line of it, the newest on top, and where two overlap the petal that holds them together,
 * for each line holds on to the one before. Drawn after Coasys ID, in the colours of this app. A ring whose key counts no more is grey.
 */
import { icon } from '../icon';
import { el } from './layer';
import type { MeLine } from './words';

/** The radius of a ring, how wide it is drawn, and from the middle of one to the next. */
const [R, WIDE, STEP] = [33, 7, 58];
const NS = 'http://www.w3.org/2000/svg';
const draw = (name: string, attrs: Record<string, string | number>): SVGElement => {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
};
const SIGN = { start: 'user', add: 'device-mobile', signIn: 'browser', bot: 'robot', remove: 'x', words: 'arrows-clockwise' };

export function rings(log: readonly MeLine[]): HTMLElement {
  const list = el('ol', 'me-rings');
  // Read from the top it counts down: the first line of the log is the last here.
  list.setAttribute('reversed', '');
  [...log].reverse().forEach((entry, i, all) => {
    const row = el('li');
    row.setAttribute('data-kind', entry.kind);
    if (entry.ended) row.setAttribute('data-ended', '');
    const ring = el('span', 'me-ring');
    ring.setAttribute('aria-hidden', 'true');
    if (typeof document.createElementNS === 'function') {
      const [w, h] = [2 * R + WIDE + 2, STEP];
      const box = draw('svg', { width: w, height: h, viewBox: `${-w / 2} ${-h / 2} ${w} ${h}` });
      // Twelve words: twelve beads.
      if (entry.kind === 'words') for (let k = 0; k < 12; k++) box.append(draw('circle', { class: 'bead', cx: (R * Math.cos((k * Math.PI) / 6)).toFixed(2), cy: (R * Math.sin((k * Math.PI) / 6)).toFixed(2), r: 5 }));
      else box.append(draw('circle', { class: 'ring', r: R, 'stroke-width': WIDE }));
      if (entry.kind === 'start') box.append(draw('circle', { class: 'core', r: R * 0.62 }));
      const half = Math.sqrt(R * R - (STEP * STEP) / 4);
      if (i < all.length - 1) box.append(draw('path', { class: 'petal', transform: `translate(0 ${STEP / 2})`, d: `M${-half} 0A${R} ${R} 0 0 1 ${half} 0A${R} ${R} 0 0 1 ${-half} 0Z` }));
      ring.append(box);
    }
    ring.append(icon(entry.kind === 'add' && entry.of ? SIGN[entry.of] : SIGN[entry.kind]));
    const words = el('span', 'me-line');
    words.append(el('span', 'sname', entry.title));
    const detail = [entry.detail, entry.ended ? 'does not count any more' : ''].filter(Boolean).join(', ');
    if (detail) words.append(el('span', 'ssub', detail));
    row.append(ring, words);
    list.append(row);
  });
  return list;
}
