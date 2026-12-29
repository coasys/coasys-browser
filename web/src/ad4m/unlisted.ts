/**
 * Who is in a call from person to person and is not on the node's list of who is online. A node leaves its own first agent out
 * of that list for the others it hosts, and the client makes a line only to who is on it. But every message of a call names the
 * agent, whose signature the node checked, and their device: whoever speaks for this call is put on the list.
 *
 * The list is also behind at times: of somebody at another node it can still say the call before. What they send meanwhile is
 * held by the client only until it next reads the list, and dropped when they are not on it: their offer is lost, and there is
 * no sound till the line is repaired, after 10 s and more. So whoever speaks for this call and was never listed for it is
 * put into what the list says of them too.
 */
interface Link { author?: string; proof?: { valid?: boolean | null }; data: { source: string; predicate?: string | null } }
export interface Signal { author?: string; proof?: { valid?: boolean | null }; data?: { links?: Link[] } }
/** As the client writes them (`Session.ts`, `MeshManager.ts`). */
const RTC = 'ad4m://session/rtc';
const IN_CALL = 'ad4m://session/in-call';
const BEATS = 'ad4m://session/in-call-beat';
/** They say that they are there every twenty seconds: three times missed. */
const GONE = 65_000;
/** So long after they were last heard the list may still be behind. */
const BEHIND = 30_000;
const MOST = 50;

export class Unlisted {
  private heard = new Map<string, { did: string; at: number }>();
  /** Who the list has named in this call: what it says of them from then on holds. */
  private listed = new Set<string>();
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
  add<T extends { did: string; status?: unknown }>(online: T[], up: (peer: string) => boolean): T[] {
    type Status = { data?: { links?: { data: { source: string; predicate?: string | null; target?: string } }[] } } | undefined;
    const links = (o: T) => (o.status as Status)?.data?.links ?? [];
    for (const o of online) for (const { data } of links(o)) if (data.predicate === IN_CALL && data.target === this.room) this.listed.add(data.source);
    const more = new Map<string, string[]>();
    for (const [peer, h] of this.heard) {
      if (up(peer)) h.at = this.now();
      const there = online.some((o) => o.did === h.did);
      if (this.now() - h.at >= GONE) this.heard.delete(peer);
      else if (!there || (!this.listed.has(peer) && this.now() - h.at < BEHIND)) more.set(h.did, [...(more.get(h.did) ?? []), peer]);
    }
    const link = (source: string, predicate: string) => ({ data: { source, predicate, target: this.room } });
    const of = (peers: string[]) => peers.flatMap((p) => [link(p, IN_CALL), link(p, BEATS)]);
    const all = online.map((o) => {
      const peers = more.get(o.did);
      if (!peers) return o;
      more.delete(o.did);
      const status = o.status as Status;
      return { ...o, status: { ...status, data: { ...status?.data, links: [...links(o), ...of(peers)] } } };
    });
    return [...all, ...[...more].map(([did, peers]) => ({ did, status: { data: { links: of(peers) } } }) as unknown as T)];
  }
}
