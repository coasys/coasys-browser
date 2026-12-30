/**
 * A socket for a node that is slow. The client of AD4M asks a silent line for a sign of life and drops it when none comes within
 * some 12 seconds, to open another. At a node that needs longer than that for each answer it never hears one. So for a while the sign
 * is given here: as long as nothing was heard at all yet, up to `MOST`, and then for as long as the line has shown that it takes. A question
 * that has not been answered is the same wait: the answer may be large, and that is not a dead line. A line that was
 * quick, and has nothing waiting, is judged as quickly as before.
 */
/** The client waits 3 seconds at the least, when it is in a hurry. */
const SIGN = 2500;
const MOST = 60_000;
/** So many times the longest wait there was is still no silence. */
const TIMES = 3;

export const patient = (Base: typeof WebSocket) =>
  class extends Base {
    private since = Date.now();
    private longest = 0;
    private heard = false;
    /** Questions sent, and not answered by a real message yet. */
    private owed = 0;
    constructor(url: string) {
      super(url);
      this.addEventListener('open', () => this.real());
      this.addEventListener('message', (e) => {
        if (!e.isTrusted) return;
        this.owed = 0;
        if (!this.heard) this.real();
        this.heard = true;
        this.since = Date.now();
      });
    }
    /** The way to the node, and its first answer: each says how long a wait is here. */
    private real(): void {
      this.longest = Math.max(this.longest, Date.now() - this.since);
      this.since = Date.now();
    }
    override send(data: string): void {
      super.send(data);
      const ping = data === '{"type":"ping"}';
      if (!ping) this.owed++;
      if (!ping) return;
      const { since, owed } = this;
      setTimeout(() => {
        const most = owed > 0 || !this.heard ? MOST : Math.min(MOST, TIMES * this.longest);
        if (this.readyState === 1 && this.since === since && Date.now() - since < most) this.dispatchEvent(new MessageEvent('message', { data: '{"type":"pong"}' }));
      }, SIGN);
    }
  };
