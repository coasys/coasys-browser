/**
 * What a perspective is made of, drawn for the tree `dna`. First its name, the line for the agent and the modules that are installed, each
 * with a small sign of what happens in it. An opened module is the river of its flows; a kind or a flow that is pressed is read about
 * beside it. What one can bring in is a sheet at the side. Which of them is up is a word (`aim`): back, forward and a link lead there.
 *
 *   ''   the first view      @    all together      @+   what one can bring in      @key   a module
 *   Kind, Kind>field, Kind>Flow, ~view, =word   what is read about, beside the module it is in
 */
import { createEffect, createMemo, createSignal, For, type JSX, onCleanup, onMount, Show } from 'solid-js';

import { builtInOf, type ReadModel } from './builtin-models';
import { aim, bringIn, change, deedOf, drafted, helper, line, living, mayKinds, sets, showing, toldOf } from './dna-page';
import { offered } from '../engine/can';
import { mayLook, renamePlace } from '../appearance/dressing';
import { PLACE, placeName } from '../kinds/place-name';
import { bareOf, factsOf, type KindSet, labelsOf, offerOf, whoOf, type DnaFacts, type DnaKind } from './dna-map';
import { describe, type Field, type Page, type Sentence as Said } from '../kinds/describe';
import { typeName } from './dna';
import { open, watch } from '../engine/engine';
import { iconName } from '../appearance/icon';
import { tintOf } from '../appearance/look';
import { Changes, inOrder, Models } from './models';
import { type Module, moduleOf, modulesOf, newIn, saysMore, withLife } from './modules';
import { flowWords, words } from '../kinds/names';
import { useSource } from '../engine/renderer';
import { chartOf } from '../river/boxes';
import { Boxes } from '../river/boxes-paint';
import { Likeness } from '../river/likeness';
import { River, SignOf } from '../river/paint';
import { type Dna, riverOf, signOf } from '../river/river';
import { part, textOf, type Tree } from '../engine/tree';

const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
const tint = (hue?: number): string | undefined => (hue === undefined ? undefined : tintOf(hue));
/** The same words a model card uses for what a property holds. */
const HOLD: Record<string, { name: string; icon: string }> = {
  string: { name: 'text', icon: 'text-t' }, number: { name: 'number', icon: 'hash' }, boolean: { name: 'yes or no', icon: 'check-square' }, time: { name: 'date', icon: 'calendar-blank' },
};

/** Call, a chat message and a person: the same rows as any model, and no way to change one. Closed at first. */
function BuiltIn() {
  const section = builtInOf(sets);
  return (
    <details class="dna-builtin" ref={(el: HTMLDetailsElement) => { el.open = !section.closed; }}>
      <summary>Built in</summary>
      <div class="dna-builtin-body">
        <p class="dna-quiet">They come with the browser, and this page only reads them.</p>
        <div class="md-cards"><For each={section.models}>{(m) => <ReadCard m={m} />}</For></div>
      </div>
    </details>
  );
}
function ReadCard(p: { m: ReadModel }) {
  const m = () => p.m;
  const hold = (type: string) => HOLD[type] ?? { name: typeName(type), icon: 'text-t' };
  return (
    <article class="md" data-read={m().name} aria-label={m().label}>
      <header>
        <span class="dna-glyph" data-tint={tint(m().colour)}><we-icon name={iconName(m().icon)} size="sm" /></span>
        <h3>{upper(m().label)}</h3>
      </header>
      <Show when={m().whatFor}><p class="md-for">{m().whatFor}</p></Show>
      <Show when={m().missing}><p class="dna-note">{m().missing}</p></Show>
      <ul>
        <For each={m().fields}>{(f) => (
          <li class="md-row" data-row={f.name}>
            <div class="md-line">
              <span class="md-name" title={f.whatFor || undefined}>{upper(f.label)}</span>
              <div class="md-side">
                <span class="md-more"><Show when={f.needed}><em>needed</em></Show><Show when={f.many}><em>many</em></Show></span>
                <Show when={f.type === 'ref'} fallback={<button type="button" class="md-kind" disabled><we-icon name={hold(f.type).icon} size="xs" />{hold(f.type).name}</button>}>
                  <button type="button" class="md-kind md-to" disabled><we-icon name="arrow-right" size="xs" />{f.of || 'anything'}</button>
                </Show>
              </div>
            </div>
          </li>
        )}</For>
      </ul>
      <Show when={m().flows.length}><ul class="md-flows"><For each={m().flows}>{(f) => <li><b>{upper(f.name)}</b> <small>takes a {m().label}</small><Show when={f.whatFor}> {f.whatFor}</Show></li>}</For></ul></Show>
    </article>
  );
}

