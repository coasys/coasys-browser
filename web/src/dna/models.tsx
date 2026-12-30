/**
 * The models of a module: each as a card that shows itself whole, its properties one per row. Who may change what can be here does it right in
 * the row. A change is a draft first (`dna-draft.ts`), and one bar at the end takes all of them in, for everybody.
 */
import './models.css';
import { createMemo, createSignal, For, type JSX, onCleanup, Show } from 'solid-js';

import { keptByWe } from '../kinds/builtin';
import { describe, type Description, type Field } from '../kinds/describe';
import { typeName } from './dna';
import { back, camel, countOf, type Draft, type Fresh, meansOf, moved, none, nowOf, put, treesOf, valueOf } from './dna-draft';
import type { Aspects, Word } from './dna-edit';
import { type DnaFacts, type DnaKind, labelsOf, orderIn, whoOf } from './dna-map';
import { change, sets } from './dna-page';
import { open } from '../engine/engine';
import { iconName } from '../appearance/icon';
import { AT, TINTS, tintOf } from '../appearance/look';
import { marksOf } from '../kinds/stand';

/** Its properties in the order somebody gave them. Where nobody did AD4M has them by the alphabet: then as the set has them, and what a thing is called by first. */
export function inOrder(d: Description | undefined, cls: string): Field[] {
  if (!d || d.ordered) return d?.fields ?? [];
  const l = Object.keys(orderIn(sets, cls));
  const at = (f: Field) => (l.includes(f.name) ? l.indexOf(f.name) : f.called ? -1 : l.length);
  return d.fields.map((f, i) => [f, at(f), i] as const).sort((a, b) => a[1] - b[1] || a[2] - b[2]).map(([f]) => f);
}
const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
/** So many rows a card shows before it folds. */
const FOLD = 8;
/** The kinds of value one can choose, with a sign each. A choice, a picture and a person are texts. */
const VALUES: { key: string; name: string; icon: string; type: string; is?: string }[] = [
  { key: 'string', name: 'text', icon: 'text-t', type: 'string' }, { key: 'number', name: 'number', icon: 'hash', type: 'number' }, { key: 'boolean', name: 'yes or no', icon: 'check-square', type: 'boolean' },
  { key: 'time', name: 'date', icon: 'calendar-blank', type: 'time' }, { key: 'choice', name: 'choice', icon: 'list-bullets', type: 'string' }, { key: 'picture', name: 'picture', icon: 'image', type: 'string', is: 'picture' }, { key: 'person', name: 'person', icon: 'user', type: 'string', is: 'person' },
];

// ---- the drafts, by perspective: they stay while one looks elsewhere ----
const drafts = new Map<string, Record<string, Draft>>();
const [changed, tell] = createSignal(0);
const draftsOf = (source: string): Record<string, Draft> => (changed(), drafts.get(source) ?? {});
const setDraft = (source: string, kind: string, d: Draft): void => {
  const { [kind]: _, ...rest } = drafts.get(source) ?? {};
  drafts.set(source, countOf(d) || d.add.length ? { ...rest, [kind]: d } : rest);
  tell((x) => x + 1);
};
let ids = 0;
/** The row that is open for changes: one at a time. */
const [active, setActive] = createSignal('');

interface Seen { name: string; label: string; key: string; type: string; is: string; of?: string; many: boolean; needed: boolean; words: Word[]; tints: (string | undefined)[]; called?: boolean; whatFor: string }

/** The sign and the word of what a property holds. */
function Holds(p: { is: string }) {
  const v = () => VALUES.find((x) => x.key === p.is);
  return <><we-icon name={v()?.icon ?? 'text-t'} size="xs" />{v()?.name ?? typeName(p.is)}</>;
}

