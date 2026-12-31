/** What was said in a call as a document of its own, in Markdown. Names and words are written by others: they are data. */

/** A line of a call. `by` is the name of who it was, never “You”, `at` the time as it is kept. */
export interface Spoke { did: string; by: string; at: string; text: string; /** Typed, and not heard. */ written?: boolean }
export interface Exported { title: string; place: string; since: string; /** Empty while it goes on. */ until: string; who: string[]; lines: Spoke[] }

/** One line that stays one, and in which nothing is read as a mark. */
const plain = (s: string): string => s.replace(/[\s\u0085]+/g, ' ').trim().replace(/[\\`*_[\]<>#|~]/g, '\\$&');
const two = (n: number): string => String(n).padStart(2, '0');
const when = (s: string): Date | undefined => (Number.isNaN(Date.parse(s)) ? undefined : new Date(s));
const day = (d: Date): string => d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' });
const time = (d: Date | undefined): string => (d ? `${two(d.getHours())}:${two(d.getMinutes())}` : '');

/** The lines come the first one first. Those of one person that follow each other are one paragraph. */
export function documentOf({ title, place, since, until, who, lines }: Exported): string {
  const [from, to] = [when(since || lines[0]?.at || ''), when(until)];
  const head = [
    from && `Date: ${day(from)}`,
    from && `Start: ${time(from)}`,
    `End: ${to ? `${time(to)}${from && day(to) !== day(from) ? `, ${day(to)}` : ''}` : 'still going on'}`,
    `Who took part: ${who.map(plain).join(', ')}`,
  ].filter(Boolean);
  const said: { key: string; head: string; texts: string[] }[] = [];
  for (const l of lines) {
    const key = `${l.did} ${Boolean(l.written)}`;
    if (said.at(-1)?.key === key) said.at(-1)!.texts.push(plain(l.text));
    else said.push({ key, head: [time(when(l.at)), plain(l.by)].filter(Boolean).join(' ') + (l.written ? ' (written)' : ''), texts: [plain(l.text)] });
  }
  return [`# ${plain(title || 'Call')} in ${plain(place)}`, head.map((h) => `- ${h}`).join('\n'), ...said.map((p) => `**${p.head}:** ${p.texts.join(' ')}`)].join('\n\n') + '\n';
}

/** “call-coasys-fresh-2026-12-31-1013.md”: letters, figures and dashes only, whatever the place is called. */
export function fileOf(place: string, since: string): string {
  const d = when(since);
  const name = [...place.toLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, '-')].slice(0, 40).join('').replace(/^-|-$/g, '');
  return `${['call', name, d && `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}`].filter(Boolean).join('-')}.md`;
}
