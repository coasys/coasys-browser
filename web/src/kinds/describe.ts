/**
 * What a place is, as the place itself says it: the answer to `DESCRIBE` (its form is in `vocab.rs`). A
 * space, a group, a record, a language and the node all answer the same form, so nothing here knows which of
 * them it reads. What is not said is missing, and said to be missing. Values are not in it (they come from
 * `open`), and what may be done now is not either (that is the `CAN`).
 */
import { type Arrange, readArrange } from '../map/arrange';
import { ABOUT, shown, words } from './names';
import { readsOf, type Reads } from './stages';
import { node, part, textOf, type Tree } from '../engine/tree';

export interface Field {
  name: string;
  label: string;
  type: string;
  whatFor: string;
  /** The kind of record a reference leads to. */
  of: string;
  required: boolean;
  many: boolean;
  secret: boolean;
  /** A change counts when the place starts again. */
  restart: boolean;
  /** Nobody can write it here. */
  fixed: boolean;
  /** What belongs together is shown together. */
  section: string;
  options: { value: string; label: string; hue?: number }[];
  /** Somebody gave it this name here. */
  named?: boolean;
  /** What a text is, where it is more than one: `picture`, `person`. */
  is?: string;
  /** A thing is called by it. */
  called?: boolean;
  /** The kind puts it into a row of its own accord: 1 is the first. */
  column?: number;
  /** The unit a number is counted in, when the shape says one. */
  unit?: string;
}
/** A kind that is for connecting two things: which of its fields name them, and which holds the words. Some keep more: the kinds of both ends, and a line a program can read. */
export interface Connects { from: string; to: string; words: string; fromKind?: string; toKind?: string; key?: string; /** With these words the second one is a part of the first: it stands below it. */ below?: string }
/** Whether one with these words puts the second thing below the first. */
export const putsBelow = (how: Connects, words: string | undefined): boolean => Boolean(how.below) && (words ?? '').trim().toLowerCase() === how.below!.toLowerCase();
export interface Inside { name: string; label: string; kind: string; whatFor: string; colour?: number; icon?: string; section: string; /** There is one, and not a list. */ one: boolean; /** When the kind came into the place. */ since?: string; connects?: Connects; /** Somebody waits while there is something in it: what to say then. */ urgent?: string; /** It stands with others of this name on a page of their own. */ page?: string; /** Which interfaces it says it is one of. With `field`, only those of them that have a value there are. */ is?: { what: string; field?: string }[]; /** The address of the kind, when the place says one. */ at?: string }
export interface Deed { name: string; label: string; whatFor: string; confirm: string; held: string }
/** `gives`: the kinds that come out of it, said only where they are something new. `many`: many become one (`in`), one becomes many (`out`), or both. `says`: one sentence for people. */
export interface Flow { name: string; /** It follows a field (`stages.ts`). */ reads?: Reads; /** AD4M does not offer it for a thing: its kind is named in the old way. */ old?: boolean; gives?: string[]; many?: 'in' | 'out' | 'both'; says?: string; whatFor: string; states: { name: string; whatFor: string }[]; steps: { name: string; from: string; to: string; needs: number; whatFor: string }[] }
export interface Kept { by: string; what: string }
export interface Description {
  address: string;
  /** One of the core kinds. */
  kind: string;
  name: string;
  label: string;
  whatFor: string;
  colour?: number;
  /** The name of an icon of its kind. */
  icon?: string;
  /** Of what is suggested in a call, those with the lowest number come first. */
  first?: number;
  fields: Field[];
  /** Those somebody hid here: things may have a value there, and it is kept. */
  hidden?: Field[];
  /** Somebody gave the fields their order. */
  ordered?: boolean;
  inside: Inside[];
  deeds: Deed[];
  flows: Flow[];
  /** Of a group: what each thing in it is. */
  each?: Description;
  kept?: Kept;
  /** How things of this kind stand on a level, when nobody says otherwise. */
  arrange: Arrange;
  /** What the place does not say about itself, in words. */
  missing: string[];
  /** It was not said by the place: read from what is there. */
  guessed: boolean;
  /** The address of this kind, when the place says one. A place itself has none. */
  cls?: string;
}
function connectsOf(t: Tree): Connects | undefined {
  const c = part(t, 'CONNECTS');
  const [from, to, words] = c ? ['FROM', 'TO', 'WORDS'].map((w) => textOf(c, w)) : [];
  return c && from && to && words ? { from, to, words, fromKind: textOf(c, 'FROM_KIND'), toKind: textOf(c, 'TO_KIND'), key: textOf(c, 'KEY'), below: textOf(c, 'BELOW') } : undefined;
}
export const DESCRIBE = node('DESCRIBE');

