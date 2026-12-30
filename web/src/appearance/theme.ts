/**
 * The look of the browser: Coasys Glow, dark or light, theme trees over We's roles (`trees/themes/glow-dark.tree`, `glow-light.tree`).
 * Dark is what one gets; the light side, or whatever the system says, is a choice, kept on this device. What We has no
 * role for (the colours of places, the sun, the ground) is under `browser` in the same tree, and becomes a role like the others.
 * A theme that says nothing of these has them from its own page and from the side of Glow it is like (`browserRoles`).
 */
import { applyThemeVars, clearThemeVars } from '@we/themes/presets';

import { display } from './display';

export const LOOKS = [{ id: 'glow-dark', label: 'Dark' }, { id: 'glow-light', label: 'Light' }, { id: 'system', label: 'As the system' }] as const;
export type LookId = (typeof LOOKS)[number]['id'];
const KEEP = 'look';
/** A `browser` value is a colour, a gradient or a shadow — never something that fetches (the same rule `applyThemeVars` holds a theme to). */
const FETCHES = /url\s*\(|@import|image-set\s*\(/i;

type Themes = (id: string) => unknown;
type Theme = { polarity?: string; browser?: Record<string, string> };

/**
 * The roles only this browser has, for any theme. What a theme leaves out is never what the one before it had: its ground is
 * its own page, and the colours of places, the sun and the dots are those of Glow's side with the same polarity.
 */
export function browserRoles(theme: Theme, themes: Themes): Record<string, string> {
  const light = theme.polarity === 'light';
  const glow = (themes(light ? 'glow-light' : 'glow-dark') as Theme | undefined)?.browser ?? {};
  const own = { ground: 'var(--we-role-page)', groundFar: 'var(--we-role-surface-sunken)', haze: 'none', scrim: `color-mix(in srgb, var(--we-role-page) ${light ? 87 : 72}%, transparent)` };
  const said = Object.entries(theme.browser ?? {}).filter(([, v]) => !FETCHES.test(v));
  return { ...glow, ...own, ...Object.fromEntries(said) };
}

/** What `wear` wrote on an element beside We's own variables, which We takes away itself. */
const worn = new WeakMap<HTMLElement, string[]>();
/** A theme on an element, whole, in the place of the one before it. The only way a theme gets onto anything here. */
export function wear(el: HTMLElement, id: string, themes: Themes): void {
  const { browser: _, ...theme } = themes(id) as Theme;
  applyThemeVars(el, theme as never, { crossFade: false });
  const now = Object.entries(browserRoles(themes(id) as Theme, themes)).map(([k, v]) => [`--we-role-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v] as const);
  for (const k of worn.get(el) ?? []) if (!now.some(([n]) => n === k)) el.style.removeProperty(k);
  for (const [k, v] of now) el.style.setProperty(k, v);
  worn.set(el, now.map(([k]) => k));
  // The short names of the style sheets (`--surface`, `--line`) are worked out where they stand: they have to stand here too.
  if (el !== document.documentElement) el.dataset.themed = id;
}
/** And off again: what is around it shows through. */
export function takeOff(el: HTMLElement): void {
  clearThemeVars(el);
  for (const k of worn.get(el) ?? []) el.style.removeProperty(k);
  worn.delete(el);
  delete el.dataset.themed;
}

export class Look {
  private dark = matchMedia('(prefers-color-scheme: dark)');
  readonly heard = new Set<() => void>();
  /** What wears the person's theme by itself, and changes with it. */
  private scoped = new Set<WeakRef<HTMLElement>>();

  constructor(private themes: Themes) {
    this.dark.addEventListener('change', () => this.chosen === 'system' && this.apply());
    // Chosen in another window: the choice is one for all of them.
    addEventListener('storage', (e) => (e.key === KEEP || e.key === null) && this.apply());
    this.apply();
  }
  /** Which was picked: a side of Glow, the system's, or another theme this browser has. */
  get chosen(): string {
    const kept = localStorage.getItem(KEEP);
    return kept && (LOOKS.some((l) => l.id === kept) || Boolean(this.themes(kept))) ? kept : 'glow-dark';
  }
  /** Which of them is on now: Glow's side the system would pick when 'system', else the chosen one. */
  get now(): string {
    return this.chosen === 'system' ? (this.dark.matches ? 'glow-dark' : 'glow-light') : this.chosen;
  }
  choose(id: string): void {
    localStorage.setItem(KEEP, id);
    this.apply();
  }
  apply(): void {
    // The side of a theme that has two follows the choice, wherever it was made.
    display.setSide(this.chosen);
    const root = document.documentElement;
    wear(root, this.now, this.themes);
    root.dataset.look = this.now;
    root.style.colorScheme = (this.themes(this.now) as Theme).polarity === 'light' ? 'light' : 'dark';
    // What is drawn with a lightness of its own goes by this (`river.css`).
    root.dataset.polarity = root.style.colorScheme;
    for (const ref of this.scoped) {
      const el = ref.deref();
      if (el?.isConnected) wear(el, this.now, this.themes);
      else this.scoped.delete(ref);
    }
    for (const f of this.heard) f();
  }
  /** The person's own theme on one element: the browser's own questions inside a space that themes the window keep it. */
  scope(el: HTMLElement): void {
    if (![...this.scoped].some((r) => r.deref() === el)) this.scoped.add(new WeakRef(el));
    wear(el, this.now, this.themes);
  }
}
