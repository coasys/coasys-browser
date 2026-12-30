/**
 * Resolved nodes to components. It keeps one small reactive cell per node and applies the
 * engine's patches to those, so a change touches the one element it is about. No expression, no loop
 * and no We schema here, and no component either: these come out of the registry (`components/registry.ts`).
 */
import { type ElementPart, find, type Part, refusal, type SolidPart } from '../components/registry';
import type { Answers } from './answers';
import { Asked } from './asked';
import type { From } from './over';
import { Presses } from './presses';
import { telling } from './trust';
import { batch, createContext, createEffect, createMemo, createSignal, ErrorBoundary, For, type JSX, mergeProps, onCleanup, useContext, type Accessor, type Setter } from 'solid-js';
import { Dynamic, insert } from 'solid-js/web';

import { barred, nativeName, placed, safe } from './safe';
import { solidEvent } from './solidEvent';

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

/** `tells` says what a handler would do, in the browser's own words. */
interface Ctx { drawn: Drawn; fire: Fire; source: string; view: string; /** It came with the browser. */ own: () => boolean; tells?: (handler: number) => string[]; /** What the person said about its parts. */ answers: Answers; from: From }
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

/** `{ "$do": n }` inside a value becomes a function. */
function withHandlers(v: unknown, fire: Fire): unknown {
  if (v === null || typeof v !== 'object') return v;
  if ('$do' in v) return (e: unknown) => fire((v as { $do: number }).$do, plainEvent(e));
  // Read only when one is in there: most values are plain and stay the store's own.
  if (!JSON.stringify(v).includes('"$do"')) return v;
  if (Array.isArray(v)) return v.map((x) => withHandlers(x, fire));
  return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, withHandlers(x, fire)]));
}

/** The children of a node: all, only those for one slot, or those for none of these. */
function Kids(props: { of: Cell; slot?: string; but?: readonly string[] }) {
  const { drawn } = useContext(Context)!;
  const at = (id: number) => drawn.cells.get(id)?.slot;
  const kids = () => (props.slot ? props.of.kids().filter((id) => at(id) === props.slot) : props.but ? props.of.kids().filter((id) => !props.but!.includes(at(id) ?? '')) : props.of.kids());
  return <For each={kids()}>{(id) => <NodeView id={id} />}</For>;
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
  const part = found(cell.type);
  if (!part) return <div class="missing" slot={cell.slot}>{`${cell.type}: not in this host`}</div>;
  if (part.trusted && !ctx.own()) return <div class="missing" slot={cell.slot}>{refusal(cell.type, part)}</div>;
  if (part.asks && !ctx.own()) return inSlot(cell, asked(cell, part, ctx));
  return part.kind === 'element' ? element(cell, part, ctx) : inSlot(cell, solid(cell, part, ctx));
}
/** A component draws its own root, so its place in a parent's slot is said by a wrapper. */
const inSlot = (cell: Cell, drawn: JSX.Element): JSX.Element => (cell.slot ? <div slot={cell.slot} style={{ display: 'contents' }}>{drawn}</div> : drawn);

