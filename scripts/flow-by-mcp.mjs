/**
 * A step in a flow for who has only the MCP tools of AD4M. They can start a run (`instance_create`) and agree to a proposal, and have none that proposes.
 * A proposal is seven statements at an address that is worked out from what they say (`flow_instance/atom/uri.rs`), so one can write them with `execute_commands`.
 * This works the address out and prints what to give that tool. It asks nobody and sends nothing. It is right for a state without a guard (`requires`), and
 * for one that others lead away from: those are all where a bot has something to say. With a tool in AD4M that proposes it is not needed any more.
 *
 *   node scripts/flow-by-mcp.mjs <did, from get_my_did> <base_uri of the run> "<from>" "<to>" "<a link or a line>"
 */
import { createHash, randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';

const u64 = (n) => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt.asUintN(64, BigInt(n))); return b; };
const framed = (s) => { const b = Buffer.from(s, 'utf8'); return Buffer.concat([u64(b.length), b]); };
const sum = (...parts) => createHash('sha256').update(Buffer.concat(parts)).digest('hex');
/** What `execute_commands` takes beside the perspective. */
export function proposal(did, run, from, to, says = '', nonce = randomUUID()) {
  // Nothing had to be there first: the seal of no evidence is always the same.
  const seal = sum(u64(0));
  const fields = [run, from, to, seal].flatMap((f) => [Buffer.from([1]), framed(f)]);
  const address = `ad4m://flow/proposal/${sum(u64(-1), framed('ad4m-flow-proposal-uri/v1'), framed(did), u64(5), ...fields, Buffer.from([0]), framed(nonce))}`;
  const text = (s) => `literal:string:${encodeURIComponent(s)}`;
  const said = { instance: run, from_state: text(from), to_state: text(to), proposer: did, evidence_hashes: text(seal), nonce: text(nonce), ...(says ? { rationale: text(says) } : {}) };
  return { expression_address: address, commands: JSON.stringify(Object.entries(said).map(([k, target]) => ({ action: 'addLink', source: 'this', predicate: `ad4m://flow/${k}`, target }))) };
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [did, run, from, to, says] = process.argv.slice(2);
  if (!did || !run || !from || !to) { console.error('did, run, from and to are needed, see the head of this file'); process.exit(1); }
  console.log(JSON.stringify(proposal(did, run, from, to, says), null, 2));
}
