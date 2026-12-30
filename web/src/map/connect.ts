/**
 * The connections between the things of a level: the relations their shapes declare, and those somebody drew, which are records of a
 * kind that is for that (`CONNECTS` in its description). Nothing here draws; `ties.ts` does. What may be done is asked of
 * the CAN each time, and sent like any other action.
 */
import { offered, refusalText } from '../engine/can';
import type { Lines } from './below';
import type { Connects } from '../kinds/describe';
import type { Drawing, Levels, Named, Port } from '../workspace/levels';
import { split } from '../workspace/levels';
import { clip, titleOf } from '../kinds/names';
import { page, part, textOf, type Tree } from '../engine/tree';

export interface Tie {
  key: string;
  a: string;
  b: string;
  words: string;
  /** `said`: a relation of its shape. `drawn`: somebody drew it. */
  by: 'said' | 'drawn';
  /** It has a line of its own already: what stands beside what. */
  main?: boolean;
  /** The record it is, or the field of `a`. */
  record?: string;
  field?: string;
  who?: string;
}
/** A line of a map, as a connection between two things. The one that has the field is `a`. */
export function tieOfMap(m: Drawing, n: Named): Tie {
  const [a, b] = [m.things[n.a]!.id, m.things[n.b]!.id];
  const [x, y] = n.back ? [b, a] : [a, b];
  return { key: n.record ?? `${x}.${n.field}>${y}`, a: x, b: y, words: n.word, by: n.drawn ? 'drawn' : 'said', ...(n.record ? { record: n.record, who: n.by } : { field: n.field }) };
}
/** A way to connect two things. Without `words` the person writes them. */
export interface Way { key: string; label: string; hint: string; free?: boolean; /** The one that names the other. */ of?: string; /** What that field is called. */ words?: string; go(words?: string): string | undefined }
/** So many drawn ones are asked for at a level. */
const MOST = 400;

export class Connections {
  constructor(private levels: Levels, private port: Port) {}

  /** The kind of a place that is for connections, when it has one. */
  kindOf(source: string): { name: string; how: Connects } | undefined {
    const kind = this.levels.about(source, '')?.inside.find((i) => i.connects);
    return kind && { name: kind.name, how: kind.connects! };
  }
  /** Why nothing can be drawn here, or nothing. */
  why(level: string): string | undefined {
    const { source } = split(level);
    const kind = this.kindOf(source);
    if (!kind) return 'Connections in your own words can not be drawn here: this space has no kind for them.';
    return this.maker(source, kind.name) ? undefined : 'You can read the connections here, and draw none.';
  }
  private maker = (source: string, name: string) => { const g = this.port.open(source, name, page(0, 1)); return g ? offered(g).find((a) => a.kind === 'create') : undefined; };
  /** What puts one thing below another where their kinds have nothing for it. */
  lines(source: string): Lines | undefined {
    const kind = this.kindOf(source);
    return kind && { ...kind, make: this.maker(source, kind.name)?.name, values: (from, to, words) => this.values(source, kind.how, from, to, words) };
  }
  /** Things of a level by their address. */
  private things(level: string): Map<string, string> {
    return new Map(this.levels.links(level).filter((l) => { const s = split(l.child); return s.address && !s.from && s.field === undefined && s.make === undefined; }).map((l) => [split(l.child).address, l.child]));
  }

