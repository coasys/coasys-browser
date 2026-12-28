/**
 * A model that is not one, for the checks: it speaks the wire of a model server and answers from a script, so that a real
 * executor runs a real session with it.   node scripts/fake-model.mjs <port> [<file with answers>]
 *
 * The last thing a person said decides. A line `CALL <tool> <json>` in it is a tool call, one after the other. Otherwise the
 * file is asked: `[ { "when": "<text in it>", "say": "…", "slow": ms } ]`, the first that fits. What it was given is kept at `/seen`.
 */
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
const [port, file] = process.argv.slice(2);
const seen = [];
const json = (res, body) => { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify(body)); };
createServer((req, res) => {
  if (req.url.endsWith('/models')) return json(res, { object: 'list', data: [{ id: 'scripted', object: 'model', owned_by: 'nobody' }] });
  if (req.url === '/seen') return json(res, seen);
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', async () => {
    const q = JSON.parse(body || '{}');
    const messages = q.messages ?? [];
    const last = messages.map((m) => m.role).lastIndexOf('user');
    const text = (m) => (typeof m?.content === 'string' ? m.content : (m?.content ?? []).map((c) => c.text ?? '').join(''));
    const said = text(messages[last]);
    const results = messages.slice(last + 1).filter((m) => m.role === 'tool').map(text);
    seen.push({ system: text(messages.find((m) => m.role === 'system')), said, results, tools: (q.tools ?? []).map((t) => t.function?.name), bytes: body.length });
    const calls = [...said.matchAll(/^CALL (\S+) (.*)$/gm)];
    const rule = calls.length ? undefined : JSON.parse(file ? readFileSync(file, 'utf8') : '[]').find((r) => said.includes(r.when));
    const next = calls[results.length];
    if (rule?.slow) await new Promise((r) => setTimeout(r, rule.slow));
    const message = next ? { role: 'assistant', content: null, tool_calls: [{ index: 0, id: `c${results.length}`, type: 'function', function: { name: next[1], arguments: next[2] } }] } : { role: 'assistant', content: calls.length ? `DONE\n${results.join('\n---\n')}` : (rule?.say ?? 'I have no answer for that.') };
    const head = { id: 'x', created: 0, model: 'scripted' };
    const usage = { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 };
    const finish_reason = next ? 'tool_calls' : 'stop';
    if (!q.stream) return json(res, { ...head, object: 'chat.completion', choices: [{ index: 0, message, finish_reason }], usage });
    res.setHeader('content-type', 'text/event-stream');
    res.write(`data: ${JSON.stringify({ ...head, object: 'chat.completion.chunk', choices: [{ index: 0, delta: message, finish_reason: null }] })}\n\n`);
    res.write(`data: ${JSON.stringify({ ...head, object: 'chat.completion.chunk', choices: [{ index: 0, delta: {}, finish_reason }], usage })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
}).listen(Number(port), '127.0.0.1');
