/**
 * “Change how it looks” for a place that is there: from its page, and by a press on its name. Only for who may write in
 * it: the place says so by offering the action `look`.
 */
import type { Change } from '../ad4m/dress';
import { offered } from '../engine/can';
import { change } from '../dna/dna-page';
import { open } from '../engine/engine';
import { lookForm, type Now } from './looking';
import { part, textOf } from '../engine/tree';

export const mayLook = (source: string): boolean => { const g = open(source, ''); return Boolean(g && offered(g).some((a) => a.name === 'look')); };
/** How the place is now, out of its own tree. */
export function lookNow(source: string): Now {
  const t = open(source, '');
  const word = (w: string) => (t ? textOf(t, w) : undefined);
  const hue = Number(t ? part(t, 'COLOUR')?.[1] : NaN);
  return { name: word('NAME') ?? '', sign: word('SIGN'), picture: word('PICTURE'), ground: word('GROUND'), cover: word('COVER'), ...(Number.isFinite(hue) ? { hue } : {}) };
}
/** Sends a change. The person chose it just now, so they are not asked once more. */
export const redress = (source: string, what: Change): Promise<string> => change(source, '', 'look', what as Record<string, unknown>, true);
/** A new name, chosen just now: one press, and it is saved. */
export const renamePlace = (source: string, name: string): Promise<string> => change(source, '', 'rename', { NAME: name }, true);
export function dressForm(source: string, tell: (text: string) => void): void {
  if (mayLook(source)) lookForm(lookNow(source), (what) => redress(source, what), tell);
}
