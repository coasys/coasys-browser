/** What is drawn in a circle that shows a view: the view over its source, with what the host lends it. */
import { display } from './display';
import { addView, engine, mountView, open, page, textOf, watch } from './engine';
import { coded, type Levels, PAGE, split } from './levels';
import { clip, whoIs } from './names';
import type { Content } from './plane';
import { recordOf, thingOf } from './record';
import { HELD, PRESENCE, SOURCES, START } from './scenario';
import { Sheet, type SheetHost } from './sheet';
import { takeOff, wear } from './theme';
import { file } from './trees';

/**
 * What a ported template is lent. For the test data that is a tree of its own. In a space it is who is looking and
 * where, from the tree of the space, and the template's own pages. Other people's names are not asked for.
 */
function hostOf(view: string, source: string): string {
  if (SOURCES.includes(source) && !HELD.includes(source)) return file(`host/${source}`, '');
  const space = open(source, '');
  const q = JSON.stringify;
  // As the engine writes it in an address: one step.
  const here = source.replaceAll('/', '%2F');
  const did = q((space && textOf(space, 'ME')) ?? '');
  const me = `ENTRY ( NAME did, VALUE ${did} ), ENTRY ( NAME name, VALUE "You" )`;
  const like = file(`host/${view.replace('ported/', '')}`, '');
  const at = like.indexOf('  VIEW_NAV\n');
  return `HOST
  PROFILE currentDataset ( VALUE ${q(here)} )
  PROFILE me ( ${me} )
  PROFILE identity ( ENTRY ( NAME ownDids, LIST ( VALUE ${did} ) ), ENTRY ( NAME memberDids, LIST ( VALUE ${did} ) ), ENTRY ( NAME profiles, LIST ( OBJECT ( ${me} ) ) ) )
  PROFILE spaceSettings ( ENTRY ( NAME currentSpace, OBJECT ( ENTRY ( NAME name, VALUE ${q((space && textOf(space, 'NAME')) ?? '')} ) ) ) )
${at < 0 ? '' : like.slice(at).replace(/"\/space\/[\w-]+\//g, `"/space/${here}/`)}`;
}

/** What a page of a node is lent: the hands that ask, set by who has them, and the views a node brings for its own things. */
export const MACHINES = ['machine'];
export const sheets: SheetHost = {
  open: (source, address) => open(source, address, page(0, 200)),
  ask: (_ask, _box, over) => over(),
  view: () => undefined,
  mount: (view, source, address, el, go) => {
    const m = mountView(el, view, source, '', '', { 'page.go': (name: string) => name && go(name) });
    const look = () => { m.session.provide('thing', thingOf(open(source, address), address, (a) => open(source, a))); m.session.flush(); };
    look();
    m.setLive(true);
    return { look, dispose: m.dispose };
  },
};

/** A fragment on its card: given the thing as it is now, and again when it changes. */
export function mountCard(source: string, address: string, view: string, el: HTMLElement, broke: (why: string) => void = () => {}): Content {
  const m = mountView(el, view, source, '', '', {}, broke);
  const show = () => m.session.provide('it', thingOf(open(source, address), address, (a) => open(source, a)));
  show();
  m.session.flush();
  const stop = watch(source, show);
  return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
}

/** How a list of a level is drawn: set by who has the hands for it. */
export const lists: { mount(id: string, el: HTMLElement): Content } = { mount: () => ({ setLive: () => {}, dispose: () => {} }) };

let dnaAdded = false;
/** SEAM(map-m5): the empty word of a place is the social DNA map. Any other word stays the sentences. */
function ensureDna(): void {
  if (dnaAdded) return;
  dnaAdded = true;
  addView('dna', file('dna'), true);
}

/** The theme a level brings with it: the one of the template it is shown by, where a template may bring one. On a map a view is at its place, whatever the level shows: `mode`. */
function themeOf(levels: Levels, id: string, mode = levels.modeOf(id)): string | undefined {
  const { source, address } = split(id);
  if (!display.useTemplateTheme() || mode !== 'view') return undefined;
  const space = !SOURCES.includes(source);
  return START.find((s) => s.theme && (space ? !address && s.view === levels.viewOf(id) : s.id.startsWith(`${source}|`)))?.theme;
}

/**
 * A space's theme may cover the whole window, never the document: the browser's own questions (the door, the asks, the
 * dialogs) live outside `#app` and keep the person's theme, and the boxes `hands` draws inside have it on themselves
 * (`Hands.chrome`). Which one is on is only a matter of where one is, the deepest level that brings one: what is drawn
 * small beside it brings its own to itself and to nothing else. `open`: on a map, the place one is in when its view is open
 * over all of it. Then one is in that view; a map without it is the browser's own.
 */
