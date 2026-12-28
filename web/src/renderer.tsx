/**
 * Resolved nodes to We's components. It keeps one small reactive cell per node and applies the
 * engine's patches to those, so a change touches the one element it is about. No expression, no loop
 * and no We schema here.
 */
import { telling } from './trust';
import {
  AvatarStack, Card, CountMark, Column, Combobox, DropdownMenu, EditableImage, Grid, ImageLightbox, Row, Search, Select, SignalControl,
} from '@we/components/solid';
import { BlockComposer, BlockRenderer } from '@we/block-solid';
import { batch, createContext, createEffect, createMemo, createSignal, ErrorBoundary, For, type JSX, mergeProps, onCleanup, useContext, type Accessor, type Setter } from 'solid-js';
import { Dynamic, insert } from 'solid-js/web';

import { cleanBlocks } from './blocks';
import { barred, nativeName, placed, safe } from './safe';

type Props = Record<string, unknown>;
interface NodeJson { type?: string; props?: Props; kids?: number[]; on?: Record<string, number>; slot?: string; text?: string }
export type Patch =
  | ['new', number, NodeJson]
  | ['props', number, Props, string[]]
  | ['on', number, Record<string, number>]
  | ['text', number, string]
  | ['kids', number, number[]]
  | ['gone', number[]];

interface Cell {
  type: string;
  slot?: string;
  props: Accessor<Props>;
  setProps: Setter<Props>;
  on: Accessor<Record<string, number>>;
  setOn: Setter<Record<string, number>>;
  kids: Accessor<number[]>;
  setKids: Setter<number[]>;
  text: Accessor<string>;
  setText: Setter<string>;
}

export type Fire = (handler: number, event: unknown) => void;

/** The nodes one session has drawn. */
export class Drawn {
  readonly cells = new Map<number, Cell>();
  /** A node drawn again as another component is a new cell: the version tells its parent. */
  private versions = new Map<number, [Accessor<number>, Setter<number>]>();

  version(id: number): number {
    let v = this.versions.get(id);
    if (!v) this.versions.set(id, (v = createSignal(0)));
    return v[0]();
  }

  apply(patches: Patch[]): void {
    batch(() => {
      for (const p of patches) {
        if (p[0] === 'new') {
          const [, id, n] = p;
          const again = this.cells.has(id);
          const [props, setProps] = createSignal<Props>(n.props ?? {});
          const [on, setOn] = createSignal(n.on ?? {});
          const [kids, setKids] = createSignal(n.kids ?? []);
          const [text, setText] = createSignal(n.text ?? '');
          this.cells.set(id, { type: n.type ?? '#', slot: n.slot, props, setProps, on, setOn, kids, setKids, text, setText });
          if (again) this.versions.get(id)?.[1]((v) => v + 1);
        } else if (p[0] === 'gone') {
          for (const id of p[1]) {
            this.cells.delete(id);
            this.versions.delete(id);
          }
        } else {
          const cell = this.cells.get(p[1]);
          if (!cell) continue;
          if (p[0] === 'props') {
            const now = { ...cell.props(), ...p[2] };
            for (const k of p[3]) delete now[k];
            cell.setProps(now);
          } else if (p[0] === 'on') cell.setOn(p[2]);
          else if (p[0] === 'text') cell.setText(p[2]);
          else cell.setKids(p[2]);
        }
      }
    });
  }
}

/** What the addresses a view binds with USES stand for on this page. */
const CATALOGS: Record<string, 'we' | 'html' | 'browser'> = { 'builtin:we': 'we', 'builtin:html': 'html', 'builtin:browser': 'browser' };

const COMPONENTS: Record<string, (props: any) => JSX.Element> = {
  AvatarStack, BlockComposer, BlockRenderer, Card, Column, Combobox, CountMark, DropdownMenu, EditableImage, Grid, ImageLightbox, Row, Search, Select, SignalControl,
};
/** What the page adds: the tree canvas, orbs, the stand-in for a part of a We module. */
export function provide(name: string, component: (props: any) => JSX.Element): void {
  COMPONENTS[name] = component;
}

