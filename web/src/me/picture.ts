/**
 * A picture of me: from a file, from the camera, or pasted. It is moved and made larger under a round window, cut square, and drawn
 * anew: at most 512 points on a side and so many bytes. Being drawn anew, it carries nothing the photo said beside the picture:
 * no place, no time, no camera.
 */
import { el, press } from './layer';

export const SIDE = 512;
/** In bytes: everybody who meets me loads it. */
export const LARGEST = 150_000;
/** A file larger than this is not a photo somebody means to show. */
const FILE = 40_000_000;
const NOT = 'This could not be read as a picture.';

const bytesOf = (uri: string): number => Math.ceil(((uri.length - uri.indexOf(',') - 1) * 3) / 4);
type Drawn = HTMLImageElement | HTMLVideoElement;
const sizeOf = (from: Drawn): [number, number] => (from instanceof HTMLVideoElement ? [from.videoWidth, from.videoHeight] : [from.naturalWidth, from.naturalHeight]);

export async function read(file: Blob): Promise<HTMLImageElement> {
  if (file.size > FILE) throw new Error('This file is too large. Choose one of less than 40 MB.');
  const at = URL.createObjectURL(file);
  const img = new Image();
  try {
    img.src = at;
    await img.decode();
  } catch {
    throw new Error(NOT);
  } finally {
    // The picture is decoded: the file is not needed any more.
    setTimeout(() => URL.revokeObjectURL(at));
  }
  if (!img.naturalWidth) throw new Error(NOT);
  return img;
}
/** The square that is seen, `x` and `y` its middle in the picture, `side` how much of it, all in the picture's own points. */
export interface Cut { x: number; y: number; side: number }
export function cutOf(w: number, h: number, zoom = 1, x = w / 2, y = h / 2): Cut {
  const side = Math.min(w, h) / zoom;
  const in_ = (v: number, all: number): number => Math.max(side / 2, Math.min(all - side / 2, v));
  return { x: in_(x, w), y: in_(y, h), side };
}
function paint(from: Drawn, cut: Cut, size: number, turned = false): HTMLCanvasElement {
  const canvas = el('canvas');
  canvas.width = canvas.height = size;
  const g = canvas.getContext('2d')!;
  if (turned) g.translate(size, 0), g.scale(-1, 1);
  g.imageSmoothingQuality = 'high';
  g.drawImage(from, cut.x - cut.side / 2, cut.y - cut.side / 2, cut.side, cut.side, 0, 0, size, size);
  return canvas;
}
/** Smaller in steps, till it is small enough. A browser that writes no webp writes a jpeg. */
export function small(from: Drawn, cut: Cut): string {
  for (const side of [SIDE, 384, 256]) for (const q of [0.88, 0.76, 0.62]) {
    const canvas = paint(from, cut, Math.min(side, Math.max(1, Math.round(cut.side))));
    const webp = canvas.toDataURL('image/webp', q);
    const uri = webp.startsWith('data:image/webp') ? webp : onWhite(canvas).toDataURL('image/jpeg', q);
    if (bytesOf(uri) <= LARGEST) return uri;
  }
  throw new Error('This picture could not be made small enough.');
}
/** A jpeg knows nothing that is see-through: it would be black there. */
function onWhite(canvas: HTMLCanvasElement): HTMLCanvasElement {
  const g = canvas.getContext('2d')!;
  g.globalCompositeOperation = 'destination-over';
  g.fillStyle = '#fff';
  g.fillRect(0, 0, canvas.width, canvas.height);
  return canvas;
}

