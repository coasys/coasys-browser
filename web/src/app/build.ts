/**
 * Whether this is the build the checks use (`VITE_CHECKS=1`, see `scripts/serve.sh`). Only there the page can be looked
 * into from outside (`window.browser`, `window.node`, `window.door`: they lead to the session and its token), and only
 * there an address with a token in the address bar connects without a question and is kept for the tab.
 */
export const CHECKS = import.meta.env.VITE_CHECKS === '1';
