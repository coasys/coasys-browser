/**
 * What a view may put on an element. A view is a tree that somebody else may have written: it can say what is
 * seen, and which of its own handlers an event runs. It can not bring code, markup or an address that is code.
 */

/** Names that would make text into markup or code, on any element. */
const NEVER = new Set(['innerhtml', 'outerhtml', 'srcdoc', 'constructor', 'prototype', '__proto__', 'ref']);
/** Names whose value is an address, or a list of them. */
const ADDRESS = new Set(['src', 'srcs', 'srcset', 'href', 'xlink:href', 'action', 'formaction', 'poster', 'image', 'thumbnail', 'data', 'ping', 'cite', 'url']);
/** What a native element may be given, beside `data-` and `aria-` names. No `class` and no `id`: the page finds its own by them. */
export const NATIVE = new Set(['href', 'target', 'rel', 'download', 'src', 'srcset', 'sizes', 'alt', 'width', 'height', 'loading', 'title', 'role', 'tabindex', 'dir', 'lang', 'hidden', 'for', 'start', 'reversed', 'value', 'style', 'styles']);
export const nativeName = (name: string): boolean => NATIVE.has(name.toLowerCase()) || /^(data|aria)-[\w.-]+$/i.test(name);
/** Names whose value We's components write into a style, and those that hold styles by name. */
const STYLED = /^(bg|background|border|mask|cursor|filter|backdrop|list-?style|clip-?path|fill|stroke)/i;
const STYLES = /^(styles?|\w+(Styles?|Props))$/;
const SCHEMES = new Set(['http:', 'https:', 'blob:', 'mailto:']);

/** Text a component shows and never follows: in these a word before a colon is only a word. */
const TEXTS = new Set(['label', 'text', 'value', 'placeholder', 'hint', 'title', 'name', 'content', 'alt', 'heading', 'description', 'message', 'hash']);
/** An address that would run or load something, whatever the name says it is for. */
const RUNS = /^(javascript|vbscript|livescript|mocha):|^(file|filesystem):\/|^blob:(https?|null)|^data:([\w.+-]+\/[\w.+-]+|)[;,]/i;
/**
 * Where a view may stand: in its own frame, and nowhere over the browser. `fixed` is of the window, a place in the pile of
 * layers would be over what the browser draws, and a pointer can be drawn to look like something else.
 */
const CURSORS = /^(auto|default|pointer|grab|grabbing|text|wait|progress|help|move|crosshair|not-allowed|copy|zoom-in|zoom-out|(col|row|[nsew]{1,2}|nesw|nwse|ew|ns)-resize)$/;
export function placed(name: string, value: unknown): boolean {
  const key = name.replace(/-/g, '').toLowerCase();
  const text = String(value ?? '').replace(/!important/i, '').trim().toLowerCase();
  if (key === 'position' || key === 'pos') return text !== 'fixed' && !text.includes('(');
  if (key === 'zindex' || key === 'z') return text === '' || text === 'auto' || (/^\d+$/.test(text) && Number(text) <= 10);
  if (key === 'cursor') return text === '' || CURSORS.test(text);
  // The colours the browser's own line in a view is drawn with (`asked.tsx`), however the name comes to be written.
  if (/^--asks/i.test(name.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)) || /^--asks/i.test(name)) return false;
  return !['popover', 'popovertarget', 'inert', 'viewtransitionname', 'anchorname', 'positionanchor'].includes(key);
}
/** The same for a style written as one text. */
const placedAll = (style: string): boolean => !/\\|\/\*/.test(style) && style.split(';').every((d) => { const cut = d.indexOf(':'); return cut < 0 || placed(d.slice(0, cut).trim(), d.slice(cut + 1)); });

