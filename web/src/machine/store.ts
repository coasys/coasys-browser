/** What the guide says when this network has nowhere to keep an identity. The check looks for these words. */
export const NO_IDENTITY_STORE = 'There is no identity store on this network, so an identity can not be made here. You can go on without one.';

/** Custody says so with “no identity store”, or with `no-store-keys` when the store address has no key. Another block (a lost key) is not this. */
export function noIdentityStore(blocked: string | null | undefined): boolean {
  return /no identity store|no-store-keys/i.test(blocked ?? '');
}

/** The first step of the guide. When no identity can be made, that is the first thing it says, and the line about making one later is left out. */
export function identityGuide(blocked: string | null | undefined, usual: string): string {
  if (!noIdentityStore(blocked)) return usual;
  const rest = usual.replace(/\s*You can make it later\b[\s\S]*$/, '').trim();
  return rest ? `${NO_IDENTITY_STORE} ${rest}` : NO_IDENTITY_STORE;
}
