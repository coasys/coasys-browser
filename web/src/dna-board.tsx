/**
 * The social DNA map, drawn for the tree `dna`. The lines are measured here: the engine has no part
 * that joins three columns. The words in the pane are the sentences the place already says.
 */
import { createEffect, createMemo, createSignal, For, onCleanup, onMount, Show } from 'solid-js';

import { deedOf, toldOf } from './dna-page';
import { boardOf, factsOf, type DnaCard, type DnaFacts, type DnaHow } from './dna-map';
import { open, watch } from './engine';
import { useSource } from './renderer';

const curve = (a: DOMRect, b: DOMRect, box: DOMRect): string => {
  const x1 = a.right - box.left;
  const y1 = a.top - box.top + a.height / 2;
  const y2 = b.top - box.top + b.height / 2;
  if (b.left > a.right + 8) {
    const x2 = b.left - box.left;
    const c = Math.max(24, (x2 - x1) / 2);
    return `M ${x1} ${y1} C ${x1 + c} ${y1}, ${x2 - c} ${y2}, ${x2} ${y2}`;
  }
  const x = Math.max(a.right, b.right) - box.left + 28;
  const x2 = b.right - box.left;
  return `M ${x1} ${y1} C ${x} ${y1}, ${x} ${y2}, ${x2} ${y2}`;
};

/** One column of the map, and the closed pile of kinds that come with the browser. */
export function DnaMap() {
  const source = useSource();
  const read = (): DnaFacts | undefined => factsOf((a, ask) => open(source, a, ask));
  let had: DnaFacts | undefined;
  const [tick, setTick] = createSignal(0);
  const facts = (): DnaFacts | undefined => (tick(), had);
  const [opened, setOpened] = createSignal(false);
  const [word, setWord] = createSignal('');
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
    const box = el.getBoundingClientRect();
    const at = (id: string) => el.querySelector<HTMLElement>(`[data-card="${CSS.escape(id)}"]`)?.getBoundingClientRect();
    setInk(now.joins.flatMap((j) => {
      const [a, b] = [at(j.from), at(j.to)];
      return a && b ? [{ d: curve(a, b, box), how: j.how }] : [];
    }));
  };
  onMount(() => {
    load();
    const watchSize = new ResizeObserver(() => {
      if (root) setCompact(root.clientWidth < 760);
      measure();
    });
    if (root) watchSize.observe(root);
    if (boardEl) watchSize.observe(boardEl);
    onCleanup(() => watchSize.disconnect());
    requestAnimationFrame(measure);
  });
  onCleanup(watch(source, load));
  createEffect(() => { board(); compact(); requestAnimationFrame(measure); });
  const press = (card: DnaCard): void => {
    if (card.pile) { setOpened((on) => !on); return; }
    setWord(card.word);
  };
  // As new as the map beside it. Written again only when it says something else: a button there may have the keys.
  const page = createMemo(() => (tick(), toldOf(source, word())), undefined, { equals: (a, b) => JSON.stringify(a) === JSON.stringify(b) });
  const columns = () => {
    const b = board();
    return b ? [{ name: 'Flows', cards: b.flows, add: false }, { name: 'Kinds', cards: b.kinds, add: b.addKind }, { name: 'Views', cards: b.views, add: false }] : [];
  };
  return (
    <div class="dna" classList={{ compact: compact() }} data-dna="" ref={root}>
      <header class="dna-lead">
        <p class="dna-kicker">What this space is about</p>
        <h1>{facts()?.title ?? ''}</h1>
        <Show when={facts()?.whatFor}><p class="dna-purpose">{facts()!.whatFor}</p></Show>
        <Show when={facts()?.guessed}><p class="dna-quiet">This place says nothing about itself. What stands here was read from what is in it.</p></Show>
      </header>
      <Show when={board()} fallback={<p class="dna-quiet">It is on its way.</p>}>
        <div class="dna-row">
          <div class="dna-board" ref={boardEl}>
            <svg class="dna-ink" aria-hidden="true">
              <For each={ink()}>{(line) => <path class={line.how} d={line.d} />}</For>
            </svg>
            <div class="dna-cols">
              <For each={columns()}>{(col) => (
                <section class="dna-col">
                  <h2>{col.name}</h2>
                  <Show when={col.add}><button type="button" class="dna-pill" data-word="!kind" onClick={() => deedOf(source, 'kind')}>New kind</button></Show>
                  <For each={col.cards}>{(card) => (
                    <button type="button" class="dna-card" data-card={card.id} data-faint={card.faint ? '' : undefined} data-builtin={card.pile ? (opened() ? 'open' : 'closed') : undefined} aria-pressed={!card.pile && word() === card.word} aria-expanded={card.pile ? opened() : undefined} onClick={() => press(card)}>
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
          <aside class="dna-side">
            <Show when={page()} fallback={<p class="dna-quiet">Nothing is said here yet.</p>}>
              {(p) => (
                <>
                  <p class="dna-kind">{p().kind}</p>
                  <h3>{p().title}</h3>
                  <For each={p().sentences}>{(s) => (
                    <p class={s.style === 'note' ? 'dna-note' : s.style === 'big' ? 'dna-purpose' : ''}>
                      <For each={s.pieces}>{(bit) => bit.to !== undefined
                        ? <button type="button" class="dna-word" data-word={bit.to} onClick={() => (bit.to!.startsWith('!') ? deedOf(source, bit.to!.slice(1)) : setWord(bit.to!))}>{bit.text}</button>
                        : <>{bit.text}</>}</For>
                    </p>
                  )}</For>
                </>
              )}
            </Show>
          </aside>
        </div>
      </Show>
    </div>
  );
}
