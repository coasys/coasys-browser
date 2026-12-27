/** One question to the node over its socket: `{ id, type, params }` out, `{ id, result }` or `{ id, error }` back. */
export function ask({ url, token }, type, params = {}, ms = 60_000) {
  return new Promise((ok, no) => {
    const ws = new WebSocket(`${url.replace(/^http/, 'ws')}/api/v1/ws?token=${encodeURIComponent(token)}`);
    const over = (f, v) => (clearTimeout(late), ws.close(), f(v));
    const late = setTimeout(() => over(no, new Error(`${type}: no answer`)), ms);
    ws.onopen = () => ws.send(JSON.stringify({ id: 'host', type, params }));
    ws.onerror = () => over(no, new Error(`${type}: the node does not answer`));
    ws.onclose = () => over(no, new Error(`${type}: the node closed the line`));
    ws.onmessage = (m) => {
      const frame = JSON.parse(String(m.data));
      if (frame.id !== 'host') return;
      if (frame.error) over(no, new Error(`${type}: ${frame.error.message}`));
      else over(ok, frame.result);
    };
  });
}
