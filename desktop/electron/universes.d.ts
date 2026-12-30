export interface Universe {
  name: 'development' | 'staging' | 'production' | 'local';
  /** The name of the app where somebody reads it. The We app's production build is also called "Coasys": nothing here may be keyed by this name. */
  product: string;
  appId: string;
  /** In the home folder. */
  folder: string;
  /** The identity site people sign in on. */
  connect: string;
  /** Where the page is served. */
  page: string;
  release: boolean;
}
export type UniverseName = Universe['name'];
export const UNIVERSES: Readonly<Record<UniverseName, Universe>>;
export const RELEASES: readonly UniverseName[];
export function universe(name: string): Universe;
export function releaseUniverse(name: string): Universe;
export function fileName(row: Universe): string;
export function runningUniverse(from: { packaged: boolean; stamped?: unknown; env?: Record<string, string | undefined> }): UniverseName;
