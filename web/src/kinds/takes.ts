/**
 * Who takes a thing: which field of its kind says it, who that is, and the faces that show it. Of a field that leads to a person the
 * person is written; of one that holds words, the name, as We writes it, and it is read back the way We finds who was named.
 */
import type { Description, Field } from './describe';
import { el } from '../panels/panel';

export interface Member { did: string; name: string; hue: number; picture?: string }
/** `did`: the person, when the name is of one here. */
export interface Taker { name: string; did?: string; hue: number; picture?: string }
/** `ref`: the field leads to the person, and holds no words. */
export interface WhoField { name: string; label: string; ref: boolean }

/**
 * The field of a kind that says who takes a thing: one that leads to a person, else the one a set says for it. `person`: whether a
 * reference to a kind of this name is one to a person. `said`: the field by the address of a kind, from the sets.
 */
export function whoField(d: Description | undefined, person: (of: string) => boolean, said: ReadonlyMap<string, string>): WhoField | undefined {
  if (!d) return undefined;
  const one = (f: Field): boolean => !f.many && !f.fixed && !f.secret && !f.options.length;
  const to = d.fields.find((f) => one(f) && f.type === 'ref' && person(f.of));
  if (to) return { name: to.name, label: to.label, ref: true };
  const name = d.cls ? said.get(d.cls) : undefined;
  const f = name ? d.fields.find((x) => x.name === name && one(x)) : undefined;
  return f && { name: f.name, label: f.label, ref: f.type === 'ref' };
}

const low = (s: string): string => s.trim().toLowerCase();
/** Who is meant by what a field holds: a DID, a name, or the first name somebody said, when one person alone has it. */
export function takerOf(value: string, people: Member[], hue: (name: string) => number): Taker | undefined {
  const v = value.trim();
  if (!v) return undefined;
  const whole = people.filter((p) => p.did === v || (p.name && low(p.name) === low(v)));
  const found = whole.length ? whole : people.filter((p) => low(p.name).startsWith(`${low(v)} `));
  const p = found.length === 1 ? found[0]! : undefined;
  return p ? { name: p.name || p.did, did: p.did, hue: p.hue, ...(p.picture ? { picture: p.picture } : {}) } : { name: v, hue: hue(v) };
}
/** What is written for a person: their name, and their DID where they have none or somebody else here has the same. */
export const writtenFor = (p: Member, people: Member[], ref: boolean): string => (!ref && p.name && people.filter((q) => low(q.name) === low(p.name)).length === 1 ? p.name : p.did);

/** A face: the picture, else the first letter. */
export function faceOf(t: Taker | Member, tag: 'span' | 'i' = 'span'): HTMLElement {
  const e = el(tag, 'taker', t.picture ? '' : ([...t.name.replace(/^did:\w+:/, '')][0] ?? '?').toUpperCase());
  e.style.setProperty('--h', String(t.hue));
  if (t.picture) e.style.backgroundImage = `url(${JSON.stringify(t.picture)})`;
  e.title = t.name;
  e.dataset.name = t.name;
  return e;
}

// ---- beside the chosen thing ----

export interface Offer { people: Member[]; now?: Taker; me?: string; note: string; take(p?: Member): string | undefined }
/** So many faces stand beside a thing at once; the others are behind one press. */
const FACES = 7;

/** So long a finger or a button rests on a face before it says who that is. */
const HOLD = 500;
/** A press does what the button does. Held, or with the other button, it shows the person instead: a longer way, not by accident. */
function holds(b: HTMLElement, show: () => void, press: () => void): void {
  let wait = 0;
  let held = false;
  let from = [0, 0];
  const stop = (): void => clearTimeout(wait);
  b.onpointerdown = (e) => {
    stop();
    held = false;
    from = [e.clientX, e.clientY];
    if (e.button === 0) wait = window.setTimeout(() => { held = true; show(); }, HOLD);
  };
  b.onpointermove = (e) => { if (Math.hypot(e.clientX - from[0]!, e.clientY - from[1]!) > 8) stop(); };
  b.onpointerup = b.onpointerleave = b.onpointercancel = stop;
  b.oncontextmenu = (e) => { e.preventDefault(); stop(); if (!held) show(); held = true; };
  // A key has no press before it: only the click that ends a hold is left out.
  b.onclick = (e) => { if (held && e.detail) return void (held = false); held = false; press(); };
}

/** “Who?” and the faces of the people of the place: one press takes it for that one, one on whose it is takes it off. */
export function takesPart(of: (id: string) => Offer | undefined, done: (refused: string | undefined) => void, person: (did: string) => void): { key: string; make(id: string): HTMLElement | undefined } {
  let all = '';
  return {
    key: 'takes',
    make(id) {
      const o = of(id);
      if (!o) return undefined;
      const { now, people } = o;
      const has = (p: Member): boolean => now !== undefined && now.did === p.did;
      // A name of nobody here can be taken off too.
      const list: Member[] = now && now.did === undefined ? [...people, { did: '', name: now.name, hue: now.hue }] : people;
      const more = all === id ? 0 : Math.max(0, list.length - FACES);
      const shown = more ? [...list.slice(0, FACES - 1), ...list.slice(FACES - 1).filter((p) => has(p) || !p.did)] : list;
      const box = el('div', 'takes');
      box.setAttribute('role', 'group');
      box.setAttribute('aria-label', 'Who takes it');
      box.append(el('span', 'ask', 'Who?'));
      for (const p of shown) {
        const on = p.did ? has(p) : true;
        const b = el('button');
        b.type = 'button';
        b.dataset.who = p.did || p.name;
        b.setAttribute('aria-label', p.name || p.did);
        b.setAttribute('aria-pressed', String(on));
        b.title = `${p.name || p.did}${p.did && p.did === o.me ? ' (you)' : ''}${on ? ': press to take it off' : ''}${p.did ? '. Hold to see who they are' : ''}`;
        const face = faceOf(p);
        face.title = '';
        b.append(face);
        const take = (): void => done(o.take(on ? undefined : p));
        if (p.did) holds(b, () => person(p.did), take);
        else b.onclick = take;
        box.append(b);
      }
      if (more) {
        const b = el('button', 'more', `+${list.length - shown.length}`);
        b.type = 'button';
        b.setAttribute('aria-label', 'All the people of the place');
        b.onclick = () => { all = id; done(undefined); };
        box.append(b);
      }
      box.dataset.now = JSON.stringify([shown.map((p) => [p.did, p.name, p.picture ?? '']), now?.name, now?.did, o.note, more]);
      return box;
    },
  };
}
