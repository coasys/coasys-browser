/**
 * The forms for a kind and for how its things move. They make a `SHAPE` or a `FLOW` and nothing else: it is sent when the
 * question of the browser is answered with yes, and what is refused is said in the form, with what was typed still in it.
 */
import { open } from '../engine/engine';
import { flowChange, TYPES, typeName } from './dna';
import { describe, type Description, type Flow } from '../kinds/describe';
import { icon } from '../appearance/icon';
import { AT, TINTS, tintOf } from '../appearance/look';
import { words } from '../kinds/names';
import { el } from '../panels/panel';
import { node as n, part, textOf, type Tree } from '../engine/tree';

type Send = (source: string, address: string, action: string, what: Tree) => Promise<string>;
/** What somebody wants to add: a form can begin with it. */
export interface Draft { kind: string; whatFor: string; icon: string; colour?: number; fields: { name: string; type: string; why: string; options?: string[] }[] }

const ICONS = ['note', 'check-square', 'question', 'lightbulb', 'flag', 'calendar-blank', 'user', 'users-three', 'house', 'hammer', 'wrench', 'package', 'coins', 'shopping-cart', 'truck', 'map-pin', 'plant', 'tree', 'drop', 'sun', 'heart', 'star', 'book-open', 'image', 'music-note', 'phone', 'link', 'warning'];
const camel = (s: string, big: boolean): string => s.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w, i) => (i || big ? w[0].toUpperCase() : w[0].toLowerCase()) + w.slice(1)).join('').normalize('NFD').replace(/[^A-Za-z0-9]/g, '');

function input(name: string, value = '', hint = ''): HTMLInputElement {
  const i = el('input');
  Object.assign(i, { name, value, placeholder: hint, autocomplete: 'off' });
  return i;
}
/** `more`: a line that says what it is good for. */
function labelled(label: string, box: HTMLElement, more = ''): HTMLLabelElement {
  const l = el('label', '', label);
  l.append(box, ...(more ? [el('small', '', more)] : []));
  return l;
}
/** A box with a form in it. `send` answers why it could not be, or nothing. */
function sheet(title: string, lead: string, go: string, body: HTMLElement[], send: () => Promise<string> | string, done: () => void): HTMLDialogElement {
  const box = el('dialog', 'kind') as HTMLDialogElement;
  const form = el('form');
  form.method = 'dialog';
  const no = el('output');
  no.setAttribute('role', 'status');
  const yes = el('button', 'yes', go);
  yes.type = 'submit';
  const shut = el('button', '', 'Close');
  shut.type = 'button';
  shut.onclick = () => box.close();
  const end = el('div', 'end');
  end.append(shut, yes);
  form.append(el('h2', '', title), el('p', 'for', lead), ...body, no, end);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (yes.disabled) return;
    yes.disabled = true;
    no.textContent = '';
    void Promise.resolve(send()).then((why) => { no.textContent = why; if (!why) box.close(), done(); }).finally(() => (yes.disabled = false));
  };
  box.append(form);
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
  return box;
}
const button = (text: string, press: () => void): HTMLButtonElement => {
  const b = el('button', '', text);
  b.type = 'button';
  b.onclick = press;
  return b;
};

