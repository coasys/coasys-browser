/**
 * The look of the browser: Coasys Glow, dark or light, theme trees over We's roles (`trees/themes/glow-dark.tree`, `glow-light.tree`).
 * Dark is what one gets; the light side, or whatever the system says, is a choice, kept on this device. What We has no
 * role for (the colours of places, the sun, the ground) is under `browser` in the same tree, and becomes a role like the others.
 */
import { applyThemeVars } from '@we/schema-shared';

export const LOOKS = [{ id: 'glow-dark', label: 'Dark' }, { id: 'glow-light', label: 'Light' }, { id: 'system', label: 'As the system' }] as const;
export type LookId = (typeof LOOKS)[number]['id'];
const KEEP = 'look';
/** A `browser` value is a colour, a gradient or a shadow — never something that fetches (the same rule `applyThemeVars` holds a theme to). */
const FETCHES = /url\s*\(|@import|image-set\s*\(/i;

export class Look {
  private dark = matchMedia('(prefers-color-scheme: dark)');
  readonly heard = new Set<() => void>();

  constructor(private themes: (id: string) => unknown) {
    this.dark.addEventListener('change', () => this.chosen === 'system' && this.apply());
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
  private asVars(el: HTMLElement): void {
    const { browser, ...theme } = this.themes(this.now) as { browser?: Record<string, string> };
    applyThemeVars(el, theme as never, { crossFade: false });
    for (const [k, v] of Object.entries(browser ?? {})) if (!FETCHES.test(v)) el.style.setProperty(`--we-role-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v);
  }
  choose(id: string): void {
    localStorage.setItem(KEEP, id);
    this.apply();
  }
  apply(): void {
    const root = document.documentElement;
    this.asVars(root);
    const theme = this.themes(this.now) as { polarity?: string };
    root.dataset.look = this.now;
    root.style.colorScheme = theme.polarity === 'light' ? 'light' : 'dark';
    for (const f of this.heard) f();
  }
  /** The person's own theme on one element: the browser's own questions inside a space that themes the window keep it. */
  scope(el: HTMLElement): void {
    this.asVars(el);
  }
}
