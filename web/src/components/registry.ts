/**
 * The libraries a view can take its parts from. A view names one by its address (`USES ( PREFIX we, ADDRESS builtin:we )`), and the
 * renderer finds the part here and nowhere else. What a library is made of is known in its own file under `libraries/`: no WE here.
 */
import type { JSX } from 'solid-js';
import type { Wish } from '../engine/trust';

/** One property of a part. `choices` are the words it can have; `open` when others are possible beside them. */
export interface Property { name: string; type: string; choices?: string[]; open?: boolean }
export interface Description {
  name: string;
  /** What it is, in one sentence. */
  about: string;
  properties: Property[];
  /** Takes what is said once for all parts of its library, for place and look (`Library.shared`). */
  design?: boolean;
  events: string[];
  /** The places for children that have a name. The others stand in it as they come. */
  slots: string[];
  /** What it needs around it, and draws a plain sentence without. */
  needs?: string;
  /** Only views that come with the browser may use it, and why. */
  trusted?: true;
  why?: string;
  /** A view from a space gets it when the person says yes to this. */
  asks?: string;
  /** Properties and places it has only for views that come with the browser. */
  withheld?: string[];
  /** How it is used, as the body of a view. Its prefixes are `we`, `coasys` and `html`. */
  example: string;
}
type Given = Record<string, unknown>;
/** What the person is asked for a part as a view uses it. `never`: it can not be had that way, and why. Nothing: there is nothing to ask. */
export type Asks = (given: Given) => Wish | { never: string } | undefined;
interface Common {
  trusted?: true;
  why?: string;
  asks?: Asks;
  /** What is drawn instead for a view from a space: a part that lies over the browser is drawn by the browser then (`theirs.tsx`). */
  theirs?: Part;
  /** What such a view can not say in another way. */
  fixed?: (given: Given) => Given;
  /** Events as the part calls them: a tree may write them small. */
  events?: readonly string[];
  /** The names a view from a space may give it. Without this list all that `safe.ts` lets through. */
  takes?: (name: string) => boolean;
  /** What stands in it stays in its own box, in a view from a space. */
  holds?: true;
}
export type ElementPart = Common & { kind: 'element'; tag: string; /** What is done to one before it is drawn. */ made?: (el: HTMLElement) => void };
export type SolidPart = Common & {
  kind: 'solid';
  component: (props: any) => JSX.Element;
  /** Properties that are given as children with that name as their `SLOT`. */
  slots?: readonly string[];
  /** Properties whose value is read before the part gets it. */
  reads?: Readonly<Record<string, (value: unknown) => unknown>>;
};
export type Part = ElementPart | SolidPart;

export interface Library {
  address: string;
  name: string;
  get(name: string): Part | undefined;
  list(): Description[];
  /** What the parts with `design` take beside their own properties. */
  shared?: Property[];
}

const known = new Map<string, Library>();
/** `also`: other addresses it is known by, from before. A view that names one of these goes on working. */
export function register(library: Library, also: string[] = []): void {
  for (const address of [library.address, ...also]) known.set(address, library);
}
export const find = (address: string, name: string): Part | undefined => known.get(address)?.get(name);
/** Each library once, in the order they came. */
export const libraries = (): Library[] => [...new Set(known.values())];

/** What a view from a space reads in the place of a part it may not have. */
export const refusal = (type: string, part: Part): string => `${type}: only for views that come with the browser. ${part.why ?? ''}`.trim();
