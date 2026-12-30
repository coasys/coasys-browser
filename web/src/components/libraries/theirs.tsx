/**
 * The parts that lie over the browser or fetch something, as a view from a space gets them after a yes. WE's own go into the top layer, where
 * they would be over all that the browser says. So the browser draws them itself, in its sheet for such views (`engine/over.tsx`), with what
 * the view put into them. Two others are WE's, with an address the page looked at first.
 */
import { createEffect, createMemo, createSignal, type JSX, onCleanup, Show } from 'solid-js';

import { useFrom } from '../../engine/renderer';
import { type Form, Opens, Over } from '../../engine/over';
import { plain } from '../plain';
import type { SolidPart } from '../registry';
import { AudioVisualiser, ImageCrop } from './we';
import { fromWeb } from './we.asks';

type Props = Record<string, any>;
type Component = SolidPart['component'];
/** The address of a picture, when a view may have one from there. */
const picture = (address: unknown): string | undefined => fromWeb(address, location.href)?.url;
const text = (v: unknown): string | undefined => (typeof v === 'string' && v ? v : undefined);
/** A view says what is to happen when it closes: as a value, or as an event. */
const told = (props: Props) => () => { props.close?.(); props.onClose?.(); };

const sheet = (form: Form, what: string): Component => (props: Props) => (
  <Opens from={useFrom()} form={form} what={what} size={text(props.size)} label={text(props.label)} onClose={told(props)}>
    {props['start-button']}{props.header}{props.children}{props.footer}
  </Opens>
);

/** The trigger stands in the view. What it opens comes by a press on it, and never by the pointer alone or by a word of the view. */
const Popover: Component = (props: Props) => {
  const from = useFrom();
  const [open, setOpen] = createSignal(false);
  let trigger!: HTMLDivElement;
  createEffect(() => {
    if (!open()) return;
    const outside = (e: Event) => { const path = e.composedPath(); if (!path.includes(trigger) && !path.some((n) => n instanceof Element && n.classList.contains('theirs'))) setOpen(false); };
    addEventListener('pointerdown', outside, true);
    onCleanup(() => removeEventListener('pointerdown', outside, true));
  });
  return (
    <>
      <div ref={trigger} style={{ display: 'contents' }} on:click={(e: Event) => e.isTrusted && setOpen(!open())}>{props.trigger}</div>
      <Show when={open()}><Over from={from} form="beside" at={() => boxIn(trigger.firstElementChild)} onClose={() => setOpen(false)}>{props.content}</Over></Show>
    </>
  );
};

const Pictures: Component = (props: Props) => {
  const all = (): string[] => (Array.isArray(props.srcs) ? props.srcs.map(picture).filter(Boolean) as string[] : []);
  const [at, setAt] = createSignal(Math.max(0, Math.floor(Number(props.initialIndex) || 0)));
  const now = () => (all().length ? at() % all().length : 0);
  const go = (by: number) => setAt((now() + by + all().length) % Math.max(1, all().length));
  return (
    <Opens from={useFrom()} form="large" what="show a picture large" label="Pictures" onClose={told(props)}>
      <div class="theirs-pictures" tabindex="0" role="group" aria-label={`Picture ${now() + 1} of ${all().length}`} onKeyDown={(e) => { if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'ArrowRight') go(1); }}>
        <img src={all()[now()]} alt="" />
        <Show when={all().length > 1}>
          <div class="theirs-row"><button type="button" onClick={() => go(-1)}>Previous</button><span aria-live="polite">{now() + 1} of {all().length}</span><button type="button" onClick={() => go(1)}>Next</button></div>
        </Show>
      </div>
    </Opens>
  );
};

