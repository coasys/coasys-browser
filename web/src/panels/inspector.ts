/**
 * What is picked, in full, at the right: made from the description of its kind, so there is nothing here for any one kind. The parts are
 * always in this order: what it is and its name, the view it has, how it stands (what has a few choices, and the steps), what is in it, its fields, its
 * connections, what it belongs to, who made it and when, what can be done. A part with nothing in it is left out. It lies over the
 * canvas: nothing there moves for it.
 */
import { botMark } from '../kinds/botof';
import type { Connections, Tie } from '../map/connect';
import type { Ask } from '../workspace/hands';
import { icon } from '../appearance/icon';
import { coded, type Levels, split } from '../workspace/levels';
import { tintOf } from '../appearance/look';
import { el, rows } from './panel';
import { offered, type Offered } from '../engine/can';

export interface InspectorHost {
  world: Levels & { connections: Connections };
  level(): string;
  pick(id: string): void;
  enter(id: string): void;
  /** To the page of somebody. */
  person(did: string): void;
  /** Who looks at it now. */
  lookers(id: string): { did: string; name: string }[];
  ask(ask: Ask | undefined, box: HTMLElement, over: () => void): void;
  shut(): void;
  /** What the browser itself can do with it on the canvas: open it there, connect it. */
  extra(id: string): HTMLElement[];
  /** Copies a link that leads to this thing, where there can be one. */
  link(id: string): (() => void) | undefined;
  /** To what its kind is, where that is said. */
  kind(id: string): (() => void) | undefined;
  /** What can be put in it, each kind once. */
  adds(id: string, offered: Offered[]): Offered[];
  /** What a person reads for the fields of this one, where the name of a field is no word for them. */
  words(id: string): Record<string, string> | undefined;
  /** Whether the map puts things round one another by this field of it. */
  follows(id: string, field: string): boolean;
  /** The lines of a thing on the map, and to open one. */
  lines(id: string): Tie[];
  line(key: string): void;
  /** What a thing hangs on here, and asks what else it is to hang on, where it can. */
  up(id: string): string | undefined;
  below(id: string): Ask | undefined;
  /** Where one writes at once, on a phone. */
  field(id: string): HTMLElement | undefined;
  /** The views of this thing, each as the panel says it: the name, and whose it is. */
  views(id: string): string[];
}
const MOST = 12;
const upper = (s: string): string => s.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

