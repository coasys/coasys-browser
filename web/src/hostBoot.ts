/**
 * The second script on the page. It loads the host trees and, when an Rpc has been handed over,
 * mounts host mode. The page's own connection is not in reach of this file: see QUESTION.md.
 */
import { bootHosting } from './hostSurface';

const files = import.meta.glob<string>('../../trees/host/*.tree', { query: '?raw', import: 'default', eager: true });

/** The host-mode views, as text. Registration on the engine waits for world.ts, which is not edited here. */
export const hostTreeTexts = Object.entries(files)
  .filter(([path]) => /\/(dashboard|users|prices|wallet|node|stop|rail)\.tree$/.test(path))
  .map(([, text]) => text);

void bootHosting();
