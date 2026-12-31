/**
 * What a host-mode tree sends.
 * Free or paid is one executor call. Sign-up and the email check talk only to the development index.
 * Sending, saving a price, credits and Join HoloFuel stay held: the call is not made.
 * The address and the check of it go through the host deeds, which keep this computer's own addresses.
 * A deed answers twice, as the node source does: a receipt now, and `LAST` on `changes` when it settles.
 * A password, a bearer and an email code are never written into that receipt.
 */
import { buildHostPicture } from './hostPicture';
import { HELD } from './hostMode';
import { HOST_DEEDS } from './host';
import {
  confirmHostingMode,
  hostingSignedIn,
  hostingTermsLoaded,
  loadHostingTerms,
  loginHost,
  loginRefusal,
  registerHost,
  resendHostEmail,
  scrubHosting,
  signupRefusal,
  verifyHostEmail,
} from './hostIndex';
import type { Rpc } from './rpc';

type Tree = [string, string | number | boolean | null, boolean, Tree[]];
type Call = (type: string, params?: Record<string, unknown>) => Promise<unknown>;
type Row = Record<string, unknown>;

const HELD_ACTIONS = new Set(['send', 'prices', 'credits', 'join']);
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
  const raw = error && typeof error === 'object' && 'message' in error && typeof (error as { message: unknown }).message === 'string'
    ? (error as { message: string }).message
    : error instanceof Error ? error.message : 'The host did not do it';
  return scrubHosting(raw);
}

export interface HostLink {
  url?: string;
  /** The picture after a deed, with `error` set when the node refused. */
  onRow?(row: Row): void;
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
    const text = (key: string) => String(values[key] ?? '');
    const accepted = values.accepted === true || values.accepted === 'true';
    if (name === 'signup') {
      const why = signupRefusal(text('email'), text('password'), hostingTermsLoaded() && accepted);
      if (why) return refusal('invalid', why);
    } else if (name === 'login') {
      const why = loginRefusal(text('email'), text('password'));
      if (why) return refusal('invalid', why);
    } else if (name === 'verify' && !hostingSignedIn()) {
      return refusal('invalid', 'Sign up or log in first.');
    } else if (name === 'verify' && !text('code').trim()) {
      return refusal('invalid', 'Enter the code from the email.');
    } else if (name === 'resend' && !hostingSignedIn()) {
      return refusal('invalid', 'Sign up or log in first.');
    }
    const known = name === 'stop' || name === 'freeAccess' || name === 'setAddress' || name === 'checkAddress' || name === 'freeMode' || name === 'terms' || name === 'signup' || name === 'login' || name === 'verify' || name === 'resend';
    if (!known) return refusal('not-found', `${name || 'that'}: not an action of this host`);
    const mine = ++ticket;
    const own = ownOf(call, link.url);
    const settled = () => { told(name, mine, node('OK')); void refresh(); };
    if (name === 'stop') {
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
    } else if (name === 'freeMode') {
      const enabled = values.enabled === true || values.enabled === 'true';
      void call('runtime.setFreeHostingEnabled', { enabled }).then(
        (result) => {
          // The call answers with the mode now in force. `false` means paid, which is a success when paid was asked.
          if (typeof result === 'boolean' && result !== enabled) {
            fail(name, mine, new Error('The host did not take that mode'));
            return;
          }
          confirmHostingMode();
          settled();
        },
        (error) => fail(name, mine, error),
      );
    } else if (name === 'terms') {
      void loadHostingTerms().then(settled, (error) => fail(name, mine, error));
    } else if (name === 'signup') {
      void registerHost(text('email'), text('password')).then(settled, (error) => fail(name, mine, error));
    } else if (name === 'login') {
      void loginHost(text('email'), text('password')).then(settled, (error) => fail(name, mine, error));
    } else if (name === 'verify') {
      void verifyHostEmail(text('code')).then(settled, (error) => fail(name, mine, error));
    } else if (name === 'resend') {
      void resendHostEmail().then(settled, (error) => fail(name, mine, error));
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
