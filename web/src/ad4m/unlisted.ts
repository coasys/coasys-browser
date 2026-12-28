/**
 * Who is in a call from person to person and is not on the node's list of who is online. A node leaves its own first agent out
 * of that list for the others it hosts, and the client makes a line only to who is on it. But every message of a call names the
 * agent, whose signature the node checked, and their device: whoever speaks for this call is put on the list.
 */
interface Link { author?: string; proof?: { valid?: boolean | null }; data: { source: string; predicate?: string | null } }
export interface Signal { author?: string; proof?: { valid?: boolean | null }; data?: { links?: Link[] } }
/** As the client writes them (`Session.ts`, `MeshManager.ts`). */
const RTC = 'ad4m://session/rtc';
const IN_CALL = 'ad4m://session/in-call';
const BEATS = 'ad4m://session/in-call-beat';
/** They say that they are there every twenty seconds: three times missed. */
const GONE = 65_000;
const MOST = 50;

export class Unlisted {
  private heard = new Map<string, { did: string; at: number }>();
  constructor(private room: string, private me: () => string, private now = Date.now) {}

  hear(signal: Signal): void {
    const link = signal.data?.links?.[0];
    if (!link?.author || link.data.predicate !== RTC || !signal.proof?.valid || !link.proof?.valid || link.author !== signal.author || link.author === this.me()) return;
    try {
      const { device, message } = JSON.parse(link.data.source) as { device?: unknown; message?: { call?: unknown } };
      if (typeof device !== 'string' || !device || device.includes('#') || device.length > 200 || message?.call !== this.room) return;
      const peer = `${link.author}#${device}`;
      if (this.heard.has(peer) || this.heard.size < MOST) this.heard.set(peer, { did: link.author, at: this.now() });
    } catch { /* not from a call */ }
  }

  /** `up`: there is a line to this one, so they are there whether they say something or not. */
  add<T extends { did: string }>(online: T[], up: (peer: string) => boolean): T[] {
    const more = new Map<string, string[]>();
    for (const [peer, h] of this.heard) {
      if (up(peer)) h.at = this.now();
      if (this.now() - h.at >= GONE) this.heard.delete(peer);
      else if (!online.some((o) => o.did === h.did)) more.set(h.did, [...(more.get(h.did) ?? []), peer]);
    }
    const link = (source: string, predicate: string) => ({ data: { source, predicate, target: this.room } });
    return [...online, ...[...more].map(([did, peers]) => ({ did, status: { data: { links: peers.flatMap((p) => [link(p, IN_CALL), link(p, BEATS)]) } } }) as unknown as T)];
  }
}
