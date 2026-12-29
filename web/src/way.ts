/** How far the way to a node is, for the page to show. */
export interface Way {
  /** `looking`: it is not known yet whether somebody is signed in. `going`: somebody is, and the node has not answered. */
  now: 'looking' | 'out' | 'going' | 'in';
  /** The node it goes to. `out`: the one it was last. */
  host?: string;
  slow?: boolean;
  /** `in`: the node was there and does not answer now. */
  away?: boolean;
}
export const doorway = {
  way: { now: 'looking' } as Way,
  /** It is another now. */
  heard: () => {},
  /** Inside a press, for who is not signed in: the page of the Coasys ID opens at once, and asks there what there is to ask. */
  begin: () => {},
  /** Inside a press: at the node it is about, without asking which. */
  signIn: () => {},
  /** Inside a press: the same, to write too, also where one is signed in already. Whether that became another sign-in. */
  anew: (): Promise<boolean> => Promise.resolve(false),
  /** Asks for a node. */
  other: () => {},
  /** Out, and the node is forgotten. */
  change: () => {},
  /** Asks first, unless that was done. `another`: then the sign-in is offered again, for another ID. */
  logOut: (_another?: boolean, _asked?: boolean): void => {},
  /** Set by the page: whether I am in a call, which the question says. */
  inCall: (): boolean => false,
};
