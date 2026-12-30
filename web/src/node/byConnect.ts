import { APP } from '../app/brand';
/**
 * Whether the page asks for the AI of a node when somebody signs in. AD4M calls that right `artificial intelligence`: with a space in it,
 * and until 28 Dec 2026 the sign-in page took no such name. It does now (identity-services#17), so the page asks for it. A build for an
 * older sign-in page of one's own says `VITE_CONNECT_AI=no`: that page would refuse the whole request.
 */
export const AI_BY_CONNECT = import.meta.env?.VITE_CONNECT_AI !== 'no';
export const NO_AI = `This page was built without asking for the AI of your host. In the ${APP} program it can be used.`;
/** This sign-in has not got it: it is from before the page asked, or it is one to look only. */
export const ASK_AI = 'This sign-in may not use the AI of the host. Connect again to allow it, and not “to look only”.';
