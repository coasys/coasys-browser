// from coasys/we, packages/graph-system/layouts/src/deterministic.ts, commit 0e712f95e42fa90fca82027ca8384b94241f9deb, MIT
// Types the tree layout reads, from packages/graph-system/protocol/src/layout.ts, same commit.

export interface Point { x: number; y: number }
/** A node's placement. `fixed` means the user pinned it and the layout must not move it. */
export interface Placement extends Point { fixed?: boolean }
export interface TreeNode { id: string }
export interface TreeEdge { id: string; source: string; target: string; type?: string }
export interface LayoutInput {
  nodes: TreeNode[];
  edges: TreeEdge[];
  previous?: ReadonlyMap<string, Placement>;
  containment?: ReadonlyMap<string, string[]>;
  viewport: { width: number; height: number };
  sizes?: ReadonlyMap<string, { width: number; height: number }>;
}
export type EdgeSide = 'n' | 'e' | 's' | 'w';
export interface LayoutRoute { source?: EdgeSide; target?: EdgeSide; shift?: { source: number; target: number } }
export interface Bounds { minX: number; minY: number; maxX: number; maxY: number }
export interface LayoutRegion { id: string; label?: string; bounds: Bounds; caption?: string }
export interface LayoutResult { positions: Map<string, Placement>; routes?: Map<string, LayoutRoute>; regions?: LayoutRegion[] }
export interface Layout { id: string; description?: string; init(input: LayoutInput): LayoutResult; stop?(): void }

/** Roots are nodes nothing points at; failing that, the first node, so a cycle still draws. */
function findRoots(input: LayoutInput): string[] {
  const hasParent = new Set(input.edges.map((edge) => edge.target));
  const roots = input.nodes.filter((node) => !hasParent.has(node.id)).map((node) => node.id);
  if (roots.length) return roots;
  return input.nodes.length ? [input.nodes[0].id] : [];
}

/**
 * Breadth-first levels from a set of roots.
 *
 * Breadth-first rather than depth-first because a node reachable at depth 2 and depth 5 belongs on
 * the shallower row — otherwise the traversal order decides the drawing, and the same graph lays out
 * differently depending on which edge happened to be read first.
 */
function levelise(input: LayoutInput, roots: string[]): Map<string, number> {
  const children = new Map<string, string[]>();
  for (const edge of input.edges) {
    const list = children.get(edge.source);
    if (list) list.push(edge.target);
    else children.set(edge.source, [edge.target]);
  }

  const depth = new Map<string, number>();
  const queue: string[] = [];
  for (const root of roots) {
    depth.set(root, 0);
    queue.push(root);
  }
  for (let head = 0; head < queue.length; head += 1) {
    const id = queue[head];
    const next = (depth.get(id) ?? 0) + 1;
    for (const child of children.get(id) ?? []) {
      if (depth.has(child)) continue;
      depth.set(child, next);
      queue.push(child);
    }
  }
  // Anything unreachable from a root still has to go somewhere; a trailing row beats not drawing it.
  const maxDepth = Math.max(0, ...depth.values());
  for (const node of input.nodes) if (!depth.has(node.id)) depth.set(node.id, maxDepth + 1);
  return depth;
}

function groupByLevel(depth: Map<string, number>): Map<number, string[]> {
  const levels = new Map<number, string[]>();
  for (const [id, level] of depth) {
    const row = levels.get(level);
    if (row) row.push(id);
    else levels.set(level, [id]);
  }
  return levels;
}

