/**
 * Today's We templates as view trees. Run by `scripts/port.sh`; what it writes is what is stored.
 * Everything it leaves out is counted and listed in `trees/ported/LEFT-OUT.md`.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

import { callFeedView, feedView } from '../.we/packages/module-system/feed/src/Feed.schema.ts';
import { count, entries, hole, n, n0, print, value, word } from './tree.mjs';

type J = any;
const root = new URL('..', import.meta.url).pathname;
const bundle = (id: string): J => JSON.parse(readFileSync(`${root}.we/bundles/${id}.bundle.json`, 'utf8'));

/** Module parts that are templates themselves: drawn in place. The rest stay a PART. */
const PARTS: Record<string, J> = { 'feed.feedView': feedView, 'feed.callFeed': callFeedView };

const report: string[] = ['# What the port left out\n\nWritten by `scripts/port.mts`.'];
let left: Map<string, number>;
const out = (what: string) => void left.set(what, (left.get(what) ?? 0) + 1);

const PLAIN = /^[A-Za-z_]\w*(\.[A-Za-z_]\w*)*$/;
const isToken = (v: J) => v !== null && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).some((k) => k.startsWith('$'));
const HANDLERS = ['$invoke', '$setLocal', '$resetLocal', '$toggleLocal', '$toggleLocalIn', '$callLocal', '$touch'];
const isHandler = (v: J): boolean =>
  Array.isArray(v) ? v.length > 0 && v.every(isHandler) : isToken(v) && (HANDLERS.some((h) => h in v) || (v.$if && isHandler(v.$if.then)));
const isNode = (v: J) => v !== null && typeof v === 'object' && typeof v.type === 'string' && ('children' in v || 'props' in v);

/** The frame is not the window: sizes of the window become sizes of the frame. */
const sized = (s: string) => s.replace(/(\d)d?v([hw])\b/g, '$1cq$2');

function expr(text: string) {
  return PLAIN.test(text) ? n('VALUE', hole(text.replaceAll('.', '/'))) : n('EXPR', text);
}
function val(v: J): J {
  if (isHandler(v)) return n0('DO', steps(v));
  if (isToken(v)) {
    if (typeof v.$ === 'string') return expr(v.$);
    if (v.$descendants || v.$replies) return n0('OBJECT', Object.entries(v).map(([k, x]) => n0('ENTRY', n('NAME', k), val(k[0] === '$' ? { ...(x as object) } : x))));
    out(`value ${Object.keys(v).join(' ')}`);
    return n('VALUE', null);
  }
  if (Array.isArray(v)) return n0('LIST', v.map(val));
  if (v !== null && typeof v === 'object') return n0('OBJECT', Object.entries(v).map(([k, x]) => n0('ENTRY', n('NAME', word(k)), val(x))));
  return n('VALUE', typeof v === 'string' ? sized(v) : v);
}
/** `WORD <value>`: on the node where it is a literal or a path, as its child otherwise. */
function held(symbol: string, v: J, ...first: J[]) {
  const t = val(v);
  return t.symbol === 'VALUE' && !first.length ? n(symbol, t.value) : n0(symbol, ...first, t);
}

