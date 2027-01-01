/**
 * What a host-mode tree sends. Money stays held: the call is not made.
 * The address and the check of it go through the host deeds, which keep this computer's own addresses.
 * Joining HoloFuel is sent: `runtime.unytJoin` with the email the Coasys ID was vouched with. The executor asks
 * identity services for the joining proof itself. A refusal it knows gets our sentence (`joinRefusal`), any other the executor's.
 * A deed answers twice, as the node source does: a receipt now, and `LAST` on `changes` when it settles.
 */
import { buildHostPicture } from './hostPicture';
import { HELD } from './hostMode';
import { HOST_DEEDS } from './host';
import { COPY } from './hostCopy';
import type { Rpc } from './rpc';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
type Call = (type: string, params?: Record<string, unknown>) => Promise<unknown>;
type Row = Record<string, unknown>;

const HELD_ACTIONS = new Set(['send', 'prices', 'freeMode', 'credits']);
const LIVE = ['tenant-joined', 'tenant-left', 'host-policy-changed', 'config-changed'];

const node = (symbol: string, value: Tree[1] = null, ...children: Tree[]): Tree => [symbol, value, false, children];
const refusal = (kind: string, what: string): Tree => node('REFUSAL', null, node('KIND', kind), node('WHAT', what));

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

function messageOf(error: unknown): string {
  if (error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string') return (error as { message: string }).message;
  return error instanceof Error ? error.message : 'The node did not do it';
}

/** The sentence for a refused join: ours for a refusal we know, else the executor's own. */
export function joinRefusal(error: unknown): string {
  const data = error && typeof error === 'object' ? (error as { data?: { code?: unknown } | null }).data : undefined;
  const said = data && typeof data === 'object' ? data.code : undefined;
  return (typeof said === 'string' && Object.hasOwn(COPY.joinRefused, said) && COPY.joinRefused[said]) || messageOf(error);
}

/** The executor refused because the join would remove the wallet of another network: `data.code` `replace-needed`. */
export function joinNeedsReplace(error: unknown): boolean {
  const data = error && typeof error === 'object' ? (error as { data?: { code?: unknown } | null }).data : undefined;
  return !!data && typeof data === 'object' && data.code === 'replace-needed';
}

/**
 * The executor refused the join because it has joined no Coasys ID: it has no membrane for identity
 * services (403 without a code), or identity services refused the one it sent (`membrane-required`,
 * `membrane-invalid` in `data.code`).
 */
export function joinNeedsId(error: unknown): boolean {
  if (!error || typeof error !== 'object') return false;
  const { code, data } = error as { code?: unknown; data?: { code?: unknown } | null };
  const said = data && typeof data === 'object' ? data.code : undefined;
  if (said === 'membrane-required' || said === 'membrane-invalid') return true;
  return said === undefined && code === 403;
}

export interface HostLink {
  url?: string;
  /** The picture after a deed, with `error` set when the node refused. */
  onRow?(row: Row): void;
  /** The join's fields (`joining`, `joinError`, `joinNeedsId`, `joinReplace`) each time they change. Rows carry none of them. */
  onJoin?(fields: Record<string, string>): void;
  onStop?(): void;
  /** `LAST` was written. The browser pokes the port so a waiting view sees it. */
  onTell?(): void;
  on?(heard: (type: string, payload: Record<string, unknown>) => void): void;
}

/** One port for the life of a layer. `act` returns the receipt. `changes` later carries `LAST`. */
export function openHostPort(call: Call, link: HostLink = {}) {
  const log: [string, Tree][] = [];
  let ticket = 0;
  const told = (name: string, n: number, outcome: Tree, result?: unknown) => {
    const tree = node('LAST', null, node('ACTION', name), node('TICKET', n), outcome);
    if (result !== undefined && result !== null && typeof result !== 'boolean') tree[3].push(node('RESULT', String(result).slice(0, 2000)));
    log.push(['HostScreen/-', tree]);
    link.onTell?.();
  };
  /** The join while it runs, and how the last one ended: the executor's sentence, and whether it lacks a Coasys ID. */
  const joining = { running: false, error: '', needsId: false, replace: false };
  /** Told at once, not with a picture: a picture waits on the wallet. */
  const tellJoin = () => link.onJoin?.({
    joining: joining.running ? 'true' : 'false',
    joinError: joining.error,
    joinNeedsId: joining.needsId ? 'true' : 'false',
    joinReplace: joining.replace ? 'true' : 'false',
  });
  const refresh = async (error?: string) => {
    if (!link.onRow) return;
    const row = await buildHostPicture((type, params) => call(type, params ?? {})).catch(() => null);
    if (!row) {
      if (error) link.onRow({ error });
      return;
    }
    if (error) row.error = error;
    link.onRow(row);
  };
  const fail = (name: string, n: number, error: unknown) => {
    const what = messageOf(error);
    told(name, n, refusal('unavailable', what));
    void refresh(what);
  };
  const act = (action: Tree): Tree => {
    if (action[0] !== 'EMIT') return refusal('not-supported', 'not an action');
    const { name, values } = argsOf(action);
    if (HELD_ACTIONS.has(name)) return refusal('not-supported', HELD);
    if (name === 'setAddress' && !String(values.address ?? '').trim()) {
      void refresh('Name an address first');
      return refusal('invalid', 'Name an address first');
    }
    const known = name === 'stop' || name === 'freeAccess' || name === 'setAddress' || name === 'checkAddress' || name === 'join';
    if (!known) return refusal('not-found', `${name || 'that'}: not an action of this host`);
    if (name === 'join') {
      const email = String(values.email ?? '').trim();
      if (joining.running) return refusal('unavailable', COPY.joinWait);
      if (!email) {
        Object.assign(joining, { error: COPY.joinNoEmail, needsId: false, replace: false });
        tellJoin();
        return refusal('invalid', COPY.joinNoEmail);
      }
    }
    const mine = ++ticket;
    const own = ownOf(call, link.url);
    if (name === 'join') {
      Object.assign(joining, { running: true, error: '', needsId: false, replace: false });
      tellJoin();
      // `replace` only after the page asked: the executor then removes the wallet of the other network.
      const replace = values.replace === true || values.replace === 'true';
      void call('runtime.unytJoin', { email: String(values.email).trim(), ...(replace ? { replace: true } : {}) }).then(
        () => {
          told(name, mine, node('OK'));
          // The wait line stays until the picture of the joined node is there.
          void refresh().finally(() => {
            joining.running = false;
            tellJoin();
          });
        },
        (error) => {
          const what = joinRefusal(error);
          Object.assign(joining, { running: false, error: what, needsId: joinNeedsId(error), replace: joinNeedsReplace(error) });
          told(name, mine, refusal('unavailable', what));
          tellJoin();
        },
      );
    } else if (name === 'stop') {
      void call('user.setMultiUserEnabled', { enabled: false }).then(
        () => { told(name, mine, node('OK')); link.onStop?.(); },
        (error) => fail(name, mine, error),
      );
    } else if (name === 'freeAccess') {
      const enabled = values.enabled === true || values.enabled === 'true';
      void call('user.freeAccess', { did: values.did, enabled }).then(
        () => { told(name, mine, node('OK')); void refresh(); },
        (error) => fail(name, mine, error),
      );
    } else if (name === 'setAddress') {
      void HOST_DEEDS.setAddress(own, { address: values.address }).then(
        (result) => { told(name, mine, node('OK'), result); void refresh(); },
        (error) => fail(name, mine, error),
      );
    } else {
      void HOST_DEEDS.checkAddress(own).then(
        (result) => { told(name, mine, node('OK'), result); void refresh(); },
        (error) => fail(name, mine, error),
      );
    }
    return node('RECEIPT', 'HostScreen/-', node('TICKET', mine));
  };
  return {
    act,
    changes(since: number): [number, [string, Tree][]] {
      const from = Number.isFinite(since) ? since : 0;
      return [log.length, log.slice(from)];
    },
    listen() {
      link.on?.((type) => { if (LIVE.includes(type)) void refresh(); });
    },
  };
}

/**
 * Answer one action. `done` runs after a stop the node accepted, so the layer can come down.
 * The receipt is returned at once. A refusal is reported on `link.onRow` and, for a kept port, as `LAST`.
 */
export function actOn(call: Call, action: Tree, done?: () => void, link?: HostLink): Tree {
  return openHostPort(call, { ...link, onStop: done ?? link?.onStop }).act(action);
}
