/**
 * What a view may put on an element. A view is a tree that somebody else may have written: it can say what is
 * seen, and which of its own handlers an event runs. It can not bring code, markup or an address that is code.
 */

/** Names that would make text into markup or code, on any element. */
const NEVER = new Set(['innerhtml', 'outerhtml', 'srcdoc', 'constructor', 'prototype', '__proto__', 'ref']);
/** Names whose value is an address, or a list of them. */
const ADDRESS = new Set(['src', 'srcs', 'srcset', 'href', 'xlink:href', 'action', 'formaction', 'poster', 'image', 'thumbnail', 'background', 'data', 'ping', 'cite', 'url']);
const SCHEMES = new Set(['http:', 'https:', 'blob:', 'mailto:']);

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

/** A name no element is given, whatever its value is: not to set it and not to take it away. */
export const barred = (name: string, value: unknown): boolean => NEVER.has(name.toLowerCase()) || (/^on/i.test(name) && value !== undefined && typeof value !== 'function');

/** The value of a name as it may be set, or undefined when it may not. Handlers are functions by now, made by the host. */
export function safe(name: string, value: unknown, base?: string): unknown {
  const key = name.toLowerCase();
  if (barred(name, value)) return undefined;
  if (typeof value === 'string') {
    if (!ADDRESS.has(key)) return value;
    // A list of pictures by size: each has its address first.
    const all = key === 'srcset' ? value.split(/,\s+/).map((s) => s.trim().split(/\s+/)[0]) : [value];
    return all.every((a) => safeAddress(a, base)) ? value : undefined;
  }
  if (Array.isArray(value)) {
    const now = value.map((v) => (typeof v === 'string' ? safe(name, v, base) : inside(v, base)));
    return now.every((v, i) => v === value[i]) ? value : now.filter((v) => v !== undefined);
  }
  return inside(value, base);
}

/** The same for what an object holds: the entries of a menu have addresses too. What is all right stays the same object. */
function inside(value: unknown, base?: string): unknown {
  if (value === null || typeof value !== 'object' || Object.getPrototypeOf(value) !== Object.prototype) return Array.isArray(value) ? safe('', value, base) : value;
  const entries = Object.entries(value);
  // In data a name like `action` or `data` is a word of its own: only what is always an address is looked at.
  const now = entries.map(([k, v]): [string, unknown] => [k, ['action', 'data', 'background', 'ref'].includes(k) && typeof v === 'string' ? v : safe(k, v, base)]);
  return now.every(([, v], i) => v === entries[i][1]) ? value : Object.fromEntries(now.filter(([, v]) => v !== undefined));
}
