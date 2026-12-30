/**
 * Whether a link was written by a person or by a bot of a person. The only place that reads `person` and `byBot`,
 * and the only place that writes the words "bot of …" or draws the sign. A profile that calls itself a bot does not count.
 * A link that is revoked, flagged, not checked, or missing a verdict does not count.
 */
export interface Judged {
  verdict?: { kind?: string; reason?: string } | null;
  person?: string | null;
  byBot?: boolean | null;
}

export type Author = { kind: 'person' } | { kind: 'bot'; ofName: string };

/** A blank name, or a key standing in for one, is not a name. */
export function botName(name: string | undefined): string {
  const one = (name ?? '').replace(/\s+/g, ' ').trim();
  return !one || /^did:/i.test(one) ? 'Somebody' : one;
}

/** `nameOf` is the person's profile name, the same one Me and the faces use. */
export function authorOf(link: Judged | null | undefined, nameOf: (person: string) => string): Author {
  const person = typeof link?.person === 'string' ? link.person.trim() : '';
  if (link?.verdict?.kind !== 'valid' || link.byBot !== true || !person) return { kind: 'person' };
  return { kind: 'bot', ofName: botName(nameOf(person)) };
}

export function botWords(ofName: string): string {
  return `bot of ${ofName}`;
}

const NS = 'http://www.w3.org/2000/svg';

/** A small drawn bot. The screen-reader name is the same words. Not an emoji. */
export function botSign(ofName: string): SVGElement {
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 16 16');
  svg.setAttribute('width', '14');
  svg.setAttribute('height', '14');
  svg.setAttribute('aria-label', botWords(ofName));
  svg.setAttribute('role', 'img');
  const add = (tag: string, attrs: Record<string, string>): void => {
    const part = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) part.setAttribute(k, v);
    svg.append(part);
  };
  add('path', { d: 'M8 1.2v2.2', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.2', 'stroke-linecap': 'round' });
  add('circle', { cx: '8', cy: '1.1', r: '0.9', fill: 'currentColor' });
  add('rect', { x: '3', y: '3.6', width: '10', height: '7.2', rx: '2', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.2' });
  add('circle', { cx: '6.2', cy: '7', r: '0.9', fill: 'currentColor' });
  add('circle', { cx: '9.8', cy: '7', r: '0.9', fill: 'currentColor' });
  add('path', { d: 'M6 10.8v2.2M10 10.8v2.2', fill: 'none', stroke: 'currentColor', 'stroke-width': '1.2', 'stroke-linecap': 'round' });
  return svg;
}

/** The sign and the words, together. */
export function botMark(ofName: string): HTMLElement {
  const span = document.createElement('span');
  span.className = 'bot-of';
  const words = document.createElement('span');
  words.textContent = botWords(ofName);
  span.append(botSign(ofName), words);
  return span;
}

/** People without the bots, then the bots. "4 people, 1 bot". */
export function countWords(people: number, bots: number): string {
  const p = people === 1 ? '1 person' : `${people} people`;
  const b = bots === 1 ? '1 bot' : `${bots} bots`;
  if (people > 0 && bots > 0) return `${p}, ${b}`;
  if (bots > 0) return b;
  return p;
}
