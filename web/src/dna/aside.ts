/** A place on the other side of a space (`flip.ts`), in words. */
import { split } from '../workspace/levels';

/** Where one is on the back: at a word of it (a kind, a view, or nothing for all of it), and which thing one came from. */
export interface Aim { word: string; of?: string }

/** The level a word belongs to, and the word: such an address is one of the back, and none of the map. */
export function asideOf(path: string[]): { path: string[]; source: string; aim: Aim } | undefined {
  const last = path[path.length - 1];
  const { source, address, word } = split(last ?? '');
  if (word === undefined) return undefined;
  return { path: path.filter((id) => split(id).word === undefined), source, aim: { word, ...(address ? { of: address } : {}) } };
}