function steps(v: J): J[] {
  const list = Array.isArray(v) ? v : v === undefined ? [] : [v];
  return list.flatMap((s: J) => {
    if (s.$if) return [n0('IF', held('TEST', s.$if.condition), n0('THEN', steps(s.$if.then)), s.$if.else ? n0('ELSE', steps(s.$if.else)) : null)];
    if (typeof s.$invoke === 'string') {
      const cut = s.$invoke.lastIndexOf('.');
      const [profile, name] = [s.$invoke.slice(0, cut), s.$invoke.slice(cut + 1)];
      const send = /^(ops|record)\b/.test(profile);
      const known = ['$invoke', 'args', 'onSuccess', 'onRefused', 'onError', 'onFinally'];
      for (const k of Object.keys(s)) if (!known.includes(k)) out(`$invoke ${k}`);
      return [
        n0(
          send ? 'SEND' : 'CALL',
          ...(send ? [n('OP', word(s.$invoke))] : [n('PROFILE', word(profile)), n('NAME', word(name))]),
          s.args?.length ? n0('ARGS', s.args.map((a: J) => held('ARG', a))) : null,
          s.onSuccess ? n0('THEN', steps(s.onSuccess)) : null,
          s.onRefused || s.onError ? n0('ELSE', steps(s.onRefused ?? s.onError)) : null,
          s.onFinally ? n0('FINALLY', steps(s.onFinally)) : null,
        ),
      ];
    }
    if ('$setLocal' in s) return [n0('SET_LOCAL', n('NAME', word(s.$setLocal)), val(s.value ?? null))];
    if ('$resetLocal' in s) return [s.$resetLocal].flat().map((f: string) => n0('RESET_LOCAL', n('NAME', word(f))));
    if ('$toggleLocalIn' in s) return [n0('TOGGLE_IN', n('NAME', word(s.$toggleLocalIn)), val(s.value))];
    if ('$toggleLocal' in s) return [n0('TOGGLE_LOCAL', n('NAME', word(s.$toggleLocal)))];
    if ('$callLocal' in s) return [n0('CALL_LOCAL', n('NAME', word(s.$callLocal)))];
    if ('$touch' in s) return [n0('TOUCH', n('NAME', word(s.$touch)))];
    out(`step ${Object.keys(s).join(' ')}`);
    return [];
  });
}

function about(t: J): J[] {
  const list: J[] = [];
  if (t.key) list.push(held('KEY', t.key));
  if (t.slot) list.push(n('SLOT', word(t.slot)));
  if (t.leaveGuard) out('leaveGuard (asking before leaving a form)');
  if (t.theme) out('theme on a node');
  if (t.slots) out('slots');
  if (t.$localState)
    list.push(
      n0(
        'LOCAL',
        Object.entries(t.$localState).map(([name, f]: [string, J]) => {
          const sync = typeof f.syncParam === 'object' ? f.syncParam?.name : f.syncParam;
          if (f.validate) out('validation rules of a local field');
          return n0('FIELD', n('NAME', word(name)), n('TYPE', word(f.type)), f.initial === undefined ? null : n0('INITIAL', val(f.initial)), sync ? n('SYNC_PARAM', word(sync)) : null, f.persist ? n('PERSIST', word(String(f.persist?.key ?? f.persist))) : null);
        }),
      ),
    );
  for (const [name, q] of Object.entries(t.$queries ?? {}) as [string, J][]) {
    const words: Record<string, string> = { entity: 'OF', where: 'WHERE', include: 'WITH', scope: 'WITHIN', order: 'ORDER', limit: 'LIMIT', when: 'WHEN' };
    for (const k of Object.keys(q)) if (!(k in words) && !['subscribe', 'select'].includes(k)) out(`query ${k}`);
    list.push(n0('ASK', n('NAME', word(name)), Object.entries(words).map(([k, w]) => (q[k] === undefined ? null : n0(w, val(q[k]))))));
  }
  return list;
}

function props(t: J, skip: string[] = []): J[] {
  return Object.entries(t.props ?? {}).flatMap(([k, v]: [string, J]) => {
    if (skip.includes(k) || v === undefined) return [];
    if (/^on[A-Z]/.test(k)) return [n0('ON', n('EVENT', k[2].toLowerCase() + k.slice(3)), n0('DO', steps(v)))];
    if (isNode(v)) {
      out(`a node in the prop ${t.type}.${k}`);
      return [];
    }
    return [n0('PROP', n('NAME', word(k)), val(v))];
  });
}

const nodes = (v: J): J[] => (v === undefined || v === null ? [] : [v].flat().flatMap(node));

