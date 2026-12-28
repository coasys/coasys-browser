/**
 * The second script on the page. It loads the host trees and, when an Rpc has been handed over,
 * mounts host mode. The page's own connection is not in reach of this file: see QUESTION.md.
 */
import { bootHosting, type HostTreeText } from './hostSurface';

const files = import.meta.glob<string>('../../../trees/host/*.tree', { query: '?raw', import: 'default', eager: true });

/** The seven host-mode views. They are added on the engine from here, not from world.ts. */
export const hostTrees: HostTreeText[] = Object.entries(files)
  .filter(([path]) => /\/(dashboard|users|prices|wallet|node|stop|rail)\.tree$/.test(path))
  .map(([path, text]) => ({ name: `host/${path.match(/\/([^/]+)\.tree$/)?.[1] ?? 'dashboard'}`, text }));

void bootHosting(undefined, hostTrees);
