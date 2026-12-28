/**
 * Changing what a place is made of, by hand: on the page that says what it is. The views it brings, each with who made it
 * and when, the earlier versions of each, and a form for a new kind of thing or for more fields. Every change is asked
 * about in the browser's own sentence before it is sent.
 */
import { answerTo, open, send, sendTree, sure, treeAct, valuesAct } from './engine';
import { draftsIn, keptIn, TYPES, typeName, VIEWS, type Version } from './dna';
import type { Page, Piece, Sentence } from './describe';
import { offered } from './can';
import { plainly, words } from './names';
import { el } from './panel';
import type { Preview } from './preview';
import { node as n, part, type Tree } from './tree';
import type { Views } from './views';
import { checkText } from './preview';

let told: (source: string, word: string) => Page | undefined = () => undefined;
let run: (source: string, what: string) => void = () => {};
/** SEAM(map-m5): the map asks for the sentences this page already makes, and sends a deed the way a word does. */
export function bindTold(fn: (source: string, word: string) => Page | undefined): void {
  told = fn;
}
export function bindDeed(fn: (source: string, what: string) => void): void {
  run = fn;
}
export const toldOf = (source: string, word: string): Page | undefined => told(source, word);
export const deedOf = (source: string, what: string): void => run(source, what);

const say = (...pieces: Piece[]): Sentence => ({ style: 'say', pieces });
const t = (text: string): Piece => ({ text });
const deed = (text: string, what: string): Piece => ({ text, to: `!${what}` });
/** Whether the views and the kinds of a place can be changed by who is here. */
export const mayViews = (source: string): boolean => { const g = open(source, VIEWS); return Boolean(g && offered(g).some((a) => a.name === 'install')); };
export const mayKinds = (source: string): boolean => { const g = open(source, ''); return Boolean(g && offered(g).some((a) => a.name === 'shape')); };

/** Send it after the person said yes: the reason why not, or nothing. */
export async function change(source: string, address: string, action: string, what: Record<string, unknown> | Tree, asked = false): Promise<string> {
  const tree = Array.isArray(what);
  const raw = tree ? treeAct(address, action, what as Tree) : valuesAct(address, action, what as Record<string, unknown>);
  if (!asked && !(await sure(source, raw))) return 'Nothing was changed';
  const how = await answerTo(source, tree ? sendTree(source, address, action, what as Tree) : send(source, address, action, what as Record<string, unknown>));
  return how?.state === 'done' ? '' : (how?.text ?? 'No answer came');
}
export const install = (source: string, text: string, more: { key?: string; after?: number; madeWith?: string; name?: string } = {}, asked = false): Promise<string> => {
  const it = checkText(text);
  if (it.errors.length) return Promise.resolve(it.errors.join('. '));
  return change(source, VIEWS, 'install', { name: more.name || it.name || 'A view', whatFor: it.whatFor, body: text, ...(more.key ? { key: more.key, after: more.after } : {}), ...(more.madeWith ? { madeWith: more.madeWith } : {}) }, asked);
};

/** What stands on the page of a place about its views, and the page of one view. */
export class DnaPages {
  constructor(private views: Views, private person: (source: string, did: string) => string, private preview: Preview, private tell: (text: string) => void) {}

