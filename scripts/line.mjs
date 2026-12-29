/**
 * A line that takes its time, between a page and a throwaway executor: all that goes over it comes half of `ms` later, each way. And who
 * looks at it: what was asked, how long the executor had it, and how much came. The messages are read as they pass, nothing is changed but
 * that they are not packed. What is said here has no address and no token in it.
 */
import http from 'node:http';
import net from 'node:net';

const now = () => performance.timeOrigin + performance.now();
/** The messages of one direction of a WebSocket, as they come in pieces. */
function frames(told) {
  let had = Buffer.alloc(0);
  let parts = [];
  return (piece) => {
    had = had.length ? Buffer.concat([had, piece]) : piece;
    for (;;) {
      if (had.length < 2) return;
      let [size, at] = [had[1] & 127, 2];
      if (size === 126) { if (had.length < 4) return; size = had.readUInt16BE(2); at = 4; }
      else if (size === 127) { if (had.length < 10) return; size = Number(had.readBigUInt64BE(2)); at = 10; }
      const mask = had[1] & 128 ? had.subarray(at, (at += 4)) : undefined;
      if (had.length < at + size) return;
      let body = had.subarray(at, at + size);
      if (mask) { body = Buffer.from(body); for (let i = 0; i < body.length; i++) body[i] ^= mask[i & 3]; }
      const [last, what] = [had[0] & 128, had[0] & 15];
      had = had.subarray(at + size);
      if (what > 2) continue;
      parts.push(body);
      if (last) { const all = Buffer.concat(parts); parts = []; told(all); }
    }
  };
}

/** `log`: one entry for each question, `{ type, what, sent, answered, up, down }`, by this machine's clock at the executor's end; and events. */
export async function slowLine(url, port, ms) {
  const to = new URL(url);
  const self = { ms, log: [], events: [], bytes: { up: 0, down: 0 }, open: new Set() };
  const later = (f) => (self.ms ? setTimeout(f, self.ms / 2) : f());
  const server = http.createServer((q, a) => {
    later(() => {
      const on = http.request({ host: to.hostname, port: to.port, path: q.url, method: q.method, headers: { ...q.headers, host: to.host } }, (r) => { const all = []; r.on('data', (d) => all.push(d)); r.on('end', () => later(() => { a.writeHead(r.statusCode, r.headers); a.end(Buffer.concat(all)); })); });
      on.on('error', () => a.destroy());
      q.pipe(on);
    });
  });
  server.on('upgrade', (q, page) => {
    const node = net.connect(Number(to.port), to.hostname);
    for (const s of [page, node]) s.setNoDelay(true), self.open.add(s), s.on('close', () => self.open.delete(s));
    const waits = new Map();
    const asked = frames((m) => {
      let f; try { f = JSON.parse(m); } catch { return; }
      const p = f.params ?? {};
      const query = (() => { try { return JSON.parse(p.query_json ?? '{}'); } catch { return {}; } })();
      const what = [p.class_name, p.predicate, p.source && 'by source', p.target && 'by target', (p.fromDate ?? p.from_date) && 'since', ...Object.keys(query).filter((k) => query[k] !== undefined && !(k === 'where' && !Object.keys(query.where ?? {}).length)).map((k) => (['limit', 'offset'].includes(k) ? `${k} ${query[k]}` : k))].filter(Boolean).join(' ');
      if (f.type === 'ping') return;
      const one = { type: f.type, what, sent: now(), up: m.length };
      self.log.push(one);
      if (f.id !== undefined) waits.set(String(f.id), one);
    });
    const answered = frames((m) => {
      // The id stands at one end of the answer or the other: a large one is not read whole for it.
      const id = m.length < 4000 ? (() => { try { return JSON.parse(m).id; } catch { return undefined; } })() : /"id":"?([^",}]+)"?/.exec(m.subarray(0, 200).toString())?.[1] ?? /"id":"?([^",}]+)"?[^"]*}$/.exec(m.subarray(-200).toString())?.[1] ?? JSON.parse(m).id;
      const one = id === undefined || id === null ? undefined : waits.get(String(id));
      if (one) waits.delete(String(id)), Object.assign(one, { answered: now(), down: m.length });
      else self.events.push({ at: now(), down: m.length });
    });
    // Not packed: only so can it be read as it passes.
    const head = Object.entries(q.headers).filter(([k]) => k !== 'sec-websocket-extensions').map(([k, v]) => `${k}: ${k === 'host' ? to.host : v}`);
    node.on('connect', () => later(() => node.write(`GET ${q.url} HTTP/1.1\r\n${head.join('\r\n')}\r\n\r\n`)));
    let begun = false;
    let before = Buffer.alloc(0);
    node.on('data', (d) => {
      self.bytes.down += d.length;
      if (begun) answered(d);
      else {
        before = Buffer.concat([before, d]);
        const end = before.indexOf('\r\n\r\n');
        if (end >= 0) (begun = true), answered(before.subarray(end + 4));
      }
      later(() => page.writable && page.write(d));
    });
    page.on('data', (d) => { self.bytes.up += d.length; later(() => (asked(d), node.writable && node.write(d))); });
    // What nobody answers any more is over too.
    page.on('close', () => { for (const one of waits.values()) one.lost = true; });
    for (const [a, b] of [[page, node], [node, page]]) a.on('close', () => later(() => b.destroy())), a.on('error', () => b.destroy());
  });
  await new Promise((ok, no) => { server.once('error', no); server.listen(port, '127.0.0.1', ok); });
  return Object.assign(self, {
    url: `http://127.0.0.1:${port}`,
    /** The line breaks. */
    cut: () => { for (const s of self.open) s.destroy(); },
    close: () => { for (const s of self.open) s.destroy(); server.close(); server.closeAllConnections(); },
  });
}

const together = (list) => { const out = []; for (const [a, b] of list.filter(([x, y]) => y > x).sort((x, y) => x[0] - y[0])) { const last = out.at(-1); if (last && a <= last[1]) last[1] = Math.max(last[1], b); else out.push([a, b]); } return out; };
const long = (list) => list.reduce((n, [a, b]) => n + b - a, 0);
/**
 * Where the time between two moments went. `node`: the executor had at least one question. `line`: none was at the executor, and one was on
 * its way. `page`: nothing was asked. `rounds`: the longest chain of questions each of which was sent after another one was answered and had
 * come to the page. That says something only of a line that takes time: without one there is hardly a question that was sent before another's answer.
 */
export function where(line, from, to) {
  const half = line.ms / 2;
  const list = line.log.filter((q) => q.sent - half >= from - 1 && q.sent - half < to);
  const cut = (a, b) => [Math.max(from, a), Math.min(to, b)];
  const node = together(list.map((q) => cut(q.sent, q.answered ?? to)));
  const all = together(list.map((q) => cut(q.sent - half, (q.answered ?? to) + half)));
  const deep = [];
  for (const q of [...list].sort((a, b) => a.sent - b.sent)) deep.push([q, 1 + Math.max(0, ...deep.filter(([p]) => p.answered && p.answered + line.ms <= q.sent + 1).map(([, d]) => d))]);
  return { ms: Math.round(to - from), node: Math.round(long(node)), line: Math.round(long(all) - long(node)), page: Math.round(to - from - long(all)), asked: list.length, rounds: Math.max(0, ...deep.map(([, d]) => d)), kB: Math.round(list.reduce((n, q) => n + (q.down ?? 0), 0) / 1000), list };
}
