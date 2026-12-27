/**
 * The two looks of the browser: Coasys Glow and its light side, as Coasys Core has them (coasys/we#880,
 * `packages/templates/cartridges/src/coasys-core/themes.ts`, by Josh Field). Written as theme trees, and to them the few
 * roles We has no word for: the colours of places, the sun, the ground. Run it with a We checkout that has that commit:
 *
 *   WE_REPO=/path/to/we WE_AT=2b6d9f20e .we/packages/templates/cartridges/node_modules/.bin/tsx scripts/port-themes.mts
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { entries, n, print, word } from './tree.mjs';

const root = new URL('..', import.meta.url).pathname;
const { WE_REPO: repo, WE_AT: at = '2b6d9f20ef07f8efbd087e8236335277cb0eb409' } = process.env;
if (!repo) throw new Error('WE_REPO names a clone of coasys/we');
const dir = mkdtempSync(path.join(tmpdir(), 'glow-'));
try {
  const src = 'packages/templates/cartridges/src';
  const tar = execFileSync('git', ['-C', repo, 'archive', at, `${src}/coasys`, `${src}/coasys-core/themes.ts`], { maxBuffer: 1 << 28 });
  execFileSync('tar', ['x', '-C', dir], { input: tar });
  const { coasysGlowDark: dark, coasysGlowLight: light } = await import(path.join(dir, src, 'coasys-core/themes.ts'));

  const haze = dark.overrides.surfaceImages.page;
  // By the hues of the theme's own palette: purple 311, cyan 220, orange 50, green 156, danger 20.
  const places = (l: number, c: number) => Object.fromEntries([['Moss', 156], ['Gold', 90], ['Clay', 50], ['Water', 220], ['Lilac', 311], ['Rose', 5]].map(([k, h]) => [`place${k}`, `oklch(${l}% ${c} ${h})`]));
  const own = {
    dark: { ...places(84, 0.125), sun: '#ffd28a', ground: '#10132f', groundFar: '#1d1440', haze, contour: 'rgba(199, 201, 220, 0.075)', shadow: 'none', scrim: 'rgba(13, 15, 38, 0.72)' },
    light: { ...places(47, 0.115), sun: '#8a5200', ground: '#f5faf8', groundFar: '#eaf3ef', haze: 'none', contour: 'rgba(80, 88, 107, 0.16)', shadow: 'none', scrim: 'rgba(245, 250, 248, 0.87)' },
  };
  for (const [id, theme, mine] of [['glow-dark', dark, own.dark], ['glow-light', light, own.light]] as const) {
    const overrides = JSON.parse(JSON.stringify({ ...theme.overrides, browser: mine }));
    writeFileSync(`${root}trees/themes/${id}.tree`, `# ${theme.name}, from coasys/we ${at.slice(0, 9)} (#880, coasys-core/themes.ts), written by scripts/port-themes.mts.\n# \`browser\` holds the few roles We does not have: the colours of places, the sun, the ground.\n${print(n('THEME', word(id), n('NAME', theme.name), entries(overrides)))}`);
  }
} finally {
  rmSync(dir, { recursive: true });
}