export function coverWindow(levels: Levels, themes: (id: string) => unknown, path: string[], open?: string): void {
  const app = document.getElementById('app')!;
  let theme: string | undefined;
  if (display.themeScopeGlobal()) for (const id of path) theme = themeOf(levels, id, id === open ? 'view' : levels.modeOf(id)) ?? theme;
  if (app.dataset.themed === theme) return;
  if (theme) wear(app, theme, themes);
  else takeOff(app);
}

export function mount(levels: Levels, themes: Map<string, unknown>, id: string, el: HTMLElement, broke: (why: string) => void = () => {}, mode = levels.modeOf(id)): Content {
  const { source, address, from, word } = split(id);
  if (mode === 'list') return lists.mount(id, el);
  if (mode === 'view' && levels.viewOf(id) === 'sheet') {
    const s = new Sheet(levels, sheets, address ? [source] : [...new Set([source, ...MACHINES])], el);
    const stops = [...new Set([source, ...MACHINES])].map((x) => watch(x, () => s.look()));
    return { setLive: (on) => s.setLive(on), dispose: () => (stops.forEach((f) => f()), s.dispose()) };
  }
  // A template has its own look on what it draws, where it may bring one: the Space themes choices of Appearance.
  // Everything else is in the browser's.
  const theme = themeOf(levels, id, mode);
  if (theme) wear(el, theme, (t) => themes.get(t));
  // The box of a view on a map is used again: what was in it before may have brought one.
  else if (el.dataset.themed) takeOff(el);
  if (word !== undefined) {
    // The map is that of a whole place. What a thing is, or a kind, stands in sentences.
    if (word === '' && !address) {
      ensureDna();
      const m = mountView(el, 'dna', source, '', '', {}, broke);
      m.session.flush();
      return { setLive: m.setLive, dispose: m.dispose };
    }
    const m = mountView(el, 'describe', source, '', '', { 'place.word': (to: string) => (to.startsWith('!') ? levels.onDeed?.(source, to.slice(1)) : levels.onWord?.(levels.wordOf(`${source}|${coded(address)}`, to)!)) });
    const show = () => {
      const p = levels.page(id);
      m.session.provide('page', p ? { ...p, sentences: p.sentences.map((s) => ({ ...s, pieces: s.pieces.map((x) => ({ ...x, link: x.to !== undefined })) })) } : { title: '', kind: 'loading', sentences: [] });
    };
    show();
    m.session.flush();
    const stop = watch(source, show);
    return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
  }
  if (mode === 'raw') {
    const m = mountView(el, 'raw', source, '', '');
    // A group is printed as the page of it that this level is.
    const ask = levels.tree(id)?.[0] === 'GROUP' ? `ASK ( FROM ${from}, LIMIT ${PAGE} )` : undefined;
    const show = () => m.session.provide('raw', clip(engine.open(source, address, ask) ?? '', 200_000));
    show();
    m.session.flush();
    const stop = watch(source, show);
    return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
  }
  const view = levels.viewOf(id)!;
  // What somebody typed into the form of an action, by action and field. Kept here, never in a source.
  const typed = new Map<string, Record<string, unknown>>();
  const busy = new Set<string>();
  let show = (): void => {};
  const forms = {
    'form.set': (action: string, field: string, value: unknown) => {
      typed.set(action, { ...typed.get(action), [field]: value });
      show();
    },
    'form.sending': (action: string) => (busy.add(action), show()),
    // What was typed is let go when it is saved, and not before.
    'form.sent': (action: string) => (busy.delete(action), typed.delete(action), show()),
    'form.refused': (action: string) => (busy.delete(action), show()),
  };
  const m = mountView(el, view, source, hostOf(view, source), '', { ...PRESENCE, ...forms }, broke);
  if (view === 'record') {
    show = () => {
      const t = open(source, address, page(0, 40));
      const typing = (action: string) => ({ values: typed.get(action) ?? {}, busy: busy.has(action) });
      m.session.provide('record', recordOf(t, address, typing, (id) => open(source, id), (did) => whoIs(did, (d) => open(source, d), levels.me(source))));
    };
    show();
    m.session.flush();
    const stop = watch(source, show);
    return { setLive: m.setLive, dispose: () => (stop(), m.dispose()) };
  }
  return m;
}
