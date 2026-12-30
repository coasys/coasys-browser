/**
 * How a place looks, chosen by a person: an icon (of those there are, a letter, or a picture) and what is behind its map
 * (a calm ground, a colour, or a picture). What is chosen is what everybody in the place sees; who may not change it is
 * not offered to. The same form stands where a new shared place gets its name (`lookLine`) and, for one that is there,
 * over its page (`lookForm`). Pictures are made small here, before anything is sent.
 */
import type { Change } from '../ad4m/dress';
import { GROUNDS, isGround } from '../workspace/grounds';
import './looking.css';
import { icon } from './icon';
import { AT, TINTS, tintOf } from './look';
import { el } from '../panels/panel';

/** The icons offered for a place. */
const SIGNS = ['plant', 'tree', 'flag', 'house', 'users-three', 'heart', 'star', 'sun', 'drop', 'hammer', 'wrench', 'package', 'coins', 'shopping-cart', 'truck', 'map-pin', 'book-open', 'music-note', 'lightbulb', 'calendar-blank', 'campfire', 'boat', 'bicycle', 'cooking-pot'];
/** The longest edge of the picture of a place, and of what is behind it. */
const SIZES = { image: 256, cover: 1600 };

/** A picture as it is kept: not larger than it is ever shown. */
export async function shrunk(file: Blob, most: number, quality = 0.82): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const by = Math.min(1, most / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [Math.max(1, Math.round(bitmap.width * by)), Math.max(1, Math.round(bitmap.height * by))];
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}

/** An icon or a letter as a picture: white on a round of the place's colour. This is what We shows. */
export async function drawn(sign: string, hue: number): Promise<string> {
  const [kind, name] = [sign.slice(0, sign.indexOf(':')), sign.slice(sign.indexOf(':') + 1)];
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = SIZES.image;
  const c = canvas.getContext('2d')!;
  c.fillStyle = `oklch(0.52 0.12 ${hue})`;
  c.fillRect(0, 0, SIZES.image, SIZES.image);
  c.fillStyle = '#fff';
  if (kind === 'letter') {
    c.font = `700 ${[...name].length > 1 ? 112 : 144}px system-ui, sans-serif`;
    c.textAlign = 'center';
    c.textBaseline = 'middle';
    c.fillText(name, SIZES.image / 2, SIZES.image / 2 + 6);
  } else {
    const { default: set } = await import('virtual:icons/fill');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 256 256" width="256" height="256" fill="#fff">${set[name] ?? set.cube}</svg>`;
    const image = new Image();
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await image.decode();
    c.drawImage(image, 56, 56, 144, 144);
  }
  return canvas.toDataURL('image/png');
}

/** How it is now, as far as it is known. */
export interface Now { name: string; sign?: string; picture?: string; ground?: string; hue?: number; cover?: string }
interface Form { el: HTMLElement; /** What is to be changed, with the pictures made. */ change(): Promise<Change> }