/** A part the person is asked about first: it is not made before the yes. */
function asked(cell: Cell, part: Part, ctx: Ctx): JSX.Element {
  const wish = createMemo(() => part.asks!(givenTo(part, ctx, cell.props())), undefined, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  // What it was made for before goes with another answer.
  return createMemo(() => {
    const it = wish();
    // One drawn by the browser takes and tells what the part does.
    const as: Part = part.theirs ? { ...part.theirs, takes: part.takes, events: part.events } : part;
    const drawn = () => (as.kind === 'element' ? element(cell, as, ctx, true) : solid(cell, as, ctx));
    if (!it) return drawn();
    if ('never' in it) return <div class="missing">{it.never}</div>;
    return <Asked wish={it} answers={ctx.answers} pressed={ctx.from.presses.heard}>{drawn()}</Asked>;
  }) as unknown as JSX.Element;
}

/** The part for `<address>#<name>`, as the engine passes it through. */
function found(type: string): Part | undefined {
  const cut = type.lastIndexOf('#');
  // Without an address it is one of the engine's own: the root, a lane, a surface, a part.
  if (cut < 0) return type.includes(':') ? undefined : find('builtin:browser', type);
  return find(type.slice(0, cut), type.slice(cut + 1));
}

/** What a view may say to a part: one from a space only what is described of it. */
const allowed = (part: Part, ctx: Ctx, name: string): boolean => !part.takes || ctx.own() || part.takes(name);
/** All it says to a part, with what is not for it to say. */
function givenTo(part: Part, ctx: Ctx, all: Props): Props {
  const given = Object.fromEntries(Object.entries(all).filter(([k]) => allowed(part, ctx, k)));
  return part.fixed && !ctx.own() ? { ...given, ...part.fixed(given) } : given;
}

function solid(cell: Cell, part: SolidPart, ctx: Ctx): JSX.Element {
  const handlers = createMemo(() => {
    const out: Props = {};
    // The number is read when the event comes: it stays the same while the steps behind it change.
    for (const event of Object.keys(cell.on())) out[solidEvent(event, part.events)] = (e: unknown) => ctx.fire(cell.on()[event], plainEvent(e));
    return out;
  });
  // A value that did not change stays the same object, so what reads it does not run again.
  const one = (k: string, v: unknown) => (part.reads?.[k] ? part.reads[k](v) : safe(k, withHandlers(v, ctx.fire)));
  let raw: Props = {};
  let made: Props = {};
  const values = createMemo(() => {
    const now = givenTo(part, ctx, cell.props());
    made = Object.fromEntries(Object.entries(now).map(([k, v]) => [k, k in made && raw[k] === v ? made[k] : one(k, v)]));
    raw = now;
    return made;
  });
  // Some parts take what stands in one place of them as a property.
  const slots = Object.defineProperties({}, Object.fromEntries((part.slots ?? []).map((slot) => [slot, { enumerable: true, get: () => <Kids of={cell} slot={slot} /> }])));
  // Children only where there are some: a part may hand on all it is given, and an element takes none that way.
  const any = createMemo(() => cell.kids().length > 0);
  const inner = createMemo(() => (any() ? { get children() { return <Kids of={cell} but={part.slots} />; } } : {}));
  return <Dynamic component={part.component} {...mergeProps(values, handlers, slots, inner)} />;
}

/** We's custom elements take properties, native elements take attributes. */
function element(cell: Cell, part: ElementPart, ctx: Ctx, slotted = false): JSX.Element {
  const type = part.tag;
  const el = document.createElement(type) as HTMLElement & Props;
  const custom = type.includes('-');
  if (cell.slot && !slotted) el.slot = cell.slot;
  part.made?.(el);
  let last: Props = {};
  createEffect(() => {
    const now = givenTo(part, ctx, cell.props());
    for (const k of Object.keys(last)) if (!(k in now)) set(el, custom, k, undefined);
    for (const [k, v] of Object.entries(now)) if (!(k in last) || last[k] !== v) set(el, custom, k, withHandlers(v, ctx.fire));
    last = now;
    // After what the view says of its style: this is not for it to say.
    if (part.holds && !ctx.own()) el.style.setProperty('contain', 'layout paint', 'important');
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
/** The name of the view a component stands in: for one that has one place, and is only there. */
export const useView = (): string => useContext(Context)!.view;
/** What a sheet over the page has to know of the view it is opened by. */
export const useFrom = (): From => useContext(Context)!.from;

/**
 * `broke` is told when a component could not be drawn, now or later. Then nothing of the view stays. `own`: the view came with the
 * browser. Any other one gets no part that is only for these.
 */
export function View(props: { drawn: Drawn; fire: Fire; source: string; view: string; own: () => boolean; tells?: Ctx['tells']; broke?: (why: string) => void; /** The element that holds the view and nothing else, for what is pressed in it. */ box?: HTMLElement; answers: Answers }): JSX.Element {
  const from: From = { view: props.view, presses: new Presses(), box: props.box };
  onCleanup(props.answers.use());
  if (props.box) onCleanup(from.presses.on(props.box));
  return (
    <ErrorBoundary fallback={(e: unknown) => (props.broke?.(e instanceof Error ? e.message : String(e)), console.warn('a view', e), null)}>
    <Context.Provider value={{ drawn: props.drawn, fire: props.fire, source: props.source, view: props.view, own: props.own, tells: props.tells, answers: props.answers, from }}>
      <NodeView id={0} />
    </Context.Provider>
    </ErrorBoundary>
  );
}
