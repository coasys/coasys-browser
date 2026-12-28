/**
 * What is picked, in full, at the right: made from the description of its kind, so there is nothing here for any one kind. The parts are
 * always in this order: what it is and its name, its fields, its connections, what it belongs to, what is in it, who made it
 * and when, what can be done. A part with nothing in it is left out. It lies over the canvas: nothing there moves for it.
 */
import type { Connections } from './connect';
import type { Ask } from './hands';
import { icon } from './icon';
import { type Levels, split } from './levels';
import { tintOf } from './look';
import { el, rows } from './panel';
import { offered } from './can';

export interface InspectorHost {
  world: Levels & { connections: Connections };
  level(): string;
  pick(id: string): void;
  enter(id: string): void;
  /** To the page of somebody. */
  person(did: string): void;
  ask(ask: Ask | undefined, box: HTMLElement, over: () => void): void;
  shut(): void;
  /** What the browser itself can do with it on the canvas: open it there, connect it. */
  extra(id: string): HTMLElement[];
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
    const ties = world.connections.list(level).filter((c) => c.a === it || c.b === it);
    const up = world.lines(level).filter(([, k]) => k === it).map(([p]) => p);
    const inside = world.inBranch(level, it);
    const adds = offered(t).filter((a) => a.kind === 'add');
    const rim = world.rim(it);
    const back = world.back(it);
    // Who made it and when has a part of its own; an empty field nobody can write says nothing.
    const fields = (about?.fields ?? []).filter((f) => f.value || f.write);
    const now = JSON.stringify([it, label.name, label.word, label.state, label.icon, fields, ties, up.map((u) => world.label(u).name), inside.map((i) => world.label(i).name), adds.map((a) => a.label), rim?.acts.map((a) => a.title), rim?.note, back, world.kids(level, it), world.branch(level, it)]);
    if (now === this.shown || this.el.querySelector('.edit')) return;
    this.shown = now;
    this.el.dataset.tint = tintOf(label.hue);
    const part = (title: string, ...kids: HTMLElement[]): HTMLElement[] => (kids.length ? [((s) => (s.append(el('h3', '', title), ...kids), s))(el('section', ''))] : []);
    const press = (text: string, run: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
    const link = (to: string, before = ''): HTMLElement => { const p = el('p', 'to'); const b = press(world.label(to).name, () => this.host.pick(to), 'link'); b.dataset.to = to; p.append(...(before ? [`${before} `] : []), icon(world.label(to).icon), b); return p; };
    const ask = (a: Ask, by: HTMLElement): void => { const box = el('div', 'edit'); by.after(box); this.host.ask(a, box, () => { box.remove(); this.shown = ''; this.look(this.id); }); };

    const head = el('div', 'head');
    const k = el('span', 'k');
    k.append(icon(label.icon), el('em', '', label.word ?? label.kind ?? ''), ...(label.state ? [el('span', 'st', label.state)] : []));
    const x = press('×', () => this.host.shut(), 'x');
    x.setAttribute('aria-label', 'Close');
    head.append(k, x);
    const make = el('div', 'picks');
    for (const a of adds) { const b = press(`+ ${upper(a.label.replace(/^New /, ''))}`, () => { const m = world.adding(it, a); if (m) ask(m, make); }); b.dataset.add = a.name; make.append(b); }
    const acts = el('div', 'picks');
    const into = press('Go in', () => this.host.enter(it), 'go');
    into.dataset.enter = 'yes';
    acts.append(into, ...(rim?.acts ?? []).map((a) => { const b = press(a.title, () => ask(a, acts), a.danger ? 'danger' : ''); b.dataset.act = a.title; return b; }));
    const said = (c: (typeof ties)[number]): HTMLElement => (c.a === it ? link(c.b, c.words || 'connected with') : ((p) => (p.append(` ${c.words || 'is connected with'} this`), p))(link(c.a)));
    const maker = (did: string, who: string, when: string): HTMLElement => {
      if (!did) return el('p', '', `Made by ${who}, ${when}`);
      const p = el('p', 'by');
      const b = press(who, () => this.host.person(did), 'link');
      b.dataset.by = b.title = did;
      const face = label.by?.picture ? el('img') : undefined;
      if (face) (face.src = label.by!.picture!), (face.alt = '');
      p.append('Made by ', ...(face ? [face] : []), b, `, ${when}`);
      return p;
    };
    const made = [...(back ? [maker(back.did, back.who, back.when), el('p', back.tone === 'invalid' ? 'note' : 'for', `Signature: ${back.signed}`)] : [])];
    this.el.replaceChildren(
      head, el('h2', '', label.name), ...(about?.whatFor ? [el('p', 'for', about.whatFor)] : []), ...((x) => (x.length ? [((d) => (d.append(...x), d))(el('div', 'picks here'))] : []))(this.host.extra(it)),
      ...(fields.length ? [rows(fields, (field, box) => { const e = el('div', 'edit'); box.append(e); box.classList.add('writing'); this.host.ask(world.ask([field]), e, () => { e.remove(); box.classList.remove('writing'); this.shown = ''; this.look(this.id); }); })] : []),
      ...part('Connections', ...ties.filter((c) => !c.main).map(said)),
      ...part('Belongs to', ...up.map((u) => link(u))),
      ...part(inside.length ? `Inside · ${inside.length}` : 'Inside', ...inside.slice(0, MOST).map((i) => link(i)), ...(inside.length > MOST ? [el('p', 'for', `and ${inside.length - MOST} more: go in to see them`)] : []), ...(adds.length ? [make] : [])),
      ...part('History', ...made),
      ...part('What you can do', acts, ...(rim?.note ? [el('p', 'note', rim.note)] : [])),
    );
  }
}
