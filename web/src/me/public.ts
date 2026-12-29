/**
 * The public perspective, as Me may say it. The words a person reads are the one list `SAYS`.
 * The working of the diff is not here yet: the tests name it.
 */

export const DRAFT_NAME = 'ad4m://public-draft';
export const LOADED = 'ad4m://loaded-from';
export const KIND = 'ad4m://agent_kind';
export const BOT = 'ad4m://bot';

export const SAYS = {
  title: 'What everybody can read about me',
  lead: 'Everybody can read this.',
  empty: 'Nothing is written there yet.',
  edit: 'Edit as a place',
  draft: 'This is a draft.',
  seen: 'Others see: the version of',
  none: 'Others see: nothing yet.',
  meanwhile: 'The public one changed. Those links were taken in. Nothing you changed was overwritten.',
  publish: 'Publish',
  throw: 'Throw away changes',
  added: 'Added',
  gone: 'Goes',
  same: 'Nothing is added and nothing goes.',
  protect: 'The host needs this. Throw it away only if you mean to.',
  unsigned: 'This one has no signature the host can check. Others will not trust it.',
  tooBig: 'This is larger than a host will keep. Take something away, then publish.',
  name: 'Name',
  last: 'Last name',
  line: 'A line about you',
  picture: 'Picture',
  handle: 'Handle',
  kindBot: 'This is a program.',
  kind: 'Kind',
  ask: 'Publish this?',
  yes: 'Publish',
  no: 'Cancel',
  mean: 'Throw them away and publish',
  pictureOf: 'A picture',
  kept: 'The host did not keep it.',
  missing: 'The draft place has not arrived yet.',
} as const;

export interface Triple { source: string; predicate: string; target: string }
export interface Held { author?: string; timestamp?: string; proof?: { key?: string; signature?: string; valid?: boolean | null; invalid?: boolean | null; anchor?: string }; data: Triple }
export interface BaseNote { at: string; keys: string[]; sigs: string[]; meanwhile?: boolean }

export const keyOf = (_d: Triple): string => '';
export const isBook = (_d: Triple): boolean => false;
export const content = (links: readonly Held[]): Held[] => [...links];
export const diff = (_was: readonly Held[], _now: readonly Held[]): { added: Held[]; gone: Held[] } => ({ added: [], gone: [] });
export const protectedOf = (_links: readonly Held[]): Held[] => [];
export const lostProtected = (_from: readonly Held[], _to: readonly Held[]): Held[] => [];
export const needsWord = (_from: readonly Held[], _to: readonly Held[], _said = false): boolean => false;
export const merge = (_base: readonly Held[], _draft: readonly Held[], _live: readonly Held[]): { links: Held[]; took: { added: Held[]; gone: Held[] }; changed: boolean } => ({ links: [], took: { added: [], gone: [] }, changed: false });
export const tooBig = (_links: readonly Held[]): boolean => false;
export const wordsOf = (_link: Triple): { title: string; detail?: string } => ({ title: '' });
export const plainLines = (_links: readonly Held[]): { title: string; detail?: string }[] => [];
export const versionWhen = (_links: readonly Held[]): string | undefined => undefined;
export const barText = (_when: string | undefined, _meanwhile: boolean): string => '';
export const noteOf = (_links: readonly Held[]): BaseNote | undefined => undefined;
export const noteLink = (_note: BaseNote): Triple => ({ source: '', predicate: '', target: '' });
export const baseOf = (_note: BaseNote | undefined): Held[] => [];
export const noteFor = (_live: readonly Held[], _meanwhile = false): BaseNote => ({ at: '', keys: [], sigs: [] });
export const toSend = (_links: readonly Held[]): object[] => [];
export const unsigned = (_links: readonly Held[]): Held[] => [];
export const hostSaid = (_e: unknown): string => '';