/** A set of kinds one can bring in: what for, which kinds, and all of it before one takes it. */
function Offer(p: { set: KindSet; facts: DnaFacts; source: string; came: (set: KindSet) => void }) {
  const [busy, setBusy] = createSignal(false);
  const [why, setWhy] = createSignal('');
  const it = createMemo(() => offerOf(p.facts, p.set.bundle!));
  const name = (t: Tree) => textOf(t, 'LABEL') ?? textOf(t, 'NAME') ?? '';
  const kinds = () => p.set.bundle![3].filter((c) => c[0] === 'SHAPE');
  const flows = () => p.set.bundle![3].filter((c) => c[0] === 'FLOW');
  const stays = (k: Tree) => it().here.includes(k) || it().other.some((o) => o.kind === k);
  const take = async () => {
    setBusy(true);
    setWhy('');
    const no = await bringIn(p.source, p.set.key);
    setBusy(false);
    setWhy(no === 'Nothing was changed' ? '' : no);
    if (!no) p.came(p.set);
  };
  return (
    <article class="dna-offer" data-bundle={p.set.key} data-tint={tintOf(p.set.hue)}>
      <header><span class="dna-glyph"><we-icon name={iconName(p.set.icon)} size="sm" /></span><h3>{p.set.name}</h3></header>
      <p>{textOf(p.set.bundle!, 'WHAT_FOR')}</p>
      <details>
        <summary>What it brings</summary>
        <ul class="dna-chips">
          <For each={kinds()}>{(k) => <li data-tint={tint(part(k, 'COLOUR')?.[1] as number | undefined)} data-here={stays(k) ? '' : undefined} title={stays(k) ? 'Is here already' : textOf(k, 'WHAT_FOR')}><we-icon name={iconName(textOf(k, 'ICON'))} size="xs" />{name(k)}</li>}</For>
        </ul>
        <For each={kinds()}>{(k) => <p><b>{upper(name(k))}</b>: {k[3].filter((c) => c[0] === 'PROPERTY' || c[0] === 'RELATION').map(name).join(', ')}.</p>}</For>
        <For each={flows()}>{(f) => <p><b>{textOf(f, 'NAME')}</b>, how a {name(kinds().find((k) => textOf(k, 'NAME') === textOf(f, 'FOR'))!)} moves: {f[3].filter((c) => c[0] === 'STATE').map(name).join(' → ')}.</p>}</For>
      </details>
      <For each={it().other}>{(o) => <p class="dna-note">{o.why}.</p>}</For>
      <div class="dna-take">
        <button type="button" class="dna-yes" disabled={busy()} onClick={() => void take()}>{busy() ? 'It is on its way' : it().here.length || it().other.length ? 'Bring in the rest' : 'Bring it in'}</button>
        <output role="status">{why()}</output>
      </div>
    </article>
  );
}

/** A kind from a sentence. The model of the node writes a proposal, and it opens as the form for a new kind. */
function Sentence(p: { source: string }) {
  const [text, setText] = createSignal('');
  const [stop, setStop] = createSignal<AbortController>();
  const [why, setWhy] = createSignal('');
  onCleanup(() => stop()?.abort());
  const go = async (e: Event) => {
    e.preventDefault();
    if (stop() || !text().trim()) return;
    const it = new AbortController();
    setStop(it);
    setWhy('');
    const out = await helper.propose(p.source, text().trim(), it.signal).catch((x: unknown) => (x instanceof Error ? x.message : String(x)));
    setStop(undefined);
    if (it.signal.aborted) return;
    if (typeof out === 'string') setWhy(out);
    else drafted(p.source, out);
  };
  return (
    <form class="dna-sentence" onSubmit={(e) => void go(e)}>
      <label>Or say in a sentence what you need
        <textarea rows="2" name="sentence" placeholder="We need something for the roof work: material, cost, who gets it" value={text()} onInput={(e) => setText(e.currentTarget.value)} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) void go(e); }} />
      </label>
      <div class="dna-take">
        <button type="submit" class="dna-yes" disabled={Boolean(stop()) || !text().trim()}>{stop() ? 'The model is writing' : 'Propose a kind'}</button>
        <Show when={stop()}><button type="button" class="dna-pill" onClick={() => stop()?.abort()}>Stop</button></Show>
        <output role="status">{why()}</output>
      </div>
      <small>The model of your node writes a proposal. You see it as a form, change what is not right, and only then add it or not.</small>
    </form>
  );
}

