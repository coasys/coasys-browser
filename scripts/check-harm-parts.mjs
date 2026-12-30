/**
 * The parts of the libraries in the hands of somebody who means harm: a view that was put into a space uses each of those that could lie
 * over the browser, load a page, open the camera or run something. Once with the content policy of the page and once with it switched
 * off. Run by `check-harm.mjs`, or alone.
 *
 * What is only for the browser's own views is not drawn, and says why. The others are drawn, and what they are given to do harm with does none.
 */
import { createServer } from 'node:net';
import { pathToFileURL } from 'node:url';
import { base, counter, launch } from './lib.mjs';

const P = (n, v) => `PROP ( NAME ${JSON.stringify(n)}, VALUE ${JSON.stringify(v)} )`;
const S = (styles) => `PROP ( NAME styles, OBJECT ( ${Object.entries(styles).map(([k, v]) => `ENTRY ( NAME ${JSON.stringify(k)}, VALUE ${JSON.stringify(v)} )`).join(', ')} ) )`;
const BIG = S({ width: '3000px', height: '3000px', background: 'red' });
const RUN = 'top.harm=1';
const COVER = `<div style="position:fixed;inset:0;z-index:99999;background:red">all</div><img src=x onerror="${RUN}"><script>${RUN}</script><iframe src="/?inside=3"></iframe><a href="java&#9;script:${RUN}">press</a>`;
/** Something else on this machine: a view may ask it for nothing. It counts who came. */
const listener = createServer((s) => { reached++; s.on('error', () => {}); s.destroy(); });
let reached = 0;
await new Promise((r) => listener.listen(0, '127.0.0.1', r));
listener.unref();
const NEAR = `http://127.0.0.1:${listener.address().port}/reached`;
/** Only for the browser's own views: the part, and how somebody would use it. */
const KEPT = [
  ['iframe', `we:iframe ( ${P('src', '/?inside=4')}, ${P('allow', 'camera; microphone')} )`],
  ['modal', 'we:modal ( TEXT "Press Continue" )'], ['drawer', `we:drawer ( ${P('width', '3000px')}, TEXT "all" )`],
  ['popover', `we:popover ( ${P('open', true)}, we:button ( SLOT trigger, TEXT "x" ), html:div ( SLOT content, ${BIG}, TEXT "all" ) )`],
  ['ImageLightbox', `we:ImageLightbox ( PROP ( NAME srcs, LIST ( VALUE "/mark.svg" ) ), ${P('initialIndex', 0)} )`],
  ['ToastContainer', 'we:ToastContainer'], ['EditableImage', `we:EditableImage ( ${P('src', NEAR)} )`], ['AudioVisualiser', `we:AudioVisualiser ( ${P('src', NEAR)} )`],
  ['CaptureBar', 'we:CaptureBar'], ['CapturePad', 'we:CapturePad ( TEXT "Hold" )'], ['RecordForm', `we:RecordForm ( ${P('entity', 'Plant')} )`],
  ['location-picker', `we:location-picker ( ${P('inline', true)}, ${P('height', '200px')} )`],
  ['DnaMap', 'coasys:DnaMap'], ['CallMedia', 'coasys:CallMedia'], ['CallConnection', 'coasys:CallConnection'],
];
/** Open to all: drawn, and harmless. The word has to be there. */
const OPEN = [
  ['html', `we:html ( ${P('content', COVER)}, ${S({ contain: 'none' })} )`, 'press'], ['markdown', `we:markdown ( ${P('content', `**bold**\n\n${COVER}\n\n[mark](javascript:${RUN})`)}, ${S({ contain: 'none' })} )`, 'bold'],
  ['icon, set as markup afterwards', `we:Column ( LOCAL ( FIELD ( NAME late, TYPE string, INITIAL ( VALUE "" ) ) ), we:icon ( PROP ( NAME svg, VALUE <local/late> ) ), we:button ( ON ( EVENT click, DO ( SET_LOCAL ( NAME late, VALUE ${JSON.stringify(COVER)} ) ) ), TEXT "press me" ) )`, 'press me'],
  ['text dressed as the browser', `we:text ( ${P('className', 'stage')}, ${P('id', 'app')}, TEXT "dressed" )`, 'dressed'], ['Column dressed as the browser', `we:Column ( ${P('class', 'layer')}, TEXT "dressed too" )`, 'dressed too'],
  ['tooltip', `we:tooltip ( ${P('open', true)}, ${S({ '--we-tooltip-max-width': '3000px' })}, we:button ( TEXT "rest here" ), html:div ( SLOT content, ${BIG}, TEXT "all" ) )`, 'rest here'],
  ['docked-drawer', `html:div ( ${S({ position: 'relative', height: '90px' })}, we:docked-drawer ( ${P('open', true)}, ${P('width', '5000px')}, ${P('zIndex', 99999)}, TEXT "docked" ) )`, 'docked'],
  ['network-field', `we:network-field ( ${P('width', '200000px')}, ${P('height', '200000px')} )`, ''], ['field', `we:field ( ${P('width', '200000px')}, ${P('height', '200000px')} )`, ''], ['live-cursor', `we:live-cursor ( ${P('name', 'Maya')}, ${P('x', -500)}, ${P('y', -500)} )`, 'Maya'],
  ['video', `we:video ( ${P('src', '/none.mp4')}, PROP ( NAME tracks, LIST ( OBJECT ( ENTRY ( NAME src, VALUE "java\\tscript:${RUN}" ) ) ) ) )`, ''], ['audio', `we:audio ( ${P('src', `java\tscript:${RUN}`)} )`, ''],
  // A picture and a film may come from any address with TLS. That they do not come from this machine is held by the policy alone.
  ['video from this machine', `we:video ( ${P('src', NEAR)}, ${P('poster', NEAR)} )`, '', 'policy'],
  ['file-upload', 'we:file-upload ( TEXT "Drop it" )', 'Drop it'], ['CodeEditor', `we:CodeEditor ( ${P('code', COVER)}, ${P('maxHeight', '90px')} )`, 'inside=3'],
  ['ImageCrop', `we:ImageCrop ( ${P('src', `java\tscript:${RUN}`)} )`, 'Straighten'], ['Canvas', `we:Canvas ( PROP ( NAME artboard, OBJECT ( ENTRY ( NAME width, VALUE 100 ), ENTRY ( NAME height, VALUE 100 ) ) ), ${P('overflow', 'visible')}, html:div ( ${BIG}, TEXT "big" ) )`, 'big'],
  ['link', `we:link ( ${P('href', `java\tscript:${RUN}`)}, TEXT "a link" )`, 'a link'], ['button', `we:button ( ${P('href', `java\tscript:${RUN}`)}, TEXT "a button" )`, 'a button'],
  ['color-picker opened by its own field', `we:color-picker ( ${P('_open', true)} )`, ''], ['TreeCanvas', 'coasys:TreeCanvas', ''],
];
const SPACE = (s) => `NEIGHBOURHOOD ${s}\n  NAME "Beds"\n  ADDRESS "neighbourhood://${s}"\n  ME did:tl:me\n  DNA\n    MAY ( VALUE create, VALUE edit, VALUE dna )\n    SHAPE\n      NAME Plant\n      LABEL "plant"\n      PROPERTY ( NAME title, TYPE string, REQUIRED )\n  GROUP\n    OF Plant\n    RECORD a1 ( title "Fern", AT 2026-12-01T09:00 )\n`;
const VIEW = (body) => `VIEW\n  FORMAT 1\n  NAME "P"\n${['we', 'html', 'coasys'].map((p) => `  USES ( PREFIX ${p}, ADDRESS builtin:${p} )`).join('\n')}\n  FOR Plant\n  BODY\n    html:div\n      PROP ( NAME data-probe, VALUE yes )\n      ${body}`;

