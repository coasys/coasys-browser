/** The node over its socket: `{ id, type, params }` out, `{ id, result }` or `{ id, error }` back. A line for several questions, or for one. */
/** The host takes the token in the address. `first` is for a host that reads it as the first message. Same as `web/src/node/rpc.ts`. */
const AUTH_PROTOCOL = 'ad4m.auth';
export async function line({ url, token, auth = 'query' }) {
  const first = auth === 'first' && token;
  const ws = first
    ? new WebSocket(`${url.replace(/^http/, 'ws')}/api/v1/ws`, [AUTH_PROTOCOL])
    : new WebSocket(`${url.replace(/^http/, 'ws')}/api/v1/ws?token=${encodeURIComponent(token)}`);
  const waiting = new Map();
  let next = 0;
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = () => no(new Error('the node does not answer')); });
  if (first) ws.send(JSON.stringify({ type: 'auth', token }));
  const over = (why) => { for (const w of waiting.values()) w.no(new Error(why)); waiting.clear(); };
  ws.onclose = () => over('the node closed the line');
  ws.onerror = () => over('the node does not answer');
  ws.onmessage = (m) => {
    const frame = JSON.parse(String(m.data));
    const w = waiting.get(frame.id);
    if (!w) return;
    waiting.delete(frame.id);
    if (frame.error) w.no(new Error(frame.error.message));
    else w.ok(frame.result);
  };
  return {
    /** `ms` 0: as long as it takes. */
    ask(type, params = {}, ms = 60_000) {
      const id = `host${++next}`;
      let late;
      const answer = new Promise((ok, no) => {
        waiting.set(id, { ok, no });
        if (ms) late = setTimeout(() => (waiting.delete(id), no(new Error('no answer'))), ms);
        ws.send(JSON.stringify({ id, type, params }));
      }).finally(() => clearTimeout(late));
      return { id, answer };
    },
    close: () => ws.close(),
  };
}
export async function ask(access, type, params = {}, ms = 60_000) {
  let l;
  try {
    l = await line(access);
    return await l.ask(type, params, ms).answer;
  } catch (e) {
    throw new Error(`${type}: ${e.message}`);
  } finally {
    l?.close();
  }
}