/** Of which kind a thing is. */
const kindOf = (source: string, address: string): string => { const t = open(source, address); return (t && textOf(t, 'OF')) ?? ''; };
const go = (word: string): void => aim.go(word);

/** Sentences the perspective says about itself. A word in them leads on, and a deed is a button. */
function Sentences(p: { source: string; all: Said[] }) {
  return <For each={p.all}>{(s) => (
    <p class={s.style === 'note' ? 'dna-note' : s.style === 'big' ? 'dna-purpose' : s.pieces[0]?.to?.startsWith('!') ? 'dna-deeds' : ''}>
      <For each={s.pieces}>{(bit) => bit.to !== undefined
        ? <button type="button" class="dna-word" data-word={bit.to} onClick={() => (bit.to!.startsWith('!') ? deedOf(p.source, bit.to!.slice(1)) : aim.go(bit.to!, aim.now.of))}>{bit.text}</button>
        : <>{bit.text}</>}</For>
    </p>
  )}</For>;
}

/** A module on the first view. */
function Card(p: { module: Module }) {
  return (
    <button type="button" class="dna-module" data-kinds={p.module.kinds.map((k) => k.name).join(' ')} data-word={`@${p.module.key}`} onClick={() => go(`@${p.module.key}`)}>
      <SignOf sign={signOf(p.module.dna)} />
      <span><b>{p.module.name}</b><small>{p.module.says}</small></span>
    </button>
  );
}

/** What one may do with a model beside its properties: what the perspective says, without a field, which is written in the card. */
function Deeds(p: { source: string; page?: Page }) {
  const all = () => (p.page?.sentences ?? []).filter((s) => s.pieces[0]?.to?.startsWith('!')).map((s) => ({ ...s, pieces: s.pieces.filter((x) => !x.to?.startsWith('!field')).map((x) => (x.to?.startsWith('!edit') ? { ...x, text: 'Name, sign and colour' } : x)) }));
  return <Sentences source={p.source} all={all()} />;
}
/** The boxes of the diagram: a few properties of each, the relations as lines. */
function chartFor(source: string, kinds: DnaKind[], hues: Map<string, number>) {
  const fields = (k: string) => inOrder(describe((a, ask) => open(source, a, ask), k)?.each, kinds.find((x) => x.name === k)?.cls ?? '');
  const theirs = labelsOf(sets);
  const label = (k: DnaKind, f: Field) => (f.named ? f.label : theirs.get(k.cls)?.[f.name] ?? f.label);
  const here = new Set(kinds.map((k) => k.name));
  const entities = kinds.map((k) => { const all = fields(k.name).map((f) => ({ name: f.name, label: upper(label(k, f)), holds: f.type === 'ref' || f.of ? (f.of && here.has(f.of) ? '' : f.of ? words(f.of).toLowerCase() : 'anything') : f.options.length ? 'choice' : f.is || (whoOf(sets).get(k.cls) === f.name ? 'person' : f.type === 'time' ? 'date' : typeName(f.type)) })); return { name: k.name, label: upper(k.label), hue: hues.get(k.name) ?? 277, rows: all.slice(0, FOLD), more: Math.max(0, all.length - FOLD) }; });
  return chartOf(entities, kinds.flatMap((k) => fields(k.name).filter((f) => f.of && here.has(f.of)).map((f) => ({ from: k.name, name: f.name, label: label(k, f), to: f.of, many: f.many }))));
}
/** So many properties a box shows. */
const FOLD = 8;

