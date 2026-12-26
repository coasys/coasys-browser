/**
 * The executor's socket, with no knowledge of any method: a frame `{ id, type, params }` out, an answer
 * `{ id, result }` or `{ id, error }` back, and frames without an id are events.
 */
export interface RpcError { code: number; message: string }

export class Rpc {
  /** How often each message went out: for the check. */
  readonly sent: Record<string, number> = {};
  private ws: WebSocket;
  private waiting = new Map<string, { ok: (v: unknown) => void; no: (e: RpcError) => void }>();
  private next = 0;
  private ready: Promise<void>;
  private heard = new Set<(type: string, payload: Record<string, unknown>) => void>();

  constructor(readonly url: string, token: string | undefined) {
    const at = `${url.replace(/^http/, 'ws')}/api/v1/ws${token ? `?token=${encodeURIComponent(token)}` : ''}`;
    this.ws = new WebSocket(at);
    this.ready = new Promise((ok, no) => {
      this.ws.onopen = () => ok();
      this.ws.onerror = () => no({ code: 0, message: `No connection to ${url}` });
    });
    this.ready.catch(() => {});
    this.ws.onmessage = (m) => {
      const frame = JSON.parse(String(m.data)) as { id?: string; type?: string; result?: unknown; error?: RpcError };
      const call = frame.id === undefined ? undefined : this.waiting.get(frame.id);
      if (call) {
        this.waiting.delete(frame.id!);
        if (frame.error) call.no(frame.error);
        else call.ok(frame.result);
      } else if (frame.type) for (const f of this.heard) f(frame.type, frame as Record<string, unknown>);
    };
    this.ws.onclose = () => {
      for (const call of this.waiting.values()) call.no({ code: 0, message: 'The connection closed' });
      this.waiting.clear();
    };
  }

  async call(type: string, params: Record<string, unknown> = {}): Promise<unknown> {
    await this.ready;
    const id = `n${++this.next}`;
    this.sent[type] = (this.sent[type] ?? 0) + 1;
    return new Promise((ok, no) => {
      this.waiting.set(id, { ok, no });
      this.ws.send(JSON.stringify({ id, type, params }));
    });
  }
  on(heard: (type: string, payload: Record<string, unknown>) => void): void {
    this.heard.add(heard);
  }
  close(): void {
    this.ws.close();
  }
}
