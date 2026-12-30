/**
 * The universe this page was built for, from `desktop/electron/universes.js` (the one table, which the desktop app reads too).
 * `vite.config.ts` writes `VITE_UNIVERSE`; without it (a unit test, a check) the build is `development`.
 * `VITE_CONNECT` and `VITE_PAGE` stay open to override the sign-in site and the page's own address (a page of one's own, netlify.toml).
 */
import { UNIVERSES, type UniverseName } from '../../../desktop/electron/universes.js';

/** Vite fills `import.meta.env` on the page. A check that loads this file has none, and still runs. */
const env = (import.meta as ImportMeta & { env?: { VITE_UNIVERSE?: string; VITE_CONNECT?: string; VITE_PAGE?: string } }).env;

export const UNIVERSE: UniverseName = env?.VITE_UNIVERSE && Object.hasOwn(UNIVERSES, env.VITE_UNIVERSE) ? (env.VITE_UNIVERSE as UniverseName) : 'development';
/** The site people sign in on: a host name, or an address. */
export const CONNECT: string = env?.VITE_CONNECT || UNIVERSES[UNIVERSE].connect;
/** Where this page is served, without a slash at its end. */
export const PAGE: string = (env?.VITE_PAGE || UNIVERSES[UNIVERSE].page).replace(/\/+$/, '');