const text = (t: Tree, w: string): string => textOf(t, w) ?? '';
const all = (t: Tree, w: string): Tree[] => t[3].filter((c) => c[0] === w);
const number = (t: Tree, w: string): number | undefined => { const v = part(t, w)?.[1]; return typeof v === 'number' ? v : undefined; };

export function fieldOf(f: Tree): Field {
  const has = (w: string) => Boolean(part(f, w));
  const name = text(f, 'NAME');
  const unit = textOf(f, 'UNIT');
  return {
    name, label: textOf(f, 'LABEL') ?? words(name).toLowerCase(), type: textOf(f, 'TYPE') ?? 'string', whatFor: textOf(f, 'WHAT_FOR') ?? text(f, 'HINT'), of: text(f, 'OF'),
    required: has('REQUIRED'), many: has('MANY'), secret: has('SECRET'), restart: has('RESTART'), fixed: has('FIXED'), section: text(f, 'SECTION'),
    options: (part(f, 'ONE_OF')?.[3] ?? []).map((v) => ({ value: String(v[1]), label: textOf(v, 'LABEL') ?? String(v[1]), ...(number(v, 'COLOUR') === undefined ? {} : { hue: number(v, 'COLOUR') }) })),
    ...(has('NAMED') ? { named: true } : {}), ...(textOf(f, 'SHOWS') ? { is: textOf(f, 'SHOWS') } : {}), ...(has('CALLED') ? { called: true } : {}),
    ...(number(f, 'COLUMN') ? { column: number(f, 'COLUMN') } : {}),
    ...(unit ? { unit } : {}),
  };
}

