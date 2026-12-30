/**
 * The icons, out of the build and never from the web: a page with a node of its own works with no connection at all. It is the
 * whole set of Phosphor (MIT, see NOTICE.md), for a shape may name any of them; one file for each weight, which is
 * loaded when something is drawn in it. A name that is none of theirs is drawn as the neutral one.
 */
import { setIconResolver } from '../components/libraries/we';
import { NEUTRAL } from './icon';

type Set = Record<string, string>;
const WEIGHTS: Record<string, () => Promise<{ default: Set }>> = {
  thin: () => import('virtual:icons/thin'), light: () => import('virtual:icons/light'), regular: () => import('virtual:icons/regular'),
  bold: () => import('virtual:icons/bold'), fill: () => import('virtual:icons/fill'), duotone: () => import('virtual:icons/duotone'),
};
const here = new Map<string, Set>();
const pick = (set: Set, name: string): string => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" fill="currentColor">${Object.hasOwn(set, name) ? set[name] : set[NEUTRAL]}</svg>`;
async function load(weight: string): Promise<Set> {
  const { default: set } = await WEIGHTS[weight]();
  here.set(weight, set);
  return set;
}
export function packIcons(): void {
  setIconResolver((name, wanted) => {
    const weight = Object.hasOwn(WEIGHTS, wanted) ? wanted : 'regular';
    const set = here.get(weight);
    return set ? pick(set, name) : load(weight).then((s) => pick(s, name));
  });
  void load('regular');
}
