/**
 * The social DNA map, drawn for the tree `dna`. The lines are measured here: the engine has no part
 * that joins three columns. The words in the pane are the sentences the place already says.
 *
 * Beside the map stands what is installed, by what brought it, until somebody presses a card. Under it, and in place of it where nothing
 * is here yet, are the sets of kinds one can bring in. A press is asked about, and it is said what comes, before anything is sent.
 */
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';

import { aim, bringIn, deedOf, drafted, helper, mayKinds, sets, toldOf } from './dna-page';
import { offered } from './can';
import { mayLook, renamePlace } from './dressing';
import { PLACE, placeName } from './place-name';
import { bareOf, boardOf, factsOf, groupsOf, type KindSet, offerOf, type DnaCard, type DnaFacts, type DnaGroup, type DnaHow, type DnaKind } from './dna-map';
import { open, watch } from './engine';
import { iconName } from './icon';
import { tintOf } from './look';
import { useSource } from './renderer';
import { part, textOf, type Tree } from './tree';

const upper = (s: string): string => s.replace(/^./, (c) => c.toUpperCase());
const tint = (hue?: number): string | undefined => (hue === undefined ? undefined : tintOf(hue));

/** One kind that is installed: how it looks, what it has, how it moves, and how many there are. */
function Installed(p: { kind: DnaKind; press: () => void }) {
  const way = () => p.kind.flows[0]?.states ?? [];
  return (
    <button type="button" class="dna-kindrow" data-kind={p.kind.name} data-tint={tint(p.kind.colour)} onClick={() => p.press()}>
      <span class="dna-glyph"><we-icon name={iconName(p.kind.icon)} size="sm" /></span>
      <span class="dna-of">
        <b>{upper(p.kind.label)}</b>
        <Show when={p.kind.has?.length}><small>{p.kind.has!.slice(0, 7).join(', ')}{p.kind.has!.length > 7 ? ` and ${p.kind.has!.length - 7} more` : ''}</small></Show>
        <Show when={way().length}><small class="dna-way">{way().join(' → ')}</small></Show>
      </span>
      <Show when={p.kind.count !== undefined}><span class="dna-count" title={`${p.kind.count} here`}>{p.kind.count}</span></Show>
    </button>
  );
}
function Group(p: { group: DnaGroup; press: (kind: string) => void }) {
  const rows = () => <For each={p.group.kinds}>{(k) => <Installed kind={k} press={() => p.press(k.name)} />}</For>;
  const head = () => <><span class="dna-glyph" data-tint={tint(p.group.hue)}><we-icon name={iconName(p.group.icon)} size="sm" /></span>{p.group.name}<i>{p.group.kinds.length}</i></>;
  return (
    <Show when={p.group.builtIn} fallback={<section class="dna-group" data-group={p.group.key}><h4>{head()}</h4>{rows()}</section>}>
      <details class="dna-group" data-group={p.group.key}><summary>{head()}</summary><p class="dna-quiet">They come with WE and the browser, and carry the rest.</p>{rows()}</details>
    </Show>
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
      <ul class="dna-chips">
        <For each={kinds()}>{(k) => <li data-tint={tint(part(k, 'COLOUR')?.[1] as number | undefined)} data-here={stays(k) ? '' : undefined} title={stays(k) ? 'Is here already' : textOf(k, 'WHAT_FOR')}><we-icon name={iconName(textOf(k, 'ICON'))} size="xs" />{name(k)}</li>}</For>
      </ul>
      <details>
        <summary>What it brings</summary>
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

/** Where a card stands on the board, as it is laid out: the page may be on its way round, and on the screen it is slanted then. */
interface At { left: number; right: number; top: number; height: number }
const placeIn = (e: HTMLElement, board: HTMLElement): At => {
  let [left, top] = [0, 0];
  for (let n: Element | null = e; n instanceof HTMLElement && n !== board; n = n.offsetParent) (left += n.offsetLeft), (top += n.offsetTop);
  return { left, right: left + e.offsetWidth, top, height: e.offsetHeight };
};
const curve = (a: At, b: At): string => {
  const x1 = a.right;
  const y1 = a.top + a.height / 2;
  const y2 = b.top + b.height / 2;
  if (b.left > a.right + 8) {
    const x2 = b.left;
    const c = Math.max(24, (x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`;
  }
  const x = Math.max(a.right, b.right) + 28;
  const x2 = b.right;
  return `M ${x1} ${y1} C ${x} ${y1}, ${x} ${y2}, ${x2} ${y2}`;
};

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

/** One column of the map, and the closed pile of kinds that come with the browser. */
export function DnaMap() {
  const source = useSource();
  const read = (): DnaFacts | undefined => factsOf((a, ask) => open(source, a, ask));
  let had: DnaFacts | undefined;
  const [tick, setTick] = createSignal(0);
  const facts = (): DnaFacts | undefined => (tick(), had);
  const [opened, setOpened] = createSignal(false);
  // Which word is shown is kept outside: back and forward lead through them, and a link to one of them.
  const [where, setWhere] = createSignal(aim.now);
  const heard = (): void => void setWhere(aim.now);
  aim.heard.add(heard);
  onCleanup(() => aim.heard.delete(heard));
  const word = (): string => where().word;
  const whole = (): boolean => !word() && !where().of;
  const setWord = (to: string): void => aim.go(to);
  /** The kind that is lit on the map: the one that is read about, also of the thing one came from. */
  const lit = (): string => word() || (where().of && page() ? kindOf(source, where().of!) : '');
  const [compact, setCompact] = createSignal(false);
  const [ink, setInk] = createSignal<{ d: string; how: DnaHow }[]>([]);
  let root: HTMLDivElement | undefined;
  let boardEl: HTMLDivElement | undefined;
  const load = (): void => { had = read(); setTick((n) => n + 1); };
  const board = () => { const f = facts(); return f && boardOf(f, opened()); };
  const measure = (): void => {
    const el = boardEl;
    const now = board();
    if (!el || !now) return;
    const at = (id: string): At | undefined => { const card = el.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"]`); return card ? placeIn(card, el) : undefined; };
    setInk(now.joins.flatMap((j) => {
      const [a, b] = [at(j.from), at(j.to)];
      return a && b ? [{ d: curve(a, b), how: j.how }] : [];
    }));
  };
  let watchSize: ResizeObserver | undefined;
  onMount(() => {
    load();
    watchSize = new ResizeObserver(() => {
      if (root) setCompact(root.clientWidth < 760);
      measure();
    });
    if (root) watchSize.observe(root);
    if (boardEl) watchSize.observe(boardEl);
    onCleanup(() => watchSize?.disconnect());
    requestAnimationFrame(measure);
  });
  onCleanup(watch(source, load));
  createEffect(() => { board(); compact(); requestAnimationFrame(measure); });
  /** The set that was just brought in: what one can do with it stands above the rest. */
  const [came, setCame] = createSignal<KindSet>();
  const may = () => (tick(), mayKinds(source));
  const looks = () => (tick(), mayLook(source));
  const place = () => (tick(), open(source, ''));
  const ready = () => { const t = place(); return Boolean(t && (t[0] === 'PERSPECTIVE' || t[0] === 'NEIGHBOURHOOD') && !part(t, 'PENDING')); };
  const mayRename = () => ready() && offered(place()!).some((a) => a.name === 'rename');
  // A looker has nothing to send. A place that can still be written another way is not told it can not be renamed.
  const looker = () => ready() && !mayRename() && offered(place()!).every((a) => a.kind === 'copy');
  const [writes, setWrites] = createSignal(false);
  // One that was off, or is set up meanwhile, is found while the page stays open. While somebody writes a sentence nothing of it goes away.
  const asks = () => void helper.ready(source).then((on) => (on || !root?.querySelector<HTMLTextAreaElement>('.dna-sentence textarea')?.value) && setWrites(on), () => {});
  onMount(() => { asks(); const again = setInterval(asks, 10_000); onCleanup(() => clearInterval(again)); });
  const bare = () => { const f = facts(); return Boolean(f && !f.guessed && bareOf(f)); };
  const offers = createMemo(() => { const f = facts(); return f && may() ? sets.filter((s) => s.bundle && offerOf(f, s.bundle).tree) : []; });
  const groups = () => { const f = facts(); return f ? groupsOf(f, sets) : []; };
  const first = () => came()?.bundle?.[3].filter((c) => c[0] === 'SHAPE').filter((k) => facts()?.kinds.some((x) => x.name === textOf(k, 'NAME') && x.count !== undefined)) ?? [];
  const sentences = () => (bare() && whole() ? [] : (page()?.sentences ?? []));
  // Below the map, where there is no room beside it, one is led to what was asked for.
  createEffect(() => { if (where() && !whole()) requestAnimationFrame(() => compact() && root?.querySelector('.dna-side')?.scrollIntoView({ block: 'start' })); });
  const press = (card: DnaCard): void => {
    if (card.pile) { setOpened((on) => !on); return; }
    setWord(card.word);
  };
  // As new as the map beside it. Written again only when it says something else: a button there may have the keys.
  const page = createMemo(() => (tick(), toldOf(source, word(), where().of)), undefined, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const columns = () => {
    const b = board();
    return b ? [{ name: 'Flows', cards: b.flows, add: false }, { name: 'Kinds', cards: b.kinds, add: b.addKind }, { name: 'Views', cards: b.views, add: false }] : [];
  };
  return (
    <div class="dna" classList={{ compact: compact() }} data-dna="" ref={root}>
      <header class="dna-lead">
        <p class="dna-kicker">What this space is about</p>
        <h1><Show when={looks()} fallback={facts()?.title ?? ''}><button type="button" class="dna-name" title="Change how it looks" onClick={() => deedOf(source, 'look')}>{facts()?.title ?? ''}</button></Show></h1>
        <Show when={facts()?.whatFor}><p class="dna-purpose">{facts()!.whatFor}</p></Show>
        <Show when={facts()?.over}><p class="dna-quiet dna-over">{facts()!.over}</p></Show>
        <Show when={looks()}><button type="button" class="dna-pill dna-look" onClick={() => deedOf(source, 'look')}>Change how it looks</button></Show>
        <Show when={mayRename()}><Rename source={source} title={facts()?.title ?? ''} /></Show>
        <Show when={looker()}><p class="dna-quiet">{PLACE.looker}</p></Show>
        <Show when={facts()?.guessed}><p class="dna-quiet">This place says nothing about itself. What stands here was read from what is in it.</p></Show>
      </header>
      <Show when={facts() && !may() && facts()!.shut}><p class="dna-shut" role="note"><we-icon name="lock-simple" size="xs" /> You can not change what can be here. {facts()!.shut!.replace(/[.]?$/, '.')}</p></Show>
      <Show when={first().length}>
        <p class="dna-came" role="status" data-tint={tintOf(came()!.hue)}><b>{came()!.name}: here now, for everybody in this place.</b>
          <For each={first()}>{(k) => <button type="button" class="dna-pill" data-word={`!make ${textOf(k, 'NAME')}`} onClick={() => deedOf(source, `make ${textOf(k, 'NAME')}`)}>Make the first {textOf(k, 'LABEL')}</button>}</For></p>
      </Show>
      <Show when={board()} fallback={<p class="dna-quiet">It is on its way.</p>}>
        <Show when={bare()}>
          <section class="dna-begin">
            <h2>{may() ? 'Nothing here yet. What do you want to work with?' : 'Nothing here yet.'}</h2>
            <Show when={may()} fallback={<p class="dna-quiet">Somebody who may change what can be here has to begin.</p>}>
              <p class="dna-quiet">Take a set and begin at once. You can take more later, and change what is in them. <button type="button" class="dna-word" data-word="!kind" onClick={() => deedOf(source, 'kind')}>Or make a kind of your own</button></p>
            </Show>
            <Show when={facts()?.waits}><p class="dna-note">{facts()!.waits}{may() ? ' You can begin all the same: what comes later stands beside it.' : ''}</p></Show>
          </section>
        </Show>
        <div class="dna-row" hidden={bare() && !groups().length}>
          <Show when={!bare()}>
          <div class="dna-board" ref={(el) => { boardEl = el; watchSize?.observe(el); requestAnimationFrame(measure); }}>
            <svg class="dna-ink" aria-hidden="true">
              <For each={ink()}>{(line) => <path class={line.how} d={line.d} />}</For>
            </svg>
            <div class="dna-cols">
              <For each={columns()}>{(col) => (
                <section class="dna-col">
                  <h2>{col.name}</h2>
                  <Show when={col.add}><button type="button" class="dna-pill" data-word="!kind" onClick={() => deedOf(source, 'kind')}>New kind</button></Show>
                  <For each={col.cards}>{(card) => (
                    <button type="button" class="dna-card" data-card={card.id} data-faint={card.faint ? '' : undefined} data-builtin={card.pile ? (opened() ? 'open' : 'closed') : undefined} aria-pressed={!card.pile && lit() === card.word} aria-expanded={card.pile ? opened() : undefined} onClick={() => press(card)}>
                      <span class="dna-glyph"><we-icon name={card.icon || 'cube'} size="sm" /></span>
                      <b>{card.label}</b>
                    </button>
                  )}</For>
                </section>
              )}</For>
            </div>
            <div class="dna-legend">
              <span class="moves"><i />moves it</span>
              <span class="links"><i />links to</span>
              <span class="draws"><i />draws it</span>
            </div>
          </div>
          </Show>
          <aside class="dna-side">
            <Show when={!whole()}><button type="button" class="dna-back" onClick={() => setWord('')}><we-icon name="arrow-left" size="xs" /> All that is installed</button></Show>
            <Show when={whole() && groups().length}>
              <div class="dna-list">
                <h3>What is installed</h3>
                <For each={groups()}>{(g) => <Group group={g} press={(kind) => setWord(kind)} />}</For>
              </div>
            </Show>
            <Show when={page()} fallback={<p class="dna-quiet">Nothing is said here yet.</p>}>
              {(p) => (
                <Show when={sentences().length}>
                  <div class="dna-said">
                    <p class="dna-kind">{p().kind}</p>
                    <h3>{p().title}</h3>
                    <For each={sentences()}>{(s) => (
                      <p class={s.style === 'note' ? 'dna-note' : s.style === 'big' ? 'dna-purpose' : s.pieces[0]?.to?.startsWith('!') ? 'dna-deeds' : ''}>
                        <For each={s.pieces}>{(bit) => bit.to !== undefined
                          ? <button type="button" class="dna-word" data-word={bit.to} onClick={() => (bit.to!.startsWith('!') ? deedOf(source, bit.to!.slice(1)) : aim.go(bit.to!, where().of))}>{bit.text}</button>
                          : <>{bit.text}</>}</For>
                      </p>
                    )}</For>
                  </div>
                </Show>
              )}
            </Show>
          </aside>
        </div>
        <Show when={offers().length || (may() && writes())}>
          <section class="dna-more">
            <Show when={!bare()}><h2>What else do you want to work with?</h2></Show>
            <div class="dna-offers"><For each={offers()}>{(set) => <Offer set={set} facts={facts()!} source={source} came={(x) => { setCame(x); setWord(''); root?.scrollIntoView({ block: 'start' }); }} />}</For></div>
            <Show when={may() && writes()}><Sentence source={source} /></Show>
          </section>
        </Show>
      </Show>
    </div>
  );
}
