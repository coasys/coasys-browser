/**
 * What a host-mode tree sends. Money stays held: the call is not made.
 * The address and the check of it go through the host deeds, which keep this computer's own addresses.
 */
import { HELD } from '../hostMode';
import { HOST_DEEDS } from './host';
import type { Rpc } from './rpc';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
type Call = (type: string, params?: Record<string, unknown>) => Promise<unknown>;

const HELD_ACTIONS = new Set(['send', 'prices', 'freeMode']);

const node = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];

function argsOf(action: Tree): { name: string; values: Record<string, unknown> } {
  const op = action[3]?.find((c) => c[0] === 'OP');
  const args = op?.[3] ?? [];
  const name = String(args[1]?.[1] ?? '');
  const values: Record<string, unknown> = {};
  const obj = args[2]?.[3]?.find((c) => c[0] === 'OBJECT') ?? args[2]?.[3]?.[0];
  if (obj?.[0] === 'OBJECT') {
    for (const entry of obj[3] ?? []) {
      const key = String(entry[3]?.[0]?.[1] ?? '');
      const raw = entry[3]?.[1];
      if (!key || !raw) continue;
      values[key] = raw[0] === 'LIST' ? raw[3].map((v) => v[1]) : raw[1];
    }
  }
  return { name, values };
}

function ownOf(call: Call, url = 'http://127.0.0.1:12000') {
  return {
    rpc: { url, call: (type: string, params?: Record<string, unknown>) => call(type, params ?? {}) } as Rpc,
    kept: new Map<string, unknown>(),
    again() {},
  };
}

/**
 * Answer one action. `done` runs after a stop write has been accepted, so the layer can come down.
 * The receipt is returned at once. The write finishes on the promise.
 * `link.url` is this node's own address, so a public origin is saved beside it.
 */
export function actOn(call: Call, action: Tree, done?: () => void, link?: { url?: string }): Tree {
  if (action[0] !== 'EMIT') return node('REFUSAL', null, node('KIND', 'not-supported'), node('WHAT', 'not an action'));
  const { name, values } = argsOf(action);
  if (HELD_ACTIONS.has(name)) return node('REFUSAL', null, node('KIND', 'not-supported'), node('WHAT', HELD));
  const go = (type: string, params: Record<string, unknown>, after?: () => void): Tree => {
    void call(type, params).then(() => after?.(), () => undefined);
    return node('RECEIPT', 'HostScreen/-', node('TICKET', 1));
  };
  if (name === 'stop') return go('user.setMultiUserEnabled', { enabled: false }, done);
  if (name === 'freeAccess') return go('user.freeAccess', { did: values.did, enabled: values.enabled === true || values.enabled === 'true' });
  if (name === 'credits') return go('user.credits', { did: values.did, amount: values.amount });
  if (name === 'setAddress') {
    const address = String(values.address ?? '').trim();
    if (!address) return node('REFUSAL', null, node('KIND', 'invalid'), node('WHAT', 'Name an address first'));
    void HOST_DEEDS.setAddress(ownOf(call, link?.url), { address }).then(() => undefined, () => undefined);
    return node('RECEIPT', 'HostScreen/-', node('TICKET', 1));
  }
  if (name === 'checkAddress') {
    void HOST_DEEDS.checkAddress(ownOf(call, link?.url)).then(() => undefined, () => undefined);
    return node('RECEIPT', 'HostScreen/-', node('TICKET', 1));
  }
  return node('REFUSAL', null, node('KIND', 'not-found'), node('WHAT', `${name || 'that'}: not an action of this host`));
}