/** A new kind (`had` is empty), or what is said of one that is there and more fields for it. `only`: the fields alone. `draft`: what it begins with. */
export function kindForm(source: string, had: string, tell: (text: string) => void, send: Send, only = false, draft?: Draft): void {
  const now: Description | undefined = had ? describe((a, ask) => open(source, a, ask), had)?.each : undefined;
  const thing = now?.label ?? words(had).toLowerCase();
  const name = input('kind', now?.label ?? draft?.kind ?? '', 'plant');
  const why = el('textarea');
  Object.assign(why, { name: 'whatFor', rows: 2, value: now?.whatFor ?? draft?.whatFor ?? '' });

  // ---- how it looks ----
  const sign = input('icon', now?.icon ?? draft?.icon ?? '', 'the name of an icon, like plant');
  let hue = now?.colour ?? draft?.colour;
  const seen = el('span', 'seen');
  const look = () => { seen.dataset.tint = tintOf(hue ?? AT.moss); seen.replaceChildren(icon(sign.value.trim() || undefined), name.value.trim() || 'plant'); };
  sign.oninput = name.oninput = look;
  const picks = el('div', 'icons');
  for (const i of ICONS) { const b = button('', () => { sign.value = i; look(); }); b.title = b.ariaLabel = i.replace(/-/g, ' '); b.append(icon(i)); picks.append(b); }
  const colours = el('div', 'colours');
  colours.setAttribute('role', 'radiogroup');
  colours.setAttribute('aria-label', 'Colour');
  const mark = () => { for (const b of colours.querySelectorAll('button')) b.setAttribute('aria-checked', String(hue !== undefined && b.dataset.tint === tintOf(hue))); };
  for (const t of TINTS) { const b = button('', () => { hue = AT[t]; mark(); look(); }); b.dataset.tint = t; b.setAttribute('role', 'radio'); b.title = b.ariaLabel = t; colours.append(b); }
  mark();
  look();

  // ---- its fields ----
  const kinds = (part(open(source, '') ?? n(''), 'SHAPES')?.[3] ?? []).map((s) => String(s[1])).filter((k) => !k.includes('://') || k === had);
  const list = el('div', 'fields');
  const more = (f?: Draft['fields'][number]) => {
    const row = el('div', 'one');
    const type = el('select');
    type.name = 'type';
    type.setAttribute('aria-label', 'What it is');
    for (const x of TYPES) type.append(new Option(typeName(x), x));
    for (const k of kinds) type.append(new Option(`link to ${words(k).toLowerCase()}`, `>${k}`));
    if (f) type.value = f.type;
    if (type.selectedIndex < 0) type.value = 'string';
    row.append(labelled('Field', input('field', f?.name ?? '', 'name')), type, labelled('What it is for', input('why', f?.why ?? '')));
    if (f?.options?.length) row.dataset.options = JSON.stringify(f.options), row.append(el('small', '', `One of: ${f.options.join(', ')}`));
    list.append(row);
    return row;
  };
  if (draft) for (const f of draft.fields) more(f);
  else if (!had || only) more();
  const stay = now?.fields.length ? [el('p', 'stay', `It has ${now.fields.map((f) => f.label).join(', ')}. These stay as they are: there may be things that have them.`)] : [];
  const plus = button(had && !only ? 'Add a field' : 'One more field', () => more().querySelector('input')!.focus());

  const make = (): Tree => {
    const fields = [...list.children].flatMap((row) => {
      const of = (q: string) => row.querySelector<HTMLInputElement>(`[name=${q}]`)!.value.trim();
      const [field, type, what] = [of('field'), of('type'), of('why')];
      if (!field) return [];
      const options = JSON.parse((row as HTMLElement).dataset.options ?? '[]') as string[];
      return [n(type[0] === '>' ? 'RELATION' : 'PROPERTY', null, n('NAME', camel(field, false)), type[0] === '>' ? n('SHAPE', type.slice(1)) : n('TYPE', type), ...(what ? [n('WHAT_FOR', what)] : []), ...(options.length && type === 'string' ? [n('ONE_OF', null, ...options.map((o) => n('VALUE', o)))] : []))];
    });
    const said = (word: string, value: string, was = '') => (had ? value !== was : value) ? [n(word, value)] : [];
    return n('SHAPE', null, n('NAME', had || camel(name.value, true)), ...(only ? [] : [...said('LABEL', name.value.trim(), now?.label), ...said('ICON', sign.value.trim(), now?.icon), ...(hue !== undefined && hue !== now?.colour ? [n('COLOUR', hue)] : had || hue !== undefined ? [] : [n('COLOUR', AT.moss)]), ...said('WHAT_FOR', why.value.trim(), now?.whatFor)]), ...fields);
  };
  const looks = el('div', 'looks');
  looks.append(labelled('Icon', sign), picks, el('span', 'word', 'Colour'), colours, seen);
  const box = sheet(
    only ? `More fields for ${thing}` : had ? `Change ${thing}` : 'A new kind of thing',
    only ? 'Fields that are there stay as they are: there may be things that have them. A new field is empty in those, and it can not be taken away again.'
      : had ? 'The name, the icon, the colour and the sentence can be changed at any time, and back. A new field can not be taken away again.'
      : draft ? 'A proposal, nothing more. Change what is not right. It is there only when you add it.'
      : 'For example a plant, with a name and a photo. More fields can be added later; none can be taken away.',
    had ? (only ? 'Add' : 'Change it') : 'Add this kind',
    [...(only ? [] : [labelled('What one of them is called', name), labelled('What it is for, in one sentence', why, 'A call that is interpreted looks for things by this sentence: say when one is meant. Without it nothing is found.'), looks]), ...stay, list, plus],
    () => {
      const shape = make();
      if (!had && !name.value.trim()) return 'Say what one of them is called';
      if (!had && textOf(shape, 'NAME') && open(source, textOf(shape, 'NAME')!)?.[0] === 'GROUP') return `There is a ${name.value.trim()} here already. Change that one, or take another name`;
      if (had && shape[3].length < 2) return only ? 'Name at least one field' : 'Nothing is different yet';
      return send(source, '', 'shape', shape);
    },
    () => tell(had ? (only ? 'The new fields are there' : `${name.value.trim() || thing} is as you said now, for everybody here`) : `${name.value.trim()} can be made here now`),
  );
  if (only) list.querySelector('input')?.focus();
  else if (had) box.querySelector<HTMLElement>('[name=whatFor]')?.focus();
}

