/**
 * A throwaway node with a person's identity, for the door: AD4M's own identity store and test holder, and
 * the executor of `ad4m-world.mjs`, all on 127.0.0.1. Nothing of coasys.id is asked.
 *
 *   AD4M_TOOLS   folder of the built `identity-store`, `examples/holder` and `ad4m-executor`
 *   AD4M_SITE    folder of the built `identity-wasm` package: what coasys.id signs with
 *   AD4M_WORLD   an empty folder
 *   AD4M_STORE_PORT   where the identity store listens, when the port after AD4M_PORT is taken
 */
import { spawn } from 'node:child_process';
import { mkdirSync, readFileSync } from 'node:fs';
import readline from 'node:readline';
import { Ad4mClient } from './lib.mjs';

const run = (args, env) => new Promise((r) => spawn(process.execPath, args, { env, stdio: 'inherit' }).on('exit', r));
export async function identityWorld() {
  const { AD4M_TOOLS: tools, AD4M_SITE: pkg, AD4M_WORLD: dir } = process.env;
  if (!tools || !pkg || !dir) throw new Error('AD4M_TOOLS, AD4M_SITE and AD4M_WORLD are needed, see the head of this file');
  const port = Number(process.env.AD4M_PORT ?? 14390);
  mkdirSync(`${dir}/store`, { recursive: true });
  const store = spawn(`${tools}/identity-store`, ['serve'], { stdio: ['ignore', 'pipe', 'inherit'], env: { ...process.env, IDENTITY_STORE_DB: `${dir}/store/s.sqlite`, IDENTITY_STORE_KEY: `${dir}/store/key`, IDENTITY_STORE_LISTEN: `127.0.0.1:${process.env.AD4M_STORE_PORT ?? port + 1}`, POW_BITS: '8', IDENTITY_BURST: '100' } });
  const [, storeUrl, key] = await new Promise((ok) => readline.createInterface({ input: store.stdout }).on('line', (l) => { const m = l.match(/listening on (\S+) store-key (\S+)/); if (m) ok(m); }));
  const env = { ...process.env, AD4M_IDENTITY_STORE_URL: storeUrl, AD4M_IDENTITY_STORE_KEYS: key, AD4M_PORT: String(port), AD4M_EXECUTOR: `${tools}/ad4m-executor` };
  const script = new URL('ad4m-world.mjs', import.meta.url).pathname;
  await run([script, 'start'], env);
  const world = JSON.parse(readFileSync(`${dir}/world.json`, 'utf8'));
  const holder = spawn(`${tools}/examples/holder`, [], { stdio: ['pipe', 'pipe', 'inherit'] });
  const answers = readline.createInterface({ input: holder.stdout })[Symbol.asyncIterator]();
  const ask = async (m) => { holder.stdin.write(`${JSON.stringify(m)}\n`); const a = JSON.parse((await answers.next()).value); if (a?.error) throw new Error(a.error); return a; };
  await ask({ cmd: 'connect', url: world.url, token: world.admin });
  const { did, words } = await ask({ cmd: 'create' });
  holder.stdin.end();
  const site = await import(`${pkg}/identity.js`);
  await site.default({ module_or_path: readFileSync(`${pkg}/identity_bg.wasm`) });
  const { events } = await (await fetch(`${storeUrl}/v1/logs/${did.split(':').pop()}`)).json();
  const master = site.currentMaster(site.masterEntropyFromWords(String(words).split(' ')), events);
  const client = new Ad4mClient(world.url, world.admin);

  /** What the page of coasys.id does with a message of Connect, once the person agreed. */
  const answer = async (m, origin) => {
    const body = { v: 1, purpose: m.type === 'connect' ? 'login' : 'renew', scid: did, key: events[0].master, audience: world.url, client: { kind: 'web', origin }, issuedAt: Math.floor(Date.now() / 1000) };
    if (m.type === 'renew') return { type: 'renewed', state: m.state, proof: site.signWebLogin(master, { ...body, executor: m.challenge.executor, challenge: m.challenge.challenge, grant: m.grantId }) };
    const { executor, challenge } = await client.agent.sessionChallenge();
    const proof = site.signWebLogin(master, { ...body, executor, challenge, codeChallenge: m.codeChallenge, app: { appId: m.app.appId, capabilities: m.capabilities } });
    const { code } = await client.agent.loginWithKeyForWeb(proof, { appName: m.app.name, appDesc: m.app.description, appDomain: '' });
    return { type: 'connected', state: m.state, executor: world.url, code, did };
  };
  return { world, did, answer, client, env, stop: async () => { client.close(); await run([script, 'stop'], env); store.kill(); holder.kill(); } };
}
