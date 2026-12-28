import { APP } from '../brand';
/**
 * Whether the page asks for the AI of a node when somebody signs in. AD4M calls that right `artificial intelligence`, and the
 * sign-in page takes no name with a space in it: it refuses the whole request. So it is left out, and said, until that page takes
 * it; then build with `VITE_CONNECT_AI=yes`. In the program nobody signs in, and nothing is missing.
 */
export const AI_BY_CONNECT = import.meta.env?.VITE_CONNECT_AI === 'yes';
export const NO_AI = `Signed in from a web page the AI of the node can not be used yet: the sign-in page does not take that right. In the ${APP} program it can.`;