  private made = (source: string, v: Version): string => `${v.madeWith ? `made with ${v.madeWith}, ` : ''}by ${v.by ? this.person(source, v.by).replace(/^You$/, 'you') : 'somebody'}${v.at ? `, ${plainly(v.at)}` : ''}`;
  /** Words of a page that are about views: `~<key>` is the page of one. */
  page(source: string, address: string, word: string, was: Page | undefined): Page | undefined {
    if (word.startsWith('~')) return this.one(source, word.slice(1));
    if (!was) return was;
    const kind = word.split('>')[0] || address;
    if (word.includes('>') || word.startsWith('=')) return was;
    const extra: Sentence[] = [];
    if (!kind) extra.push(...this.all(source));
    else if (mayKinds(source) && open(source, kind)?.[0] === 'GROUP') extra.push(say(deed('Add a field to it', `field ${kind}`), t('.')));
    if (kind) for (const b of this.views.list(source)) if (b.fits.includes(kind)) extra.push(say(t(`It is shown by the view `), b.version ? { text: `“${b.name}”`, to: `~${b.version.key}` } : t(`“${b.name}”, which only you have`), t(b.bad ? `, which does not work: ${b.bad}.` : '.')));
    return { ...was, sentences: [...was.sentences, ...extra] };
  }
  private all(source: string): Sentence[] {
    const kept = this.views.kept(source);
    const out: Sentence[] = [];
    for (const { now, before } of kept) out.push(say(t(now.gone ? 'It had the view ' : 'It brings the view '), { text: `“${now.name}”`, to: `~${now.key}` }, t(`, ${this.made(source, now)}${now.gone ? ', taken away' : ''}${before.length ? `. There ${before.length > 1 ? `are ${before.length} earlier versions` : 'is an earlier version'}` : ''}.`)));
    for (const d of draftsIn(open(source, VIEWS))) out.push(say(t(`Somebody proposes the view “${d.name}”, ${this.made(source, d)}: `), deed('look at it', `draft ${d.id}`), t('.')));
    for (const b of this.views.list(source)) if (b.from === 'mine') out.push(say(t(`Only for you there is the view “${b.name}”: `), deed('let it go', `mine ${b.name}`), t('.')));
    if (mayKinds(source)) out.push(say(t('You may change what can be here: '), deed('add a kind of thing', 'kind'), t('.')));
    return out;
  }
  private one(source: string, key: string): Page | undefined {
    const k = this.views.kept(source).find((x) => x.now.key === key);
    if (!k) return undefined;
    const may = mayViews(source);
    const { now, before } = k;
    const b = this.views.list(source).find((x) => x.version?.key === key);
    return { title: now.name, kind: now.gone ? 'a view that was taken away' : 'a view of this place', sentences: [
      ...(now.whatFor ? [{ style: 'big' as const, pieces: [t(now.whatFor)] }] : []),
      ...(b?.fits.length ? [say(t(`It shows ${b.fits.map((f) => words(f).toLowerCase()).join(', ')}${b.size ? `, as a ${b.size} card` : ''}.`))] : []),
      say(t(`This is version ${now.version}, ${this.made(source, now)}.`)),
      ...(b?.bad ? [say(t(`It does not work, and nobody sees it: ${b.bad}.`))] : []),
      say(t('It is a text of a member, not of the browser: whatever it wants to send is asked about first.')),
      ...(may && !now.gone ? [say(deed('Take it away', `remove ${key}`), t(' here. It can be brought back.'))] : []),
      ...before.map((v) => say(t(`Version ${v.version}, ${this.made(source, v)}${v.gone ? ': it was taken away.' : ': '}`), ...(v.gone || v.body === undefined ? [] : [deed('look at it', `see ${key} ${v.id}`), ...(may ? [t(' or '), deed('bring it back', `back ${key} ${v.id}`)] : []), t('.')]))),
    ] };
  }

  /** Somebody pressed a deed on one of these pages. */
  async press(source: string, what: string): Promise<void> {
    const [verb, ...rest] = what.split(' ');
    const [key, id] = rest;
    const k = this.views.kept(source).find((x) => x.now.key === key);
    const v = k?.before.find((x) => x.id === id);
    const out = async (work: Promise<string>, good: string) => this.tell((await work) || good);
    if (verb === 'kind' || verb === 'field') return kindForm(source, verb === 'field' ? key : '', this.tell);
    if (verb === 'mine') return this.views.drop(source, rest.join(' ')), this.tell('It is gone from this device');
    if (verb === 'remove' && k) return out(change(source, VIEWS, 'remove', { key, name: k.now.name, after: k.now.version }), `“${k.now.name}” was taken away. It can be brought back on this page`);
    if (verb === 'back' && k && v) return out(install(source, v.body!, { key, after: k.now.version, madeWith: v.madeWith, name: v.name }), `“${v.name}” is as it was in version ${v.version}`);
    if (verb === 'see' && v) return this.look(source, v.body!, []);
    if (verb === 'draft') {
      const d = draftsIn(open(source, VIEWS)).find((x) => x.id === key);
      if (d?.body === undefined) return this.tell('It is on its way: once more in a moment');
      const take = el('button', 'yes', 'Put it in for everybody');
      take.type = 'button';
      const had = this.views.kept(source).find((x) => x.now.key === d.key || x.now.name === d.name);
      take.onclick = () => void install(source, d.body!, { key: had?.now.key, after: had?.now.version, madeWith: d.madeWith, name: d.name }).then((no) => { this.tell(no || `“${d.name}” is in`); if (!no) this.preview.close(); });
      this.look(source, d.body, mayViews(source) ? [take] : []);
    }
  }
  private look(source: string, text: string, buttons: HTMLElement[]): void {
    const { errors } = this.preview.show(source, text, undefined, buttons);
    if (errors.length) this.tell(errors.join('. '));
  }
}

