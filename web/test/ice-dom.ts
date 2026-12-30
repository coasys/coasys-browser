/**
 * Enough of a page for the servers form: the unit build has no browser. Loaded before the form, so a store exists
 * when the settings are read in.
 */
import { installDom } from '../../scripts/mini-dom.mjs';

const store: Record<string, string> = {};
Object.assign(globalThis, {
  localStorage: {
    getItem: (k: string) => store[k] ?? null,
    setItem: (k: string, v: string) => void (store[k] = String(v)),
    removeItem: (k: string) => void delete store[k],
    key: (i: number) => Object.keys(store)[i] ?? null,
    get length() { return Object.keys(store).length; },
    clear() { for (const k of Object.keys(store)) delete store[k]; },
  },
});
if (!globalThis.window) globalThis.window = globalThis;

const document = installDom();
const hear = () => {
  const all = new Map<string, ((e: Event) => void)[]>();
  return {
    addEventListener(type: string, fn: (e: Event) => void) { const list = all.get(type) ?? []; list.push(fn); all.set(type, list); },
    removeEventListener(type: string, fn: (e: Event) => void) { all.set(type, (all.get(type) ?? []).filter((f) => f !== fn)); },
  };
};
Object.assign(document, hear());
if (typeof globalThis.addEventListener !== 'function') Object.assign(globalThis, hear());

const proto = HTMLElement.prototype as unknown as {
  className: string;
  classList: { add(...n: string[]): void; remove(...n: string[]): void; contains(n: string): boolean };
  dataset: Record<string, string>;
  hidden: boolean;
  value: string;
  placeholder: string;
  type: string;
  open: boolean;
  parentElement: HTMLElement | null;
  isConnected: boolean;
  onclick: ((e: { preventDefault(): void; target: unknown }) => void) | null;
  toggleAttribute(name: string, force?: boolean): boolean;
  replaceChildren(...nodes: unknown[]): void;
  scrollIntoView(): void;
  click(): void;
};
const attr = (el: HTMLElement, name: string) => el.getAttribute(name) ?? '';
Object.defineProperty(proto, 'className', {
  get() { return attr(this, 'class'); },
  set(v: string) { if (v) this.setAttribute('class', v); else this.removeAttribute('class'); },
});
Object.defineProperty(proto, 'classList', {
  get() {
    const el = this as HTMLElement;
    const list = () => attr(el, 'class').split(/\s+/).filter(Boolean);
    return {
      add: (...ns: string[]) => (el.className = [...new Set([...list(), ...ns])].join(' ')),
      remove: (...ns: string[]) => (el.className = list().filter((n) => !ns.includes(n)).join(' ')),
      contains: (n: string) => list().includes(n),
    };
  },
});
Object.defineProperty(proto, 'dataset', {
  get() {
    const el = this as HTMLElement;
    const name = (k: string) => `data-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`;
    return new Proxy({} as Record<string, string>, {
      get: (_t, k) => (typeof k === 'string' ? el.getAttribute(name(k)) ?? undefined : undefined),
      set: (_t, k, v) => (typeof k === 'string' ? (el.setAttribute(name(k), String(v)), true) : false),
    });
  },
});
Object.defineProperty(proto, 'hidden', {
  get() { return this.hasAttribute('hidden'); },
  set(v: boolean) { if (v) this.setAttribute('hidden', ''); else this.removeAttribute('hidden'); },
});
for (const key of ['value', 'placeholder'] as const) {
  Object.defineProperty(proto, key, {
    get() { return (this as unknown as Record<string, string>)[`_${key}`] ?? ''; },
    set(v: string) { (this as unknown as Record<string, string>)[`_${key}`] = String(v ?? ''); },
  });
}
Object.defineProperty(proto, 'type', {
  get() { return (this as unknown as { _type?: string })._type ?? this.getAttribute('type') ?? ''; },
  set(v: string) { (this as unknown as { _type?: string })._type = String(v ?? ''); if (v) this.setAttribute('type', String(v)); },
});
Object.defineProperty(proto, 'open', {
  get() { return this.hasAttribute('open'); },
  set(v: boolean) { if (v) this.setAttribute('open', ''); else this.removeAttribute('open'); },
});
Object.defineProperty(proto, 'id', {
  get() { return attr(this, 'id'); },
  set(v: string) { if (v) this.setAttribute('id', String(v)); else this.removeAttribute('id'); },
});
Object.defineProperty(proto, 'parentElement', { get() { return this.parent?.nodeType === 1 ? this.parent : null; } });
Object.defineProperty(proto, 'isConnected', {
  get() { let n: { parent?: unknown } | null = this; while (n) { if (n === document.body) return true; n = (n as { parent?: { parent?: unknown } }).parent ?? null; } return false; },
});
proto.toggleAttribute = function (name: string, force?: boolean) {
  const on = force ?? !this.hasAttribute(name);
  if (on) this.setAttribute(name, ''); else this.removeAttribute(name);
  return on;
};
proto.replaceChildren = function (...nodes: unknown[]) {
  this.children = [];
  for (const n of nodes) if (n != null && n !== false) this.append(n as never);
};
proto.scrollIntoView = () => {};
proto.click = function () {
  this.onclick?.({ preventDefault() {}, target: this });
  this.dispatchEvent({ type: 'click' });
};
