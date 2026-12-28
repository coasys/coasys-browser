/** Whether a node can pass a call on: that needs an address for sound and pictures which those in the call can reach. */
export interface Passing { bindAddress?: string; advertisedAddress?: string }
const here = (host: string): boolean => /^(127\.|localhost$|\[?::1\]?$|\[?::ffff:127\.)/i.test(host);

/**
 * Known beforehand only where it is sure: it listens on its own computer alone and names no other address, and this page asks
 * it from elsewhere. Any other address may be reached or not, which the call finds out.
 */
export function shut(s: Passing | undefined, url: string): boolean {
  const at = s?.bindAddress?.replace(/:\d+$/, '');
  return Boolean(at && here(at) && !s!.advertisedAddress && !here(new URL(url).hostname));
}
