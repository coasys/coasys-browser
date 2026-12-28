/**
 * Reading comfort, kept on this device: the axes WE's Settings calls displayPreferences — which
 * side of a two-sided theme, contrast, text size, density, motion, and the WCAG floor — plus whose
 * theme a space may show: whether a space's own theme may cover the whole window, and whether a
 * template may bring its theme at all. The axes go through the same @we code as in WE: everything a
 * theme is applied to follows a change by itself. What WE keeps in its settings store is kept here
 * in localStorage.
 */
import { setDisplayPreferences, type DisplayPreferences } from '@we/schema-shared';

const KEEP = 'display';
let kept: DisplayPreferences = {};
try {
  kept = JSON.parse(localStorage.getItem(KEEP) ?? '{}') ?? {};
} catch {
  kept = {};
}
setDisplayPreferences(kept);

export const display = {
  /** What is chosen now, by axis. An axis left out follows the system where it has a signal. */
  get: (): DisplayPreferences => kept,
  set<K extends keyof DisplayPreferences>(key: K, value: DisplayPreferences[K]): void {
    kept = { ...kept, [key]: value };
    setDisplayPreferences(kept);
    localStorage.setItem(KEEP, JSON.stringify(kept));
  },
  /** The side of a two-sided theme, as WE's themeMode: 'glow-dark'|'glow-light'|'system' → 'dark'|'light'|'system'. A theme of its own changes nothing. */
  setSide(look: string): void {
    if (look === 'system' || look === 'glow-dark' || look === 'glow-light') display.set('colorScheme', look === 'system' ? 'system' : look === 'glow-dark' ? 'dark' : 'light');
  },
  /** Whether a space's own theme may cover the whole window, settings included. Off until asked for. */
  themeScopeGlobal: (): boolean => localStorage.getItem('theme-scope') === 'global',
  setThemeScopeGlobal(on: boolean): void {
    if (on) localStorage.setItem('theme-scope', 'global');
    else localStorage.removeItem('theme-scope');
  },
  /** Whether a template may bring the theme it was made for. On until refused, as in WE. */
  useTemplateTheme: (): boolean => localStorage.getItem('template-theme') !== 'off',
  setUseTemplateTheme(on: boolean): void {
    if (on) localStorage.removeItem('template-theme');
    else localStorage.setItem('template-theme', 'off');
  },
  /** Set by whoever owns the window's own theme: puts it back when a space's leaves the window. */
  retheme: (): void => {},
};
