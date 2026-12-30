/**
 * The one card for a face: picture, name, bio and links. A bot is said only when the tree carries who it is a bot of,
 * which the space writes from the host's link verdict. What is not there is left out. A raw key is never the heading.
 */
import { botMark, botName } from '../kinds/botof';
import { textOf, type Tree } from '../engine/tree';

export interface Who { name?: string; about?: string; picture?: string; /** The person's name, when this face is a bot of them. */ ofName?: string; links?: string[] }
export interface Shown { title: string; about?: string; picture?: string; ofName?: string; links: string[]; /** Never a key. */ key: false }

const UNNAMED = 'Somebody';

export function shownOf(who: Who): Shown {
  const name = (who.name ?? '').replace(/\s+/g, ' ').trim();
  const about = who.about?.replace(/\s+/g, ' ').trim();
  const links = [...new Set((who.links ?? []).map((h) => h.trim()).filter((h) => /^https?:\/\//i.test(h)))];
  return {
    title: !name || /^did:/i.test(name) ? UNNAMED : name,
    ...(about ? { about } : {}),
    ...(who.picture ? { picture: who.picture } : {}),
    ...(who.ofName ? { ofName: who.ofName } : {}),
    links,
    key: false,
  };
}

/** The person record, as the space already wrote it. `nameOf` reads the person's profile, not the bot's. */
export function whoFrom(tree: Tree | null | undefined, nameOf?: (did: string) => string): Who {
  if (!tree) return {};
  const ofDid = textOf(tree, 'BOT_OF');
  const ofName = ofDid ? botName(nameOf?.(ofDid)) : '';
  return {
    name: textOf(tree, 'NAME') ?? '',
    about: textOf(tree, 'about'),
    picture: textOf(tree, 'PICTURE'),
    ...(ofName ? { ofName } : {}),
    links: tree[3].filter((c) => c[0] === 'LINK' && c[1]).map((c) => String(c[1])),
  };
}

let open: HTMLElement | undefined;
let last = '';
let onKey: ((e: KeyboardEvent) => void) | undefined;
let whenClosed: (() => void) | undefined;

/** The same card, wherever a face was pressed. Not a dialog that stops the page. */
export function showCard(who: Who, closed?: () => void): HTMLElement {
  const keep = closed ?? whenClosed;
  const shown = shownOf(who);
  const key = JSON.stringify(shown);
  if (open && last === key) return open;
  hideCard(false);
  whenClosed = keep;
  last = key;
  const card = document.createElement('div');
  card.className = 'who-card';
  card.setAttribute('role', 'dialog');
  card.setAttribute('aria-modal', 'false');
  card.setAttribute('aria-labelledby', 'who-card-title');
  const title = document.createElement('h2');
  title.id = 'who-card-title';
  title.textContent = shown.title;
  const close = document.createElement('button');
  close.type = 'button';
  close.setAttribute('aria-label', 'Close');
  close.textContent = 'Close';
  close.onclick = () => hideCard();
  card.append(title, close);
  if (shown.picture) {
    const img = document.createElement('img');
    img.alt = '';
    img.src = shown.picture;
    card.append(img);
  }
  if (shown.about) card.append(Object.assign(document.createElement('p'), { className: 'bio', textContent: shown.about }));
  if (shown.ofName) card.append(botMark(shown.ofName));
  if (shown.links.length) {
    const list = document.createElement('ul');
    for (const href of shown.links) {
      const a = document.createElement('a');
      a.href = href;
      a.target = '_blank';
      a.rel = 'noreferrer';
      a.textContent = href;
      const li = document.createElement('li');
      li.append(a);
      list.append(li);
    }
    card.append(list);
  }
  document.body.append(card);
  open = card;
  onKey = (e) => { if (e.key === 'Escape' && open) hideCard(); };
  document.addEventListener('keydown', onKey);
  close.focus();
  return card;
}

export function hideCard(tell = true): void {
  open?.remove();
  open = undefined;
  last = '';
  if (onKey) document.removeEventListener('keydown', onKey), (onKey = undefined);
  const done = whenClosed;
  whenClosed = undefined;
  if (tell) done?.();
}
