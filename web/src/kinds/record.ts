/** A node as the view for any record is given it: its fields as text, what its groups hold, and the forms of its `CAN`. */
import { guarded, offered, shut, went } from '../engine/can';
import { ABOUT, clip, plainly, shown, titleOf, waiting, words } from './names';
import { part, textOf, type Tree } from '../engine/tree';

/** A thing as the fragment for its kind is given it: its fields by name as text, its state, its next steps. */
export function thingOf(t: Tree | null, address: string, open: (address: string) => Tree | null): object {
  const name = (r: Tree) => { const at = open(String(r[1])); return at && !part(at, 'PENDING') ? titleOf(at) : ''; };
  const fields: Record<string, string> = {};
  const counts: Record<string, number> = {};
  for (const f of t?.[3] ?? []) {
    if (f[0] === 'GROUP') {
      const refs = f[3].filter((r) => r[0] === 'REF');
      const key = textOf(f, 'NAME') ?? '';
      [counts[key], fields[key]] = [refs.length, refs.slice(0, 5).map(name).filter(Boolean).join(', ')];
    } else if (!ABOUT.includes(f[0]) && shown(f)) fields[f[0]] = f[2] ? name(f) : clip(plainly(shown(f)), 400);
  }
  const run = t && part(t, 'RUN');
  const title = t ? titleOf(t) : '';
  return {
    at: address, kind: words((t && textOf(t, 'OF')) ?? ''), title, fields, counts, state: (run && textOf(run, 'STATE')) ?? '', list: Object.entries(fields).filter(([, v]) => v && v !== title).map(([k, value]) => ({ name: k, label: words(k).replace(/_/g, ' ').toLowerCase(), value })),
    values: Object.fromEntries((t?.[3] ?? []).filter((f) => typeof f[1] === 'string' && /^[[{]/.test(f[1])).map((f) => [f[0], parsed(String(f[1]))])),
    steps: t ? offered(t).filter((a) => a.kind === 'step').map((a) => ({ name: a.name, label: a.needs > 1 ? `${a.label} · ${a.have} of ${a.needs}` : a.label })) : [],
  };
}

/** Values inside values come as text from a node: a view reads them as what they are. */
function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** `typed` is what somebody wrote into the form of an action and did not send, `open` reads a node that is named. */
export function recordOf(t: Tree | null, address: string, typed: (action: string) => { values: Record<string, unknown>; busy: boolean }, open: (address: string) => Tree | null, who: (did: string) => string = (did) => did): object {
  const name = (r: Tree) => (String(r[1]).startsWith('did:') ? who(String(r[1])) : titleOf(open(String(r[1])) ?? r));
  const many = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && part(g, 'REF')).map((g) => ({ name: textOf(g, 'NAME') ?? '', value: g[3].filter((r) => r[0] === 'REF').slice(0, 30).map(name).join(', ') }));
  // The groups of a node, by their count or by why there is none.
  const groups = (t?.[3] ?? []).filter((g) => g[0] === 'GROUP' && !part(g, 'REF') && t?.[0] !== 'GROUP').map((g) => ({ name: textOf(g, 'LABEL') ?? textOf(g, 'NAME') ?? '', value: waiting(g) ?? String(part(g, 'COUNT')?.[1] ?? '') }));
  const fields = (t?.[3] ?? []).filter((f) => shown(f) && !['OF', 'CAN', 'NAME', 'LABEL', 'COUNT', 'FROM', 'RECORD', 'LAST', 'ME', 'SHAPES', 'RUN', 'PLACES', 'MEMBER', 'HERE', 'PICTURE'].includes(f[0])).map((f) => ({ name: f[0], value: f[2] ? name(f) : clip(f[0] !== 'DID' && shown(f).startsWith('did:') ? who(shown(f)) : shown(f), 2000) }));
  const rows = (t?.[0] === 'GROUP' ? t[3] : []).filter((r) => r[0] === 'RECORD').slice(0, 40).map((r, i) => ({ name: String(i + 1), value: titleOf(r) }));
  const actions = t ? offered(t).filter((a) => !['copy', 'place', 'say'].includes(a.kind) && !guarded(a)).map((a) => {
    const { values, busy } = typed(a.name);
    return { ...a, busy, values, params: a.params.map((p) => ({ ...p, value: String(values[p.name] ?? '') })) };
  }) : [];
  return { at: address, kind: words((t && (textOf(t, 'OF') ?? (t[0] === 'NODE' ? 'Node' : ''))) ?? ''), title: t ? (textOf(t, 'LABEL') ?? titleOf(t)) : '', fields: [...fields, ...groups, ...many, ...rows], actions, closed: t ? [...shut(t), ...offered(t).filter(guarded).map((a) => ({ name: a.name, label: a.label, why: 'Only on the browser’s own page of it, never in a view' }))] : [], last: (t && went(t)) ?? null };
}
