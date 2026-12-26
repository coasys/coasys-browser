/**
 * Is the forecast right? For three callers (the operator, a grant with two capabilities, nobody) and
 * every method of the map: what `caller.ts` says the guard will answer, against what the executor
 * answers. Over a throwaway executor only (AD4M_WORLD).
 *
 * A method is called only where that is safe: when the forecast says "closed" (the executor should refuse
 * it before its handler runs), or when it is a read that is not long. Writes that are forecast open are
 * not called. Params are made up from the types, so that the executor gets as far as its guard.
 */
import { readFileSync } from 'node:fs';
import { may, whoIs } from '../web/src/node/caller.ts';
const map = JSON.parse(readFileSync(new URL('../web/src/node/map.json', import.meta.url), 'utf8'));
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));

function rpc(token) {
  const url = world.url;
  const ws = new WebSocket(`${url.replace('http', 'ws')}/api/v1/ws${token ? `?token=${token}` : ''}`);
  const waiting = new Map();
  let next = 0;
  ws.onmessage = (m) => { const d = JSON.parse(m.data); waiting.get(d.id)?.(d); waiting.delete(d.id); };
  const ready = new Promise((ok) => (ws.onopen = ok));
  const ask = async (type, params = {}) => { await ready; const id = `c${++next}`; return new Promise((ok) => { waiting.set(id, ok); setTimeout(() => ok({ error: { code: -1, message: 'no answer in 6 s' } }), 6000); ws.send(JSON.stringify({ id, type, params })); }); };
  return { url, ask, close: () => ws.close(), call: async (type, params) => { const d = await ask(type, params); if (d.error) throw d.error; return d.result; } };
}

const uuid = world.spaces.circle.uuid;
/** A value the type accepts, as far as the types say. */
function made(type, name = '', depth = 0) {
  type = type.replace(/ \| null$/, '');
  if (type === 'string') return /uuid/i.test(name) ? uuid : 'x';
  if (type === 'number' || type === 'bigint') return 0;
  if (type === 'boolean') return false;
  if (type.startsWith('Array<')) return [];
  const t = map.types[type];
  if (t?.oneOf) return t.oneOf[0];
  if (t?.fields && depth < 4) return Object.fromEntries(t.fields.filter((f) => !f.optional).map((f) => [f.name, made(f.type, f.name, depth + 1)]));
  return {};
}

const tally = {};
const wrong = [];
for (const [who, token] of [['operator', world.admin], ['grant', world.token], ['nobody', undefined]]) {
  const c = rpc(token);
  const caller = await whoIs(c, 'user.currentSession', map.methods);
  const t = (tally[who] = { 'closed, refused': 0, 'closed, but params refused first': 0, 'closed, BUT ANSWERED': 0, 'open read, answered': 0, 'open read, BUT REFUSED': 0, 'open read, no answer': 0, 'open write or long, not called': 0 });
  console.log(`${who}: ${caller.role}${caller.holds ? `, holds ${caller.holds.map((h) => `${h.domain}:${h.can.join('+')}`).join(' ')}` : ''}`);
  for (const [name, m] of Object.entries(map.methods)) {
    if (m.guard.kind === 'Inline') continue;
    const verdict = may(name, m, caller, m.guard.owner === 'Perspective' ? uuid : undefined);
    if (verdict.open && (!m.read || m.long)) { t['open write or long, not called']++; continue; }
    const d = await c.ask(name, m.params === 'Record<string, never>' ? {} : made(m.params));
    const code = d.error?.code ?? 200;
    const refused = code === 403 || code === 401 || (code === 404 && m.guard.kind === 'Owns');
    let how;
    if (!verdict.open) how = refused ? 'closed, refused' : code === 400 || code === 422 ? 'closed, but params refused first' : 'closed, BUT ANSWERED';
    else how = code === -1 ? 'open read, no answer' : code === 403 || code === 401 ? 'open read, BUT REFUSED' : 'open read, answered';
    t[how]++;
    if (/BUT/.test(how)) wrong.push(`${who} ${name}: forecast ${verdict.open ? 'open' : `closed (${verdict.what})`}, executor ${code} ${String(d.error?.message ?? '').slice(0, 110)}`);
  }
  c.close();
}
console.log(`\n| ${['', ...Object.keys(tally)].join(' | ')} |\n|${Array(Object.keys(tally).length + 1).fill('---').join('|')}|`);
for (const how of Object.keys(tally.operator)) console.log(`| ${how} | ${Object.values(tally).map((t) => t[how]).join(' | ')} |`);
console.log(wrong.length ? `\nforecast and executor disagree:\n${wrong.join('\n')}` : '\nforecast and executor agree wherever it was tried');
process.exit(0);