/** One flow: its states, and the steps between them. */
function FlowRead(p: { source: string; kind: DnaKind; flow: string; may: boolean; called: (kind: string) => string }) {
  const f = () => p.kind.flows.find((x) => x.name === p.flow)?.whole;
  return (
    <Show when={f()}>{(it) => <>
      <h2>{upper(flowWords(it().name))}</h2>
      <Show when={it().says || it().whatFor}><p class="dna-purpose">{(it().says ?? it().whatFor).replace(/([^.!?…])$/, '$1.')}</p></Show>
      <ol class="dna-states"><For each={it().states}>{(s) => <li><b>{s.name}</b><Show when={s.whatFor}><small>{s.whatFor}</small></Show><For each={it().steps.filter((x) => x.from === s.name || (x.from === '*' && x.to !== s.name))}>{(x) => <span title={x.whatFor}>{x.name} → {x.to}{x.needs > 1 ? `: ${x.needs} people have to say so` : ''}</span>}</For></li>}</For></ol>
      <Show when={it().gives?.length || it().many}><p class="dna-facts"><Show when={it().many}><span>{{ in: 'Many become one', out: 'One becomes many', both: 'Many go in, many come out' }[it().many!]}</span></Show><Show when={it().gives?.length}><span>What comes out: <For each={it().gives}>{(g, i) => <>{i() ? ', ' : ''}<button type="button" class="dna-word" data-word={g} onClick={() => go(g)}>{p.called(g)}</button></>}</For></span></Show></p></Show>
      <button type="button" class="dna-row1" data-word={p.kind.name} onClick={() => go(p.kind.name)}><b>{upper(p.kind.label)}</b><small>moves this way</small></button>
      <Show when={p.may}><p class="dna-deeds"><button type="button" class="dna-word" data-word={`!flow ${p.kind.name}`} onClick={() => deedOf(p.source, `flow ${p.kind.name}`)}>Add a state or a step</button></p></Show>
    </>}</Show>
  );
}

/** Whether the models stand as a diagram: kept on this device. */
const CHART = 'dna-chart';

/** One field. Enter saves, Esc puts the name back. The words are text, never HTML. */
function Rename(p: { source: string; title: string }) {
  let input: HTMLInputElement | undefined;
  const [busy, setBusy] = createSignal(false);
  const [why, setWhy] = createSignal('');
  createEffect(() => {
    const title = p.title;
    if (input && document.activeElement !== input) input.value = title;
  });
  const go = async (e: Event): Promise<void> => {
    e.preventDefault();
    if (busy()) return;
    const said = placeName(input?.value ?? '');
    if (!said.ok) { setWhy(said.why); return; }
    if (input) input.value = said.name;
    if (said.name === p.title) { setWhy(''); return; }
    setBusy(true);
    setWhy('');
    const err = await renamePlace(p.source, said.name);
    setBusy(false);
    setWhy(err);
  };
  return (
    <form class="dna-rename" onSubmit={(e) => void go(e)}>
      <label>
        {PLACE.label}
        <input ref={input} name="name" type="text" autocomplete="off" disabled={busy()} onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key !== 'Escape') return;
          e.preventDefault();
          if (input) input.value = p.title;
          setWhy('');
          input?.blur();
        }} />
      </label>
      <button type="submit" class="dna-yes" disabled={busy()}>{busy() ? PLACE.saving : PLACE.save}</button>
      <output role="status">{why()}</output>
    </form>
  );
}