export interface TreeLayoutOptions {
  /** Gap between levels. */
  levelGap?: number;
  /** Gap between siblings on a level. */
  siblingGap?: number;
  direction?: 'down' | 'right';
  /**
   * How a node's rank is found. `shortest` (the default) puts it on the first rank a root reaches it
   * by; `longest` puts it after the last thing that leads to it — the rank a dependency chain needs,
   * where a task belongs after its slowest prerequisite, not its quickest.
   */
  rank?: 'shortest' | 'longest';
  /**
   * Name each rank, and draw it as a region behind its nodes: `"Step {n}"` numbers them from 1. For a
   * layered drawing whose ranks mean something — steps, stages, generations.
   */
  levelLabel?: string;
  /**
   * `start` lines boxes up by their leading edge on the rank (`right`: their left edge) rather than
   * centring them, using their drawn sizes — chips of different widths then read as a column.
   */
  align?: 'centre' | 'start';
  /**
   * `spread`: a line to a later rank leaves its source's far face and enters its target's near face,
   * lines that share a face spread along it rather than meeting at one point; a line back to an earlier
   * rank arcs over the top, and one within a rank joins the faces that face. Pair with `curve: 'smooth'`.
   */
  ports?: 'spread';
}

/** Ranks by the longest path from a root: a node comes after everything that leads to it. */
function longestRanks(input: LayoutInput): Map<string, number> {
  const incoming = new Map<string, string[]>();
  for (const edge of input.edges) incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), edge.source]);
  const depth = new Map<string, number>();
  const visiting = new Set<string>();
  const rankOf = (id: string): number => {
    const known = depth.get(id);
    if (known !== undefined) return known;
    if (visiting.has(id)) return 0; // a cycle: break it here rather than recurse forever
    visiting.add(id);
    const parents = incoming.get(id) ?? [];
    const rank = parents.length ? Math.max(...parents.map((parent) => rankOf(parent) + 1)) : 0;
    visiting.delete(id);
    depth.set(id, rank);
    return rank;
  };
  for (const node of input.nodes) rankOf(node.id);
  return depth;
}

/**
 * Order each row so its edges cross as little as possible.
 *
 * Without this a layered graph is only *layered* — rows are correct and the lines between them are a
 * tangle, because a node's position in its row is whatever order the traversal happened to reach it.
 * The barycentre heuristic is the standard fix and most of what a full layered engine buys you: sort
 * each row by the mean position of its neighbours in the row above, sweep down, then up, repeat.
 *
 * A few sweeps get most of the benefit; this is not Sugiyama, and when `tree` visibly fails on real
 * data the answer is to adapt dagre or ELK rather than to grow this function.
 */
function reduceCrossings(levels: Map<number, string[]>, input: LayoutInput, sweeps = 4): Map<number, string[]> {
  const above = new Map<string, string[]>();
  const below = new Map<string, string[]>();
  for (const edge of input.edges) {
    (above.get(edge.target) ?? above.set(edge.target, []).get(edge.target)!).push(edge.source);
    (below.get(edge.source) ?? below.set(edge.source, []).get(edge.source)!).push(edge.target);
  }

  const ordered = new Map(levels);
  const indexIn = (row: string[]) => new Map(row.map((id, i) => [id, i]));

  const sortRow = (row: string[], neighbourRow: string[], neighbours: Map<string, string[]>) => {
    const position = indexIn(neighbourRow);
    const barycentre = (id: string): number => {
      const linked = (neighbours.get(id) ?? []).map((other) => position.get(other)).filter((p) => p !== undefined);
      // A node with no neighbour in the adjacent row has no opinion; leaving it where it is keeps the
      // sort stable rather than dragging it to one end.
      if (!linked.length) return row.indexOf(id);
      return linked.reduce((sum, p) => sum + p, 0) / linked.length;
    };
    return [...row].sort((a, b) => barycentre(a) - barycentre(b) || a.localeCompare(b));
  };

  const depths = [...ordered.keys()].sort((a, b) => a - b);
  for (let sweep = 0; sweep < sweeps; sweep += 1) {
    // Down: each row settles against the one above it.
    for (let i = 1; i < depths.length; i += 1) {
      const row = ordered.get(depths[i])!;
      ordered.set(depths[i], sortRow(row, ordered.get(depths[i - 1])!, above));
    }
    // Up: and then against the one below, which is what resolves the rows the downward pass fixed early.
    for (let i = depths.length - 2; i >= 0; i -= 1) {
      const row = ordered.get(depths[i])!;
      ordered.set(depths[i], sortRow(row, ordered.get(depths[i + 1])!, below));
    }
  }
  return ordered;
}