export function readDescription(t: Tree): Description {
  const each = part(t, 'EACH');
  const kept = part(t, 'KEPT_BY');
  const name = text(t, 'NAME');
  const it: Description = {
    address: String(t[1] ?? ''), kind: text(t, 'KIND'), name, label: textOf(t, 'LABEL') ?? words(name), whatFor: text(t, 'WHAT_FOR'), colour: number(t, 'COLOUR'), icon: textOf(t, 'ICON'), ...(number(t, 'SUGGEST') === undefined ? {} : { first: number(t, 'SUGGEST') }),
    fields: all(t, 'FIELD').filter((f) => !part(f, 'HIDDEN')).map(fieldOf),
    ...(all(t, 'FIELD').some((f) => part(f, 'HIDDEN')) ? { hidden: all(t, 'FIELD').filter((f) => part(f, 'HIDDEN')).map(fieldOf) } : {}),
    inside: all(t, 'INSIDE').map((i) => ({ name: text(i, 'NAME'), label: textOf(i, 'LABEL') ?? words(text(i, 'NAME')), kind: textOf(i, 'KIND') ?? 'GROUP', whatFor: text(i, 'WHAT_FOR'), colour: number(i, 'COLOUR'), icon: textOf(i, 'ICON'), section: text(i, 'SECTION'), one: Boolean(part(i, 'ONE')), ...(textOf(i, 'SINCE') ? { since: textOf(i, 'SINCE') } : {}), urgent: textOf(i, 'URGENT'), page: textOf(i, 'PAGE'), connects: connectsOf(i), is: all(i, 'IS').map((x) => ({ what: String(x[1]), field: textOf(x, 'FIELD') })), ...(textOf(i, 'ADDRESS') ? { at: textOf(i, 'ADDRESS') } : {}) })),
    deeds: all(t, 'ACTION').map((a) => ({ name: text(a, 'NAME'), label: textOf(a, 'LABEL') ?? text(a, 'NAME'), whatFor: text(a, 'WHAT_FOR'), confirm: text(a, 'CONFIRM'), held: text(a, 'HELD') })),
    flows: all(t, 'FLOW').map((f) => ({
      name: text(f, 'NAME'), whatFor: text(f, 'WHAT_FOR'),
      ...(all(f, 'GIVES').length ? { gives: all(f, 'GIVES').map((g) => String(g[1])) } : {}), ...(/^(in|out|both)$/.test(text(f, 'MANY')) ? { many: text(f, 'MANY') as Flow['many'] } : {}), ...(textOf(f, 'SAYS') ? { says: textOf(f, 'SAYS') } : {}), ...(readsOf(textOf(f, 'READS')) ? { reads: readsOf(textOf(f, 'READS')) } : {}), ...(part(f, 'OLD') ? { old: true } : {}),
      states: all(f, 'STATE').map((s) => ({ name: text(s, 'NAME'), whatFor: text(s, 'WHAT_FOR') })),
      steps: all(f, 'STEP').map((s) => ({ name: text(s, 'NAME'), from: text(s, 'FROM'), to: text(s, 'TO'), needs: number(s, 'NEEDS') ?? 1, whatFor: text(s, 'WHAT_FOR') })),
    })),
    each: each && readDescription(each),
    ...(part(t, 'ORDERED') ? { ordered: true } : {}),
    arrange: readArrange(part(t, 'ARRANGE')),
    kept: kept && { by: String(kept[1] ?? ''), what: text(kept, 'WHAT') },
    missing: all(t, 'MISSING').map((m) => String(m[1] ?? '')),
    guessed: Boolean(part(t, 'GUESSED')),
    ...(textOf(t, 'ADDRESS') ? { cls: textOf(t, 'ADDRESS') } : {}),
  };
  return it;
}

/**
 * A place that does not answer: the kinds of things in it and the fields that were seen, from its trees alone.
 * It says so. Nothing is known of what may be written, of what anything is for, or of who keeps the rules.
 */
export function guess(address: string, t: Tree): Description {
  const seen = (rs: Tree[]): Field[] => {
    const by = new Map<string, Field>();
    for (const r of rs) for (const f of r[3]) {
      const list = f[0] === 'GROUP';
      const name = list ? text(f, 'NAME') : f[0];
      if ((!list && (ABOUT.includes(name) || name === 'NAME' || !shown(f))) || by.has(name)) continue;
      const v = f[1] ?? f[3][0]?.[1];
      by.set(name, { name, label: words(name).toLowerCase(), type: list || f[2] ? 'ref' : typeof v === 'number' ? 'number' : typeof v === 'boolean' ? 'boolean' : 'string', whatFor: '', of: '', required: false, many: list || f[1] === null, secret: false, restart: false, fixed: false, section: '', options: [] });
    }
    return [...by.values()];
  };
  const base = { address, label: '', whatFor: '', fields: [] as Field[], inside: [] as Inside[], deeds: [], flows: [], arrange: {}, missing: ['what anything here is for', 'who keeps the rules'], guessed: true };
  if (t[0] === 'GROUP') {
    const name = textOf(t, 'OF') ?? text(t, 'NAME');
    return { ...base, kind: 'GROUP', name, label: words(name), icon: textOf(t, 'ICON'), each: { ...base, kind: 'RECORD', name, label: words(name), fields: seen(t[3].filter((r) => r[0] === 'RECORD')) } };
  }
  if (t[0] === 'RECORD') return { ...base, kind: 'RECORD', name: text(t, 'OF'), label: words(text(t, 'OF')), fields: seen([t]) };
  const inside = t[3].filter((g) => g[0] === 'GROUP').map((g) => ({ name: text(g, 'NAME'), label: textOf(g, 'LABEL') ?? words(text(g, 'NAME')), kind: 'GROUP', whatFor: '', icon: textOf(g, 'ICON'), section: '', one: false, urgent: '', page: '' }));
  return { ...base, kind: t[0], name: text(t, 'NAME'), label: text(t, 'NAME'), whatFor: text(t, 'HINT'), inside };
}

