/**
 * The executor's socket, with no knowledge of any method but the line's one interest: a frame `{ id, type, params }` out, an answer
 * `{ id, result }` or `{ id, error }` back, and frames without an id are events. A line that breaks is
 * opened again. What was asked on the old one is answered as lost, never sent twice.
 */
/** The close by which the node says that the token is over, or was never good. */
const REFUSED = 1008;

/** How the host takes the token of this line. */
export type LineAuth = 'query' | 'subprotocol';
/**
 * The host takes the token in the address (`query`). `subprotocol` offers `ad4m.auth` and
 * `ad4m.token.<token>`, and the address has none. That stays off until the executor answers
 * `ad4m.auth`. An old executor does not, and the browser then closes the socket.
 */
export const LINE_AUTH: LineAuth = 'query';
/** The protocol the executor names back. The token protocol is never that name. */
export const AUTH_PROTOCOL = 'ad4m.auth';

/** `lost`: it was sent, and the line broke before an answer came. Nobody knows whether it was done. */
export interface RpcError { code: number; message: string; lost?: boolean }

export class Rpc {
  /** How often each message went out: for the check. */
  readonly sent: Record<string, number> = {};
  private ws!: WebSocket;
  private waiting = new Map<string, { ok: (v: unknown) => void; no: (e: RpcError) => void }>();
  private next = 0;
  private ready!: Promise<void>;
  private heard = new Set<(type: string, payload: Record<string, unknown>) => void>();
  private back = new Set<() => void>();
  /** Whether the line is up, told when that changes. */
  private turns = new Set<(up: boolean) => void>();
  /** What each owner wants told. The executor keeps one interest per line and replaces it on every watch. */
  private interest = new Map<string, readonly string[]>();
  private interestSent = '[]';
  private told = false;
  /** Told of every call and its answer, whoever makes it. */
  asked?: (type: string, params: Record<string, unknown>, answer: Promise<unknown>) => void;
  private over = false;
  /** Why the node refused this token. While it is set no line is opened. */
  private refused?: string;
  private refusals = new Set<(why: string) => void>();
  private tries = 0;

  constructor(readonly url: string, private token: string | undefined, private auth: LineAuth = LINE_AUTH) {
    this.open();
  }
  private open(): void {
    const token = this.token;
    // The host needs the query form. `subprotocol` is the same line once the executor answers `ad4m.auth`.
    const sub = this.auth === 'subprotocol' && !!token;
    const at = `${this.url.replace(/^http/, 'ws')}/api/v1/ws${sub || !token ? '' : `?token=${encodeURIComponent(token)}`}`;
    const ws = (this.ws = sub ? new WebSocket(at, [AUTH_PROTOCOL, `ad4m.token.${token}`]) : new WebSocket(at));
    let up = false;
    this.ready = new Promise((ok, no) => {
      ws.onopen = () => {
        up = true;
        ok();
        if (this.tries) {
          this.sendInterest(true);
          for (const f of this.back) f();
        }
        this.tries = 0;
        for (const f of this.turns) f(true);
      };
      ws.onerror = () => no({ code: 0, message: `No connection to ${this.url}` });
    });
    this.ready.catch(() => {});
    ws.onmessage = (m) => {
      const frame = JSON.parse(String(m.data)) as { id?: string; type?: string; result?: unknown; error?: RpcError };
      const call = frame.id === undefined ? undefined : this.waiting.get(frame.id);
      if (call) {
        this.waiting.delete(frame.id!);
        if (frame.error) call.no(frame.error);
        else call.ok(frame.result);
      } else if (frame.type) for (const f of this.heard) f(frame.type, frame as Record<string, unknown>);
    };
    ws.onclose = (e?: CloseEvent) => {
      for (const call of this.waiting.values()) call.no({ code: 0, message: 'The connection closed before an answer came', lost: true });
      this.waiting.clear();
      if (up && !this.over) for (const f of this.turns) f(false);
      // Of the token this line had: with another one by now the next line says what holds for that.
      if (!this.over && e?.code === REFUSED && token === this.token) {
        this.refused = e.reason || 'the token was refused';
        for (const f of this.refusals) f(this.refused);
        return;
      }
      // One that never opened is refused, not lost: only a line that worked is worth another try.
      if (this.over || (!up && !this.tries)) return;
      setTimeout(() => this.over || this.refused || this.open(), Math.min(15_000, 500 * 2 ** this.tries++));
    };
  }

