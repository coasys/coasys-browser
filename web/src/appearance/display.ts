/**
 * Reading comfort, kept on this device: the axes WE's Settings calls displayPreferences — which
 * side of a two-sided theme, contrast, text size, density, motion, and the WCAG floor — plus whose
 * theme a space may show: whether a space's own theme may cover the whole window, and whether a
 * template may bring its theme at all. The axes go through the same @we code as in WE: everything a
 * theme is applied to follows a change by itself. What WE keeps in its settings store is kept here
 * in localStorage.
 */
import { setDisplayPreferences, type DisplayPreferences } from '@we/themes/presets';

const KEEP = 'display';
/** What the store may hold: a word it wrote is kept, anything else is dropped. */
const AXES: { [K in keyof Required<DisplayPreferences>]: (v: unknown) => boolean } = {
  colorScheme: (v) => v === 'light' || v === 'dark' || v === 'system',
  contrast: (v) => v === 'standard' || v === 'more' || v === 'system',
  recommendedAccessibility: (v) => typeof v === 'boolean',
  textSize: (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0.5 && v <= 3,
  density: (v) => v === 'compact' || v === 'normal' || v === 'roomy',
  motion: (v) => v === 'full' || v === 'reduced' || v === 'system',
};
let kept: DisplayPreferences = {};
try {
  const raw: unknown = JSON.parse(localStorage.getItem(KEEP) ?? '{}') ?? {};
  if (raw && typeof raw === 'object' && !Array.isArray(raw)) for (const [k, v] of Object.entries(raw)) if (AXES[k as keyof DisplayPreferences]?.(v)) (kept as Record<string, unknown>)[k] = v;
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
    const side = ({ system: 'system', 'glow-dark': 'dark', 'glow-light': 'light' } as const)[look];
    if (side && side !== kept.colorScheme) display.set('colorScheme', side);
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
};
