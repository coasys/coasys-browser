import assert from 'node:assert/strict';
import { createServer, type AddressInfo } from 'node:net';
import { test } from 'node:test';
import { inspect } from 'node:util';
import { client } from '../src/ad4m/reader';
import { Rpc } from '../src/node/rpc';

const TOKEN = 'the-token-of-this-node';
/** An address of this machine where nothing listens. */
async function nobody(): Promise<string> {
  const server = createServer();
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address() as AddressInfo;
  await new Promise((ok) => server.close(ok));
  return `http://127.0.0.1:${port}`;
}
/** All that was written to the console, with what can be read off an event in it: its socket and that one's address. */
async function written(work: () => Promise<unknown>): Promise<string[]> {
  const kept = { error: console.error, warn: console.warn, info: console.info, log: console.log };
  const said: string[] = [];
  for (const k of Object.keys(kept) as (keyof typeof kept)[]) console[k] = (...all: unknown[]) => void all.forEach((a) => said.push(`${inspect(a, { depth: 6 })} ${(a as { target?: { url?: string } })?.target?.url ?? ''}`));
  try { await work(); } finally { Object.assign(console, kept); }
  return said;
}

test('a line of the client that fails: nothing the page writes has the token', async () => {
  const url = await nobody();
  const said = await written(async () => {
    const ad4m = client(url, TOKEN, new Set(['agent.me']));
    void Promise.resolve(ad4m.agent.me()).catch(() => {});
    await new Promise((ok) => setTimeout(ok, 300));
    ad4m.close();
  });
  assert.ok(said.some((s) => /WebSocket error/.test(s)), 'that it failed is still said');
  assert.deepEqual(said.filter((s) => s.includes(TOKEN)), []);
});

test('a line of the node that fails says where to, and not with what', async () => {
  const url = await nobody();
  const rpc = new Rpc(url, TOKEN);
  const why = await rpc.call('agent.me').catch((e: { message: string }) => e.message);
  rpc.close();
  assert.match(String(why), /No connection to http/);
  assert.ok(!String(why).includes(TOKEN));
});
