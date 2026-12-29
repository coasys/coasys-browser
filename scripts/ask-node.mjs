/** A node asked from outside the page, by the names of its own calls: `const node = await ask(world.mira); await node('ai.models')`. */
export const ask = (who) => new Promise((ok, no) => {
  const line = new WebSocket(`${who.url.replace('http', 'ws')}/api/v1/ws?token=${encodeURIComponent(who.admin)}`);
  const open = new Map();
  let id = 0;
  line.onerror = () => no(new Error(`${who.url} does not answer`));
  line.onmessage = ({ data }) => { const a = JSON.parse(data); const it = open.get(a.id); if (it) open.delete(a.id), a.error ? it[1](new Error(a.error.message ?? JSON.stringify(a.error))) : it[0](a.result); };
  line.onopen = () => ok(Object.assign((type, params = {}) => new Promise((y, n) => { open.set(String(++id), [y, n]); line.send(JSON.stringify({ id: String(id), type, params })); }), { close: () => line.close() }));
});
