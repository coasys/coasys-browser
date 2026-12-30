/** Data trees on the page, and the port between whoever reads them and a source. No DOM and no engine here. */

/** One node of a data tree: symbol, value, whether the value is a reference, children. */
export type Tree = [string, string | number | boolean | null, boolean, Tree[]];

/** The port (`source.rs`) on this side: a source written for the page. It answers at once, and calls `pokeAll` when it has more. */
export interface PageSource {
  /** `ask` is a question about the group at the address: `ASK`, its form is in `vocab.rs`. */
  open(address: string, ask?: Tree): Tree | null;
  /** `when`: it is seen at once, and sent when this says yes. With a no it was never sent, and is gone again. */
  act(action: Tree, when?: { until: Promise<boolean> }): Tree;
  /** What changed since a number: `[next, [address, tree] or [address, null, shape]]`. A `LAST` as the tree is the answer to a ticket. */
  changes(since: number): [number, Change[]];
  /** A model made these for the person: they say so from now on. */
  mark?(ids: string[], by: string): Promise<void> | void;
  /** Who is around changes many times a second, and no page is laid out for it: whoever draws it is told here, and by nothing else. */
  near?(look: () => void): () => void;
  /** SEAM(key-wait): the place is the one open on the page, or it has been left. */
  watchKey?(open: boolean): void;
}
export type Change = [string, Tree] | [string, null, string];

export const node = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
/** The question for one page of a group, or for the head alone with none. */
export const page = (from: number, many: number, ...more: Tree[]): Tree => node('ASK', null, ...more, node('FROM', from), node('LIMIT', many));
/** Only what is known already: nobody is asked for it. */
export const HEAD = node('ASK', null, node('LIMIT', 0));
export const part = (tree: Tree, symbol: string): Tree | undefined => tree[3].find((c) => c[0] === symbol);
export const textOf = (tree: Tree, symbol: string): string | undefined => {
  const v = part(tree, symbol)?.[1];
  return v === undefined || v === null ? undefined : String(v);
};