/** How the things of a kind move on: more states and steps for its flow, or a first one. */
export function flowForm(source: string, kind: string, tell: (text: string) => void, send: Send): void {
  const d = describe((a, ask) => open(source, a, ask), kind)?.each;
  if (!d) return tell('It is on its way: once more in a moment');
  const flow: Flow | undefined = d.flows[0];
  const id = `states-${Math.random().toString(36).slice(2)}`;
  const known = el('datalist');
  known.id = id;
  const steps = el('div', 'fields');
  const first = input('first', '', 'open');
  const title = input('flow', '', 'Doing');
  const offer = () => {
    const names = new Set([...(flow?.states.map((s) => s.name) ?? [first.value.trim()]), ...[...steps.querySelectorAll<HTMLInputElement>('[name=to]')].map((i) => i.value.trim())].filter(Boolean));
    known.replaceChildren(...[...names].map((x) => new Option(x, x)));
  };
  const more = () => {
    const row = el('div', 'one step');
    const [from, to, needs] = [input('from', '', flow?.states[0]?.name ?? 'open'), input('to', '', 'a new state, or one that is there'), input('needs', '1')];
    from.setAttribute('list', id);
    to.setAttribute('list', id);
    Object.assign(needs, { type: 'number', min: '1', max: '50' });
    row.append(labelled('The step', input('step', '', 'ask for review')), labelled('From', from), labelled('To', to), labelled('People who have to say so', needs), labelled('What it means to be there', input('means')));
    steps.append(row);
    return row;
  };
  more();
  steps.oninput = first.oninput = offer;
  offer();
  const has = flow ? el('ul', 'way') : undefined;
  for (const s of flow?.steps ?? []) has!.append(el('li', '', `${s.from === '*' ? 'anywhere' : s.from} → ${s.to}: ${s.name}${s.needs > 1 ? `, ${s.needs} people` : ''}`));
  sheet(
    flow ? `How a ${d.label} moves: ${flow.name}` : `How a ${d.label} moves`,
    flow ? 'A step leads from one state to another. Name a state that is not there yet, and it is added. States and steps can not be taken away again: a thing may be in one.' : 'A thing begins in one state, and steps lead it to others. States and steps can not be taken away again: a thing may be in one.',
    'Add',
    [...(has ? [has] : [labelled('What this way is called', title, 'One word, like Doing or Deciding.'), labelled('Where a thing begins', first)]), steps, button('One more step', () => more().querySelector('input')!.focus()), known],
    () => {
      const states = new Map<string, string>(flow ? [] : first.value.trim() ? [[first.value.trim(), '']] : []);
      const there = new Set(flow?.states.map((s) => s.name));
      const list: Tree[] = [];
      for (const row of steps.children) {
        const of = (q: string) => row.querySelector<HTMLInputElement>(`[name=${q}]`)!.value.trim();
        if (!of('step') && !of('to')) continue;
        if (!there.has(of('to'))) states.set(of('to'), states.get(of('to')) || of('means'));
        const needs = there.has(of('to')) ? (flow!.steps.find((s) => s.to === of('to'))?.needs ?? 1) : Number(of('needs') || 1);
        list.push(n('TRANSITION', null, n('NAME', of('step')), n('FROM', of('from')), n('TO', of('to')), ...(needs > 1 ? [n('NEEDS', needs)] : [])));
      }
      if (!list.length) return 'Say at least one step';
      const tree = n('FLOW', null, n('NAME', flow?.name ?? camel(title.value, true)), n('FOR', kind), n('LABEL', d.label), ...[...states].map(([name, what]) => n('STATE', null, n('NAME', name), ...(what ? [n('WHAT_FOR', what)] : []))), ...list);
      // What is wrong with it is said before anybody is asked.
      const why = flowChange(tree, flow ? [{ name: flow.name, of: [kind], states: flow.states, steps: flow.steps }] : [], new Map([[kind, { name: kind, cls: '', parents: [], abstract: false, properties: [] }]]));
      return typeof why === 'string' ? why : send(source, '', 'flow', tree);
    },
    () => tell(`A ${d.label} can move that way now`),
  );
}
