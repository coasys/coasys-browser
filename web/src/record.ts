/** A node as the view for any record is given it: its fields as text, what its groups hold, and the forms of its `CAN`. */
import { offered, shut, went } from './can';
import { clip, shown, titleOf, waiting, words } from './names';
import { part, textOf, type Tree } from './tree';

/** `typed` is what somebody wrote into the form of an action and did not send, `open` reads a node that is named. */
export function recordOf(t: Tree | null, address: string, typed: (action: string) => { values: Record<string, unknown>; busy: boolean }, open: (address: string) => Tree | null, who: (did: string) => string = (did) => did): object {
  const name = (r: Tree) => (String(r[1]).startsWith('did:') ? who(String(r[1])) : titleOf(open(String(r[1])) ?? r));
  const many = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && part(g, 'REF')).map((g) => ({ name: textOf(g, 'NAME') ?? '', value: g[3].filter((r) => r[0] === 'REF').slice(0, 30).map(name).join(', ') }));
  // The groups of a node, by their count or by why there is none.
  const groups = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && !part(g, 'REF') && t?.[0] !== 'GROUP').map((g) => ({ name: textOf(g, 'LABEL') ?? textOf(g, 'NAME') ?? '', value: waiting(g) ?? String(part(g, 'COUNT')?.[1] ?? '') }));
  const fields = (t?.[3] ?? []).filter((f) => shown(f) && !['OF', 'CAN', 'NAME', 'LABEL', 'COUNT', 'FROM', 'RECORD', 'LAST', 'ME', 'SHAPES', 'HERE', 'PICTURE'].includes(f[0])).map((f) => ({ name: f[0], value: f[2] ? name(f) : clip(f[0] !== 'DID' && shown(f).startsWith('did:') ? who(shown(f)) : shown(f), 2000) }));
  const rows = (t?.[0] === 'GROUP' ? t[3] : []).filter((r) => r[0] === 'RECORD').slice(0, 40).map((r, i) => ({ name: String(i + 1), value: titleOf(r) }));
  const actions = t ? offered(t).filter((a) => a.kind !== 'copy').map((a) => {
    const { values, busy } = typed(a.name);
    return { ...a, busy, values, params: a.params.map((p) => ({ ...p, value: String(values[p.name] ?? '') })) };
  }) : [];
  return { at: address, kind: words((t && (textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : ''))) ?? ''), title: t ? (textOf(t, 'LABEL') ?? titleOf(t)) : '', fields: [...fields, ...groups, ...many, ...rows], actions, closed: t ? shut(t) : [], last: (t && went(t)) ?? null };
}
