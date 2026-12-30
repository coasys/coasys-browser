/**
 * The line of a new shared place that says over what it is shared, folded to one sentence, and opened: the link languages
 * the node knows, each with what it says of itself, what that means, and a field for each thing it asks for. What is
 * chosen is kept for the next place (`node/links.ts`).
 */
import { asked, chosen, type Choice, inOrder, keep, type Known, MEANS, missing, SERVER, type Template, titleOf, valuesFor, wayOf } from '../node/links';
import { el } from './panel';

/** How long after the last key a server is asked whether it answers. */
const PAUSE = 500;
const WAIT = 6000;
/** A page served over https may ask an address without it only on this computer. */
const askable = (url: string): boolean => url.startsWith('https://') || /^http:\/\/(127\.0\.0\.1|localhost)(:|\/|$)/.test(url);
export async function answers(url: string): Promise<boolean> {
  try {
    return (await fetch(`${url.replace(/\/+$/, '')}/health`, { signal: AbortSignal.timeout(WAIT), credentials: 'omit', referrerPolicy: 'no-referrer' })).ok;
  } catch {
    return false;
  }
}

export function linkLine(ask: () => Promise<Known>): { el: HTMLElement; missing(): string | undefined } {
  const root = el('div', 'linkline');
  let known: Known | undefined;
  let now: Choice | undefined;
  let open = false;

  const said = el('span', 'said');
  const change = el('button', 'change', 'change');
  change.type = 'button';
  change.onclick = () => ((open = !open), draw());
  const head = el('p', 'head');
  head.append(said, change);
  const cards = el('div', 'cards');
  root.append(head, cards);

  const title = () => {
    said.textContent = !known ? 'Shared over: …' : now ? `Shared over: ${titleOf(now.template, now.values)} · ` : 'This host knows no way to share a place.';
    change.hidden = !now;
    change.textContent = open ? 'close' : 'change';
    change.setAttribute('aria-expanded', String(open));
  };
  const set = (values: Record<string, string>) => {
    now!.values = values;
    keep(now!, known!.server);
    title();
    const pick = cards.querySelector('.pick[data-now]');
    if (pick) pick.textContent = titleOf(now!.template, values);
  };

  const field = (name: string): HTMLElement => {
    const box = el('label', 'param');
    const server = name === SERVER;
    const input = el('input');
    input.name = name;
    input.type = server ? 'url' : 'text';
    input.autocomplete = 'off';
    input.spellcheck = false;
    input.value = now!.values[name] ?? '';
    const note = el('small', '', server ? '' : 'asked for by this language');
    note.setAttribute('role', 'status');
    let timer: ReturnType<typeof setTimeout> | undefined;
    let turn = 0;
    const check = () => {
      const url = input.value.trim();
      const mine = ++turn;
      note.dataset.state = '';
      if (!url) return void (note.textContent = 'Left empty: the server built into the language');
      if (!/^https?:\/\/[^/\s]+/i.test(url)) return void (note.textContent = 'An address begins with https://');
      if (!askable(url)) return void (note.textContent = 'This page can not ask an address without https whether it answers');
      note.textContent = 'Asking whether it answers…';
      void answers(url).then((yes) => {
        if (mine !== turn) return;
        note.dataset.state = yes ? 'yes' : 'no';
        note.textContent = yes ? 'It answers' : 'It does not answer. A place made with it reaches nobody until it does';
      });
    };
    input.oninput = () => {
      set({ ...now!.values, [name]: input.value });
      if (!server) return;
      clearTimeout(timer);
      note.textContent = '';
      timer = setTimeout(check, PAUSE);
    };
    // Enter here is not the end of the whole question.
    input.onkeydown = (e) => e.key === 'Enter' && e.preventDefault();
    box.append(el('span', '', server ? 'Link server address' : name), input, note);
    if (server) check();
    return box;
  };

  const card = (t: Template): HTMLElement => {
    const on = t.address === now!.template.address;
    const it = el('div', on ? 'way on' : 'way');
    it.dataset.way = wayOf(t);
    const values = on ? now!.values : valuesFor(t, known!.server);
    const pick = el('button', 'pick', titleOf(t, values));
    if (on) pick.dataset.now = '';
    pick.type = 'button';
    pick.setAttribute('aria-pressed', String(on));
    pick.onclick = () => {
      now = { template: t, values };
      keep(now, known!.server);
      draw();
      root.querySelector<HTMLButtonElement>('.way.on .pick')?.focus({ preventScroll: true });
    };
    const by = [t.name, t.author && `by ${t.author.length > 28 ? `${t.author.slice(0, 16)}…${t.author.slice(-6)}` : t.author}`].filter(Boolean).join(' · ');
    it.append(pick, el('p', 'means', MEANS[wayOf(t)]), ...(t.description ? [el('p', 'own', t.description)] : []), el('small', 'by', by));
    if (on) it.append(...asked(t).map(field));
    return it;
  };

  const draw = () => {
    title();
    cards.replaceChildren(...(open && known && now ? inOrder(known.list).map(card) : []));
  };
  draw();
  void ask().then((k) => {
    known = k;
    now = chosen(k);
    draw();
  }, () => (said.textContent = 'The host did not say how it can share a place.'));
  return { el: root, missing: () => now && missing(now) };
}
