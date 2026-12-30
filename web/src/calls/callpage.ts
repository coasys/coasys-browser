/**
 * The inside of a call, beside its canvas: when it was, who was there, what was kept of what was said and what they made meanwhile, each
 * with a press to where it stands in the place, and the words themselves.
 */
import type { Held } from './call';
import { faceOf, meanwhile, nameOfCall, type Person } from './callnodes';
import { icon } from '../appearance/icon';
import { coded, split } from '../workspace/levels';
import { clip, plainly } from '../kinds/names';
import { el } from '../panels/panel';
import { longOf, type Side } from '../panels/side';
import { part } from '../engine/tree';
import type { Shown } from '../workspace/world';

export interface PageHost {
  world: Shown; side: Side;
  held(id: string): Held | undefined;
  person(source: string, did: string): Person;
  toPerson(source: string, did: string): void;
  /** To a thing, where it stands on the map of its place. */
  toThing(id: string): void;
  round(source: string, call: string): void;
  /** Into the one that runs, where I am not in it. */
  join?(id: string): (() => void) | undefined;
}
const [SAID, MORE, SHOWN] = [40, 100, 30];

export class CallPage {
  readonly el = el('div', 'call-page');
  private key = '';
  private id = '';
  private many = SAID;
  constructor(private host: PageHost) { this.el.hidden = true; this.el.setAttribute('aria-label', 'About this call'); }
  /** Whether a level is a call: then this stands beside it. */
  is(id: string): boolean { const t = this.host.world.tree(id); return t?.[0] === 'RECORD' && Boolean(part(t, 'FOUND')); }

  private rest?: ReturnType<typeof setTimeout>;
  /** The place says something else: a line more, a thing that was kept. */
  soon(): void { if (this.el.hidden) return; clearTimeout(this.rest); this.rest = setTimeout(() => !this.el.hidden && this.look(this.id), 200); }
  look(id: string | undefined): void {
    this.el.hidden = !id;
    if (!id) return void (this.key = '');
    if (id !== this.id) (this.id = id), (this.many = SAID), (this.key = ''), (this.el.scrollTop = 0);
    const { world, side } = this.host;
    const { source, address } = split(id);
    const c = this.host.held(id);
    if (!c) return;
    const there = world.allOf(source);
    const name = (a: string): { id: string; name: string } | undefined => { const x = `${source}|${coded(a)}`; const i = there?.at.get(x); return i === undefined ? undefined : { id: x, name: there!.things[i]!.name }; };
    const kept = (world.cameOut(source).get(address) ?? []).flatMap((a) => name(a) ?? []);
    const made = meanwhile(world, source, c, kept.map((k) => split(k.id).address));
    const said = side.linesOf(source, address, this.many);
    const people = c.who.map((did) => ({ did, ...this.host.person(source, did) }));
    const join = c.live ? this.host.join?.(id) : undefined;
    const now = JSON.stringify([c, kept, made, said, people, Boolean(join)]);
    if (now === this.key) return;
    this.key = now;
    const press = (text: string, run: () => void, cls = ''): HTMLButtonElement => { const b = el('button', cls, text); b.type = 'button'; b.onclick = run; return b; };
    const block = (title: string, cls: string, ...kids: HTMLElement[]): HTMLElement => { const s = el('section', cls); s.append(el('h3', '', title), ...kids); return s; };
    const to = (list: { id: string; name: string }[]): HTMLElement[] => [...list.slice(0, SHOWN).map((t) => { const p = el('p', 'to'); const b = press(t.name, () => this.host.toThing(t.id), 'link'); b.dataset.to = t.id; b.title = 'Where it stands on the map'; p.append(icon(world.label(t.id).icon), b); return p; }), ...(list.length > SHOWN ? [el('p', 'for', `and ${list.length - SHOWN} more`)] : [])];
    const head = el('div', 'head');
    const k = el('span', 'k');
    k.append(icon('phone'), el('em', '', c.live ? 'Call, now' : 'Call'));
    head.append(k);
    const when = c.live ? `Since ${plainly(c.since)}` : [plainly(c.since), longOf(c)].filter(Boolean).join(', ');
    const who = el('div', 'call-people-row');
    for (const p of people) { const b = press('', () => this.host.toPerson(source, p.did)); b.title = p.did; b.append(faceOf(p), el('span', '', p.name)); who.append(b); }
    const lines = said.list.map((l) => { const p = el('p'); p.append(el('i', '', `${l.who}, ${l.at}`), l.text); return p; });
    const more = said.total > said.list.length ? [press(`Show earlier ones: ${said.list.length} of ${said.total.toLocaleString('en-GB')} are here`, () => { this.many += MORE; this.look(this.id); })] : [];
    const row = (...b: HTMLElement[]): HTMLElement => { const e = el('div', 'picks'); e.append(...b); return e; };
    const top = this.el.scrollTop;
    this.el.replaceChildren(
      head, el('h2', '', clip(nameOfCall(c), 90)), el('p', 'for', when), ...(join ? [row(press('Join', join, 'go'))] : []),
      block(`Who was there · ${people.length}`, 'call-who', who),
      ...(c.waits ? [block('Not decided', 'call-waits', row(press(`${c.waits} suggestion${c.waits === 1 ? ' waits' : 's wait'}`, () => this.host.round(source, address))))] : []),
      block(kept.length ? `Kept of what was said · ${kept.length}` : 'Kept of what was said', 'call-kept', ...(kept.length ? to(kept) : [el('p', 'for', 'Nothing yet.')])),
      ...(made.length ? [block(`Made meanwhile by who was there · ${made.length}`, 'call-made', ...to(made))] : []),
      block(said.total ? `What was said · ${said.total.toLocaleString('en-GB')}` : 'What was said', 'call-said', ...(more.length ? [row(...more)] : []), ...(lines.length ? lines : [el('p', 'for', said.waits ? 'It is being read.' : 'Nothing was written down.')])),
    );
    this.el.scrollTop = top;
  }
}