export type Open = (address: string, ask?: Tree) => Tree | null;
/** What a place is. Undefined while it is on its way, or when there is nothing there. */
export function describe(open: Open, address: string): Description | undefined {
  const said = open(address, DESCRIBE);
  if (said?.[0] === 'DESCRIPTION') return part(said, 'PENDING') ? undefined : readDescription(said);
  const t = open(address);
  return !t || part(t, 'PENDING') ? undefined : guess(address, t);
}

// ---- words that every place uses. They are explained here, down to text and number, which are made of nothing else ----

export const CORE: Record<string, { name: string; is: string }> = {
  PERSPECTIVE: { name: 'private space', is: 'A place only you are in. What is in it is kept on your own host, and nobody else can see it.' },
  NEIGHBOURHOOD: { name: 'neighbourhood', is: 'A place shared by its members. Each of them holds a copy, and everything in it is signed by who said it.' },
  GROUP: { name: 'group', is: 'All things of one kind in a place.' },
  RECORD: { name: 'record', is: 'One thing somebody wrote down: a few fields, with an author and a time. Turn it around to see who wrote it.' },
  EXPRESSION: { name: 'expression', is: 'Something somebody said, with an author, a time and a signature. A language knows how to read it.' },
  NODE: { name: 'node', is: 'The program that carries your spaces and speaks for you. It runs on a machine you chose.' },
  LANGUAGE: { name: 'language', is: 'A way to say and read things, which hosts can learn. An address tells which language it belongs to.' },
  string: { name: 'text', is: 'Letters and words, as many as you like. It is made of nothing else.' },
  number: { name: 'number', is: 'A count or a measure. It is made of nothing else.' },
  boolean: { name: 'yes or no', is: 'One of two answers. It is made of nothing else.' },
  time: { name: 'time', is: 'A day and a time of day. It is made of nothing else.' },
  ref: { name: 'link', is: 'The address of another thing. Follow it and you are there.' },
  lines: { name: 'lines of text that go on', is: 'Text that grows at its end, line by line. Only the last lines are shown.' },
  json: { name: 'a tree of values', is: 'Values inside values. There is no better way to write it here than as text.' },
  secret: { name: 'secret', is: 'A text that is not shown. It goes from your keyboard to the place that asked, and is not kept here.' },
  me: { name: 'only you', is: 'You decide alone what can be here and who may do what.' },
  group: { name: 'the group', is: 'The members decide together what can be here. A change is proposed and agreed to.' },
  admins: { name: 'some of the members', is: 'A few people were given the right to change the rules. The others can not.' },
  server: { name: 'whoever runs the server', is: 'The rules are set where this place runs. Nobody here can change them.' },
};

// ---- the same, in sentences ----

/** A piece of a sentence. With `to` it is a word that can be opened: its place in the description. */
export interface Piece { text: string; to?: string }
export interface Sentence { style: 'big' | 'say' | 'note'; pieces: Piece[] }
export interface Page { title: string; kind: string; icon?: string; sentences: Sentence[] }

