/**
 * Parts there is only one of, which live in something else: the pictures of a call are streams, held by its window. Whoever has one lends it
 * to the one view that is its place. In any other view the part says where it is.
 */
import type { JSX } from 'solid-js';

const lent = new Map<string, { view: string; make: () => JSX.Element }>();
export const lend = (name: string, view: string, make: () => JSX.Element): void => void lent.set(name, { view, make });
/** The part as it stands in this view, or nothing when this is not its place. */
export const borrow = (name: string, view: string): (() => JSX.Element) | undefined => { const it = lent.get(name); return it?.view === view ? it.make : undefined; };
