/**
 * A view before anybody uses it: drawn beside the level, over what the place holds now, and nothing it asks for is sent.
 * When the kind it is for is not there yet, or has nothing in it, it stands over a few made-up things of that kind.
 */
import { addPort, addView, dropPort, engine, mountView, open } from '../engine/engine';
import { MemorySpace } from './memory';
import { el } from '../panels/panel';
import { thingOf } from '../kinds/record';
import { node as n, page, part, textOf, type Tree } from '../engine/tree';
import { check, type Checked } from '../kinds/views';

const reads = { tree: (t: string) => JSON.parse(engine.tree(t)) as Tree, add: (name: string, t: string) => void addView(name, t, false), fits: (v: string) => engine.fits(v) };
export const checkText = (text: string): Checked => check(text, reads);
export const treeOf = (text: string): Tree => reads.tree(text);

const SAMPLE = 'preview';
const DAY = 86_400_000;
const picture = (hue: number) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 4 3"><rect width="4" height="3" fill="hsl(${hue} 30% 45%)"/><circle cx="2" cy="1.6" r=".8" fill="hsl(${hue} 45% 65%)"/></svg>`)}`;
/** The fields a view takes a picture from. In a space a picture is kept as a text, its address: only the view says what it is. */
export function picturesIn(view: Tree): Set<string> {
  const out = new Set<string>();
  const walk = (t: Tree): void => {
    if (t[0] === 'PROP' && ['src', 'image'].includes(textOf(t, 'NAME') ?? '')) for (const v of t[3]) if (v[2]) out.add(String(v[1]).split('/').pop()!);
    t[3].forEach(walk);
  };
  walk(view);
  return out;
}
/** A place in the page with one kind and four things of it, no two alike. */
export function sample(shape: Tree, pictures = new Set<string>()): MemorySpace {
  const fields = shape[3].filter((p) => p[0] === 'PROPERTY');
  const value = (f: Tree, i: number): Tree => {
    const name = textOf(f, 'NAME')!;
    const type = pictures.has(name) ? 'picture' : (textOf(f, 'TYPE') ?? 'string');
    const options = part(f, 'ONE_OF')?.[3];
    return n(name, options?.length ? options[i % options.length][1] : type === 'number' ? (i + 1) * 3 : type === 'boolean' ? i % 2 === 0 : type === 'time' ? new Date(Date.now() + (i - 1.5) * 2 * DAY).toISOString() : type === 'picture' ? picture(90 + i * 40) : `${name.replace(/([A-Z])/g, ' $1').replace(/^./, (c) => c.toUpperCase())} ${i + 1}`);
  };
  const name = textOf(shape, 'NAME')!;
  return new MemorySpace(n('PERSPECTIVE', SAMPLE, n('NAME', 'Made-up things'), n('DNA', null, n('MAY', null, n('VALUE', 'create'), n('VALUE', 'edit'), n('VALUE', 'delete')), shape),
    n('GROUP', null, n('OF', name), ...[0, 1, 2, 3].map((i) => n('RECORD', `sample-${i + 1}`, ...fields.map((f) => value(f, i)), n('BY', 'did:me'), n('AT', new Date(Date.now() - i * DAY).toISOString()))))));
}
/** The `SHAPE` a kind of a place would be written as. */
export function shapeTree(source: string, kind: string): Tree | undefined {
  const each = part(open(source, kind, n('DESCRIBE')) ?? n(''), 'EACH');
  if (!each) return undefined;
  return n('SHAPE', null, n('NAME', kind), ...each[3].filter((f) => f[0] === 'FIELD' && textOf(f, 'TYPE') !== 'ref').map((f) => n('PROPERTY', null, ...f[3].filter((c) => ['NAME', 'TYPE', 'ONE_OF', 'MANY'].includes(c[0])))));
}

/** What a view does when it is drawn: how much it draws, and what went wrong. */
export interface Tried { errors: string[]; nodes: number; made: boolean }

