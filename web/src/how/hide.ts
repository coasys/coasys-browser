/**
 * What may stand on the page, and be copied, of a log somebody else's language wrote. AD4M gives its lines as they are. Whatever is or may
 * be a secret is taken out before a line is drawn: a token, a password, a key, an invitation to the perspective. Names and addresses of
 * people stay, or the log would be of no use, and the page says so.
 */
export const HIDDEN = '•••';
const WORD = '(?:access|refresh|id|session|auth|bearer|api|room|private|secret|signing|seed)?[_-]?(?:token|secret|pass(?:word|phrase|wd)|credentials?|api[_-]?key|private[_-]?key|secret[_-]?key|room[_-]?key|seed|mnemonic|recovery[_-]?phrase|cookie|sealed[_-]?key)';
/** So long a run of letters and figures may be a key. A person's or a language's address is not one. */
const LONG = /(?<![A-Za-z0-9+/=_-])[A-Za-z0-9+/_-]{40,}={0,2}/g;
const PLAIN = /^(?:Qm[1-9A-HJ-NP-Za-km-z]{44}|Qmz[1-9A-HJ-NP-Za-km-z]{40,}|z6Mk[1-9A-HJ-NP-Za-km-z]{40,50}|u?hC[0kE][A-Za-z0-9_-]{40,60}|u[A-Za-z0-9]hC[A-Za-z0-9_-]{40,60})$/;

export function hide(line: string): string {
  return line
    // The words of a phrase: all that follows them.
    .replace(/\b(mnemonic|recovery[ _-]?phrase|seed[ _-]?phrase|passphrase)\b(["']?\s*[:=]\s*).+$/gim, `$1$2${HIDDEN}`)
    .replace(/\b(authorization|cookie|set-cookie)(["']?\s*[:=]\s*["']?)[^"'\n,}]+/gi, `$1$2${HIDDEN}`)
    .replace(/\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]+/gi, `$1 ${HIDDEN}`)
    .replace(new RegExp(`(\\b|_)(${WORD})(\\\\?["']?\\s*[:=]\\s*)(\\\\?"(?:[^"\\\\]|\\\\[^"])*\\\\?"|'[^']*'|[^\\s,;&}\\])]+)`, 'gi'), `$1$2$3${HIDDEN}`)
    // A signed token of three parts, wherever it stands.
    .replace(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+(?:\.[A-Za-z0-9_-]*)?/g, HIDDEN)
    // A name and a password in an address.
    .replace(/(\w+:\/\/)[^/\s:@]+:[^/\s@]+@/g, `$1${HIDDEN}@`)
    // Whoever has this can join.
    .replace(/neighbourhood:\/\/[^\s"',)}\]]+/g, `neighbourhood://${HIDDEN}`)
    .replace(/\b(uid|roomId|room_id)(["']?\s*[:=]\s*["']?)[^\s"',;&)}]+/gi, `$1$2${HIDDEN}`)
    // Enough is left of the rest to tell one from another.
    .replace(LONG, (s) => (PLAIN.test(s) || /^\/|\/\w+\/\w+\//.test(s) ? s : `${s.slice(0, 6)}…${s.slice(-4)}`));
}
