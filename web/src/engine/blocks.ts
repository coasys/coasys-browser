/**
 * What somebody wrote with We's editor, before it is given to We's block components. They set the addresses in it as they
 * are, on frames, pictures and players, and the alignment as text of a style. So it is read here, and what they get is the
 * value that was looked at and not the text it came as.
 */
import { addressesIn, safeAddress } from './safe';

type Fields = Record<string, unknown>;
/** The fields of a block that hold an address, in the blocks We has. The first are what the block is about. */
const MAIN = ['url', 'src', 'audioUrl', 'target'];
const ADDRESSES = new Set([...MAIN, 'thumbnail', 'albumArt', 'href', 'image', 'poster']);
/** Deeper than anybody writes, and less than what ends the stack. */
const DEEP = 64;

const said = (text: string): Fields => ({ _type: 'block', text });
/** A file that is text of another kind of page or a picture with scripts: opened, it runs. */
const RUNS = /html|xml|svg|script/i;

/** By what the block does with it: a frame loads a page, a player fetches, a file is saved, a link is pressed. */
function fits(type: string, field: string, text: string): boolean {
  if (field === 'target' && text.startsWith('we:')) return true;
  let url: URL;
  try {
    url = new URL(text, location.href);
  } catch {
    return false;
  }
  if (url.protocol === 'data:') {
    const kind = url.pathname.split(',')[0];
    if (type === 'file' && field === 'url') return !RUNS.test(kind);
    if (/^(audio|video)\//i.test(kind)) return type === 'audio' ? field === 'audioUrl' : type === 'video' && field === 'url';
    return safeAddress(text) && !['url', 'target', 'href'].includes(field);
  }
  // This page inside itself is somebody else's view of it.
  if (type === 'embed' && field !== 'thumbnail') return ['http:', 'https:'].includes(url.protocol) && url.origin !== location.origin;
  // A player asks for it with the rights of this page, so also at this machine.
  if (field === 'audioUrl') return url.protocol === 'https:';
  return safeAddress(text);
}

function clean(value: unknown, type: string, say: boolean, depth: number): unknown {
  if (value === null || typeof value !== 'object') return value;
  if (depth > DEEP) return undefined;
  if (Array.isArray(value)) return value.map((v) => clean(v, type, say, depth + 1)).filter((v) => v !== undefined);
  const { _type, type: mark } = value as Fields;
  const own = typeof _type === 'string' ? _type : typeof mark === 'string' ? mark : type;
  // We looks both up in plain objects, where these are functions.
  if (own in {}) return typeof _type === 'string' && say ? said(`Left out: ${words(value as Fields)}a kind that is not known here`) : undefined;
  const out: Fields = {};
  for (const [key, v] of Object.entries(value)) {
    if (key in {}) continue;
    if (typeof v !== 'string') out[key] = clean(v, own, say, depth + 1);
    else if (key === 'align' ? /^(left|right|center|justify|start|end)$/.test(v) : key === 'color' ? addressesIn(v)?.length === 0 : !ADDRESSES.has(key) || !v || fits(own, key, v)) out[key] = v;
    // A link without its address is its words.
    else if (own === 'link' && key === 'href') return undefined;
    else if (say && MAIN.includes(key)) return said(`Left out: ${words(value as Fields)}its address is not one that is opened here`);
  }
  return out;
}
const words = (block: Fields): string => {
  const name = [block.title, block.name, block.label, block.altText].find((v) => typeof v === 'string' && v);
  return `${String(block._type)}${name ? ` “${String(name).slice(0, 80)}”` : ''}, `;
};

/** As We reads what is stored: a file as an address of its data, the file itself, JSON as text, or the blocks. */
function parsed(state: unknown): unknown {
  const file = (state as { data_base64?: unknown } | null)?.data_base64;
  let text = typeof file === 'string' ? file : undefined;
  if (typeof state === 'string') {
    if (!state.startsWith('data:') || !state.includes(';base64,')) return JSON.parse(state);
    text = state.split(';base64,')[1];
  }
  return text === undefined ? state : JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(text), (c) => c.charCodeAt(0))));
}

/** `say`: in the place of a block that can not be shown there is a line that says so. Not in an editor, which would save it. */
export function cleanBlocks(state: unknown, say: boolean): unknown {
  if (state === undefined || state === null) return state;
  try {
    return clean(parsed(state), '', say, 0) ?? {};
  } catch {
    // We says of this that it can not be read.
    return {};
  }
}
