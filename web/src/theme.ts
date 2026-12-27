/**
 * The look of the browser: Dusk or Day, a pair of theme trees over We's roles (`trees/themes`). It follows the system
 * unless somebody chose one, and that choice is kept on this device. What We has no role for (the colours of places, the
 * sun, the ground) is under `browser` in the same tree, and becomes a role like the others.
 */
import { applyThemeVars } from '@we/schema-shared';

export const LOOKS = [{ id: 'system', label: 'As the system' }, { id: 'dusk', label: 'Dusk' }, { id: 'day', label: 'Day' }] as const;
export type LookId = (typeof LOOKS)[number]['id'];
const KEEP = 'look';

export class Look {
  private dark = matchMedia('(prefers-color-scheme: dark)');
  readonly heard = new Set<() => void>();

  constructor(private themes: (id: string) => unknown) {
    this.dark.addEventListener('change', () => this.chosen === 'system' && this.apply());
    this.apply();
  }
  get chosen(): LookId {
    const kept = localStorage.getItem(KEEP);
    return LOOKS.some((l) => l.id === kept) ? (kept as LookId) : 'system';
  }
  /** Which of the two it is now. */
  get now(): 'dusk' | 'day' {
    return this.chosen === 'system' ? (this.dark.matches ? 'dusk' : 'day') : (this.chosen as 'dusk' | 'day');
  }
  choose(id: LookId): void {
    localStorage.setItem(KEEP, id);
    this.apply();
  }
  private apply(): void {
    const root = document.documentElement;
    const { browser, ...theme } = this.themes(this.now) as { browser?: Record<string, string> };
    applyThemeVars(root, theme as never, { crossFade: false });
    for (const [k, v] of Object.entries(browser ?? {})) root.style.setProperty(`--we-role-${k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)}`, v);
    root.dataset.look = this.now;
    root.style.colorScheme = this.now === 'day' ? 'light' : 'dark';
    for (const f of this.heard) f();
  }
}