export function lookFields(now: Now): Form {
  /** What was touched. What was not stays as it is. */
  let sign: string | undefined;
  let picture: string | undefined;
  let behind: { ground?: string; hue?: number; cover?: string } | undefined;
  const root = el('div', 'lookfields');
  const seen = el('div', 'looked');
  const orb = el('span', 'orb');
  const title = el('b', '', now.name);
  seen.append(orb, title);
  const note = el('output');
  note.setAttribute('role', 'status');

  const signNow = () => sign ?? (picture !== undefined ? '' : now.sign ?? '');
  const hueNow = () => behind?.hue ?? now.hue;
  const backNow = () => behind ?? { ground: now.ground, hue: now.hue, cover: now.cover };

  const draw = () => {
    const b = backNow();
    const hue = b.hue ?? AT.water;
    seen.dataset.tint = tintOf(hue);
    seen.dataset.calm = b.cover ? '' : isGround(b.ground) ? b.ground! : '';
    seen.style.setProperty('--cover', b.cover ? `url(${JSON.stringify(b.cover)})` : 'none');
    seen.toggleAttribute('data-cover', Boolean(b.cover));
    seen.style.setProperty('--h', b.cover || b.ground || b.hue === undefined ? '' : `oklch(0.7 0.13 ${hue})`);
    const s = signNow();
    orb.replaceChildren();
    orb.style.backgroundImage = '';
    if (s.startsWith('icon:')) orb.append(icon(s.slice(5)));
    else if (s.startsWith('letter:')) orb.textContent = s.slice(7);
    else {
      const p = picture ?? now.picture;
      if (p) orb.style.backgroundImage = `url(${JSON.stringify(p)})`;
      else orb.textContent = [...now.name.trim()][0]?.toUpperCase() ?? '';
    }
    orb.style.setProperty('--fill', `oklch(0.52 0.12 ${hue})`);
    for (const x of root.querySelectorAll<HTMLElement>('[data-sign]')) x.setAttribute('aria-pressed', String(x.dataset.sign === s));
    for (const x of root.querySelectorAll<HTMLElement>('[data-ground]')) x.setAttribute('aria-pressed', String(!b.cover && x.dataset.ground === b.ground));
    for (const x of root.querySelectorAll<HTMLElement>('[data-hue]')) x.setAttribute('aria-pressed', String(!b.cover && !b.ground && Number(x.dataset.hue) === b.hue));
  };
  const button = (cls: string, label: string, press: () => void, text = ''): HTMLButtonElement => {
    const b = el('button', cls, text);
    b.type = 'button';
    b.title = label;
    b.setAttribute('aria-label', label);
    b.onclick = () => (press(), draw());
    return b;
  };
  const chooser = (label: string, most: number, take: (uri: string) => void): HTMLElement[] => {
    const input = el('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.hidden = true;
    input.dataset.for = most === SIZES.image ? 'image' : 'cover';
    input.onchange = () => input.files?.[0] && void shrunk(input.files[0], most).then((u) => (take(u), draw()), () => (note.textContent = 'This file could not be read as a picture'));
    return [button('word', label, () => input.click(), 'Picture …'), input];
  };

  // ---- the icon ----
  const letter = el('input');
  letter.name = 'letter';
  letter.maxLength = 2;
  letter.placeholder = 'Aa';
  letter.setAttribute('aria-label', 'A letter');
  if (now.sign?.startsWith('letter:')) letter.value = now.sign.slice(7);
  letter.oninput = () => { const t = letter.value.trim(); sign = t ? `letter:${t}` : ''; picture = undefined; draw(); };
  letter.onkeydown = (e) => e.key === 'Enter' && e.preventDefault();
  const signs = el('div', 'signs');
  for (const name of SIGNS) {
    const b = button('sign', name.replace(/-/g, ' '), () => { sign = `icon:${name}`; picture = undefined; letter.value = ''; });
    b.dataset.sign = `icon:${name}`;
    b.append(icon(name));
    signs.append(b);
  }
  const iconRow = el('div', 'row');
  iconRow.append(button('word', 'No icon', () => { sign = ''; picture = ''; letter.value = ''; }, 'None'), letter, ...chooser('A picture for the icon', SIZES.image, (u) => { picture = u; sign = undefined; letter.value = ''; }));

  // ---- what is behind it ----
  const grounds = el('div', 'grounds');
  for (const g of GROUNDS) {
    const b = button('calm', g.label, () => (behind = { ground: g.name, hue: g.hue }));
    b.dataset.ground = g.name;
    b.dataset.calm = g.name;
    grounds.append(b);
  }
  const hues = el('div', 'hues');
  for (const t of TINTS) {
    const b = button('hue', `The colour ${t}`, () => (behind = { hue: AT[t] }));
    b.dataset.hue = String(AT[t]);
    b.dataset.tint = t;
    hues.append(b);
  }
  const any = el('input');
  any.type = 'range';
  any.min = '0';
  any.max = '359';
  any.value = String(now.hue ?? 228);
  any.setAttribute('aria-label', 'Any colour');
  any.oninput = () => (behind = { hue: Number(any.value) }, draw());
  const backRow = el('div', 'row');
  backRow.append(button('word', 'Nothing behind it', () => (behind = {}), 'None'), ...chooser('A picture behind the map', SIZES.cover, (u) => (behind = { cover: u, ...(hueNow() === undefined ? {} : { hue: hueNow()! }) })));

  root.append(seen, el('h4', '', 'Icon'), iconRow, signs, el('h4', '', 'Behind it'), backRow, grounds, hues, any, note);
  draw();

  return {
    el: root,
    async change() {
      const out: Change = {};
      const hue = hueNow() ?? AT.water;
      if (behind) Object.assign(out, { cover: behind.cover === now.cover && behind.cover ? undefined : behind.cover ?? '', ground: behind.ground ?? '', hue: behind.hue === undefined ? '' : String(behind.hue) });
      if (out.cover === undefined) delete out.cover;
      // An icon is drawn in the colour of the place: with another colour it is drawn again.
      const mark = sign ?? (behind && picture === undefined && /^(icon|letter):/.test(now.sign ?? '') ? now.sign : undefined);
      if (mark) Object.assign(out, { icon: mark, image: await drawn(mark, hue) });
      else if (sign === '' && picture === undefined) Object.assign(out, { icon: '', image: '' });
      if (picture !== undefined) Object.assign(out, { image: picture, icon: '' });
      return out;
    },
  };
}

/** The form over a place that is there. `send` answers why it could not be, or nothing. */
export function lookForm(now: Now, send: (change: Change) => Promise<string>, tell: (text: string) => void): void {
  const box = el('dialog', 'kind looks-of') as HTMLDialogElement;
  const form = el('form');
  form.method = 'dialog';
  const fields = lookFields(now);
  const no = el('output');
  no.setAttribute('role', 'status');
  const yes = el('button', 'yes', 'Keep');
  yes.type = 'submit';
  const shut = el('button', '', 'Close');
  shut.type = 'button';
  shut.onclick = () => box.close();
  const end = el('div', 'end');
  end.append(shut, yes);
  form.append(el('h2', '', `How “${now.name}” looks`), el('p', 'for', 'Everybody in this place sees it.'), fields.el, no, end);
  form.onsubmit = (e) => {
    e.preventDefault();
    if (yes.disabled) return;
    yes.disabled = true;
    no.textContent = '';
    void fields.change().then((change) => (Object.keys(change).length ? send(change) : '')).then(
      (why) => { no.textContent = why; if (!why) box.close(), tell('It looks so now, for everybody in this place'); },
      (e: Error) => (no.textContent = e.message),
    ).finally(() => (yes.disabled = false));
  };
  box.append(form);
  box.addEventListener('close', () => box.remove());
  document.body.append(box);
  box.showModal();
}

/** The folded line at the name of a new place. */
export function lookLine(name: () => string): { el: HTMLElement; change(): Promise<Change> | undefined } {
  const root = el('div', 'lookline');
  const head = el('p', 'head');
  const change = el('button', 'change', 'choose');
  change.type = 'button';
  head.append('Its look: ', change);
  root.append(head);
  let fields: Form | undefined;
  let open = false;
  change.onclick = () => {
    open = !open;
    fields ??= lookFields({ name: name() || 'A new perspective' });
    if (open) root.append(fields.el);
    else fields.el.remove();
    change.textContent = open ? 'close' : 'choose';
    change.setAttribute('aria-expanded', String(open));
  };
  return { el: root, change: () => fields?.change() };
}