function Model(p: { source: string; kind: DnaKind; facts: DnaFacts; tint: (kind: string) => string | undefined; may: boolean; lit: boolean; press: (word: string) => void; children?: JSX.Element }) {
  const said = createMemo(() => (p.facts, describe((a, ask) => open(p.source, a, ask), p.kind.name)?.each));
  const theirs = createMemo(() => labelsOf(sets).get(p.kind.cls) ?? {});
  const who = createMemo(() => whoOf(sets).get(p.kind.cls));
  const draft = (): Draft => draftsOf(p.source)[p.kind.name] ?? none();
  const set = (d: Draft) => setDraft(p.source, p.kind.name, d);
  /** WE puts its own kinds back as they were: only what stands beside the shape can be changed there. */
  const fixed = () => keptByWe(p.kind.cls);
  const [unfolded, unfold] = createSignal(false);
  const fields = (): Field[] => said()?.fields ?? [];
  const label = (f: Field): string => (f.named ? f.label : theirs()[f.name] ?? f.label);
  const seen = (f: Field): Seen => {
    const to = draft().to[f.name] ?? {};
    const now = nowOf(f);
    const words = to.words ?? now.words;
    const is = (to.is ?? now.is) || (!to.type && who() === f.name ? 'person' : '');
    const type = to.type ?? now.type;
    const marks = marksOf({ ...f, options: words });
    return { name: f.name, label: to.label ?? label(f), type, is, key: type === 'ref' ? 'ref' : words.length ? 'choice' : is || type, of: f.of, many: to.many ?? now.many, needed: to.needed ?? now.needed, words, tints: words.map((w, i) => (w.hue === undefined ? marks[i]?.tint || undefined : tintOf(w.hue))), called: f.called, whatFor: f.whatFor };
  };
  const usual = (): string[] => inOrder(said(), p.kind.cls).map((f) => f.name);
  const rows = createMemo((): Seen[] => {
    const order = draft().order?.to ?? usual();
    const at = (n: string) => { const i = order.indexOf(n); return i < 0 ? 999 : i; };
    const list = fields().filter((f) => !draft().to[f.name]?.hide && !draft().gone.includes(f.name)).map(seen);
    return list.sort((a, b) => at(a.name) - at(b.name));
  });
  const names = usual;
  const away = () => [...(said()?.hidden ?? []).map((f) => ({ f, hidden: true })), ...fields().filter((f) => draft().to[f.name]?.hide || draft().gone.includes(f.name)).map((f) => ({ f, hidden: false }))].filter(({ f, hidden }) => !hidden || draft().to[f.name]?.hide !== false);
  const count = () => p.kind.count ?? 0;
  const thing = () => p.kind.label;
  const id = (name: string) => `${p.source} ${p.kind.name} ${name}`;
  const edit = (f: string, to: Aspects) => { const had = fields().find((x) => x.name === f) ?? said()?.hidden?.find((x) => x.name === f); if (had) set(put(draft(), f, nowOf(had, !fields().some((x) => x.name === f)), to, label(had))); };
  let box: HTMLElement | undefined;
  /** At once, so that no letter is lost of who writes on. */
  const focus = (name: string) => box?.querySelector<HTMLElement>(`[data-row="${CSS.escape(name)}"] input.md-name`)?.focus();
  /** Through the rows with the arrows and Enter; the last way down is the row for a new one. */
  const step = (from: string, by: number) => { const l = [...rows().map((r) => r.name), ...draft().add.map((a) => `+${a.id}`)]; const to = l[l.indexOf(from) + by]; if (to) unfold(true), setActive(id(to)), focus(to); else if (by > 0) add(false); };
  const add = (link: boolean) => { const a: Fresh = { id: ++ids, label: '', type: link ? 'ref' : 'string', many: false, needed: false, words: [], ...(link ? { of: p.kind.name } : {}) }; unfold(true); set({ ...draft(), add: [...draft().add.filter((x) => x.label.trim()), a] }); setActive(id(`+${a.id}`)); focus(`+${a.id}`); };
  const fresh = (n: number, to: Partial<Fresh>) => set({ ...draft(), add: draft().add.map((a) => (a.id === n ? { ...a, ...to } : a)) });

  /** One row. `new`: a property that is not there yet. */
  const Row = (q: { r: Seen; new?: number }) => {
    const on = () => p.may && active() === id(q.r.name);
    const dirty = () => q.new !== undefined || Boolean(draft().to[q.r.name]) || Boolean(draft().order && draft().order!.to.indexOf(q.r.name) !== draft().order!.was.indexOf(q.r.name));
    const say = (to: Aspects) => (q.new === undefined ? edit(q.r.name, to) : fresh(q.new, to as Partial<Fresh>));
    const drop = () => { if (q.new === undefined) set(back(draft(), q.r.name)); else set({ ...draft(), add: draft().add.filter((a) => a.id !== q.new) }); setActive(''); };
    const [open_, setOpen] = createSignal(false);
    const held = () => q.new === undefined && count() > 0;
    const kinds = () => p.facts.kinds;
    const target = () => (q.new === undefined ? undefined : draft().add.find((a) => a.id === q.new));
    const pick = (v: (typeof VALUES)[number]) => {
      const text = v.type === 'string' && q.r.type === 'string';
      say({ ...(text ? {} : { type: v.type }), is: v.is ?? '', words: v.key === 'choice' ? (q.r.words.length ? q.r.words : []) : [] });
      if (v.key === 'choice') setChoice(true);
      else setChoice(false), setOpen(false), focus(q.r.name);
    };
    const [choice, setChoice] = createSignal(false);
    const words = () => q.r.key === 'choice' || choice();
    /** A text that has values may become a choice, a picture or a person and back: the text stays what it is. */
    const may = (v: (typeof VALUES)[number]) => !fixed() && (!held() || (v.type === 'string' && q.r.type === 'string'));
    const keys = (e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
      if (e.isComposing) return;
      e.stopPropagation();
      if (e.key === 'Escape') e.preventDefault(), drop();
      else if (e.key === 'Enter') { e.preventDefault(); if (q.new !== undefined && !e.currentTarget.value.trim()) return drop(); if (q.new !== undefined) add(q.r.key === 'ref'); else step(q.r.name, 1); }
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); const by = e.key === 'ArrowDown' ? 1 : -1; if (e.altKey && q.new === undefined) set(moved(draft(), names(), q.r.name, by)), focus(q.r.name); else step(q.r.name, by); }
    };
    return (
      <li class="md-row" data-row={q.r.name} data-draft={dirty() ? '' : undefined} data-on={on() ? '' : undefined}>
        <div class="md-line">
          <Show when={on()} fallback={<button type="button" class="md-name" title={q.r.whatFor || undefined} data-word={p.may ? undefined : `${p.kind.name}>${q.r.name}`} onClick={() => (p.may ? (setActive(id(q.r.name)), focus(q.r.name)) : p.press(`${p.kind.name}>${q.r.name}`))}>{upper(q.r.label)}</button>}>
            <input class="md-name" name="property" autocomplete="off" aria-label="Name of the property" maxlength="60" placeholder={q.r.key === 'ref' ? 'relation' : 'property'} value={q.r.label} onInput={(e) => say({ label: e.currentTarget.value })} onKeyDown={keys} />
          </Show>
          <div class="md-side">
          <span class="md-more">
            <Show when={p.may && on() && !fixed()} fallback={<><Show when={q.r.needed}><em>needed</em></Show><Show when={q.r.many}><em>many</em></Show></>}>
              <Show when={q.r.key !== 'ref'}><button type="button" role="switch" aria-checked={q.r.needed} onClick={() => say({ needed: !q.r.needed })}>needed</button></Show>
              <button type="button" role="switch" aria-checked={q.r.many} onClick={() => say({ many: !q.r.many })}>many</button>
            </Show>
          </span>
          <Show when={q.r.key === 'ref'} fallback={
            <button type="button" class="md-kind" disabled={!p.may} aria-expanded={p.may ? on() && open_() : undefined} onClick={() => { if (!on()) setActive(id(q.r.name)), setOpen(true); else setOpen((x) => !x); }}><Show when={q.r.key !== 'choice' || on()} fallback={<span class="md-words"><For each={q.r.words.slice(0, 5)}>{(w, i) => <i data-tint={q.r.tints[i()]}>{w.label.split(',')[0]}</i>}</For><Show when={q.r.words.length > 5}><i>+{q.r.words.length - 5}</i></Show><Show when={!q.r.words.length}>choice</Show></span>}><Holds is={q.r.key} /></Show></button>
          }>
            <button type="button" class="md-kind md-to" onClick={() => { if (q.new !== undefined) setActive(id(q.r.name)), setOpen((x) => !x); else if (q.r.of) p.press(q.r.of); }}>
              <we-icon name="arrow-right" size="xs" /><Show when={q.r.of} fallback={target()?.make ?? 'anything'}><span class="md-glyph" data-tint={p.tint(q.r.of!)}><we-icon name={iconName(kinds().find((k) => k.name === q.r.of)?.icon)} size="xs" /></span>{kinds().find((k) => k.name === q.r.of)?.label ?? q.r.of}</Show>
            </button>
          </Show>
          </div>
        </div>
        <Show when={on() && (open_() || words() || (q.r.key === 'ref' && q.new !== undefined))}>
          <div class="md-open">
            <Show when={q.r.key === 'ref'} fallback={<>
              <Show when={open_()}><div class="md-pick" role="group" aria-label="What it holds"><For each={VALUES}>{(v) => <button type="button" aria-pressed={v.key === (choice() ? 'choice' : q.r.key)} disabled={!may(v)} onClick={() => pick(v)}><we-icon name={v.icon} size="xs" />{v.name}</button>}</For></div>
                <Show when={held() && !fixed()}><p class="dna-note">{q.r.type === 'string' ? 'Things may have a text there: it stays a text.' : 'Things may have a value there, so its kind stays.'} For another kind, hide it and add a new one.</p></Show></Show>
              <Show when={words() && !fixed()}><Choice words={q.r.words} tints={q.r.tints} say={(w) => say({ words: w })} /></Show>
            </>}>
              <Show when={target()}>{(a) => <div class="md-pick" role="group" aria-label="To which model">
                <For each={kinds().filter((k) => p.facts.kinds.includes(k) && !k.said)}>{(k) => <button type="button" aria-pressed={!a().make && a().of === k.name} onClick={() => fresh(a().id, { of: k.name, make: undefined })}><we-icon name={iconName(k.icon)} size="xs" />{k.label}</button>}</For>
                <input name="make" autocomplete="off" aria-label="A new model" placeholder="new model" value={a().make ?? ''} onInput={(e) => fresh(a().id, { make: e.currentTarget.value || undefined, of: e.currentTarget.value ? undefined : p.kind.name })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') e.preventDefault(), add(true); }} />
              </div>}</Show>
            </Show>
          </div>
        </Show>
        <Show when={on() && (q.new === undefined || !words())}>
          <div class="md-acts">
            <Show when={q.new === undefined}>
              <button type="button" title="Up" aria-label="Up" onClick={() => set(moved(draft(), names(), q.r.name, -1))}><we-icon name="arrow-up" size="xs" /></button>
              <button type="button" title="Down" aria-label="Down" onClick={() => set(moved(draft(), names(), q.r.name, 1))}><we-icon name="arrow-down" size="xs" /></button>
              <Show when={!q.r.called} fallback={<small>A {thing()} is called by it: it stays.</small>}>
                <Show when={!held() && !fixed()} fallback={<><button type="button" class="md-hide" disabled={q.r.needed} onClick={() => (say({ hide: true }), setActive(''))}>Hide</button><small>{q.r.needed ? 'It is needed, so it can not be hidden.' : 'It can not be taken away: things may have a value there.'}</small></>}>
                  <button type="button" class="md-hide" onClick={() => { const d = back(draft(), q.r.name); set({ ...d, gone: [...d.gone, q.r.name] }); setActive(''); }}>Take away</button>
                </Show>
              </Show>
            </Show>
            <button type="button" class="md-done" onClick={() => (q.new !== undefined && !q.r.label.trim() ? drop() : setActive(''))}>Done</button>
          </div>
        </Show>
      </li>
    );
  };
  const anew = (a: Fresh): Seen => ({ name: `+${a.id}`, label: a.label, type: a.type, is: a.is ?? '', key: a.type === 'ref' ? 'ref' : a.words.length ? 'choice' : a.is || a.type, of: a.make ? undefined : a.of, many: a.many, needed: a.needed, words: a.words, tints: a.words.map((w, i) => (w.hue === undefined ? undefined : tintOf(w.hue)) ?? undefined), whatFor: '' });
  const shown = () => (unfolded() || rows().length <= FOLD + 1 ? rows() : rows().slice(0, FOLD));
  return (
    <article class="md" classList={{ 'dna-side': p.lit }} data-model={p.kind.name} data-lit={p.lit ? '' : undefined} ref={box}>
      <header>
        <span class="dna-glyph" data-tint={p.tint(p.kind.name)}><we-icon name={iconName(p.kind.icon)} size="sm" /></span>
        <h3><button type="button" data-word={p.kind.name} aria-expanded={p.lit} onClick={() => p.press(p.lit ? '' : p.kind.name)}>{upper(p.kind.label)}</button></h3>
        <Show when={p.kind.count !== undefined}><span class="md-count" title={`${count()} here`}>{count()}</span></Show>
      </header>
      <Show when={p.kind.whatFor}><p class="md-for" title={p.kind.whatFor}>{p.kind.whatFor}</p></Show>
      <ul>
        {/* By name, so that a row keeps its place and its cursor while one writes in it. */}
        <For each={shown().map((r) => r.name)}>{(name) => <Show when={rows().find((r) => r.name === name)}>{(r) => <Row r={r()} />}</Show>}</For>
        <For each={draft().add.map((a) => a.id)}>{(n) => <Show when={draft().add.find((a) => a.id === n)}>{(a) => <Row r={anew(a())} new={n} />}</Show>}</For>
      </ul>
      <Show when={shown().length < rows().length}><button type="button" class="md-unfold" onClick={() => unfold(true)}>{rows().length - shown().length} more</button></Show>
      <Show when={p.may && !fixed()}><p class="md-add"><button type="button" onClick={() => add(false)}>+ property</button><button type="button" onClick={() => add(true)}>+ relation</button></p></Show>
      <Show when={away().length}><p class="md-away"><span>Hidden</span><For each={away()}>{({ f, hidden }) => <button type="button" disabled={!p.may} title={p.may ? 'Show it again' : undefined} onClick={() => (hidden ? edit(f.name, { hide: false }) : set(back(draft(), f.name)))}>{label(f)}</button>}</For></p></Show>
      {p.children}
    </article>
  );
}