  call(type: string, params: Record<string, unknown> = {}): Promise<unknown> {
    return this.begin(type, params).answer;
  }
  /** The same with the id it goes under, for who may want to stop it. */
  begin(type: string, params: Record<string, unknown> = {}): { id: string; answer: Promise<unknown> } {
    const id = `n${++this.next}`;
    const answer = this.ask(id, type, params);
    this.asked?.(type, params, answer);
    return { id, answer };
  }
  private async ask(id: string, type: string, params: Record<string, unknown>): Promise<unknown> {
    await this.ready;
    this.sent[type] = (this.sent[type] ?? 0) + 1;
    return new Promise((ok, no) => {
      if (this.ws.readyState !== WebSocket.OPEN) return no({ code: 0, message: 'The connection is closed at the moment' });
      this.waiting.set(id, { ok, no });
      this.ws.send(JSON.stringify({ id, type, params }));
    });
  }
  /** What is not words goes by a request of its own. */
  async post(path: string, body: ArrayBuffer, headers: Record<string, string>): Promise<void> {
    const r = await fetch(`${this.url}${path}`, { method: 'POST', body, headers: { 'Content-Type': 'application/octet-stream', ...headers, ...(this.token ? { Authorization: `Bearer ${this.token}` } : {}) } });
    if (r.ok) return;
    const text = await r.text().catch(() => '');
    let said = text;
    try { said = String((JSON.parse(text) as { error?: unknown }).error ?? text); } catch { /* not in that form */ }
    throw { code: r.status, message: said.replace(/^All streams failed: [\w-]+: /, '').slice(0, 200) || `the node answered ${r.status}` } satisfies RpcError;
  }
  /** A page of the node that is text and no message. */
  async text(path: string): Promise<string> {
    const r = await fetch(this.url + path, { headers: this.token ? { Authorization: `Bearer ${this.token}` } : {} });
    if (!r.ok) throw { code: r.status, message: await r.text() } satisfies RpcError;
    return r.text();
  }
  on(heard: (type: string, payload: Record<string, unknown>) => void): void {
    this.heard.add(heard);
  }
  /** The line is another: what was watched has to be asked for again. */
  onBack(again: () => void): void {
    this.back.add(again);
  }
  onLine(turns: (up: boolean) => void): void {
    this.turns.add(turns);
  }
  /**
   * One owner names the types it wants. The line is told their union (`events.watch`, each type `null`),
   * and the same union is not sent twice. A line that comes back is told again here. When nothing is
   * wanted any more, `events.unwatch` (the map has it).
   */
  watch(owner: string, types: string[]): () => void {
    const mine = [...new Set(types)];
    this.interest.set(owner, mine);
    this.sendInterest(false);
    let on = true;
    return () => {
      if (!on) return;
      on = false;
      if (this.interest.get(owner) !== mine) return;
      this.interest.delete(owner);
      this.sendInterest(false);
    };
  }
  private sendInterest(again: boolean): void {
    const types = [...new Set([...this.interest.values()].flat())].sort();
    const key = JSON.stringify(types);
    if (!again && key === this.interestSent) return;
    this.interestSent = key;
    if (!types.length) {
      if (!this.told) return;
      this.told = false;
      void this.call('events.unwatch').catch(() => {});
      return;
    }
    this.told = true;
    void this.call('events.watch', Object.fromEntries(types.map((t) => [t, null]))).catch(() => {});
  }
  /** Told when the node refuses the token, also when it has done so already. */
  onRefused(refused: (why: string) => void): void {
    this.refusals.add(refused);
    if (this.refused) refused(this.refused);
  }
  /** The next line opens with this token. After a refusal it opens now. */
  renew(token: string): void {
    const again = this.refused !== undefined && token !== this.token;
    this.token = token;
    if (!again || this.over) return;
    this.refused = undefined;
    this.tries ||= 1;
    this.open();
  }
  /** For the check: a line that breaks. */
  cut(): void {
    this.ws.close();
  }
  close(): void {
    this.over = true;
    this.ws.close();
  }
}