/** Native elements a view may use: none that runs or loads a document. */
const NATIVE = new Set(['button', 'div', 'span', 'p', 'a', 'ul', 'ol', 'li', 'section', 'header', 'footer', 'main', 'h1', 'h2', 'h3', 'h4', 'img', 'form', 'label', 'pre', 'code', 'strong', 'em']);

/** `tells` says what a handler would do, in the browser's own words. */
interface Ctx { drawn: Drawn; fire: Fire; source: string; tells?: (handler: number) => string[] }
const Context = createContext<Ctx>();

/** What of an event the engine gets: plain data. */
export function plainEvent(e: unknown): unknown {
  const plain = (v: unknown, depth: number): unknown => {
    if (v === null || ['string', 'number', 'boolean'].includes(typeof v)) return v;
    if (typeof v !== 'object' || depth > 5 || v instanceof Node || v instanceof Window) return undefined;
    if (Array.isArray(v)) return v.map((x) => plain(x, depth + 1) ?? null);
    if (v instanceof Event) {
      const { key, shiftKey, ctrlKey, metaKey, altKey, isComposing } = v as KeyboardEvent;
      const target = v.target as HTMLInputElement | null;
      return { type: v.type, key, shiftKey, ctrlKey, metaKey, altKey, isComposing, value: target?.value, detail: plain((v as CustomEvent).detail, depth + 1) };
    }
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, plain(x, depth + 1)]).filter(([, x]) => x !== undefined));
  };
  return plain(e, 0) ?? null;
}

const eventProp = (event: string) => `on${event[0].toUpperCase()}${event.slice(1)}`;

/** `{ "$do": n }` inside a value becomes a function. */
function withHandlers(v: unknown, fire: Fire): unknown {
  if (v === null || typeof v !== 'object') return v;
  if ('$do' in v) return (e: unknown) => fire((v as { $do: number }).$do, plainEvent(e));
  // Read only when one is in there: most values are plain and stay the store's own.
  if (!JSON.stringify(v).includes('"$do"')) return v;
  if (Array.isArray(v)) return v.map((x) => withHandlers(x, fire));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withHandlers(x, fire)]));
}

function Kids(props: { of: Cell }) {
  return <For each={props.of.kids()}>{(id) => <NodeView id={id} />}</For>;
}

function NodeView(props: { id: number }) {
  const ctx = useContext(Context)!;
  return createMemo(() => {
    ctx.drawn.version(props.id);
    const cell = ctx.drawn.cells.get(props.id);
    return cell ? draw(cell, ctx) : null;
  }) as unknown as JSX.Element;
}

function draw(cell: Cell, ctx: Ctx): JSX.Element {
  if (cell.type === '#') return <>{cell.text()}</>;
  const [catalog, name] = found(cell.type);
  const comp = catalog && catalog !== 'html' ? (COMPONENTS[name] as ((props: any) => JSX.Element) | undefined) : undefined;
  // A We name with a small first letter is one of its elements: `we:button` is <we-button>.
  const type = catalog === 'we' && !comp ? `we-${name}` : name;
  const known = comp || (catalog === 'html' ? NATIVE.has(name) : catalog === 'we' && customElements.get(type));
  if (!known) return <div class="missing" slot={cell.slot}>{`${cell.type}: not in this host`}</div>;
  const drawn = comp ? solid(cell, comp, ctx) : element(cell, type, ctx);
  // A component draws its own root, so its place in a parent's slot is said by a wrapper.
  return cell.slot && comp ? <div slot={cell.slot} style={{ display: 'contents' }}>{drawn}</div> : drawn;
}

/** `<address>#<name>`, as the engine passes it through, to a catalog of this page. */
function found(type: string): [string | undefined, string] {
  const cut = type.lastIndexOf('#');
  // Without an address it is one of the engine's own: the root, a lane, a surface, a part.
  if (cut < 0) return [type.includes(':') ? undefined : 'browser', type];
  return [CATALOGS[type.slice(0, cut)], type.slice(cut + 1)];
}

