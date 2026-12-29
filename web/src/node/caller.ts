/**
 * Who is asking, and what the guard of a method answers them: the executor's rules (`guards.rs`), read
 * from the generated table and run here. This is a forecast. The executor decides when the call is made.
 *
 * Two things the executor does not tell a caller today, so this file works around them:
 * - which capabilities its grant holds. Read here from the text of a refusal.
 * - whether its grant is on the main agent or on a managed one. Taken as the main agent.
 */
import type { Rpc, RpcError } from './rpc';

export interface Cap { domain: string; action: string; pointer?: string }
export interface Guard { kind: string; cap?: Cap; owner?: string; id?: string; localOnly?: boolean; orNull?: boolean }
export interface Method { params: string; result: string; read?: boolean; long?: boolean; opens?: boolean; guard: Guard }
interface Held { domain: string; pointers: string[]; can: string[] }

export interface Caller {
  role: string;
  did: string | null;
  operatorSource: string | null;
  /** Undefined for the operator, who needs none, and when they could not be found out: see `unknown`. */
  holds?: Held[];
  /** The address is this machine's. */
  local: boolean;
}
/**
 * Why not, for a person: `local`: only on the computer the host runs on. `runs`: they are a guest, and it is for who runs the host. `page`:
 * they are at their own host, and a sign-in in a browser does not give it. `right`: this sign-in has not got the right, and another may.
 */
export type Because = 'local' | 'runs' | 'page' | 'right' | 'unknown' | 'none';
export type Verdict = { open: true } | { open: false; kind: string; what: string; because?: Because };

const no = (kind: string, what: string, because?: Because): Verdict => ({ open: false, kind, what, ...(because ? { because } : {}) });
const said = (cap: Cap): string => `${cap.domain}:${cap.action}`;

/** Why nothing that writes is offered to a caller whose rights could not be found out. */
export const UNKNOWN = 'it could not be found out what this session may do, so nothing is offered that writes';
/** The same for a read that was tried all the same, and refused. */
export const UNREAD = 'it could not be found out what this session may do, and the host does not let it read this';
export const unknown = (caller: Caller): boolean => caller.role !== 'operator' && !caller.holds;

function holds(caller: Caller, cap: Cap, pointer?: string): boolean {
  // Not known: a read may be tried. The executor refuses if it is not allowed.
  if (!caller.holds) return true;
  return caller.holds.some(
    (h) => (h.domain === cap.domain || h.domain === '*') && (h.can.includes(cap.action) || h.can.includes('*')) && (pointer === undefined || h.pointers.includes('*') || h.pointers.includes(pointer)),
  );
}

/** What the guard of `method` answers `caller`, for the resource `id` when the guard names one. */
export function may(name: string, method: Method, caller: Caller, id?: string): Verdict {
  const g = method.guard;
  const operator = caller.role === 'operator';
  if (g.localOnly && !(operator && caller.local && ['credential', 'loopback'].includes(caller.operatorSource ?? ''))) return no('local-only', 'only the operator, on the machine the host runs on', 'local');
  if (g.kind === 'Open' || g.kind === 'Inline' || operator) return { open: true };
  if (g.kind === 'Operator') return no('not-allowed', 'only the operator of this host', caller.role === 'tenant' ? 'runs' : 'page');
  if (caller.role === 'anonymous' && g.kind !== 'Cap') return no('not-allowed', 'sign in first', 'right');
  if (unknown(caller) && !method.read) return no('not-known', UNKNOWN, 'unknown');
  const cap = g.cap!;
  const lacks = no('not-allowed', `needs ${said(cap)}`, 'right');
  switch (g.kind) {
    case 'Cap':
      return holds(caller, cap, cap.pointer ?? '*') ? { open: true } : lacks;
    case 'CapAnyPointer':
      return holds(caller, cap) ? { open: true } : lacks;
    case 'Executor':
      if (caller.role !== 'app') return no('not-allowed', 'only the operator, or an app the operator approved', caller.role === 'tenant' ? 'runs' : 'right');
      return holds(caller, cap, '*') ? { open: true } : lacks;
    case 'UserOrOperator':
    case 'UserLoginOrOperator':
      if (caller.role !== 'tenant') return no('not-allowed', `only a user of this host, for their own agent (${name})`, 'page');
      return holds(caller, cap, '*') ? { open: true } : lacks;
    case 'Owns':
      return holds(caller, cap, g.owner === 'Perspective' ? id : '*') ? { open: true } : lacks;
    default:
      return no('not-supported', `a guard this interface does not know: ${g.kind}`);
  }
}

/** `Capability { with: Resource { domain: "agent", pointers: ["*"] }, can: ["READ"] }`, as the executor prints it. */
function heldIn(refusal: string): Held[] | undefined {
  const have = /you have capabilities: \[(.*)\], expected:/s.exec(refusal)?.[1];
  if (have === undefined) return undefined;
  const words = (list: string) => [...list.matchAll(/"([^"]*)"/g)].map((m) => m[1]);
  return [...have.matchAll(/domain: "([^"]*)", pointers: \[([^\]]*)\] \}, can: \[([^\]]*)\]/g)].map((m) => ({ domain: m[1], pointers: words(m[2]), can: words(m[3]) }));
}

/** So many questions about what a session may do go out together. */
const AT_ONCE = 4;

/**
 * `session` is the call that answers the caller's own session. A caller that is not the operator learns
 * what it holds from the first refusal of a read that takes no params and needs one capability.
 */
export async function whoIs(rpc: Rpc, session: string, methods: Record<string, Method>): Promise<Caller> {
  // One refusal is enough, and each question is a way there and back: first what is about the running of a node, which hardly anybody is let see.
  // That one goes out beside the question who it is. Only when it is not refused are more asked, some together.
  const own = ([, m]: [string, Method]): number => (m.guard.cap?.domain.startsWith('runtime.') ? 0 : 1);
  const tries = Object.entries(methods).filter(([, m]) => m.read && m.params === 'Record<string, never>' && m.guard.kind === 'Cap').sort((a, b) => own(a) - own(b)).map(([name]) => name);
  const some = (names: string[]): Promise<Caller['holds']> => Promise.all(names.map((name) => rpc.call(name).then(() => undefined, (e: RpcError) => {
    // A line that broke says nothing about rights.
    if (!e.code) throw e;
    return e.code === 403 ? heldIn(e.message) : undefined;
  }))).then((all) => all.find((x) => x));
  const first = some(tries.slice(0, 1));
  first.catch(() => {});
  const s = (await rpc.call(session)) as { role: string; did: string | null; operatorSource: string | null };
  const caller: Caller = { role: s.role, did: s.did, operatorSource: s.operatorSource, local: ['127.0.0.1', 'localhost', '[::1]'].includes(new URL(rpc.url).hostname) };
  if (s.role === 'operator') return caller;
  caller.holds = await first;
  for (let from = 1; from < tries.length && !caller.holds; from += AT_ONCE) caller.holds = await some(tries.slice(from, from + AT_ONCE));
  return caller;
}
