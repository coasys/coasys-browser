import assert from 'node:assert/strict';
import http from 'node:http';
import { register } from 'node:module';
import test from 'node:test';

register(new URL('./ts-resolve.mjs', import.meta.url), { parentURL: import.meta.url });

const { Rpc } = await import('../src/node/rpc.ts');

const TOKEN = 'secret-token-value';

test('a failed socket does not put the address or the token in the page error', async () => {
  let asked = '';
  const server = http.createServer();
  server.on('upgrade', (req, socket) => {
    asked = req.url ?? '';
    socket.destroy();
  });
  await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address();
  const rpc = new Rpc(`http://127.0.0.1:${port}`, TOKEN);
  const err = await rpc.call('agent.status').catch((e) => e);
  rpc.close();
  server.close();
  assert.equal(err.code, 0);
  assert.equal(err.message, 'No connection to the node');
  assert.equal(err.message.includes(TOKEN), false);
  assert.equal(err.message.includes(String(port)), false);
  assert.equal(/https?:|\/api\/v1\/ws/.test(err.message), false);
  assert.equal(asked.includes(`token=${TOKEN}`), true);
});