/** The words of a choice, as chips: a press on one changes it. */
function Choice(p: { words: Word[]; tints: (string | undefined)[]; say: (words: Word[]) => void }) {
  const [at, setAt] = createSignal(-1);
  const now = () => p.words[at()];
  const put_ = (to: Partial<Word>) => p.say(p.words.map((w, i) => (i === at() ? { ...w, ...to } : w)));
  const go = (by: number) => { const l = [...p.words]; const i = at(); const to = i + by; if (to < 0 || to >= l.length) return; l.splice(to, 0, ...l.splice(i, 1)); p.say(l); setAt(to); };
  const more = (e: KeyboardEvent & { currentTarget: HTMLInputElement }) => {
    e.stopPropagation();
    const text = e.currentTarget.value.trim();
    if (e.key !== 'Enter' || e.isComposing) return;
    e.preventDefault();
    if (!text || p.words.some((w) => w.label.toLowerCase() === text.toLowerCase())) return;
    let value = camel(text, false) || text;
    while (p.words.some((w) => w.value === value)) value += '2';
    p.say([...p.words, { value, label: text }]);
    e.currentTarget.value = '';
  };
  return (
    <div class="md-choice">
      <For each={p.words.map((w) => w.value)}>{(value, i) => <button type="button" class="md-chip" data-tint={p.tints[i()]} aria-pressed={at() === i()} onClick={() => setAt(at() === i() ? -1 : i())}>{p.words.find((w) => w.value === value)?.label}</button>}</For>
      <input name="word" autocomplete="off" placeholder="+ word" aria-label="One more word" onKeyDown={more} />
      <Show when={now()}>{(w) => <div class="md-word">
        <input name="wordlabel" autocomplete="off" aria-label="The word" value={w().label} onInput={(e) => put_({ label: e.currentTarget.value })} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' || e.key === 'Escape') e.preventDefault(), setAt(-1); }} />
        <span role="radiogroup" aria-label="Colour"><For each={TINTS}>{(t) => <button type="button" class="md-dot" role="radio" data-tint={t} aria-label={t} title={t} aria-checked={p.tints[at()] === t} onClick={() => put_({ hue: AT[t] })} />}</For></span>
        <button type="button" title="Before" aria-label="Before" onClick={() => go(-1)}><we-icon name="arrow-left" size="xs" /></button>
        <button type="button" title="After" aria-label="After" onClick={() => go(1)}><we-icon name="arrow-right" size="xs" /></button>
        <button type="button" title="Take it out" aria-label="Take it out" onClick={() => { p.say(p.words.filter((_, i) => i !== at())); setAt(-1); }}><we-icon name="trash" size="xs" /></button>
      </div>}</Show>
    </div>
  );
}