/** The box in which one is chosen. `use`: this one. Why it was not taken is said by who takes it. `had`: there is one that can be taken away. */
export function chooser(use: (uri: string) => Promise<string>, over: () => void, had: boolean): { el: HTMLElement; stop(): void } {
  const box = el('div', 'me-choose');
  box.setAttribute('role', 'group');
  box.setAttribute('aria-label', 'Your picture');
  const note = el('p', 'me-note');
  note.setAttribute('role', 'alert');
  const say = (text: string): void => { note.textContent = text; };
  let camera: MediaStream | undefined;
  let gone = false;
  const dark = (): void => { camera?.getTracks().forEach((t) => t.stop()); camera = undefined; };
  const stop = (): void => { gone = true; dark(); document.removeEventListener('paste', pasted); };
  const why = (e: unknown): void => say(e instanceof Error ? e.message : NOT);

  const file = el('input');
  file.type = 'file';
  file.accept = 'image/*';
  file.hidden = true;
  file.addEventListener('change', () => { const f = file.files?.[0]; if (f) void read(f).then(cut, why); file.value = ''; });
  /** Where it comes from: three ways, one press each. */
  const ways = (): void => {
    dark();
    const row = el('div', 'me-row');
    row.append(press('Choose a file', () => file.click()), press('Use the camera', () => void film()), press('Paste', () => void paste()));
    const end = el('div', 'me-row');
    if (had) end.append(press('Take the picture away', () => void send('')));
    end.append(press('Cancel', over, 'quiet'));
    box.replaceChildren(row, note, file, end);
  };
  const send = async (uri: string): Promise<void> => {
    for (const b of box.querySelectorAll('button')) b.disabled = true;
    say('');
    const no = await use(uri);
    if (gone) return;
    for (const b of box.querySelectorAll('button')) b.disabled = false;
    if (no) say(no);
  };
  const film = async (): Promise<void> => {
    say('');
    try {
      camera = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: { ideal: 1280 } } });
    } catch {
      return say('The camera can not be used. Your browser may have been told not to allow it.');
    }
    if (gone) return dark();
    const video = el('video', 'me-cut');
    video.muted = video.playsInline = video.autoplay = true;
    video.srcObject = camera;
    const row = el('div', 'me-row');
    const take = press('Take the picture', () => {
      const [w, h] = sizeOf(video);
      if (!w) return;
      // As one sees oneself in it, and as others see one: the picture that is kept is not turned around.
      const still = paint(video, cutOf(w, h), Math.min(w, h, 1024));
      still.toBlob((b) => (b ? void read(b).then((img) => (dark(), cut(img)), why) : say(NOT)));
    }, 'fill');
    row.append(take, press('Back', () => (say(''), ways()), 'quiet'));
    box.replaceChildren(video, note, row);
    await video.play().catch(() => {});
    take.focus();
  };
  const paste = async (): Promise<void> => {
    say('');
    try {
      for (const item of await navigator.clipboard.read()) {
        const type = item.types.find((t) => t.startsWith('image/'));
        if (type) return cut(await read(await item.getType(type)));
      }
      say('There is no picture to paste. Copy one first.');
    } catch {
      say('Your browser does not let this page look at what you copied. Press Ctrl and V, or Command and V, here.');
    }
  };
  const pasted = (e: ClipboardEvent): void => {
    const f = [...(e.clipboardData?.files ?? [])].find((x) => x.type.startsWith('image/'));
    if (!f || !box.isConnected) return;
    e.preventDefault();
    void read(f).then((img) => (dark(), say(''), cut(img)), why);
  };
  document.addEventListener('paste', pasted);

  /** Under the round window: moved with a finger or the arrows, larger with the slider. */
  const cut = (img: HTMLImageElement): void => {
    if (gone) return;
    say('');
    const [w, h] = sizeOf(img);
    let now = cutOf(w, h);
    let zoom = 1;
    const seen = el('div', 'me-cut');
    seen.tabIndex = 0;
    seen.setAttribute('role', 'img');
    seen.setAttribute('aria-label', 'What is seen of the picture. Move it with the arrow keys.');
    const draw = (): void => { seen.replaceChildren(paint(img, now, 320)); };
    const move = (dx: number, dy: number): void => { now = cutOf(w, h, zoom, now.x + dx * now.side, now.y + dy * now.side); draw(); };
    let from: [number, number] | undefined;
    seen.addEventListener('pointerdown', (e) => { from = [e.clientX, e.clientY]; seen.setPointerCapture(e.pointerId); });
    seen.addEventListener('pointermove', (e) => { if (!from) return; const d = seen.clientWidth || 1; move((from[0] - e.clientX) / d, (from[1] - e.clientY) / d); from = [e.clientX, e.clientY]; });
    for (const end of ['pointerup', 'pointercancel'] as const) seen.addEventListener(end, () => (from = undefined));
    seen.addEventListener('keydown', (e) => {
      const by = ({ ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key];
      if (by) e.preventDefault(), move(by[0] * 0.05, by[1] * 0.05);
    });
    const larger = el('input');
    Object.assign(larger, { type: 'range', min: '1', max: '4', step: '0.02', value: '1' });
    larger.setAttribute('aria-label', 'Larger or smaller');
    larger.addEventListener('input', () => { zoom = Number(larger.value); move(0, 0); });
    const row = el('div', 'me-row');
    const go = press('Use this picture', () => {
      let uri: string;
      try { uri = small(img, now); } catch (e) { return why(e); }
      void send(uri);
    }, 'fill');
    row.append(go, press('Another one', () => (say(''), ways()), 'quiet'));
    draw();
    box.replaceChildren(seen, larger, note, row);
    go.focus();
  };
  ways();
  return { el: box, stop };
}