export class Inspector {
  readonly el = el('aside', 'inspector');
  private shown = '';
  id?: string;
  constructor(private host: InspectorHost) {
    this.el.setAttribute('aria-label', 'What is chosen');
    this.el.hidden = true;
  }
  /** Whether a thing has something to say here. */
  fits(id: string | undefined): id is string {
    if (!id) return false;
    const s = split(id);
    return Boolean(s.address && s.field === undefined && s.make === undefined && s.word === undefined && !s.from && this.host.world.tree(id)?.[0] === 'RECORD');
  }
  look(id: string | undefined): void {
    this.id = this.fits(id) ? id : undefined;
    this.el.hidden = !this.id;
    if (!this.id) return void (this.shown = '');
    const { world } = this.host;
    const it = this.id;
    const level = this.host.level();
    const about = world.panel(it);
    const label = world.label(it);
    const t = world.tree(it)!;
    const ties = [...world.connections.list(level).filter((c) => c.a === it || c.b === it), ...this.host.lines(it)];
    const up = [...new Set([...world.lines(level).filter(([, k]) => k === it).map(([p]) => p), ...[this.host.up(it)].filter((x) => x !== undefined)])];
    const below = this.host.below(it);
    // What hangs on it: as the lines of a level say, and as the map draws it.
    const drawn = world.map(level);
    const at = drawn?.at.get(it) ?? -1;
    const inside = [...new Set([...world.inBranch(level, it), ...(at < 0 ? [] : drawn!.things.filter((_, i) => drawn!.by[i] === at).map((x) => x.id))])];
    const can = offered(t);
    const adds = this.host.adds(it, can.filter((a) => a.kind === 'add'));
    const steps = new Set(can.filter((a) => a.kind === 'step').map((a) => `${it}/!${a.name}`));
    const choices = new Set(can.filter((a) => a.kind === 'edit').flatMap((a) => a.params).filter((p) => p.options.length).map((p) => p.name));
    const rim = world.rim(it);
    const back = world.back(it);
    // What the map shows already under “Inside” is not listed a second time. What it hangs on stays a field: there it is changed.
    const { source } = split(it);
    const there = new Set(inside);
    const shown = (f: { name: string; type: string }): boolean => {
      if (f.type !== 'ref') return false;
      const held = t[3].find((c) => c[0] === f.name);
      const values = !held ? [] : held[1] === null ? held[3].map((v) => String(v[1])) : [String(held[1])];
      const filled = can.some((a) => a.kind === 'add' && a.field === f.name) || this.host.follows(it, f.name);
      return values.length ? values.every((v) => there.has(`${source}|${coded(v)}`)) : filled;
    };
    const said_ = this.host.words(it);
    // The faces at the thing on the map are its own: who they are is opened from here.
    const taker = drawn?.things[at]?.who;
    const lookers = this.host.lookers(it);
    const views = this.host.views(it);
    // Who made it and when has a part of its own; an empty field nobody can write says nothing.
    const fields = (about?.fields ?? []).filter((f) => (f.value || f.write) && !shown(f)).map((f) => ({ ...f, label: said_?.[f.name] ?? f.label }));
    const now = JSON.stringify([it, Boolean(below), label.name, label.word, label.state, label.icon, fields, ties, up.map((u) => world.label(u).name), inside.map((i) => world.label(i).name), adds.map((a) => a.label), rim?.acts.map((a) => a.title), rim?.note, back, world.kids(level, it), world.branch(level, it), taker?.name, taker?.did, lookers, views]);
    if (now === this.shown || this.el.querySelector('.edit')) return;
    this.shown = now;
    this.el.dataset.tint = tintOf(label.hue);
    const part = (title: string, ...kids: HTMLElement[]): HTMLElement[] => (kids.length ? [((s) => (s.append(el('h3', '', title), ...kids), s))(el('section', ''))] : []);
    const press = (text: string, run: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
    const link = (to: string, before = ''): HTMLElement => { const p = el('p', 'to'); const b = press(world.label(to).name, () => this.host.pick(to), 'link'); b.dataset.to = to; p.append(...(before ? [`${before} `] : []), icon(world.label(to).icon), b); return p; };
    const ask = (a: Ask, by: HTMLElement): void => { const box = el('div', 'edit'); by.after(box); this.host.ask(a, box, () => { box.remove(); this.shown = ''; this.look(this.id); }); };

    const head = el('div', 'head');
    const k = el('span', 'k');
    k.append(icon(label.icon), el('em', '', label.word ?? label.kind ?? ''), ...(label.state && !label.state.endsWith(' not set') ? [el('span', 'st', label.state)] : []));
    const x = press('×', () => this.host.shut(), 'x');
    x.setAttribute('aria-label', 'Close');
    head.append(k, x);
    const make = el('div', 'picks');
    for (const a of adds) { const b = press(`+ ${upper(a.label.replace(/^New /, ''))}`, () => { const m = world.adding(it, a); if (m) ask(m, make); }); b.dataset.add = a.name; make.append(b); }
    const acts = el('div', 'picks');
    const into = press('Go in', () => this.host.enter(it), 'go');
    into.dataset.enter = 'yes';
    const act = (by: HTMLElement) => (a: NonNullable<typeof rim>['acts'][number]) => { const b = press(a.title, () => ask(a, by), a.danger ? 'danger' : ''); b.dataset.act = a.title; return b; };
    const stepping = el('div', 'picks');
    stepping.append(...(rim?.acts ?? []).filter((a) => steps.has(a.id)).map(act(stepping)));
    acts.append(into, ...(rim?.acts ?? []).filter((a) => !steps.has(a.id)).map(act(acts)));
    const copy = this.host.link(it);
    if (copy) { const b = press('Copy link', copy); b.dataset.link = 'yes'; into.after(b); }
    const kind = this.host.kind(it);
    if (kind) { const b = press('Its kind', kind); b.dataset.kindOf = 'yes'; b.title = `What “${label.word ?? label.kind ?? 'this'}” is here, on the other side of the space`; acts.append(b); }
    const written = (list: typeof fields): HTMLElement[] => (list.length ? [rows(list, (field, box) => { const e = el('div', 'edit'); box.append(e); box.classList.add('writing'); this.host.ask(world.ask([field]), e, () => { e.remove(); box.classList.remove('writing'); this.shown = ''; this.look(this.id); }); })] : []);
    const said = (c: (typeof ties)[number]): HTMLElement => (c.a === it ? link(c.b, c.words || 'connected with') : ((p) => (p.append(` ${c.words || 'is connected with'} this`), p))(link(c.a)));
    const maker = (did: string, who: string, when: string): HTMLElement => {
      if (!did) return el('p', '', `Made by ${who}, ${when}`);
      const p = el('p', 'by');
      const b = press(who, () => this.host.person(did), 'link');
      b.dataset.by = b.title = did;
      const face = label.by?.picture ? el('img') : undefined;
      if (face) (face.src = label.by!.picture!), (face.alt = '');
      p.append('Made by ', ...(face ? [face] : []), b, `, ${when}`);
      if (back?.ofName) p.append(document.createTextNode(' '), botMark(back.ofName));
      return p;
    };
    const who = (word: string, list: { did?: string; name: string }[]): HTMLElement[] => {
      if (!list.length) return [];
      const p = el('p', 'by');
      p.append(`${word} `, ...list.flatMap((o, i) => { const to = o.did ? press(o.name, () => this.host.person(o.did!), 'link') : el('span', '', o.name); if (o.did) to.dataset.person = o.did; return i ? [', ', to] : [to]; }));
      return [p];
    };
    const made = [...(back ? [maker(back.did, back.who, back.when), el('p', back.tone === 'invalid' ? 'note' : 'for', `Signature: ${back.signed}`)] : [])];
    const viewLine = (line: string): HTMLElement => { const p = el('p', '', line); p.dataset.view = line; return p; };
    this.el.replaceChildren(
      head, el('h2', '', label.name), ...((f) => (f ? [f] : []))(this.host.field(it)), ...(about?.whatFor ? [el('p', 'for', about.whatFor)] : []), ...((x) => (x.length ? [((d) => (d.append(...x), d))(el('div', 'picks here'))] : []))(this.host.extra(it)),
      ...part('View', ...views.map(viewLine)),
      ...part('How it stands', ...written(fields.filter((f) => choices.has(f.name))), ...(stepping.childElementCount ? [stepping] : [])),
      ...part('Who', ...who('Taken by', taker ? [taker] : []), ...who('Looking at it:', lookers)),
      ...part(inside.length ? `Inside · ${inside.length}` : 'Inside', ...inside.slice(0, MOST).map((i) => link(i)), ...(inside.length > MOST ? [el('p', 'for', `and ${inside.length - MOST} more: go in to see them`)] : []), ...(adds.length ? [make] : [])),
      ...part('Fields', ...written(fields.filter((f) => !choices.has(f.name)))),
      ...part('Connections', ...ties.filter((c) => !c.main).map((c) => { const p = said(c); if (drawn) { const b = press('Change', () => this.host.line(c.key), 'link more'); b.dataset.line = c.key; b.setAttribute('aria-label', `Change the line “${c.words}”`); p.append(b); } return p; })),
      ...part('Belongs to', ...up.map((u) => link(u)), ...(below ? [((row) => { const b = press(up.length ? 'Put it below another' : 'Put it below something', () => ask(below, row)); b.dataset.below = 'yes'; row.append(b); return row; })(el('div', 'picks'))] : [])),
      ...part('History', ...made),
      ...part('What you can do', acts, ...(rim?.note ? [el('p', 'note', rim.note)] : [])),
    );
  }
}
