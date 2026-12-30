/**
 * What a node offers, read from its `CAN`: each `ACTION` with the fields its form needs, each `CLOSED`
 * with its reason, and how the last one sent went. Knows the words of the tree and nothing of any source.
 */
import { HEAD, node, part, textOf, type Tree } from './tree';

export interface Param { name: string; label: string; type: string; required: boolean; many: boolean; secret: boolean; hint: string; of: string; /** Whoever does it is written there, and is not asked. */ me?: boolean; /** What the field means outside this shape. */ anchor: string; options: { value: string; label: string }[]; /** What it begins with. */ now?: string | number | boolean; /** Of a file: `open`, or what one that is written is called. */ file?: string }
export interface Offered { name: string; label: string; kind: string; params: Param[]; confirm: string; /** It is shown and asked about, and not sent: why. */ held: string; long: boolean; into: string; field: string; is: string[]; /** What the host copies instead of sending something. */ copy: string; hint: string; /** The kind of thing it makes. */ of: string; /** No view may ask for it: why, in a word. */ guard: string; /** The action of the new thing that takes it away again. */ undo: string; /** Which records of its group are of this sort. */ which?: Tree; /** Of a line of a talk: its list of what was answered to it, and where older lines of the same talk are. */ answers: string; also: string; /** So many people have to say so, and so many have. */ needs: number; have: number; /** Of a step in a flow that follows a field: what it writes, where it leads, and whose word does not do. */ sets?: Record<string, string>; to?: string; other?: string | true }
export interface Shut { name: string; label: string; why: string }
/** `unknown`: the line broke before the answer came. */
export interface Went { label: string; state: 'sending' | 'done' | 'refused' | 'unknown'; text: string }

/** `SHOWS`: what could be written by who may, for those who only read it. */
export function offered(node: Tree, from: 'CAN' | 'SHOWS' = 'CAN'): Offered[] {
  return (part(node, from)?.[3] ?? [])
    .filter((a) => a[0] === 'ACTION')
    .map((a) => ({
      name: textOf(a, 'NAME') ?? '',
      label: textOf(a, 'LABEL') ?? textOf(a, 'NAME') ?? '',
      kind: textOf(a, 'KIND') ?? '',
      confirm: textOf(a, 'CONFIRM') ?? '',
      held: textOf(a, 'HELD') ?? '',
      guard: textOf(a, 'GUARD') ?? (a[3].some((c) => c[0] === 'GUARD') ? 'own' : ''),
      undo: textOf(a, 'UNDO') ?? '',
      long: Boolean(part(a, 'LONG')),
      copy: textOf(a, 'COPY') ?? '',
      hint: textOf(a, 'HINT') ?? '',
      which: part(a, 'WHICH')?.[3][0],
      into: textOf(a, 'INTO') ?? '',
      field: textOf(a, 'FIELD') ?? '',
      of: textOf(a, 'OF') ?? '',
      answers: textOf(a, 'ANSWERS') ?? '',
      also: textOf(a, 'ALSO') ?? '',
      ...(part(a, 'SETS') ? { sets: Object.fromEntries(part(a, 'SETS')![3].map((s) => [s[0], String(s[1] ?? '')])) } : {}),
      ...(part(a, 'TO') ? { to: textOf(a, 'TO') } : {}),
      ...(part(a, 'OTHER') ? { other: textOf(a, 'OTHER') || true } : {}),
      needs: Number(part(part(a, 'COUNTS') ?? a, 'NEEDS')?.[1] ?? 1),
      have: Number(part(part(a, 'COUNTS') ?? a, 'HAVE')?.[1] ?? 0),
      is: a[3].filter((c) => c[0] === 'IS').map((c) => String(c[1])),
      params: (part(a, 'PARAMS')?.[3] ?? []).map((p) => ({
        name: textOf(p, 'NAME') ?? '',
        label: textOf(p, 'LABEL') ?? textOf(p, 'NAME') ?? '',
        type: textOf(p, 'TYPE') ?? 'string',
        required: Boolean(part(p, 'REQUIRED')),
        many: Boolean(part(p, 'MANY')),
        of: textOf(p, 'OF') ?? '',
        anchor: textOf(p, 'ANCHOR') ?? '',
        secret: Boolean(part(p, 'SECRET')),
        hint: textOf(p, 'HINT') ?? '',
        ...(part(p, 'ME') ? { me: true } : {}),
        ...(part(p, 'NOW') ? { now: part(p, 'NOW')![1] as string } : {}),
        ...(part(p, 'FILE') ? { file: textOf(p, 'FILE') } : {}),
        options: (part(p, 'ONE_OF')?.[3] ?? []).map((v) => ({ value: String(v[1]), label: textOf(v, 'LABEL') ?? String(v[1]) })),
      })),
    }));
}

