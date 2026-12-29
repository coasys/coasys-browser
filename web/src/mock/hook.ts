/** Where the mock-up `?mock=me` takes hold of the page. Empty, and so without any effect, when that is not in the address. */
export const mocked: {
  me?: () => { name: string; did: string; hue: number; picture?: string };
  /** One more name in the bar, behind Home: what is opened of me. */
  crumb?: () => string;
  press?: { me(): void; gear(): void; out(): boolean };
  /** How long the way into a place takes, in ms. */
  enter?: number;
  /** What the bar says of a call. */
  call?: () => { label: string; live: boolean; mine: boolean; back?: boolean } | null;
} = {};