  list(level: string): Tie[] {
    if (!this.levels.at(level) || this.levels.modeOf(level) !== 'data') return [];
    const { source } = split(level);
    const here = this.things(level);
    const out: Tie[] = [];
    const main = new Set(this.levels.lines(level).map(([a, b]) => `${a}>${b}`));
    for (const [address, id] of here) {
      const t = this.port.open(source, address);
      if (t?.[0] !== 'RECORD') continue;
      const kind = this.levels.about(source, address);
      const said = (field: string, to: string) => {
        const b = here.get(to);
        if (!b || b === id) return;
        // What stands beside what it belongs to has a line without words, from the one it belongs to.
        const own = main.has(`${b}>${id}`) || main.has(`${id}>${b}`);
        out.push({ key: `${id}.${field}>${b}`, a: id, b, words: kind?.fields.find((f) => f.name === field)?.label ?? field.replace(/_/g, ' '), by: 'said', field, ...(own ? { main: true } : {}) });
      };
      for (const f of t[3]) {
        if (f[0] === 'GROUP') for (const r of f[3]) r[0] === 'REF' && said(textOf(f, 'NAME') ?? '', String(r[1]));
        else if (f[2] && !['CAN', 'HERE'].includes(f[0])) said(f[0], String(f[1]));
      }
    }
    const kind = this.kindOf(source);
    const drawn = kind && here.size > 1 ? this.port.open(source, kind.name, page(0, MOST)) : null;
    for (const r of drawn?.[3] ?? []) {
      if (r[0] !== 'RECORD') continue;
      const [a, b] = [here.get(textOf(r, kind!.how.from) ?? ''), here.get(textOf(r, kind!.how.to) ?? '')];
      if (a && b && a !== b) out.push({ key: String(r[1]), a, b, words: textOf(r, kind!.how.words) ?? '', by: 'drawn', record: String(r[1]), who: textOf(r, 'BY') });
    }
    return out;
  }

  /** The same on a map: as it is drawn there. What stands at another one and hangs on this one too is one of them. */
  onMap(level: string): Tie[] {
    const m = this.levels.map(level);
    return (m?.named ?? []).map((n) => tieOfMap(m!, n));
  }

  private send = (source: string, address: string, action: string, values: Record<string, unknown>): string | undefined => {
    const answer = this.levels.sending(this.title, () => this.port.send(source, address, action, values));
    if (answer[0] !== 'RECEIPT') return refusalText(answer);
    void this.port.answerTo(source, answer).then((how) => how && how.state !== 'done' && this.refused?.(how.text));
    return undefined;
  };
  /** What the next thing that is sent is called, for who takes it back. */
  private title = 'A connection changed';
  /** `run` with its name. */
  as<T>(title: string, run: () => T): T { const was = this.title; this.title = title; try { return run(); } finally { this.title = was; } }
  /** It was sent, and did not go well. */
  refused?: (text: string) => void;

  /** What a drawn one says, as its kind wants it: some keep the names of the ends beside them, so that a program can read it. */
  private values(source: string, how: Connects, a: string, b: string, words: string): Record<string, unknown> {
    const of = (x: string) => this.port.open(source, x);
    const kind = (t: Tree | null) => (t && textOf(t, 'OF')) ?? '';
    const [from, to] = [of(a), of(b)];
    return {
      [how.from]: a, [how.to]: b, [how.words]: words, ...(how.fromKind ? { [how.fromKind]: kind(from) } : {}), ...(how.toKind ? { [how.toKind]: kind(to) } : {}),
      ...(how.key ? { [how.key]: `${from ? titleOf(from) : a} → ${to ? titleOf(to) : b}${words ? `: ${words}` : ''}` } : {}),
    };
  }

