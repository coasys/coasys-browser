/**
 * What the person is asked before a view from a space gets a part that can do more than draw in its own box: one sentence for what it
 * wants, and one for what follows. Whoever reads it is no programmer, and each word has to be true (`scripts/check-harm-parts.mjs`).
 *
 * Only words and addresses: nothing of WE and nothing of the page is here, so the agent and the tests can read it too.
 */
import type { Asks } from '../registry';

const MARKED = 'says which view it is from, and you can always close it.';
/** `sentence` as it is, when nothing of it goes by what the view says. */
interface Said { sentence: string; short: string; asks?: Asks }
const wish = (name: string, sentence: string, short: string) => ({ name: `we:${name}`, sentence, short });

/** The only pages of others the content policy of the page lets into a frame, and only their players. */
const PLAYERS: [name: string, host: string, path: RegExp][] = [['YouTube', 'www.youtube.com', /^\/embed\/./], ['Vimeo', 'player.vimeo.com', /^\/video\/./]];
const film = (name: string) => [`This view wants to show a film from ${name}. ${name} then sees that somebody watches it here.`, `show films from ${name}`] as const;
const read = (address: unknown, base?: string): URL | undefined => { try { return new URL(String(address ?? ''), base); } catch { return undefined; } };

/** This machine, whatever it is called. The policy of the page lets the page ask it, for the node: a view may not. */
const HERE = /^(localhost|.*\.localhost|127\.[\d.]+|0\.0\.0\.0|\[::1?\]|\[::ffff:7f[\da-f:]+\])\.?$/i;
/** Whether a sound may be fetched for a view: from the web with TLS, or one that is in the page already. */
export function soundFrom(address: unknown, page: string): { url: string; host?: string } | undefined {
  const url = read(address, page);
  if (!url || !address) return undefined;
  if (url.origin === new URL(page).origin || url.protocol === 'data:') return { url: url.href };
  return url.protocol === 'https:' && !HERE.test(url.hostname) ? { url: url.href, host: url.host } : undefined;
}

export const ASKS: Record<string, Said> = {
  iframe: {
    sentence: film('YouTube')[0], short: film('YouTube')[1],
    asks: ({ src }) => {
      const url = read(src);
      const player = PLAYERS.find(([, host, path]) => url?.protocol === 'https:' && url.host === host && path.test(url.pathname));
      return player ? wish(`iframe ${player[1]}`, ...film(player[0])) : { never: 'Of the pages of others only a film from YouTube or Vimeo can be shown here.' };
    },
  },
  modal: { sentence: `This view wants to open windows over this page. Each one ${MARKED}`, short: 'open windows over this page' },
  drawer: { sentence: `This view wants to open a sheet at the side of this page. It ${MARKED}`, short: 'open a sheet at the side of this page' },
  popover: { sentence: `This view wants to open small sheets beside its buttons. Each one ${MARKED}`, short: 'open small sheets beside its buttons' },
  ImageLightbox: { sentence: `This view wants to show pictures large, over this page. The window ${MARKED}`, short: 'show pictures large, over this page' },
  EditableImage: { sentence: 'This view wants to let you choose a picture from this device and cut it. The view is only told that you chose one: it does not get the picture.', short: 'let you choose a picture from this device' },
  AudioVisualiser: {
    sentence: 'This view wants to draw a sound from another server as bars. That server then sees that somebody opened it here.', short: 'draw a sound from another server',
    asks: ({ src }) => {
      const from = soundFrom(src, typeof location === 'undefined' ? 'http://localhost/' : location.href);
      if (!from) return { never: src ? 'A sound has to come from the web, by an address with https.' : 'There is no sound here yet.' };
      // It is in the page already: nobody learns anything, so there is nothing to ask.
      return from.host ? wish(`AudioVisualiser ${from.host}`, `This view wants to draw a sound from ${from.host} as bars. That server then sees that somebody opened it here.`, `draw sounds from ${from.host}`) : undefined;
    },
  },
  CaptureBar: { sentence: 'This view wants a line to write in, with buttons that open your camera and look for files on this device. The view reads what you write. Of a picture or a file it is only told that you chose one.', short: 'have buttons for your camera and your files' },
  CapturePad: { sentence: 'This view wants a button that opens your camera or looks for files on this device. The view is only told that you used it: it gets no picture, no sound and no file.', short: 'have a button for your camera and your files' },
  'location-picker': { sentence: 'This view wants to show a map from OpenStreetMap. The part you look at and the place you press are sent there.', short: 'show a map from OpenStreetMap' },
};
/** The question for a part as it is used. */
export const asksOf = (name: string): Asks | undefined => {
  if (!Object.hasOwn(ASKS, name)) return undefined;
  const it = ASKS[name]!;
  return it.asks ?? (() => wish(name, it.sentence, it.short));
};