/** What the engine refuses to every view (`guard.rs`): a view does not show it as something to press. */
export const guarded = (a: Offered): boolean => Boolean(a.guard) || a.params.some((p) => p.secret);
export function shut(node: Tree): Shut[] {
  return (part(node, 'CAN')?.[3] ?? [])
    .filter((a) => a[0] === 'CLOSED')
    .map((a) => ({ name: textOf(a, 'NAME') ?? '', label: textOf(a, 'LABEL') ?? textOf(a, 'NAME') ?? '', why: textOf(part(a, 'REASON') ?? a, 'WHAT') ?? textOf(part(a, 'REASON') ?? a, 'KIND') ?? '' }));
}

export function went(node: Tree): Went | undefined {
  const last = part(node, 'LAST');
  return last && outcome(last);
}
/** What a `LAST` says. */
export function outcome(last: Tree): Went {
  const label = textOf(last, 'ACTION') ?? '';
  const no = part(last, 'REFUSAL');
  // `said`: it is a sentence for people already.
  if (no && textOf(no, 'KIND') === 'said') return { label, state: 'refused', text: textOf(no, 'WHAT') ?? '' };
  if (no) return { label, state: 'refused', text: `${textOf(no, 'KIND') ?? ''}: ${textOf(no, 'WHAT') ?? ''}` };
  const lost = part(last, 'UNKNOWN');
  if (lost) return { label, state: 'unknown', text: textOf(lost, 'WHAT') ?? 'not known if it was saved' };
  return part(last, 'PENDING') ? { label, state: 'sending', text: 'sent, waiting for the answer' } : { label, state: 'done', text: textOf(last, 'RESULT') ?? 'done' };
}

/** What a refusal says, as text. */
export const refusalText = (t: Tree): string => textOf(t, 'WHAT') ?? 'refused';

const RECORD_ACTIONS: Record<string, string> = { CREATE: 'create', UPDATE: 'edit', DELETE: 'delete' };
/**
 * `CREATE Topic ( … )`, `UPDATE <id> ( … )` and `DELETE <id>`, as a view may write them, are three of the actions a
 * `CAN` can hold. A source gets the one form, so that what is checked and asked about there is so for all of them.
 */
export function asAct(action: Tree): Tree {
  const [op] = action[3];
  const name = action[0] === 'EMIT' && op ? RECORD_ACTIONS[op[0]] : undefined;
  if (!name) return action;
  const held = (f: Tree): Tree => (f[1] === null && f[3].length ? (f[3][0][0] === 'OBJECT' ? f[3][0] : node('LIST', null, ...f[3])) : ['VALUE', f[1], f[2], []]);
  const fields = op[3].map((f) => node('ENTRY', null, node('NAME', f[0]), held(f)));
  return node('EMIT', null, node('OP', 'act', node('ARG', op[1]), node('ARG', name), node('ARG', null, node('OBJECT', null, ...fields))));
}

/** The confirmation a host owes before it sends `EMIT ( OP act ( ARG address, ARG action, … ) )`: the action's `CONFIRM`, if it has one. */
export function confirmFor(action: Tree, open: (address: string, ask?: Tree) => Tree | null): string {
  const op = action[3][0];
  if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act') return '';
  // Only what may be done there: a press asks for no records.
  const address = String(op[3][0]?.[1] ?? '');
  const node = open(address, address ? HEAD : undefined);
  return (node && offered(node).find((a) => a.name === String(op[3][1]?.[1] ?? ''))?.confirm) || '';
}