/** The first thing in it that has a place on the screen: some only hold others. */
const boxIn = (el: Element | null): Element | undefined => { for (let e = el; e; e = e.firstElementChild) if (e.getBoundingClientRect().width) return e; return undefined; };
const length = (v: unknown): string | undefined => (typeof v === 'number' ? `${v}px` : /^[\d.]+(px|rem|em|%|ch|vw|vh)$/.test(String(v ?? '')) ? String(v) : undefined);
/** The picture stays here: a view gets plain data only (`plainEvent`), and a file is none. */
const Picture: Component = (props: Props) => {
  const from = useFrom();
  const [file, setFile] = createSignal<{ url: string; name: string }>();
  const [broke, setBroke] = createSignal('');
  let field!: HTMLInputElement;
  let crop: { getCroppedFile(): Promise<File> } | undefined;
  const drop = () => { const f = file(); if (f) URL.revokeObjectURL(f.url); crop = undefined; setBroke(''); setFile(undefined); };
  onCleanup(drop);
  const chosen = () => {
    const f = field.files?.[0];
    field.value = '';
    if (!f?.type.startsWith('image/')) return;
    drop();
    setFile({ url: URL.createObjectURL(f), name: f.name });
  };
  const keep = () => void crop?.getCroppedFile().then((f) => (drop(), props.onImageChange?.(f)), () => setBroke('This picture can not be read. Choose another one.'));
  const ratio = () => Number(props.aspect) || 1;
  return (
    <>
      <div class="theirs-picture" style={{ width: length(props.width) ?? '100%', ...(length(props.height) || !props.aspect ? { height: length(props.height) ?? '200px' } : { 'aspect-ratio': String(ratio()) }) }}>
        <Show when={picture(props.src)} fallback={<span>{text(props.placeholderLabel) ?? 'No picture yet'}</span>}><img src={picture(props.src)} alt={text(props.alt) ?? ''} style={{ 'object-fit': props.fit === 'contain' ? 'contain' : 'cover' }} /></Show>
        <div class="theirs-row">
          <button type="button" onClick={() => field.click()}>{props.src ? text(props.editLabel) ?? 'Choose another picture' : text(props.uploadLabel) ?? 'Choose a picture'}</button>
          <Show when={props.src && props.onImageRemove}><button type="button" onClick={() => props.onImageRemove()}>Remove</button></Show>
        </div>
        <input ref={field} type="file" accept="image/*" hidden onChange={chosen} />
      </div>
      <Show when={file()} keyed>
        {(f) => (
          <Over from={from} form="window" size={ratio() > 1.5 ? 'lg' : 'md'} label={text(props.cropTitle) ?? 'Cut the picture'} onClose={drop}>
            <ImageCrop src={f.url} fileName={f.name} aspect={props.aspect} maxSize={props.maxSize} frameRadius={props.cropFrameRadius} onReady={(r) => (crop = r)} />
            <Show when={broke()}><p>{broke()}</p></Show>
            <div class="theirs-row"><button type="button" data-first onClick={keep}>{text(props.saveLabel) ?? 'Use this picture'}</button><button type="button" onClick={drop}>Cancel</button></div>
          </Over>
        )}
      </Show>
    </>
  );
};

/**
 * WE's part fetches its address as the page, and the policy lets the page ask this machine, for the node. So the page fetches it, only from the
 * web, and goes no other way it is sent. WE's part gets what came.
 */
const Sound: Component = (props: Props) => {
  const from = createMemo(() => fromWeb(props.src, location.href));
  const [got, setGot] = createSignal<string>();
  const [broke, setBroke] = createSignal(false);
  createEffect(() => {
    const it = from();
    setGot(undefined);
    setBroke(false);
    if (!it) return;
    if (!it.host) return void setGot(it.url);
    const stop = new AbortController();
    let made = '';
    void fetch(it.url, { redirect: 'error', credentials: 'omit', referrerPolicy: 'no-referrer', signal: stop.signal })
      .then((r) => (r.ok ? r.blob() : Promise.reject(new Error(String(r.status)))))
      .then((b) => { if (!stop.signal.aborted) setGot((made = URL.createObjectURL(b))); })
      .catch(() => { if (!stop.signal.aborted) setBroke(true); });
    onCleanup(() => (stop.abort(), made && URL.revokeObjectURL(made)));
  });
  return (
    <>
      <Show when={got()} keyed>{(src) => <AudioVisualiser {...(props as { src: string })} src={src} />}</Show>
      <Show when={broke()}>{plain('This sound did not come. Its server may not give it to other pages.')}</Show>
    </>
  );
};

const solid = (component: Component, slots?: string[]): SolidPart => ({ kind: 'solid', component, ...(slots ? { slots } : {}) });
export const THEIRS: Record<string, SolidPart> = {
  modal: solid(sheet('window', 'open a window'), ['header', 'footer', 'start-button', 'close-button']),
  drawer: solid(sheet('side', 'open a sheet at the side'), ['close-button']),
  popover: solid(Popover, ['trigger', 'content']),
  ImageLightbox: solid(Pictures),
  EditableImage: solid(Picture),
  AudioVisualiser: solid(Sound),
};