/** The cards, and the bar with what is changed. */
export function Models(p: { source: string; kinds: DnaKind[]; facts: DnaFacts; may: boolean; lit?: string; press: (word: string) => void; more: (kind: DnaKind) => JSX.Element }) {
  const tint = (kind: string): string | undefined => { const c = p.facts.kinds.find((k) => k.name === kind)?.colour; return c === undefined ? undefined : tintOf(c); };
  return <div class="md-cards"><For each={p.kinds.map((k) => k.name)}>{(name) => <Show when={p.kinds.find((k) => k.name === name)}>{(k) => <Model source={p.source} kind={k()} facts={p.facts} tint={tint} may={p.may} lit={p.lit === name} press={p.press}><Show when={p.lit === name}>{p.more(k())}</Show></Model>}</Show>}</For></div>;
}
export function Changes(p: { source: string; facts: DnaFacts }) {
  const all = () => draftsOf(p.source);
  const count = () => Object.values(all()).reduce((n, d) => n + countOf(d), 0);
  const [busy, setBusy] = createSignal(false);
  const [why, setWhy] = createSignal('');
  let on = true;
  onCleanup(() => (on = false));
  const kind = (name: string) => p.facts.kinds.find((k) => k.name === name);
  const means = () => Object.entries(all()).flatMap(([name, d]) => meansOf(d, kind(name)?.label ?? name, kind(name)?.count ?? 0));
  const each = (name: string) => describe((a, ask) => open(p.source, a, ask), name)?.each;
  const take = async () => {
    setBusy(true);
    setWhy('');
    setActive('');
    let bad = '';
    for (const { kind: name, tree } of treesOf(all(), (k) => [...(each(k)?.fields ?? []), ...(each(k)?.hidden ?? [])].map((f) => f.name), p.facts.kinds.map((k) => k.name))) {
      // The bar has said for whom it is, and what it means: it is not asked once more.
      bad = await change(p.source, '', 'shape', tree, true);
      if (bad) {
        // What somebody else changed meanwhile is seen now: pressed once more it is made from that.
        const d = drafts.get(p.source)?.[name];
        if (d) setDraft(p.source, name, { ...d, was: Object.fromEntries(Object.entries(d.to).map(([f, to]) => { const now = [...(each(name)?.fields ?? []), ...(each(name)?.hidden ?? [])].find((x) => x.name === f); const is = now && nowOf(now, !each(name)!.fields.some((x) => x.name === f)); return [f, is ? Object.fromEntries(Object.keys(to).map((k) => [k, is[k as keyof Aspects]])) as Aspects : d.was[f]!]; })) });
        break;
      }
      if (drafts.get(p.source)?.[name]) setDraft(p.source, name, none());
      else if (!kind(name)) for (const [k, d] of Object.entries(drafts.get(p.source) ?? {})) setDraft(p.source, k, { ...d, add: d.add.map((a) => (a.make && tree[3].some((c) => c[0] === 'LABEL' && c[1] === a.make!.trim()) ? { ...a, make: undefined, of: name } : a)) });
    }
    if (on) setBusy(false), setWhy(bad);
  };
  return (
    <Show when={count() || why()}>
      <div class="md-bar" role="region" aria-label="What is changed">
        <div><b>{count()} {count() === 1 ? 'change' : 'changes'}, for everybody here</b><small role="status">{why() || means().join('. ')}</small></div>
        <button type="button" class="dna-pill" disabled={busy()} onClick={() => { drafts.delete(p.source); setActive(''); setWhy(''); tell((x) => x + 1); }}>Throw away</button>
        <button type="button" class="dna-yes" disabled={busy() || !count()} onClick={() => void take()}>{busy() ? 'It is on its way' : 'Take them in'}</button>
      </div>
    </Show>
  );
}
export { valueOf };