function node(t: J): J[] {
  if (typeof t === 'string') return [n('TEXT', t)];
  if (!t.type && typeof t.$ === 'string') return [held('TEXT', t)];
  const p = t.props ?? {};
  const kids = () => nodes(t.children);
  switch (t.type) {
    case undefined:
      return [n0('FRAGMENT', about(t), kids())];
    case '$if':
      return [n0('IF', about(t), held('TEST', p.condition), n0('THEN', nodes(p.then), kids()), p.else ? n0('ELSE', nodes(p.else)) : null)];
    case '$animate':
      out('enter and leave animations (drawn without)');
      return [n0('ANIMATE', about(t), p.condition === undefined ? null : held('TEST', p.condition), n0('THEN', kids()))];
    case '$each':
      return [n0('EACH', about(t), held('ITEMS', p.items), n('AS', word(p.as ?? 'item')), kids())];
    case '$agent':
      return [n0('ONE', about(t), held('AGENT', p.did), n('AS', word(p.as ?? 'agent')), kids())];
    case '$surface':
      return [n0('SURFACE', about(t), props(t), kids())];
    case '$routes':
      return [n0('ROUTE_OUTLET', about(t))];
    case '$panels':
      return [n0('PANEL_OUTLET', about(t), n('LANE', word(p.lane)), props(t, ['lane']))];
    case '$viewSlot':
      return [n0('SLOT_OUTLET', about(t), n('NAME', word(p.id)), p.label ? n('LABEL', p.label) : null, n0('DEFAULT', nodes(p.default)))];
    case '$part':
      if (PARTS[p.id]) return [n0('FRAGMENT', about(t), node(PARTS[p.id]))];
      out(`part ${p.id} of a We module (a marker stands there)`);
      return [n0('PART', about(t), n('ID', word(p.id)))];
    case '$page':
      out('$page: a page of the template in a panel');
      return [];
  }
  if (t.type[0] === '$') {
    out(`block ${t.type}`);
    return [];
  }
  const name = t.type.startsWith('we-') ? `we:${t.type.slice(3)}` : /^[a-z]/.test(t.type) ? `html:${t.type}` : `we:${t.type}`;
  return [n0(name, about(t), props(t), kids())];
}

const USES = [n0('USES', n('PREFIX', 'we'), n('ADDRESS', 'builtin:we')), n0('USES', n('PREFIX', 'html'), n('ADDRESS', 'builtin:html'))].map((u) => ({ ...u, children: u.children.map((c: J) => ({ ...c, value: { word: c.value } })) }));