/** Read as the browser reads it, which leaves out tabs and line ends before it looks for the scheme. */
export function safeAddress(text: string, base = location.href): boolean {
  let url: URL;
  try {
    url = new URL(text, base);
  } catch {
    return false;
  }
  return SCHEMES.has(url.protocol) || (url.protocol === 'data:' && /^image\//i.test(url.pathname));
}

/**
 * The addresses a style value asks for, or undefined when that can not be said for sure: written with escapes, not closed,
 * or a rule of its own.
 */
export function addressesIn(style: string): string[] | undefined {
  const plain = style.replace(/\\(?:([0-9a-f]{1,6})\s?|([^]))/gi, (_, hex: string, c: string) => (hex ? String.fromCodePoint(Math.min(parseInt(hex, 16), 0x10ffff)) : c));
  if (/@import/i.test(plain)) return undefined;
  if (!/(url|src|image|image-set)\(/i.test(plain)) return [];
  if (plain !== style) return undefined;
  const found = [...style.matchAll(/(?:url|src)\(\s*(?:"([^"]*)"|'([^']*)'|([^"'()\s]*))\s*\)/gi)];
  if (found.length !== [...style.matchAll(/(?:url|src)\(/gi)].length) return undefined;
  // These take an address as a text alone too.
  const texts = /image(-set)?\(/i.test(style) ? [...style.matchAll(/"([^"]*)"|'([^']*)'/g)] : [];
  return [...found, ...texts].map((m) => m[1] ?? m[2] ?? m[3] ?? '');
}

/** A picture in a style is asked for with nobody pressing anything: from the web, not from this machine or the one beside it. */
function safeStyle(style: string, base = location.href): boolean {
  return addressesIn(style)?.every((a) => safeAddress(a, base) && (new URL(a, base).protocol !== 'http:' || new URL(a, base).origin === new URL(base).origin)) ?? false;
}
/** The addresses of a `srcset`, cut as the HTML standard says: one ends at a space, or with a comma at its end. */
function picturesIn(set: string): string[] {
  const found: string[] = [];
  for (let rest = set; (rest = rest.replace(/^[\s,]+/, '')); ) {
    const [url] = /^\S+/.exec(rest)!;
    found.push(url.replace(/,+$/, ''));
    rest = rest.slice(url.length);
    // What says its size goes to the next comma outside of brackets.
    if (!url.endsWith(',')) rest = rest.replace(/^(\([^)]*\)?|[^,(])*/, '');
  }
  return found;
}

/** A name no element is given, whatever its value is: not to set it and not to take it away. */
export const barred = (name: string, value: unknown): boolean => NEVER.has(name.toLowerCase()) || (/^on/i.test(name) && value !== undefined && typeof value !== 'function');

/** The value of a name as it may be set, or undefined when it may not. Handlers are functions by now, made by the host. */
export function safe(name: string, value: unknown, base?: string, styled = false): unknown {
  const key = name.toLowerCase();
  if (barred(name, value) || !placed(name, value)) return undefined;
  styled ||= STYLES.test(name);
  if (typeof value === 'string') {
    if (styled || STYLED.test(key)) return safeStyle(value, base) && (!STYLES.test(name) || placedAll(value)) ? value : undefined;
    // A component of We may have an address under any name.
    if (!ADDRESS.has(key)) return !TEXTS.has(key) && RUNS.test(value.replace(/[\0-\x20]/g, '')) && !safeAddress(value, base) ? undefined : value;
    const all = key === 'srcset' ? picturesIn(value) : [value];
    return all.every((a) => safeAddress(a, base)) ? value : undefined;
  }
  if (Array.isArray(value)) {
    const now = value.map((v) => (typeof v === 'string' ? safe(name, v, base, styled) : inside(v, base, styled)));
    return now.every((v, i) => v === value[i]) ? value : now.filter((v) => v !== undefined);
  }
  return inside(value, base, styled);
}

/** The same for what an object holds: the entries of a menu have addresses too. What is all right stays the same object. */
function inside(value: unknown, base?: string, styled = false): unknown {
  if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return Array.isArray(value) ? safe('', value, base, styled) : value;
  const entries = Object.entries(value);
  // In data a name like `action` or `data` is a word of its own, `topic:edit`: there only what would run or load is no word.
  const now = entries.map(([k, v]): [string, unknown] => [k, WORDS.has(k) && typeof v === 'string' ? (k === 'ref' || !LOADS.test(v.replace(/[\0-\x20]/g, '')) || safeAddress(v, base) ? v : undefined) : safe(k, v, base, styled)]);
  return now.every(([, v], i) => v === entries[i][1]) ? value : Object.fromEntries(now.filter(([, v]) => v !== undefined));
}
const WORDS = new Set(['action', 'data', 'ref']);
const LOADS = /^(javascript|vbscript|data|file|blob|filesystem):/i;