  /** How these two can be connected: by what their shapes declare first, then in one's own words. */
  ways(level: string, from: string, to: string): Way[] {
    const { source } = split(level);
    const [a, b] = [split(from).address, split(to).address];
    const out: Way[] = [];
    const fits = (x: string, y: string) => {
      const [t, other] = [this.port.open(source, x), this.port.open(source, y)];
      const of = other && textOf(other, 'OF');
      const kind = this.levels.about(source, x);
      if (!t || !kind) return;
      const acts = offered(t);
      const edit = acts.find((c) => c.kind === 'edit');
      for (const f of kind.fields) {
        // One that takes anything says nothing about these two.
        if (f.type !== 'ref' || !f.of || f.of !== of || f.fixed) continue;
        const had = t[3].find((c) => c[0] === f.name || (c[0] === 'GROUP' && textOf(c, 'NAME') === f.name));
        if (had && (String(had[1]) === y || had[3].some((r) => String(r[1]) === y))) continue;
        const put = acts.find((c) => c.kind === 'put' && c.field === f.name);
        if (!(f.many ? put : edit?.params.some((p) => p.name === f.name))) continue;
        const names = `${clip(titleOf(t), 24)} · ${f.label} → ${clip(titleOf(other!), 24)}`;
        out.push({ key: `${x}.${f.name}`, label: names, hint: f.whatFor, of: x, words: f.label, go: () => (f.many ? this.send(source, x, put!.name, { [f.name]: y }) : this.send(source, x, edit!.name, { [f.name]: y })) });
      }
    };
    fits(a, b);
    fits(b, a);
    const kind = this.kindOf(source);
    if (kind && this.maker(source, kind.name)) out.push({ key: '', label: 'In your own words', hint: '', free: true, go: (words = '') => this.send(source, kind.name, this.maker(source, kind.name)!.name, this.values(source, kind.how, a, b, words)) });
    return out;
  }
  /** Whether anything can be connected from here at all: then a thing has a dot to pull. */
  can(level: string): boolean {
    const at = this.levels.at(level);
    if (!at || this.levels.modeOf(level) !== 'data' || this.levels.foreign(at.source)) return false;
    const { source } = at;
    if (this.things(level).size < 2) return false;
    if (!this.why(level)) return true;
    return [...this.things(level).keys()].some((a) => { const t = this.port.open(source, a); return t && offered(t).some((x) => (x.kind === 'edit' && x.params.some((p) => p.type === 'ref' && p.of)) || x.kind === 'put'); });
  }

  /** What people here call their connections, the most usual first: others may mean the same. */
  usual(level: string): string[] {
    const { source } = split(level);
    const kind = this.kindOf(source);
    const n = new Map<string, number>();
    for (const r of (kind && this.port.open(source, kind.name, page(0, MOST))?.[3]) || []) { const w = r[0] === 'RECORD' ? textOf(r, kind!.how.words) : undefined; if (w) n.set(w, (n.get(w) ?? 0) + 1); }
    return [...n].sort(([a, x], [b, y]) => y - x || a.localeCompare(b)).map(([w]) => w).slice(0, 6);
  }
  /** What may be done with one: write its words, and take it away. */
  may(level: string, tie: Tie): { write: boolean; remove: boolean } {
    const { source } = split(level);
    const t = this.port.open(source, tie.record ?? split(tie.a).address);
    const acts = t ? offered(t) : [];
    if (tie.record) return { write: acts.some((a) => a.kind === 'edit'), remove: acts.some((a) => a.kind === 'delete') };
    return { write: false, remove: acts.some((a) => (a.kind === 'take' && a.field === tie.field) || (a.kind === 'edit' && a.params.some((p) => p.name === tie.field && !p.many && !p.required))) };
  }
  write(level: string, tie: Tie, words: string): string | undefined {
    const { source } = split(level);
    const kind = this.kindOf(source);
    const t = tie.record && this.port.open(source, tie.record);
    const edit = t && offered(t).find((a) => a.kind === 'edit');
    if (!kind || !edit) return 'It can not be changed here';
    const all = this.values(source, kind.how, split(tie.a).address, split(tie.b).address, words);
    return this.send(source, tie.record!, edit.name, { [kind.how.words]: words, ...(kind.how.key ? { [kind.how.key]: all[kind.how.key] } : {}) });
  }
  remove(level: string, tie: Tie): string | undefined {
    const { source } = split(level);
    const at = tie.record ?? split(tie.a).address;
    const t = this.port.open(source, at);
    const acts = t ? offered(t) : [];
    const [take, drop, edit] = [acts.find((a) => a.kind === 'take' && a.field === tie.field), acts.find((a) => a.kind === 'delete'), acts.find((a) => a.kind === 'edit')];
    if (tie.record) return drop ? this.send(source, at, drop.name, {}) : 'It can not be taken away here';
    if (take) return this.send(source, at, take.name, { [tie.field!]: split(tie.b).address });
    return edit ? this.send(source, at, edit.name, { [tie.field!]: null }) : 'It can not be taken away here';
  }
  /** Drawn ones that are not all here. */
  short(level: string): boolean {
    const { source } = split(level);
    const kind = this.kindOf(source);
    const g = kind && this.port.open(source, kind.name, page(0, MOST));
    return Boolean(g && Number(part(g, 'COUNT')?.[1] ?? 0) > MOST);
  }
}