function routes(list: J[] | undefined, views: J[]): J {
  if (!list?.length) return null;
  return n0(
    'ROUTES',
    list.flatMap((r) => {
      if (r.path === '$views') return views.map((v) => n0('ROUTE', n('PATH', v.meta.segment), n0('BODY', node(v))));
      const path = r.path.replace(/^\/?space\/:spaceId/, '').replace(/^\//, '');
      return [n0('ROUTE', n('PATH', path), n0('BODY', r.type ? node(r) : nodes(r.children)), routes(r.routes, views))];
    }),
  );
}

function view(id: string, shell: J, views: J[], fits: string[]) {
  left = new Map();
  const m = shell.meta;
  const panels = (m.panels ?? []).filter((p: J) => {
    if (p.node && p.id !== 'page') return true;
    out(`panel ${p.id}`);
    return false;
  });
  for (const k of Object.keys(m.recordViews ?? {})) out(`record page ${k}`);
  if (m.messages) out(`translations (${Object.keys(m.messages).join(', ')})`);
  const tree = n0(
    'VIEW',
    n('FORMAT', 1),
    n('NAME', m.name),
    n('HINT', m.description),
    n('ICON', word(m.icon)),
    USES,
    fits.map((f) => n('FOR', word(f))),
    n0('BODY', node({ ...shell, routes: undefined })),
    routes(shell.routes, views),
    panels.map((p: J) => n0('PANEL', n('ID', word(p.id)), n('LANE', word(p.home ?? 'inspector')), p.open === false ? n0('CLOSED') : null, n0('BODY', node(p.node)))),
  );
  // Text that a function reads out of the bundle's own table of messages.
  const text = print(tree).replaceAll(/t\(\{ key: 'opening' \}\)/g, "'Opening the field guide…'");
  writeFileSync(`${root}trees/ported/${id}.tree`, `# Ported from coasys/we 0e712f95e by scripts/port.mts. See LEFT-OUT.md.\n${text}`);
  report.push(`\n## ${id}\n\n${count(tree)} tree nodes, ${text.split('\n').length} lines. Left out:\n\n${[...left].sort((a, b) => b[1] - a[1]).map(([k, c]) => `- ${k}${c > 1 ? ` (${c} times)` : ''}`).join('\n') || '- nothing'}\n`);
  console.log(id, count(tree), 'nodes');
}

function theme(id: string, t: J) {
  writeFileSync(`${root}trees/themes/${id}.tree`, print(n('THEME', word(id), n('NAME', t.name), entries(t.overrides))));
}

// AI-only draft: no writes to the other ported templates or themes.
if (process.argv.includes('--ai')) {
  const aiSource = process.env.WE_AI_SOURCE ?? `${root}.we/packages/templates/shell/src`;
  const { aiSection } = await import(pathToFileURL(`${aiSource}/AiSettings.schema.ts`).href);
  const { aiArea } = await import(pathToFileURL(`${aiSource}/appSettings/ai.ts`).href);
  mkdirSync(`${root}.openclaw/ai-port`, { recursive: true });
  for (const [id, schema] of [['ai-section', aiSection], ['ai-area', aiArea]] as const) {
    left = new Map();
    const tree = n0('VIEW', n('FORMAT', 1), n('NAME', 'AI & connections'), USES, n('FOR', word('AiSetup')), n0('BODY', node(schema)));
    writeFileSync(`${root}.openclaw/ai-port/${id}.tree`, print(tree));
    writeFileSync(`${root}.openclaw/ai-port/${id}-left-out.md`, [...left].map(([key, count]) => `- ${key}: ${count}`).join('\n') || '- nothing');
  }
  writeFileSync(`${root}.openclaw/ai-port/area.json`, JSON.stringify(aiArea));
  // Guarded forms belong to native chrome, never tree state.
  const deeds: Record<string, [string, string, string?]> = {
    newAiEndpoint: ['Endpoint', 'add'], editAiEndpoint: ['Endpoint', 'settingsEdit', 'endpoint.id'],
    removeAiEndpoint: ['Endpoint', 'remove', 'endpoint.id'], newAiModel: ['Model', 'add'],
    editAiModel: ['Model', 'settingsEdit', 'model.id'], removeAiModel: ['Model', 'remove', 'model.id'],
    setDefaultAiModel: ['Model', 'standard', 'event.detail'], removeAiTask: ['Prompt', 'remove', 'task.id'],
    installLocalAi: ['LocalAi', 'install'], startLocalAi: ['LocalAi', 'start'],
    stopLocalAi: ['LocalAi', 'stop'], removeLocalAi: ['LocalAi', 'remove'],
    addDetectedEndpoint: ['Endpoint', 'add'], detectAiEndpoints: ['AiSetup', 'detect'],
  };
  const hostDeed = (name: string, args?: J[]): J => {
    if (name.endsWith('.addDetectedEndpoint')) return { $invoke: 'page.go', args: [{ $: '`Endpoint|add|${found.baseUrl}|${found.kind}`' }] };
    const target = deeds[name.split('.').at(-1)!];
    if (!target) return { $invoke: 'page.go', args: ['AiSetup|refresh'] };
    const id = target[2] ? (args?.[0]?.$ ?? target[2]) : undefined;
    return { $invoke: 'page.go', args: [id
      ? { $: '`' + target[0] + '/${' + id + '}|' + target[1] + '`' }
      : target[0] + '|' + target[1]] };
  };
  const adapt = (x: J): J => {
    if (Array.isArray(x)) return x.map(adapt).filter(x => x !== null);
    if (!x || typeof x !== 'object') return x;
    if (x.type === 'we-modal' || x.type === 'WhileDrawn') return null;
    if (x.$setLocal === 'removeLocalFiles') return null;
    if (x.type === '$if' && x.props?.condition?.$ === 'local.confirmRemoveLocal') return null;
    if (x.type === '$if' && /weApp\.runtime|weApp\.ai\.ai(EndpointForm|Form)/.test(x.props?.condition?.$ ?? '')) return null;
    if (x.type === 'Column' && x.children?.[1]?.props?.condition?.$ === 'item.detail')
      x = { ...x, children: [x.children[0], { type: 'we-text', props: { variant: 'body' }, children: [{ $: 'item.name' }] }, ...x.children.slice(1)] };
    if (typeof x.$ === 'string' && x.$.includes("plural(endpoint.modelCount, 'model', 'models')"))
      x = { $: x.$.replace("plural(endpoint.modelCount, 'model', 'models')} use it", "plural(endpoint.modelCount, 'model uses it', 'models use it')}") };
    if (x.type === 'we-button' && x.props?.onClick?.$invoke === 'weApp.ai.editAiEndpoint')
      x = { ...x, props: { ...x.props, label: 'Edit this server' } };
    // Setup remains available after the first server or local install.
    if (x.$?.startsWith('!(') && x.$.endsWith(' && count(weApp.ai.aiSetupOptions) > 1'))
      return { $: 'count(thing.values.settings.aiSetupOptions) > 1' };
    if (x.$invoke) return hostDeed(x.$invoke, x.args);
    if (x.$setLocal === 'confirmRemoveLocal') return hostDeed('removeLocalAi');
    if (x.$ !== undefined) return { $: String(x.$).replaceAll('weApp.ai.', 'thing.values.settings.').replaceAll('appearance.brand.name', JSON.stringify('Coasys Browser')) };
    return Object.fromEntries(Object.entries(x).map(([k, v]) => [k, k === '$localState' ? Object.fromEntries(Object.entries(v as J).filter(([name]) => !['confirmRemoveLocal', 'removeLocalFiles'].includes(name))) : adapt(v)]));
  };
  left = new Map();
  const live = n0('VIEW', n('FORMAT', 1), n('NAME', 'AI & connections'), USES, n('FOR', word('AiSetup')), n0('BODY', node(adapt(aiArea))));
  const liveText = print(live);
  if (/apiKey|weApp\/|PROFILE weApp|WhileDrawn/.test(liveText)) throw new Error('Untranslated store or secret binding in AI tree');
  writeFileSync(`${root}trees/node/ai-setup.tree`, '# WE appSettings/ai.ts and AiSettings.schema.ts at origin/dev 9f8a2f31a. Native port deeds own guarded forms.\n' + liveText);
  console.log('AI drafts and omission reports: .openclaw/ai-port');
} else {

mkdirSync(`${root}trees/ported`, { recursive: true });
mkdirSync(`${root}trees/themes`, { recursive: true });
const coasys = bundle('coasys');
view('coasys', coasys.templates.find((t: J) => t.id === 'space'), [], ['NEIGHBOURHOOD']);
// Under its own name in the list of themes: the browser's Coasys Glow is another one.
theme('glow', { ...coasys.themes[0], name: `${coasys.themes[0].name} (Lantern Commons)` });
for (const id of ['tool-library', 'field-guide']) {
  const b = bundle(id);
  view(id, b.templates[0], b.templates.slice(1), ['NEIGHBOURHOOD']);
  theme(b.theme.id, b.theme);
}
writeFileSync(`${root}trees/ported/LEFT-OUT.md`, report.join('\n'));

}
