/**
 * The last place a child was seen. The plane holds one of these and asks it.
 * The map lives here, so a way out remains while the parent shows another view.
 */
export interface Link {
  child: string;
  /** Centre of the child, from the parent's centre, in parent diameters (-0.5 .. 0.5). */
  x: number;
  y: number;
  /** Diameter, or width, of the child in parent diameters. */
  d: number;
  /** How high it is for its width, when it is no circle. */
  r?: number;
  /** Its words are so much smaller. */
  scale?: number;
}

export class Known {
  private known = new Map<string, Link>();

  constructor(private world: {
    links(id: string): Link[];
    spot?(id: string, child: string): Link | undefined;
  }) {}

  /** The last known link is kept, so a way out exists while the parent shows another view. */
  link(parent: string, child: string): Link {
    const key = `${parent}>${child}`;
    const now = this.world.links(parent).find((l) => l.child === child);
    if (now) this.known.set(key, now);
    return now ?? this.world.spot?.(parent, child) ?? this.known.get(key) ?? { child, x: 0, y: 0, d: 0.3 };
  }

  /** Where a row was, before it has a frame of its own. */
  remember(parent: string, link: Link): void {
    this.known.set(`${parent}>${link.child}`, link);
  }
}
