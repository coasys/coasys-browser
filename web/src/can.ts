/**
 * What a node offers, read from its `CAN`: each `ACTION` with the fields its form needs, each `CLOSED`
 * with its reason, and how the last one sent went. Knows the words of the tree and nothing of any source.
 */
import { part, textOf, type Tree } from './engine';

export interface Param { name: string; label: string; type: string; required: boolean; many: boolean; secret: boolean; hint: string; of: string; /** What the field means outside this shape. */ anchor: string; options: { value: string; label: string }[] }
export interface Offered { name: string; label: string; kind: string; params: Param[]; confirm: string; long: boolean; into: string; field: string; is: string[] }
export interface Shut { name: string; label: string; why: string }
export interface Went { label: string; state: 'sending' | 'done' | 'refused'; text: string }

export function offered(node: Tree): Offered[] {
  return (part(node, 'CAN')?.[3] ?? [])
    .filter((a) => a[0] === 'ACTION')
    .map((a) => ({
      name: textOf(a, 'NAME') ?? '',
      label: textOf(a, 'LABEL') ?? textOf(a, 'NAME') ?? '',
      kind: textOf(a, 'KIND') ?? '',
      confirm: textOf(a, 'CONFIRM') ?? '',
      long: Boolean(part(a, 'LONG')),
      into: textOf(a, 'INTO') ?? '',
      field: textOf(a, 'FIELD') ?? '',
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
        options: (part(p, 'ONE_OF')?.[3] ?? []).map((v) => ({ value: String(v[1]), label: textOf(v, 'LABEL') ?? String(v[1]) })),
      })),
    }));
}

export function shut(node: Tree): Shut[] {
  return (part(node, 'CAN')?.[3] ?? [])
    .filter((a) => a[0] === 'CLOSED')
    .map((a) => ({ name: textOf(a, 'NAME') ?? '', label: textOf(a, 'LABEL') ?? textOf(a, 'NAME') ?? '', why: textOf(part(a, 'REASON') ?? a, 'WHAT') ?? textOf(part(a, 'REASON') ?? a, 'KIND') ?? '' }));
}

export function went(node: Tree): Went | undefined {
  const last = part(node, 'LAST');
  return last && outcome(last);
}
/** How the action with this ticket went, or nothing when the node no longer says. */
export function wentBy(node: Tree, ticket: string): Went | undefined {
  const last = node[3].find((l) => l[0] === 'LAST' && textOf(l, 'TICKET') === ticket);
  return last && outcome(last);
}
function outcome(last: Tree): Went {
  const label = textOf(last, 'ACTION') ?? '';
  const no = part(last, 'REFUSAL');
  if (no) return { label, state: 'refused', text: `${textOf(no, 'KIND') ?? ''}: ${textOf(no, 'WHAT') ?? ''}` };
  return part(last, 'PENDING') ? { label, state: 'sending', text: 'sent, waiting for the answer' } : { label, state: 'done', text: textOf(last, 'RESULT') ?? 'done' };
}

/** The confirmation a host owes before it sends `EMIT ( OP act ( ARG address, ARG action, … ) )`: the action's `CONFIRM`, if it has one. */
export function confirmFor(action: Tree, open: (address: string) => Tree | null): string {
  const op = action[3][0];
  if (action[0] !== 'EMIT' || op?.[0] !== 'OP' || op[1] !== 'act') return '';
  const node = open(String(op[3][0]?.[1] ?? ''));
  return (node && offered(node).find((a) => a.name === String(op[3][1]?.[1] ?? ''))?.confirm) || '';
}