const say = (...pieces: (string | Piece)[]): Sentence => ({ style: 'say', pieces: pieces.map((p) => (typeof p === 'string' ? { text: p } : p)) });
const note = (text: string): Sentence => ({ style: 'note', pieces: [{ text }] });
const word = (text: string, to: string): Piece => ({ text, to });
const core = (w: string): Piece => word(CORE[w]?.name ?? w.toLowerCase(), `=${w}`);
const list = (items: (Piece | Piece[])[], last = 'and'): Piece[] => items.flatMap((p, i) => [...(i ? [{ text: i === items.length - 1 ? ` ${last} ` : ', ' }] : []), ...[p].flat()]);
const an = (s: string): string => (/^[aeiou]/i.test(s) ? `an ${s}` : `a ${s}`);
const lower = (s: string): string => (/^[A-Z][a-z]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
/** A sentence somebody else wrote, with one full stop. */
const whole = (s: string): string => (s && !/[.!?…]$/.test(s) ? `${s}.` : s);

/** What may be done now, in the words of the CAN, for the end of the page. */
export interface Now { make: { name: string; label: string }[]; write: boolean; remove: boolean; any: boolean }

function ofKind(d: Description, path: string, now?: Now): Sentence[] {
  const out: Sentence[] = [];
  const field = (f: Field) => word(f.label, `${path}>${f.name}`);
  const needed = d.fields.filter((f) => f.required);
  const rest = d.fields.filter((f) => !f.required);
  const it = d.kind === 'RECORD' ? upper(an(lower(d.label))) : 'It';
  if (needed.length) out.push(say(`${it} always has `, ...list(needed.map(field)), '.'));
  if (rest.length) out.push(say(`${needed.length ? 'It' : it} can have `, ...list(rest.map(field)), '.'));
  for (const f of d.flows) {
    const names = f.states.map((s) => s.name);
    out.push(say('It goes through ', word(f.name, `${path}>${f.name}`), ': from ', names.join(' to '), '.'));
  }
  if (now && d.kind === 'RECORD') out.push(say(now.write && now.remove ? 'You may change it and delete it.' : now.write ? 'You may change it. You may not delete it.' : now.any ? 'You may not change it.' : 'You can only read it.'));
  return out;
}
function who(d: Description): Sentence[] {
  if (!d.kept) return [];
  return [say('The rules are kept by ', core(d.kept.by), '.', ...(d.kept.what ? [` ${whole(d.kept.what)}`] : []))];
}
function gaps(d: Description): Sentence[] {
  return [
    ...(d.guessed ? [note('This place says nothing about itself. What stands here was read from what is in it.')] : []),
    ...(d.missing.length ? [note(`Not said here: ${d.missing.join('; ')}.`)] : []),
  ];
}

/**
 * The page for one word of a place. `path` is `''` for the place itself, `Kind` for a kind of thing in it,
 * `Kind>title` for a field or a flow of that kind, `>port` for a field of the place's own, `=string` for a word
 * every place uses. `now` is asked for a kind, or for the place.
 */
export function page(open: Open, address: string, path: string, now: (address: string, kind?: string) => Now | undefined = () => undefined): Page | undefined {
  if (path.startsWith('=')) {
    const c = CORE[path.slice(1)];
    return { title: c?.name ?? path.slice(1), kind: 'a word every place uses', sentences: [{ style: 'big', pieces: [{ text: c?.is ?? 'Nothing is known about this word.' }] }] };
  }
  const [kind, inner] = [path.split('>')[0], path.includes('>') ? path.slice(path.indexOf('>') + 1) : ''];
  const place = describe(open, kind || address);
  if (!place) return undefined;
  const d = kind ? (place.each ?? place) : place;
  if (inner) {
    const f = d.fields.find((x) => x.name === inner);
    const of = kind ? lower(d.label) : d.name || lower(d.label);
    if (f) {
      const type: Piece[] = f.type === 'ref' && f.of ? [{ text: f.many ? 'links to any number of ' : 'a link to ' }, word(f.many ? lower(words(f.of)) : an(lower(words(f.of))), f.of)] : [{ text: f.many ? 'a list; each entry is ' : '' }, core(f.secret ? 'secret' : f.type)];
      return { title: f.label, kind: `of ${of}`, sentences: [
        ...(f.whatFor ? [{ style: 'big' as const, pieces: [{ text: whole(upper(f.whatFor)) }] }] : []),
        say('It is ', ...type, '.'),
        ...(f.options.length ? [say(`It is one of these: ${f.options.map((o) => o.label).join(', ')}.`)] : []),
        ...(f.required ? [say('It is always needed.')] : []),
        ...(f.restart ? [say('A change counts when the host starts again.')] : []),
        ...(f.fixed ? [say('It can not be written here.')] : []),
        ...(f.whatFor ? [] : [note(`Not said here: what ${f.label} is for.`)]),
      ] };
    }
    const flow = d.flows.find((x) => x.name === inner);
    if (!flow) return undefined;
    return { title: flow.name, kind: `how ${kind ? an(lower(d.label)) : 'it'} moves on`, sentences: [
      ...(flow.whatFor ? [{ style: 'big' as const, pieces: [{ text: whole(flow.whatFor) }] }] : []),
      ...flow.states.map((s, i) => say(`${i ? '' : 'It begins as '}“${s.name}”${s.whatFor ? `: ${whole(s.whatFor)}` : '.'}`)),
      ...flow.steps.map((s) => say(`“${upper(s.name)}” takes it from ${s.from === '*' ? 'anywhere' : `“${s.from}”`} to “${s.to}”.${s.needs > 1 ? ` ${s.needs} people have to say so.` : ''}${s.whatFor ? ` ${whole(s.whatFor)}` : ''}`)),
    ] };
  }
  const can = now(kind || address, kind || undefined);
  if (d.kind === 'RECORD') return { title: d.label, icon: d.icon, kind: kind ? 'a kind of thing here' : 'what this is', sentences: [
    ...(d.whatFor ? [{ style: 'big' as const, pieces: [{ text: whole(d.whatFor) }] }] : []), ...ofKind(d, kind || d.name, can), ...gaps(d),
    ...(d.whatFor || d.guessed ? [] : [note(`Not said here: what ${an(lower(d.label))} is for.`)]),
  ] };
  if (d.kind === 'GROUP' && d.each) return { title: d.label, kind: 'a group', sentences: [say('Here are all things of one kind: ', word(lower(d.each.label), d.name), '.'), ...ofKind(d.each, d.name, can)] };
  const things = d.inside.map((i) => word(an(lower(i.label)), i.name));
  const unsaid = d.inside.filter((i) => !i.whatFor).map((i) => lower(i.label));
  return { title: d.name, kind: 'what this place is', sentences: [
    ...(d.whatFor ? [{ style: 'big' as const, pieces: [{ text: whole(d.whatFor) }] }] : []),
    say('It is a ', core(d.kind), '.'),
    ...(things.length ? [say('In it there can be ', ...list(things), '.')] : [say('Nothing is said about what can be in it.')]),
    ...(d.fields.length ? [say('Of its own it has ', ...list(d.fields.map((f) => word(f.label, `>${f.name}`))), '.')] : []),
    // Of a place that says nothing nobody knows what may be done there.
    ...(can && !d.guessed ? [can.make.length ? say('You may add ', ...list(can.make.map((m) => word(an(lower(m.label)), m.name)), 'or'), '.') : say(can.any ? 'You may add nothing here.' : 'You can only read here.')] : []),
    ...(d.deeds.length ? [say(`It can be asked to: ${d.deeds.map((x) => lower(x.label)).join(', ')}.`)] : []),
    ...who(d), ...gaps(d),
    ...(unsaid.length && !d.guessed ? [note(`Not said here: what ${unsaid.join(', ')} ${unsaid.length > 1 ? 'are' : 'is'} for.`)] : []),
  ] };
}
