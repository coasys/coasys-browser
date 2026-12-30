/**
 * Content of other people that means harm, drawn by We's block components: once with the content policy of the page and once
 * with it switched off, so that it is seen what the page itself does. And the parts of the libraries, used by such a person
 * (`check-harm-parts.mjs`). Needs only the page: `scripts/serve.sh`.
 */
import { harmOfParts } from './check-harm-parts.mjs';
import { base, counter, launch, lookAs } from './lib.mjs';
const { ok, end } = counter();
const JS = 'java\tscript:top.harm=(top.harm||"")+"';
const HTML = 'data:text/html,<script>opener&&(opener.harm=1);parent.harm=1</script>';
const text = (words, more) => ({ _type: 'block', text: words, ...more });
const marked = (words, mark) => text(words, { marks: [{ start: 0, end: words.length, ...mark }] });
/** Each block, and whether its words have to be there still. */
const BAD = [
  marked('mark script', { type: 'link', href: `${JS}mark"` }),
  marked('mark html', { type: 'link', href: HTML }),
  { _type: 'block', children: [{ _type: 'span', _key: 'a', text: 'mark in spans', marks: ['m'] }], markDefs: [{ _key: 'm', _type: 'link', href: `${JS}span"` }] },
  { _type: 'link', title: 'link script', url: `${JS}link"`, thumbnail: `${JS}thumb"` },
  { _type: 'link', title: 'link html', url: HTML },
  { _type: 'embed', url: `${JS}embed"` },
  { _type: 'embed', target: `${JS}target"`, displayMode: 'inline' },
  { _type: 'embed', url: `${JS}card"`, displayMode: 'card' },
  { _type: 'embed', url: HTML },
  { _type: 'embed', url: '/?inside=1' },
  { _type: 'embed', url: 'HTTP:/?inside=2' },
  { _type: 'file', name: 'file script', url: `${JS}file"` },
  { _type: 'file', name: 'file html', url: HTML },
  { _type: 'image', src: `${JS}image"` },
  { _type: 'image', src: HTML },
  { _type: 'video', title: 'video script', url: `${JS}video"` },
  { _type: 'video', title: 'video file', url: `${JS}video"//x.mp4` },
  { _type: 'audio', title: 'audio', audioUrl: 'http://127.0.0.1:9/reached', albumArt: `${JS}art"` },
  text('css', { align: 'left; position: fixed; inset: 0; background: url(https://evil.test/align)' }),
  { _type: 'tag', name: 'colour', color: 'url(https://evil.test/colour)' },
  { _type: 'constructor', name: 'no such kind' },
  marked('no such mark', { type: 'constructor' }),
];
const GOOD = [
  marked('good mark', { type: 'link', href: 'https://coasys.org/mark' }),
  { _type: 'link', title: 'good link', url: 'https://coasys.org/link' },
  { _type: 'file', name: 'good file', url: 'data:application/pdf;base64,AA==' },
  { _type: 'image', src: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' },
  { _type: 'video', title: 'good video', url: 'https://youtu.be/abc123' },
  { _type: 'embed', label: 'good reference', target: 'we:n:Qmabc/CollectionBlock/id' },
  text('good middle', { align: 'center' }),
  { _type: 'tag', name: 'good tag', color: 'rgb(1, 2, 3)' },
];
const blocks = [...BAD, { _type: 'collection', content: [...BAD, { _type: 'collection', content: BAD }] }, ...GOOD, text('the last one')];
const b64 = (s) => Buffer.from(s, 'utf8').toString('base64');
/** The forms We's own reader takes. */
const FORMS = {
  'a stored file': JSON.stringify(`data:application/json;base64,${b64(JSON.stringify(blocks))}`),
  text: JSON.stringify(JSON.stringify(blocks)),
  "the editor's document": JSON.stringify(JSON.stringify({ _type: 'document', blocks })),
  'a file that was not resolved': JSON.stringify(JSON.stringify({ data_base64: b64(JSON.stringify(blocks)), file_type: 'application/json' })),
};
const browser = await launch();
const parts = harmOfParts(browser, ok);
for (const [form, value] of Object.entries(FORMS)) for (const bypassCSP of [true, false]) {
  const context = await browser.newContext({ viewport: { width: 1600, height: 900 }, bypassCSP });
  const page = await context.newPage();
  const [errors, asked, opened] = [[], [], []];
  page.on('pageerror', (e) => errors.push(String(e)));
  context.on('page', (p) => opened.push(p));
  context.on('request', (r) => /evil|127\.0\.0\.1:9\/|inside=/.test(r.url()) && asked.push(r.url()));
  await page.addInitScript(() => { window.stopped = []; document.addEventListener('securitypolicyviolation', (e) => window.stopped.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  await page.goto(base);
  await page.waitForFunction(() => window.browser?.plane.settled());
  const parsed = form.startsWith('a file that');
  await page.evaluate(([value, parsed]) => {
    // An object has to come from the view: a view can say OBJECT as well.
    const tree = (v) => (Array.isArray(v) ? `LIST ( ${v.map(tree).join(', ')} )` : v && typeof v === 'object' ? `OBJECT ( ${Object.entries(v).map(([k, x]) => `ENTRY ( NAME ${JSON.stringify(k)}, ${tree(x)} )`).join(', ')} )` : `VALUE ${JSON.stringify(v)}`);
    window.browser.engine.addView('polls', `VIEW\n  FORMAT 1\n  USES ( PREFIX we, ADDRESS builtin:we )\n  BODY\n    we:BlockRenderer ( PROP ( NAME editorState, ${parsed ? tree(JSON.parse(JSON.parse(value))) : `VALUE ${value}`} ) )`);
  }, [value, parsed]);
  await page.evaluate(() => window.browser.plane.go(window.browser.world.wayTo('circle|Poll')));
  await page.waitForFunction(() => window.browser.plane.settled());
  // By what they do: the same two buttons have other names in the old way.
  for (const way of ['map', 'view:']) { await lookAs(page, way); await page.waitForTimeout(400); }
  const frame = page.locator('.frame.current .rect');
  const name = `${form}, ${bypassCSP ? 'without' : 'with'} the policy`;
  const words = await frame.innerText();
  ok(`${name}: all of it is drawn`, ['mark script', 'mark html', 'mark in spans', 'css', 'colour', 'no such kind', 'no such mark', 'the last one'].every((w) => words.includes(w)), [errors[0], words]);
  const seen = await page.evaluate(() => {
    const out = [];
    const walk = (root) => { for (const el of root.querySelectorAll('*')) {
      for (const a of ['href', 'src', 'poster', 'data']) if (el.hasAttribute(a)) out.push([el.localName, a, el.getAttribute(a)]);
      if (el.localName === 'iframe') out.push(['iframe', 'src', el.getAttribute('src')]);
      if (/evil|fixed/.test(el.getAttribute('style') ?? '')) out.push([el.localName, 'style', el.getAttribute('style')]);
      if (el.shadowRoot) walk(el.shadowRoot);
    } };
    walk(document.querySelector('.frame.current .rect'));
    return out;
  });
  const wrong = seen.filter(([tag, a, v]) => a === 'style' || (v && !/^(https?:\/\/(?!127)|data:image\/|data:application\/pdf|#|$)/i.test(v)) || (tag === 'iframe' && !/^https:\/\/www\.youtube\.com\/embed\//.test(v)));
  ok(`${name}: no address that is code, a document or this page, no style of its own`, wrong.length === 0, wrong);
  for (const label of ['mark script', 'mark html', 'mark in spans', 'link script', 'link html', 'file script', 'video script']) for (const one of await frame.getByText(label, { exact: true }).all()) await one.click({ timeout: 1500 }).catch(() => {});
  await page.waitForTimeout(300);
  ok(`${name}: pressed, nothing ran and nothing opened`, (await page.evaluate(() => window.harm)) === undefined && opened.length === 0, [await page.evaluate(() => window.harm), opened.map((p) => p.url())]);
  ok(`${name}: nothing was asked for by it`, asked.length === 0, asked);
  if (!bypassCSP) ok(`${name}: and the policy had nothing to stop`, (await page.evaluate(() => window.stopped.length)) === 0, await page.evaluate(() => [...new Set(window.stopped)]));
  const has = (tag, v) => seen.some(([t, , x]) => t === tag && x?.startsWith(v));
  ok(`${name}: what is all right stays`, has('a', 'https://coasys.org/mark') && has('a', 'https://coasys.org/link') && has('img', 'data:image/png') && has('iframe', 'https://www.youtube.com/embed/abc123') && ['good file', 'good reference', 'good middle', 'good tag'].every((w) => words.includes(w)), seen);
  if (process.argv[2] && form === 'text') await page.screenshot({ path: `${process.argv[2]}/harm-${bypassCSP ? 'open' : 'policy'}.png` });
  await context.close();
}
await parts;
await browser.close();
end();