export function DnaMap() {
  const source = useSource();
  let had: DnaFacts | undefined;
  const [tick, setTick] = createSignal(0);
  const facts = (): DnaFacts | undefined => (tick(), had);
  const [where, setWhere] = createSignal(aim.now);
  const heard = (): void => void setWhere(aim.now);
  aim.heard.add(heard);
  onCleanup(() => aim.heard.delete(heard));
  const [room, setRoom] = createSignal({ all: 0, river: 0 });
  const compact = () => room().all > 0 && room().all < 760;
  let root: HTMLDivElement | undefined;
  const load = (): void => { had = factsOf((a, ask) => open(source, a, ask)); setTick((n) => n + 1); };
  const [box, setBox] = createSignal<HTMLElement>();
  onMount(() => {
    load();
    const size = new ResizeObserver(() => setRoom({ all: root?.clientWidth ?? 0, river: box()?.clientWidth ?? 0 }));
    size.observe(root!);
    createEffect(() => { const b = box(); if (b) size.observe(b), onCleanup(() => size.unobserve(b)); });
    onCleanup(() => size.disconnect());
  });
  onCleanup(watch(source, load));

  const all = createMemo(() => { const f = facts(); return f ? modulesOf(f, sets) : { modules: [], hues: new Map<string, number>() }; });
  const own = () => all().modules.filter((m) => !m.builtIn);
  const below = () => all().modules.find((m) => m.builtIn);
  const word = () => where().word;
  /** What is read about: a word that is no page of its own. Come from a thing, it is the kind of that. */
  const read = (): string => (word().startsWith('@') ? '' : word() || (where().of ? kindOf(source, where().of!) : ''));
  let last = '';
  /** The module that is open: the one named, or the one of what is read about. A word of none stays beside the last. */
  const module = createMemo((): Module | undefined => {
    const w = word();
    if (/^@.+/.test(w)) return (last = '', all().modules.find((m) => m.key === w.slice(1)));
    if (!read()) return (last = '', undefined);
    const it = moduleOf(all().modules, read().split('>')[0]!) ?? all().modules.find((m) => m.key === last);
    last = it?.key ?? last;
    return it;
  });
  const first = (): boolean => !read() && (word() === '' || word() === '@+' || (word() !== '@' && !module()));
  const page = createMemo(() => (tick(), read() || first() ? toldOf(source, word().startsWith('@') ? '' : word(), where().of) : undefined), undefined, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const kind = () => facts()?.kinds.find((k) => k.name === read().split('>')[0]);
  const flow = () => kind()?.flows.find((f) => f.name === read().split('>')[1])?.name;

  const may = () => (tick(), mayKinds(source));
  const looks = () => (tick(), mayLook(source));
  const place = () => (tick(), open(source, ''));
  const ready = () => { const t = place(); return Boolean(t && (t[0] === 'PERSPECTIVE' || t[0] === 'NEIGHBOURHOOD') && !part(t, 'PENDING')); };
  const mayRename = () => ready() && offered(place()!).some((a) => a.name === 'rename');
  const theirs = () => ready() && Boolean(part(place()!, 'THEIRS'));
  // A looker has nothing to send. A place that can still be written another way is not told it can not be renamed.
  const looker = () => ready() && !theirs() && !mayRename() && offered(place()!).every((a) => a.kind === 'copy');
  /** The set that was just brought in: what one can do with it stands above the rest. */
  const [came, setCame] = createSignal<KindSet>();
  const [writes, setWrites] = createSignal(false);
  // One that was off, or is set up meanwhile, is found while the page stays open. While somebody writes a sentence nothing of it goes away.
  const asks = () => void helper.ready(source).then((on) => (on || !root?.querySelector<HTMLTextAreaElement>('.dna-sentence textarea')?.value) && setWrites(on), () => {});
  onMount(() => { asks(); const again = setInterval(asks, 10_000); onCleanup(() => clearInterval(again)); });
  const bare = () => { const f = facts(); return Boolean(f && !f.guessed && bareOf(f)); };
  const offers = createMemo(() => { const f = facts(); return f && may() ? sets.filter((s) => s.bundle && offerOf(f, s.bundle).tree) : []; });
  const more = () => may() && (offers().length > 0 || writes());
  const firsts = () => came()?.bundle?.[3].filter((c) => c[0] === 'SHAPE').filter((k) => facts()?.kinds.some((x) => x.name === textOf(k, 'NAME') && x.count !== undefined)) ?? [];

  // The line at the bottom of the window stands in the page while the first view is up, and goes back when it is not.
  const [seat, setSeat] = createSignal<HTMLElement>();
  createEffect(() => { line.sit(first() && !bare() ? seat() : undefined); });
  onCleanup(() => line.sit(undefined));
  // Below the river, where there is no room beside it, one is led to what was asked for.
  createEffect(() => { if (read()) requestAnimationFrame(() => root?.querySelector('.dna-side')?.scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })); });

  const drawn = createMemo(() => {
    const m = module();
    const bare: Dna | undefined = m ? m.dna : word() === '@' ? { kinds: own().flatMap((x) => x.dna.kinds), flows: own().flatMap((x) => x.dna.flows) } : undefined;
    const w = room().river;
    const life = (tick(), living.of(source));
    const dna = bare && withLife(bare, life, m ? 3 : 2);
    const lives = Boolean(dna?.flows.some((f) => f.here));
    // Where nothing moves the models below say all of it: discs alone would say it twice.
    if (!dna || w < 50 || (m && !dna.flows.length)) return undefined;
    // What is little is drawn larger, as far as it has room.
    if (compact()) return riverOf(dna, w, true);
    const big = !m ? 1 : Math.min(lives ? 1.2 : 1.5, Math.max(1, w / 900));
    return riverOf(dna, Math.max(600, w / big));
  });
  const flowOf = (name: string): string => facts()?.kinds.find((k) => k.flows.some((f) => f.name === name))?.name ?? '';
  /** The models that are up: those of the module, or of all of them. */
  const models = (): DnaKind[] => module()?.kinds ?? (word() === '@' ? own().flatMap((m) => m.kinds) : []);
  const called = (k: string): string => facts()?.kinds.find((x) => x.name === k)?.label ?? words(k).toLowerCase();
  const shows = createMemo(() => (tick(), models().length ? showing.of(source).filter((v) => !v.fits.length || v.fits.some((k) => models().some((x) => x.name === k))) : []));
  const [chart, setChart] = createSignal(localStorage.getItem(CHART) === 'yes');
  const turn = (on: boolean) => { localStorage.setItem(CHART, on ? 'yes' : 'no'); setChart(on); };
  const diagram = createMemo(() => (chart() && models().length ? (tick(), chartFor(source, models(), all().hues)) : undefined));
  /** Read about in words of its own, and not in the card of a model: a flow, a property, a view, a word every place uses. */
  const inWords = () => (read() && (!kind() || read().includes('>') || where().of) ? page() : undefined);
  const [updating, setUpdating] = createSignal(false);
  /** What the set of the open module has by now that is not here: all of it comes with one press. */
  const fresh = createMemo(() => { const [m, f] = [module(), facts()]; const b = m?.set?.bundle && f && may() ? offerOf(f, m.set.bundle) : undefined; return m && b?.tree ? newIn(m, b) : ''; });
  const [noted, setNoted] = createSignal('');
  const refresh = async () => { setUpdating(true); setNoted(await bringIn(source, module()!.key)); setUpdating(false); };
  const update = async (more: Tree[]) => { setUpdating(true); for (const t of more) { const no = await change(source, '', 'flow', t); if (no) break; } setUpdating(false); };
  /** A press on a model leads to its card, also from the diagram. */
  const press = (w: string): void => go(w || (module() ? `@${module()!.key}` : '@'));
  const Offers = () => <><div class="dna-offers"><For each={offers()}>{(set) => <Offer set={set} facts={facts()!} source={source} came={(x) => { setCame(x); go(''); }} />}</For></div><Show when={may() && writes()}><Sentence source={source} /></Show></>;
  const Back = (q: { to: string; children: JSX.Element }) => <button type="button" class="dna-back" data-word={q.to} title="Back to all modules" aria-label="Back to all modules" onClick={() => go(q.to)}><we-icon name="arrow-left" size="sm" />{q.children}</button>;

  return (
    <div class="dna" classList={{ compact: compact() }} data-dna="" data-at={first() ? 'first' : 'module'} ref={root}>
      <Show when={facts()} fallback={<p class="dna-quiet">It is on its way.</p>}>{(f) => <>
        <Show when={first()} fallback={
          <>
            <header class="dna-head">
              <Back to="">{''}</Back>
              <div><h1>{module()?.name ?? (word() === '@' ? 'All together' : page()?.title ?? f().title)}</h1><Show when={module()?.builtIn ? 'They come with the browser, and carry the rest.' : module()?.whole}>{(t) => <p class="dna-quiet">{t()}</p>}</Show></div>
              <Show when={fresh()}>{(w) => <button type="button" class="dna-pill dna-fresh" disabled={updating()} title="The set has it by now, and this place does not. No thing that is here changes" onClick={() => void refresh()}>{updating() ? 'It is on its way' : `Add ${w()}`}</button>}</Show>
              <Show when={noted()}><output role="status" class="dna-quiet">{noted()}</output></Show>
              <Show when={!fresh() && module() && may() ? saysMore(module()!) : []}>{(more) => <Show when={more().length}><button type="button" class="dna-pill dna-update" disabled={updating()} title="It was taken before this was written down. Only words about its flows are added: nothing that is made changes" onClick={() => void update(more())}>{updating() ? 'It is on its way' : 'This module can say more: update'}</button></Show>}</Show>
              <Show when={module()?.key === 'own' && may()}><button type="button" class="dna-pill" data-word="!kind" onClick={() => deedOf(source, 'kind')}>New model</button></Show>
            </header>
            <Show when={module() || word() === '@'}>
              <div class="dna-water" classList={{ none: !drawn() }} ref={setBox}>
                <Show when={drawn()}>{(d) => <River d={d()} label={module()?.name ?? 'All together'} flowOf={flowOf} lit={flow() ? `${kind()!.name}>${flow()}` : kind()?.name} press={go} lead={(id) => living.lead(source, id)} />}</Show>
              </div>
            </Show>
            <Show when={inWords()}>{(p) => (
              <aside class="dna-side dna-words">
                <Show when={module()}><button type="button" class="dna-x" data-word={`@${module()!.key}`} title="Close" aria-label="Close" onClick={() => go(`@${module()!.key}`)}><we-icon name="x" size="sm" /></button></Show>
                <div class="dna-said">
                  <Show when={flow()} fallback={<><p class="dna-kind">{p().kind}</p><h2>{p().title}</h2><Sentences source={source} all={p().sentences} /></>}><FlowRead source={source} kind={kind()!} flow={flow()!} may={may()} called={called} /></Show>
                </div>
              </aside>
            )}</Show>
            <Show when={models().length}>
              <section class="dna-part dna-models">
                <header><h2>Models</h2>
                  <Show when={models().length > 1 || diagram()?.lines.length || chart()}><div class="dna-switch" role="group" aria-label="How the models are shown"><button type="button" aria-pressed={!chart()} onClick={() => turn(false)}>Cards</button><button type="button" aria-pressed={chart()} onClick={() => turn(true)}>Diagram</button></div></Show>
                </header>
                <Show when={diagram()} fallback={<Models source={source} kinds={models()} facts={f()} may={may()} lit={inWords() ? undefined : kind()?.name} press={press} more={() => <Deeds source={source} page={page()} />} />}>{(d) => <>
                  <Boxes chart={d()} label={module()?.name ?? 'All together'} lit={kind()?.name} press={go} />
                  <Show when={!inWords() && kind()}>{(k) => <Models source={source} kinds={[k()]} facts={f()} may={may()} lit={k().name} press={press} more={() => <Deeds source={source} page={page()} />} />}</Show>
                </>}</Show>
              </section>
              <Changes source={source} facts={f()} />
              <section class="dna-part">
                <header><h2>Views</h2></header>
                <div class="vw">
                  <For each={shows()}>{(v) => <div class="vw-one">
                    <button type="button" class="vw-open" title={v.bad ? `It does not work: ${v.bad}` : 'Open it'} aria-label={`Open ${v.name}`} disabled={Boolean(v.bad)} onClick={() => v.open()}><Likeness how={v.how} tree={v.tree} /></button>
                    <Show when={v.key} fallback={<span class="vw-name">{v.name}</span>}><button type="button" class="vw-name" data-word={`~${v.key}`} onClick={() => go(`~${v.key}`)}>{v.name}</button></Show>
                    <small>{v.fits.length ? v.fits.map(called).join(', ') : 'everything'}{v.from === 'mine' ? ', only for you' : v.from === 'space' ? ', made here' : ''}</small>
                  </div>}</For>
                  <div class="vw-later"><button type="button" class="dna-word" onClick={() => line.ask(`A view for ${called(models()[0]!.name)}: `)}>Ask the agent for a view</button><p>An editor for views comes later.</p></div>
                </div>
              </section>
            </Show>
          </>
        }>
          <header class="dna-lead">
            <h1><Show when={looks()} fallback={f().title}><button type="button" class="dna-name" title="Change how it looks" onClick={() => deedOf(source, 'look')}>{f().title}</button></Show></h1>
            <Show when={mayRename()}><Rename source={source} title={f().title} /></Show>
            <Show when={theirs()}><p class="dna-quiet">{PLACE.theirs}</p></Show>
            <Show when={looker()}><p class="dna-quiet">{PLACE.looker}</p></Show>
            <div class="dna-ask" ref={setSeat} />
          </header>
          <Show when={firsts().length}>
            <p class="dna-came" role="status" data-tint={tintOf(came()!.hue)}><b>{came()!.name}: here now, for everybody in this perspective.</b>
              <For each={firsts()}>{(k) => <button type="button" class="dna-pill" data-word={`!make ${textOf(k, 'NAME')}`} onClick={() => deedOf(source, `make ${textOf(k, 'NAME')}`)}>Make the first {textOf(k, 'LABEL')}</button>}</For></p>
          </Show>
          <Show when={bare()} fallback={
            <>
              <div class="dna-modules"><For each={own()}>{(m) => <Card module={m} />}</For></div>
              <p class="dna-next">
                <Show when={more()}><button type="button" class="dna-pill dna-add" data-word="@+" aria-expanded={word() === '@+'} onClick={() => go('@+')}><we-icon name="plus" size="xs" /> Add</button></Show>
                <Show when={own().length > 1}><button type="button" class="dna-word" data-word="@" onClick={() => go('@')}>All together</button></Show>
                <Show when={below()}><button type="button" class="dna-word dna-quiet" data-word="@built-in" onClick={() => go('@built-in')}>Built in: {below()!.kinds.length}</button></Show>
              </p>
            </>
          }>
            <section class="dna-begin">
              <h2>{may() ? 'Nothing here yet. What do you want to work with?' : 'Nothing here yet.'}</h2>
              <Show when={may()} fallback={<p class="dna-quiet">Somebody who may change what can be here has to begin.</p>}>
                <p class="dna-quiet">Take a set and begin at once. You can take more later, and change what is in them. <button type="button" class="dna-word" data-word="!kind" onClick={() => deedOf(source, 'kind')}>Or make a kind of your own</button></p>
              </Show>
              <Show when={f().waits}><p class="dna-note">{f().waits}{may() ? ' You can begin all the same: what comes later stands beside it.' : ''}</p></Show>
              <Show when={may()}><Offers /></Show>
              <Show when={below()}><button type="button" class="dna-word dna-quiet" data-word="@built-in" onClick={() => go('@built-in')}>Built in: {below()!.kinds.length}</button></Show>
            </section>
          </Show>
          <Show when={!may() && f().shut}><p class="dna-shut dna-quiet" role="note"><we-icon name="lock-simple" size="xs" /> You can not change what can be here. {f().shut!.replace(/[.]?$/, '.')}</p></Show>
          <BuiltIn />
          <details class="dna-about">
            <summary>About this perspective</summary>
            <Show when={f().whatFor}><p class="dna-purpose">{f().whatFor}</p></Show>
            <Show when={f().over}><p class="dna-over">{f().over}</p></Show>
            <Sentences source={source} all={(page()?.sentences ?? []).filter((s) => s.style !== 'big')} />
            <Show when={looks()}><p class="dna-deeds"><button type="button" class="dna-word dna-look" data-word="!look" onClick={() => deedOf(source, 'look')}>Change how it looks</button></p></Show>
          </details>
          <Show when={word() === '@+' && !bare() && more()}>
            <aside class="dna-more" aria-label="What one can bring in">
              <header><h2>Add</h2><button type="button" class="dna-x" data-word="" title="Close" aria-label="Close" onClick={() => go('')}><we-icon name="x" size="sm" /></button></header>
              <Offers />
              <button type="button" class="dna-word" data-word="!kind" onClick={() => deedOf(source, 'kind')}>Or make a kind of your own</button>
            </aside>
          </Show>
        </Show>
      </>}</Show>
    </div>
  );
}
