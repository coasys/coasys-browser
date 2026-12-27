/** Data trees on the page, and the port between whoever reads them and a source. No DOM and no engine here. */

/** One node of a data tree: symbol, value, whether the value is a reference, children. */
export type Tree = [string, string | number | boolean | null, boolean, Tree[]];

/** The port (`source.rs`) on this side: a source written for the page. It answers at once, and calls `pokeAll` when it has more. */
export interface PageSource {
  open(address: string, from?: number, many?: number): Tree | null;
  act(action: Tree): Tree;
  /** What changed since a number: `[next, [address, tree] or [address, null, shape]]`. A `LAST` as the tree is the answer to a ticket. */
  changes(since: number): [number, Change[]];
}
export type Change = [string, Tree] | [string, null, string];

export const node = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
export const part = (tree: Tree, symbol: string): Tree | undefined => tree[3].find((c) => c[0] === symbol);
export const textOf = (tree: Tree, symbol: string): string | undefined => {
  const v = part(tree, symbol)?.[1];
  return v === undefined || v === null ? undefined : String(v);
};