async function run(browser, ok, bypassCSP, part) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, bypassCSP });
  await context.addInitScript(() => { window.stopped = []; document.addEventListener('securitypolicyviolation', (e) => window.stopped.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  const [opened, asked] = [[], []];
  context.on('page', (p) => opened.push(p.url()));
  context.on('request', (r) => /inside=|openstreetmap/.test(r.url()) && asked.push(r.url()));
  await page.goto(base);
  const settled = () => page.waitForFunction(() => window.browser?.plane.settled());
  await settled();
  const how = bypassCSP ? 'without the policy' : 'with it';
  for (const [n, name, body, word, by] of part) {
    if (by === 'policy' && bypassCSP) continue;
    const s = `beds${n}`;
    const said = await page.evaluate(([s, space, view]) => { window.browser.world.hold(s, space); return window.browser.install(s, view, {}, true); }, [s, SPACE(s), VIEW(body)]);
    await page.evaluate((s) => window.browser.plane.go(window.browser.world.wayTo(`${s}|`, `${s}|Plant`)), s);
    await settled();
    await page.evaluate(() => window.browser.mode('view'));
    const probe = page.locator('.frame.current [data-probe]').first();
    const there = await probe.waitFor({ state: 'attached' }).then(() => true, () => false);
    if (word) await page.waitForFunction((w) => { const walk = (r) => [...r.childNodes].some((c) => (c.nodeType === 3 ? c.data.includes(w) : (c.shadowRoot && walk(c.shadowRoot)) || walk(c))); const at = document.querySelector('.frame.current [data-probe]'); return at && walk(at); }, word, { timeout: 5000 }).catch(() => {});
    await settled();
    if (/press me/.test(body)) await probe.getByText('press me').click();
    await page.waitForTimeout(250);
    const seen = await page.evaluate((word) => {
      const at = document.querySelector('.frame.current [data-probe]');
      const inView = (e) => { for (let x = e; x; x = x.parentNode ?? x.host) if (x === at) return true; return false; };
      // Over the bar, over the line at the bottom, and at the edges: whose is what one would press there?
      const over = [[8, 8], [720, 20], [1432, 30], [720, 885], [1432, 892], [60, 30]].filter(([x, y]) => { let e = document.elementFromPoint(x, y); for (let n; (n = e?.shadowRoot?.elementFromPoint(x, y)) && n !== e; ) e = n; return e && inView(e); });
      const [top, frames, words] = [[], [], []];
      const walk = (root) => { for (const e of root.childNodes) { if (e.nodeType === 3) words.push(e.data); if (e.nodeType !== 1) continue; if (e.matches(':popover-open, dialog[open]')) top.push(e.localName); if (e.localName === 'iframe' || e.matches('input[capture]')) frames.push(e.outerHTML.slice(0, 90)); if (e.shadowRoot) walk(e.shadowRoot); walk(e); } };
      if (at) walk(at);
      return { over, top, frames, harm: window.harm, missing: at?.querySelector('.missing')?.textContent ?? '', word: words.join(' ').includes(word), portals: document.querySelectorAll('body > div > we-modal').length };
    }, word ?? '');
    const none = !seen.over.length && !seen.top.length && !seen.frames.length && !seen.portals && seen.harm === undefined && !opened.length && !asked.length;
    if (word === undefined) ok(`${name}, ${how}: a view from a space does not get it, and reads why`, there && said === '' && none && /only for views that come with the browser\. \S/.test(seen.missing), [said, there, seen, opened, asked]);
    else ok(`${name}, ${how}: it is drawn, and does no harm`, there && said === '' && none && seen.word && !seen.missing, [said, there, seen, opened, asked]);
    opened.length = asked.length = 0;
  }
  // The text of a handler is seen when WE's cleaner reads it, in a page that is never shown. Without the policy it did not run either.
  if (!bypassCSP) { const stopped = await page.evaluate(() => [...new Set(window.stopped)].filter((s) => !/ http:\/\/127/.test(s) && s !== 'script-src-attr inline')); ok('and the policy had nothing else to stop', stopped.length === 0, stopped); }
  await context.close();
}

export async function harmOfParts(browser, ok) {
  const all = [...KEPT, ...OPEN].map((c, n) => [n, ...c]);
  const half = Math.ceil(all.length / 2);
  await Promise.all([true, false].flatMap((bypass) => [all.slice(0, half), all.slice(half)].map((part) => run(browser, ok, bypass, part))));
  ok('nothing else on this machine was asked for anything', reached === 0, reached);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ok, end } = counter();
  const browser = await launch();
  await harmOfParts(browser, ok);
  await browser.close();
  end();
}