/**
 * Keep a parent's children next to each other.
 *
 * The protocol passes a containment tree and this used to ignore it, so an expanded collection's
 * children scattered across their row wherever crossing-reduction put them. Grouping by parent first
 * means a group reads as a group; ordering *within* each group is still the barycentre's job.
 */
function groupByParent(row: string[], containment: ReadonlyMap<string, string[]> | undefined): string[] {
  if (!containment?.size) return row;
  const parentOf = new Map<string, string>();
  for (const [parent, children] of containment) {
    for (const child of children) parentOf.set(child, parent);
  }
  if (!row.some((id) => parentOf.has(id))) return row;

  const groups = new Map<string, string[]>();
  for (const id of row) {
    const key = parentOf.get(id) ?? `\u0000${id}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(id);
  }
  return [...groups.values()].flat();
}

/** Layered hierarchy — the right shape for containment, org charts and dependency chains. */
export function treeLayout(rawOptions?: Record<string, unknown>): Layout {
  const options = { levelGap: 120, siblingGap: 90, direction: 'down', ...(rawOptions as TreeLayoutOptions) };
  return {
    id: 'tree',
    description: 'Layered hierarchy with barycentre crossing reduction; groups children under their parent.',
    init(input): LayoutResult {
      const ranks = options.rank === 'longest' ? longestRanks(input) : levelise(input, findRoots(input));
      const levels = reduceCrossings(groupByLevel(ranks), input);
      const positions = new Map<string, Placement>();
      const widest = Math.max(1, ...[...levels.values()].map((row) => row.length));
      const right = options.direction === 'right';
      const extent = (id: string) => {
        const size = input.sizes?.get(id);
        return size ? (right ? size.width : size.height) : 0;
      };
      const regions: LayoutRegion[] = [];
      const across = (id: string) => {
        const size = input.sizes?.get(id);
        return size ? (right ? size.height : size.width) : 0;
      };
      // With named levels the ranks are columns, so a rank is as far from the next as its widest box
      // needs: a band holds its boxes with room to spare, and the gap between bands stays clear.
      const pad = 10;
      const bandGap = 10;
      const broadest = Math.max(0, ...[...levels.values()].flat().map(extent));
      const step = options.levelLabel ? Math.max(options.levelGap, broadest + pad * 2 + bandGap) : options.levelGap;
      const sorted = [...levels].sort((a, b) => a[0] - b[0]);

      for (const [level, unordered] of sorted) {
        const row = groupByParent(unordered, input.containment);
        const along = level * step;
        const deepest = Math.max(0, ...row.map(extent));
        row.forEach((id, index) => {
          // Centre each row against the widest, so the tree is symmetrical rather than left-ragged.
          const offset = (index - (row.length - 1) / 2) * options.siblingGap + (widest * options.siblingGap) / 2;
          const shift = options.align === 'start' && !options.levelLabel ? (extent(id) - deepest) / 2 : 0;
          positions.set(id, right ? { x: along + shift, y: offset } : { x: offset, y: along + shift });
        });
      }
      if (options.levelLabel) {
        // Equal bands, one per rank and a gap apart, each centred on its rank and as deep as the boxes
        // in all of them reach, with room above for the name.
        const header = 26;
        let min = Infinity;
        let max = -Infinity;
        for (const [id, at] of positions) {
          const centre = right ? at.y : at.x;
          min = Math.min(min, centre - across(id) / 2);
          max = Math.max(max, centre + across(id) / 2);
        }
        const band = broadest + pad * 2;
        for (const [level] of sorted) {
          const from = level * step - band / 2;
          const to = from + band;
          const span = { min: min - pad - header, max: max + pad };
          regions.push({
            id: `level:${level}`,
            label: options.levelLabel.replace('{n}', String(level + 1)),
            caption: 'header',
            bounds: right
              ? { minX: from, maxX: to, minY: span.min, maxY: span.max }
              : { minX: span.min, maxX: span.max, minY: from, maxY: to },
          });
        }
      }
      const routes = options.ports === 'spread' ? spreadPorts(input, positions, right, across, ranks) : undefined;
      return {
        positions: keepFixed(positions, input),
        ...(regions.length ? { regions } : {}),
        ...(routes ? { routes } : {}),
      };
    },
  };
}

/**
 * A line forward, to a later rank, leaves its source's far face and enters its target's near face, and
 * where several share a face they are spread along it in the order of the nodes at their other ends, so
 * none cross at the face and none share a point on it.
 *
 * Only forward. Pinned the same way, a line to a node in the same rank — or an earlier one — had to
 * leave away from its target and turn all the way round to come in from the far side. A line within a
 * rank is left unpinned, so the engine joins the faces the two nodes turn to each other; a line back to
 * an earlier rank leaves and enters over the top (the left, running down), an arc clear of the ranks
 * between rather than a loop through them.
 */
function spreadPorts(
  input: LayoutInput,
  positions: Map<string, Placement>,
  right: boolean,
  across: (id: string) => number,
  ranks: Map<string, number>,
): Map<string, LayoutRoute> {
  const routes = new Map<string, LayoutRoute>();
  const lateral = (id: string) => {
    const at = positions.get(id);
    return at ? (right ? at.y : at.x) : 0;
  };
  const spread = (ids: { edge: string; other: string }[], node: string) => {
    const sorted = [...ids].sort((a, b) => lateral(a.other) - lateral(b.other));
    const room = Math.max(0, across(node) - 12);
    const pitch = sorted.length > 1 ? Math.min(7, room / (sorted.length - 1)) : 0;
    return new Map(sorted.map((s, i) => [s.edge, (i - (sorted.length - 1) / 2) * pitch]));
  };
  const rankOf = (id: string) => ranks.get(id) ?? 0;
  const forward = input.edges.filter((edge) => rankOf(edge.target) > rankOf(edge.source));
  const outgoing = new Map<string, { edge: string; other: string }[]>();
  const incoming = new Map<string, { edge: string; other: string }[]>();
  for (const edge of forward) {
    outgoing.set(edge.source, [...(outgoing.get(edge.source) ?? []), { edge: edge.id, other: edge.target }]);
    incoming.set(edge.target, [...(incoming.get(edge.target) ?? []), { edge: edge.id, other: edge.source }]);
  }
  const leave = new Map([...outgoing].flatMap(([node, ids]) => [...spread(ids, node)]));
  const enter = new Map([...incoming].flatMap(([node, ids]) => [...spread(ids, node)]));
  for (const edge of forward) {
    routes.set(edge.id, {
      source: right ? 'e' : 's',
      target: right ? 'w' : 'n',
      shift: { source: leave.get(edge.id) ?? 0, target: enter.get(edge.id) ?? 0 },
    });
  }
  for (const edge of input.edges) {
    if (rankOf(edge.target) >= rankOf(edge.source)) continue;
    routes.set(edge.id, { source: right ? 'n' : 'w', target: right ? 'n' : 'w' });
  }
  return routes;
}

/** A user-pinned node stays where it was put, whatever the layout would prefer. */
function keepFixed(positions: Map<string, Placement>, input: LayoutInput): Map<string, Placement> {
  if (!input.previous) return positions;
  for (const [id, previous] of input.previous) {
    if (previous.fixed && positions.has(id)) positions.set(id, previous);
  }
  return positions;
}