export class Preview {
  readonly el = el('section', 'preview');
  private body = el('div', 'drawn');
  private view?: ReturnType<typeof mountView>;
  private round = 0;
  constructor() {
    this.el.hidden = true;
    this.el.setAttribute('aria-label', 'Preview');
  }
  close = (): void => {
    this.view?.dispose();
    this.view = undefined;
    this.el.hidden = true;
    dropPort(SAMPLE);
  };
  /**
   * Draw a text over a source. `shape` is a kind that is asked for together with it and is not there yet. `buttons` stand
   * beside the title. Answers what went wrong, in words for whoever wrote it.
   */
  show(source: string, text: string, shape: Tree | undefined, buttons: HTMLElement[]): Tried {
    this.close();
    const it = checkText(text);
    if (it.errors.length) return { errors: it.errors, nodes: 0, made: false };
    const kind = it.fits[0];
    const there = open(source, kind, page(0, 1));
    const some = there?.[0] === 'GROUP' && Boolean(part(there, 'RECORD'));
    const wanted = shape && textOf(shape, 'NAME') === kind ? merged(source, kind, shape) : shapeTree(source, kind);
    if (!there && !wanted) return { errors: [`There is no kind ${kind} here. Write its SHAPE too`], nodes: 0, made: false };
    const made = !some || Boolean(shape && wanted);
    if (made) addPort(SAMPLE, sample(wanted!, picturesIn(it.tree!)));
    const over = made ? SAMPLE : source;
    const errors: string[] = [];
    const name = `preview ${++this.round}`;
    addView(name, text, false);
    const shut = el('button', 'x', '×');
    shut.type = 'button';
    shut.setAttribute('aria-label', 'Close the preview');
    shut.onclick = this.close;
    const head = el('header');
    head.append(el('b', '', it.name || 'A view'), el('span', 'for', `Preview${made ? ' with made-up things' : ''} · nothing is saved or sent`), ...buttons, shut);
    this.body = el('div', it.size ? 'drawn card' : 'drawn');
    this.el.replaceChildren(head, this.body);
    this.el.hidden = false;
    try {
      this.view = mountView(this.body, name, over, '', '', {}, (why) => errors.push(why));
      this.view.session.only = true;
      if (it.size) {
        const first = open(over, kind, page(0, 1));
        const address = String(first && part(first, 'RECORD')?.[1]);
        this.view.session.provide('it', thingOf(open(over, address), address, (a) => open(over, a)));
      }
      this.view.setLive(true);
      this.view.session.flush();
    } catch (e) {
      errors.push(e instanceof Error ? e.message : String(e));
    }
    // What a press would do can not be seen in the picture: a button may be called one thing and do another.
    const presses = this.view?.session.presses() ?? [];
    if (presses.length) {
      const list = el('ul', 'writes');
      list.append(...presses.slice(0, 8).map((p) => { const li = el('li', p.empties ? 'empties' : ''); li.append(el('b', '', `“${p.label}”`), ` ${p.writes}`); return li; }), ...(presses.length > 8 ? [el('li', '', `and ${presses.length - 8} more`)] : []));
      this.el.insertBefore(list, this.body);
    }
    const missing = [...new Set([...this.body.querySelectorAll('.missing')].map((m) => m.textContent ?? ''))];
    errors.push(...missing.map((m) => `Not known here: ${m}`));
    return { errors: [...new Set(errors)], nodes: this.view?.session.drawn.cells.size ?? 0, made };
  }
}
/** A kind that is there, with the fields that are asked for. */
function merged(source: string, kind: string, shape: Tree): Tree {
  const had = shapeTree(source, kind);
  const names = new Set(had?.[3].filter((p) => p[0] === 'PROPERTY').map((p) => textOf(p, 'NAME')));
  return had ? n('SHAPE', null, ...had[3], ...shape[3].filter((p) => p[0] === 'PROPERTY' && !names.has(textOf(p, 'NAME')))) : n('SHAPE', null, ...shape[3].filter((p) => p[0] !== 'RELATION'));
}