function solid(cell: Cell, comp: (props: any) => JSX.Element, ctx: Ctx): JSX.Element {
  const handlers = createMemo(() => {
    const out: Props = {};
    // The number is read when the event comes: it stays the same while the steps behind it change.
    for (const event of Object.keys(cell.on())) out[eventProp(event)] = (e: unknown) => ctx.fire(cell.on()[event], plainEvent(e));
    return out;
  });
  // A value that did not change stays the same object, so what reads it does not run again.
  const one = (k: string, v: unknown) => (k === 'editorState' ? cleanBlocks(v, comp === BlockRenderer) : safe(k, withHandlers(v, ctx.fire)));
  let raw: Props = {};
  let made: Props = {};
  const values = createMemo(() => {
    const now = cell.props();
    made = Object.fromEntries(Object.entries(now).map(([k, v]) => [k, k in raw && raw[k] === v ? made[k] : one(k, v)]));
    raw = now;
    return made;
  });
  return (
    <Dynamic component={comp} {...mergeProps(values, handlers)}>
      <Kids of={cell} />
    </Dynamic>
  );
}

/** We's custom elements take properties, native elements take attributes. */
function element(cell: Cell, type: string, ctx: Ctx): JSX.Element {
  const el = document.createElement(type) as HTMLElement & Props;
  const custom = type.includes('-');
  if (cell.slot) el.slot = cell.slot;
  let last: Props = {};
  createEffect(() => {
    const now = cell.props();
    for (const k of Object.keys(last)) if (!(k in now)) set(el, custom, k, undefined);
    for (const [k, v] of Object.entries(now)) if (!(k in last) || last[k] !== v) set(el, custom, k, withHandlers(v, ctx.fire));
    last = now;
  });
  createEffect(() => {
    const names = Object.keys(cell.on());
    const drop = names.map((event) => {
      const name = event.toLowerCase();
      const listen = (e: Event) => ctx.fire(cell.on()[event], plainEvent(e));
      el.addEventListener(name, listen);
      return () => el.removeEventListener(name, listen);
    });
    onCleanup(() => drop.forEach((f) => f()));
  });
  // What a button does can be known before it is pressed.
  if (ctx.tells) onCleanup(telling(el, () => (cell.on().click === undefined ? [] : ctx.tells!(cell.on().click))));
  insert(el, () => <Kids of={cell} />);
  return el;
}

function set(el: HTMLElement & Props, custom: boolean, key: string, asked: unknown): void {
  if (barred(key, asked) || (!custom && !nativeName(key))) return;
  // An address it may not have: then it has none.
  const value = safe(key, asked);
  if (key === 'styles' || key === 'style') {
    if (value && typeof value === 'object') for (const [k, v] of Object.entries(value)) if (placed(k, v)) el.style.setProperty(k.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`), String(v));
    return;
  }
  if (custom && !/^(data|aria)-/.test(key)) {
    el[key] = value;
    return;
  }
  if (value === undefined || value === null || value === false) el.removeAttribute(key);
  else el.setAttribute(key, String(value));
}

/** The source the view around a component reads: for a component that reads trees itself. */
export const useSource = (): string => useContext(Context)!.source;

/** `broke` is told when a component could not be drawn, now or later. Then nothing of the view stays. */
export function View(props: { drawn: Drawn; fire: Fire; source: string; tells?: Ctx['tells']; broke?: (why: string) => void }): JSX.Element {
  return (
    <ErrorBoundary fallback={(e: unknown) => (props.broke?.(e instanceof Error ? e.message : String(e)), console.warn('a view', e), null)}>
    <Context.Provider value={{ drawn: props.drawn, fire: props.fire, source: props.source, tells: props.tells }}>
      <NodeView id={0} />
    </Context.Provider>
    </ErrorBoundary>
  );
}
provide('root', (props: { children?: JSX.Element }) => <>{props.children}</>);
provide('SURFACE', (props: { children?: JSX.Element; styles?: JSX.CSSProperties }) => (
  <div style={{ width: '100%', height: '100%', ...props.styles }}>{props.children}</div>
));
provide('Lane', Column);
provide('Part', (props: { part: string }) => <div class="missing">{`${props.part}: a part of a We module, not in the prototype`}</div>);