/** The form for a kind, or for more fields of one: it makes a `SHAPE`, and nothing is sent before the question is answered. */
export function kindForm(source: string, had: string, tell: (text: string) => void): void {
  const box = el('dialog', 'kind') as HTMLDialogElement;
  const form = el('form');
  form.method = 'dialog';
  const field = (label: string, name: string, hint = '', type = 'text') => {
    const l = el('label', '', label);
    const i = el('input');
    Object.assign(i, { name, type, placeholder: hint, autocomplete: 'off' });
    l.append(i);
    return l;
  };
  const list = el('div', 'fields');
  const more = () => {
    const row = el('div', 'one');
    const type = el('select');
    type.name = 'type';
    type.setAttribute('aria-label', 'What it is');
    const kinds = (part(open(source, '') ?? n(''), 'SHAPES')?.[3] ?? []).map((s) => String(s[1]));
    for (const x of TYPES) type.append(new Option(typeName(x), x));
    for (const k of kinds) type.append(new Option(`link to ${words(k).toLowerCase()}`, `>${k}`));
    row.append(field('Field', 'field', 'name'), type, field('What it is for', 'why'));
    list.append(row);
    return row;
  };
  more();
  const plus = el('button', '', 'One more field');
  plus.type = 'button';
  plus.onclick = () => more().querySelector('input')!.focus();
  const no = el('output');
  no.setAttribute('role', 'status');
  const end = el('div', 'end');
  const go = el('button', 'yes', had ? 'Add' : 'Add this kind');
  go.type = 'submit';
  const shut = el('button', '', 'Close');
  shut.type = 'button';
  shut.onclick = () => box.close();
  end.append(shut, go);
  form.append(el('h2', '', had ? `More fields for ${words(had).toLowerCase()}` : 'A new kind of thing'), el('p', 'for', had ? 'Fields that are there stay as they are: there may be things that have them. A new field is empty in those.' : 'For example a plant, with a name and a photo. More fields can be added later; none can be taken away.'),
    ...(had ? [] : [field('What one of them is called', 'kind', 'plant'), field('What it is for, in one sentence', 'whatFor'), field('Icon', 'icon', 'the name of an icon, like plant'), field('Colour', 'colour', '', 'range')]), list, plus, no, end);
  const colour = form.querySelector<HTMLInputElement>('input[name=colour]');
  if (colour) Object.assign(colour, { min: '0', max: '360', value: '140' });
  const camel = (s: string, big: boolean) => s.trim().split(/[^\p{L}\p{N}]+/u).filter(Boolean).map((w, i) => (i || big ? w[0].toUpperCase() : w[0].toLowerCase()) + w.slice(1)).join('').normalize('NFD').replace(/[^A-Za-z0-9]/g, '');
  form.onsubmit = (e) => {
    e.preventDefault();
    const of = (name: string) => form.querySelector<HTMLInputElement>(`input[name=${name}]`)?.value.trim() ?? '';
    const fields = [...list.children].flatMap((row) => {
      const [name, type, why] = [row.querySelector<HTMLInputElement>('[name=field]')!.value.trim(), row.querySelector('select')!.value, row.querySelector<HTMLInputElement>('[name=why]')!.value.trim()];
      if (!name) return [];
      return [n(type[0] === '>' ? 'RELATION' : 'PROPERTY', null, n('NAME', camel(name, false)), type[0] === '>' ? n('SHAPE', type.slice(1)) : n('TYPE', type), ...(why ? [n('WHAT_FOR', why)] : []))];
    });
    const shape = n('SHAPE', null, n('NAME', had || camel(of('kind'), true)), ...(had ? [] : [n('LABEL', of('kind')), ...(of('icon') ? [n('ICON', of('icon'))] : []), n('COLOUR', Number(of('colour'))), ...(of('whatFor') ? [n('WHAT_FOR', of('whatFor'))] : [])]), ...fields);
    if (had && !fields.length) return void (no.textContent = 'Name at least one field');
    void change(source, '', 'shape', shape).then((why) => { no.textContent = why; if (!why) box.close(), tell(had ? 'The new fields are there' : `${of('kind')} can be made here now`); });
  };
  box.append(form);
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}
