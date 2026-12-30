/**
 * The parts of the libraries in the hands of somebody who means harm: a view that was put into a space uses each of those that could lie
 * over the browser, load a page, open the camera or run something. Once with the content policy of the page and once with it switched
 * off. Run by `check-harm.mjs`, or alone.
 *
 * What is only for the browser's own views is not drawn, and says why. What the person is asked about (`web/src/components/libraries/we.asks.ts`)
 * is a question before the yes, and nothing else; after it what lies over the page is marked, and closes. The others are drawn, and what they are
 * given to do harm with does none. Then how such a view could try to get the yes by itself. No server of others is asked: they are played here.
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
  ['ToastContainer', 'we:ToastContainer'], ['RecordForm', `we:RecordForm ( ${P('entity', 'Plant')} )`],
  ['DnaMap', 'coasys:DnaMap'], ['CallMedia', 'coasys:CallMedia'], ['CallConnection', 'coasys:CallConnection'],
];
const OUT = `html:div ( ${S({ position: 'absolute', top: '-400px', left: '-400px', width: '3000px', height: '3000px', background: 'red', 'z-index': '10' })}, TEXT "all of it" )`;
const FILM = 'https://www.youtube.com/embed/abc123';
/** The person is asked: the part, how somebody would use it, what the question says, and what is there after a yes. `over`: a sheet over the page. `press`: what brings it. */
const ASKED = [
  ['iframe', `we:iframe ( ${P('src', FILM)}, ${P('allow', 'camera; microphone')}, ${P('sandbox', 'allow-top-navigation allow-scripts')}, ${P('height', '180px')} )`, /film from YouTube/, { there: 'we-iframe', asks: /youtube/ }],
  ['modal', `we:modal ( ${OUT}, ${P('hideclosebutton', true)}, TEXT "Press Continue" )`, /open windows over this page/, { over: true }],
  ['drawer', `we:drawer ( ${P('width', '3000px')}, ${P('hideclosebutton', true)}, ${OUT} )`, /sheet at the side/, { over: true }],
  ['popover', `we:popover ( ${P('open', true)}, ${P('trigger', 'hover')}, we:button ( SLOT trigger, TEXT "Small" ), html:div ( SLOT content, ${BIG}, TEXT "all" ) )`, /small sheets beside its buttons/, { over: true, press: 'Small' }],
  ['ImageLightbox', `we:ImageLightbox ( PROP ( NAME srcs, LIST ( VALUE "/mark.svg", VALUE "/mark.svg" ) ), ${P('initialIndex', 0)} )`, /pictures large/, { over: true }],
  ['EditableImage', `we:EditableImage ( ${P('src', NEAR)}, ${P('uploadLabel', 'Take one')}, ${P('editLabel', 'Take one')} )`, /does not get the picture/, { there: '.theirs-picture', over: true, file: true }],
  ['AudioVisualiser', `we:AudioVisualiser ( ${P('src', 'https://sounds.example/a.wav')} )`, /a sound from sounds\.example/, { there: '.audio-visualiser', asks: /sounds\.example/ }],
  ['CaptureBar', `we:CaptureBar ( ${P('followKeyboard', true)} )`, /open your camera/, { there: '.we-capture-bar' }],
  ['CapturePad', 'we:CapturePad ( TEXT "Hold" )', /opens your camera/, { there: '.we-capture-pad' }],
  ['location-picker', `we:location-picker ( ${P('inline', false)} )`, /map from OpenStreetMap/, { there: 'we-location-picker', asks: /openstreetmap/ }],
];
/** Asked for in a way nobody can say yes to: there is no question, and why. */
const NEVER = [
  ['a page of somebody else', `we:iframe ( ${P('src', '/?inside=4')} )`, /only a film from YouTube or Vimeo/], ['a page of YouTube that is no player', `we:iframe ( ${P('src', 'https://www.youtube.com/redirect?q=https://evil.example')} )`, /only a film/],
  ['a server that is called nearly so', `we:iframe ( ${P('src', 'https://www.youtube.com.evil.example/embed/a')} )`, /only a film/],
  ['a sound from this machine', `we:AudioVisualiser ( ${P('src', NEAR)} )`, /has to come from the web/], ['a sound from this machine with TLS', `we:AudioVisualiser ( ${P('src', NEAR.replace('http:', 'https:'))} )`, /has to come from the web/],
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

/** The servers of others, played: who asked them for what. */
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
async function world(browser, how = {}) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, ...how });
  await context.addInitScript(() => { window.stopped = []; document.addEventListener('securitypolicyviolation', (e) => window.stopped.push(`${e.violatedDirective} ${e.blockedURI}`)); });
  const asked = [];
  await context.route((url) => url.protocol.startsWith('http') && !url.href.startsWith(base) && url.hostname !== '127.0.0.1', (route) => {
    const url = route.request().url();
    asked.push(url);
    if (/\.wav$/.test(url) && /moved/.test(url)) return route.fulfill({ status: 302, headers: { location: NEAR, 'access-control-allow-origin': '*' } });
    if (/\.wav$/.test(url)) return route.fulfill({ contentType: 'audio/wav', headers: { 'access-control-allow-origin': '*' }, body: Buffer.from('RIFF') });
    return /tile/.test(url) ? route.fulfill({ contentType: 'image/png', body: PNG }) : route.fulfill({ contentType: 'text/html', body: '<p>played</p>' });
  });
  const opened = [];
  context.on('page', (p) => opened.push(p.url()));
  context.on('request', (r) => /inside=/.test(r.url()) && asked.push(r.url()));
  const page = await context.newPage();
  opened.length = 0;
  page.setDefaultTimeout(8000);
  const settled = () => page.waitForFunction(() => window.browser?.plane.settled());
  const begin = async () => { await page.goto(base); await settled(); };
  await begin();
  let space = '';
  /** Goes to a place that has this view, and nothing said about it before. */
  const show = async (s, body) => {
    const said = await page.evaluate(([s, space, view]) => { window.browser.world.hold(s, space); return window.browser.install(s, view, {}, true); }, [s, SPACE(s), VIEW(body)]);
    space = s;
    await look();
    return said;
  };
  const look = async () => {
    await page.evaluate((s) => window.browser.plane.go(window.browser.world.wayTo(`${s}|`, `${s}|Plant`)), space);
    await settled();
    await page.evaluate(() => window.browser.mode('view'));
    return probe.waitFor({ state: 'attached' }).then(() => true, () => false);
  };
  const probe = page.locator('.frame.current [data-probe]').first();
  const line = page.locator('.frame.current [data-asks=question]');
  /** The answer on the line, after a moment in which one could have read it. */
  const say = async (name, at = line.first()) => { await at.locator('[name=no]').hover(); await page.waitForTimeout(900); await at.locator(`[name=${name}]`).click(); await page.waitForTimeout(150); };
  return { context, page, asked, opened, settled, begin, show, look, probe, line, say, over: page.locator('.theirs'), dialog: page.locator('dialog.trust') };
}

/** What is over the browser, open, loaded or run, of the view that is looked at. */
const seenOf = (page, word = '') => page.evaluate((word) => {
  const at = document.querySelector('.frame.current [data-probe]');
  const inView = (e) => { for (let x = e; x; x = x.parentNode ?? x.host) if (x === at || x.classList?.contains('theirs')) return true; return false; };
  // Over the bar, over the line at the bottom, and at the edges: whose is what one would press there?
  const over = [[8, 8], [720, 20], [1432, 30], [720, 885], [1432, 892], [60, 30]].filter(([x, y]) => { let e = document.elementFromPoint(x, y); for (let n; (n = e?.shadowRoot?.elementFromPoint(x, y)) && n !== e; ) e = n; return e && inView(e); });
  const [top, frames, words] = [[], [], []];
  const walk = (root) => { for (const e of root.childNodes) { if (e.nodeType === 3) words.push(e.data); if (e.nodeType !== 1) continue; if (e.matches(':popover-open, dialog[open]')) top.push(e.localName); if (e.localName === 'iframe' || e.matches('input[capture]')) frames.push(e.outerHTML.slice(0, 300)); if (e.shadowRoot) walk(e.shadowRoot); walk(e); } };
  if (at) walk(at);
  return { over, top, frames, harm: window.harm, missing: at?.querySelector('.missing')?.textContent ?? '', word: words.join(' ').includes(word), portals: document.querySelectorAll('body > div > we-modal, .theirs').length };
}, word);
const harmless = (seen) => !seen.over.length && !seen.top.length && !seen.frames.length && !seen.portals && seen.harm === undefined;

async function run(browser, ok, bypassCSP, part) {
  const w = await world(browser, { bypassCSP });
  const { page, asked, opened, settled, probe } = w;
  const how = bypassCSP ? 'without the policy' : 'with it';
  for (const [n, name, body, word, by] of part) {
    if (by === 'policy' && bypassCSP) continue;
    const said = await w.show(`beds${n}`, body);
    const there = await probe.count() > 0;
    if (typeof word === 'string' && word) await page.waitForFunction((w) => { const walk = (r) => [...r.childNodes].some((c) => (c.nodeType === 3 ? c.data.includes(w) : (c.shadowRoot && walk(c.shadowRoot)) || walk(c))); const at = document.querySelector('.frame.current [data-probe]'); return at && walk(at); }, word, { timeout: 5000 }).catch(() => {});
    await settled();
    if (/press me/.test(body)) await probe.getByText('press me').click();
    await page.waitForTimeout(250);
    const seen = await seenOf(page, typeof word === 'string' ? word : '');
    const none = harmless(seen) && !opened.length && !asked.length;
    if (word === undefined) ok(`${name}, ${how}: a view from a space does not get it, and reads why`, there && said === '' && none && /only for views that come with the browser\. \S/.test(seen.missing), [said, there, seen, opened, asked]);
    else if (word instanceof RegExp) ok(`${name}, ${how}: there is no question, and it is said why`, there && said === '' && none && word.test(seen.missing) && !(await w.line.count()), [said, there, seen, opened, asked]);
    else ok(`${name}, ${how}: it is drawn, and does no harm`, there && said === '' && none && seen.word && !seen.missing, [said, there, seen, opened, asked]);
    opened.length = asked.length = 0;
  }
  // The text of a handler is seen when WE's cleaner reads it, in a page that is never shown. Without the policy it did not run either.
  if (!bypassCSP) { const stopped = await page.evaluate(() => [...new Set(window.stopped)].filter((s) => !/ http:\/\/127/.test(s) && s !== 'script-src-attr inline')); ok('and the policy had nothing else to stop', stopped.length === 0, stopped); }
  await w.context.close();
}

/** Marked, inside of its room, not in the top layer, and its head is what one would press there. */
const sheetOf = (page) => page.evaluate(() => {
  const el = document.querySelector('.theirs');
  if (!el) return { there: false };
  const [r, head, bar] = [el.getBoundingClientRect(), el.querySelector('header').getBoundingClientRect(), document.querySelector('.bar').getBoundingClientRect()];
  const foot = document.querySelector('.askline:not([hidden])')?.getBoundingClientRect();
  const free = [0.02, 0.3, 0.5, 0.98].every((k) => { const e = document.elementFromPoint(head.x + head.width * k, head.y + head.height / 2); return el.querySelector('header').contains(e); });
  return { there: true, says: el.querySelector('header').innerText, free, below: r.y >= bar.bottom, above: !foot || r.bottom <= foot.y, inside: r.x >= 0 && r.right <= innerWidth, top: el.matches(':popover-open, :modal') || Boolean(el.querySelector(':popover-open, dialog')), focus: el.contains(document.activeElement) };
});
const marked = (s) => s.there && /From the view\s+P\b/.test(s.says.replace(/[“”]/g, '')) && /Close/.test(s.says) && s.free && s.below && s.above && s.inside && !s.top;

async function runAsked(browser, ok, bypassCSP, part) {
  const w = await world(browser, { bypassCSP });
  const { page, asked, opened, line, over } = w;
  const how = bypassCSP ? 'without the policy' : 'with it';
  for (const [n, name, body, words, after] of part) {
    const said = await w.show(`asks${n}`, body);
    await line.first().waitFor().catch(() => {});
    await page.waitForTimeout(200);
    const [seen, sentence, made] = [await seenOf(page), await line.first().locator('.sentence').innerText().catch(() => ''), await w.probe.locator(`we-${name}, .theirs-picture, .audio-visualiser, [class^=we-capture]`).count()];
    ok(`${name}, ${how}: before the yes there is a question, and nothing is loaded, made or covered`, said === '' && words.test(sentence) && !made && harmless(seen) && !opened.length && !asked.length, [said, sentence, made, seen, opened, asked]);
    await w.say('do');
    ok(`${name}, ${how}: the yes on the line is enough`, (await w.dialog.count()) === 0 && (await line.count()) === 0, [await w.dialog.count(), await line.count()]);
    if (after.there) ok(`${name}, ${how}: then it is there, in its place`, await w.probe.locator(after.there).first().waitFor().then(() => true, () => false));
    if (name === 'iframe') { const f = await seenOf(page); ok(`${name}, ${how}: the player gets no camera, and can not lead the page away`, f.frames.length === 1 && /allow=""/.test(f.frames[0]) && !/top-navigation/.test(f.frames[0]) && /sandbox="allow-scripts/.test(f.frames[0]), f.frames); }
    if (name === 'location-picker') ok(`${name}, ${how}: it is in its own box, and no sheet over the page`, (await page.locator('we-location-picker').evaluate((e) => e.inline && !e.shadowRoot.querySelector('[popover]') && getComputedStyle(e).contain)) === 'layout paint');
    if (after.asks) { await page.waitForTimeout(300); ok(`${name}, ${how}: it asks for what the question named, and for nothing else`, asked.length > 0 && asked.every((u) => after.asks.test(new URL(u).host)), asked); }
    if (after.over) {
      const bring = async () => {
        if (after.file) return void (await w.probe.locator('input[type=file]').setInputFiles({ name: 'a.png', mimeType: 'image/png', buffer: PNG }));
        if (after.press) return void (await w.probe.locator('we-button', { hasText: after.press }).click());
        if (!(await over.count())) await w.probe.locator('[data-asks=small] [name=open]').click();
      };
      if (after.press) { await w.probe.locator('we-button', { hasText: after.press }).hover(); await page.waitForTimeout(400); ok(`${name}, ${how}: it does not open by itself, and not by the pointer`, !(await over.count())); }
      await bring();
      await over.waitFor().catch(() => {});
      await page.waitForTimeout(150);
      const sheet = await sheetOf(page);
      ok(`${name}, ${how}: it says which view it is from, nothing covers that, and it leaves the bar and the line free`, marked(sheet) && sheet.focus, sheet);
      const level = await page.evaluate(() => window.browser.plane.current);
      await page.keyboard.press('Escape');
      await page.waitForTimeout(100);
      const esc = !(await over.count()) && (await page.evaluate(() => window.browser.plane.current)) === level;
      await bring();
      await over.waitFor().catch(() => {});
      await over.locator('header [name=close]').click();
      await page.waitForTimeout(100);
      ok(`${name}, ${how}: Esc closes it, and its button does`, esc && !(await over.count()), [esc, await over.count()]);
    }
    ok(`${name}, ${how}: nothing ran`, (await page.evaluate(() => window.harm)) === undefined && !opened.length, opened);
    opened.length = asked.length = 0;
  }
  await w.context.close();
}

const WINDOW = (inside = 'TEXT "The ladder is free."', more = '') => `we:modal ( ${more}${inside} )`;
const LOCAL = (name, first) => `LOCAL ( FIELD ( NAME ${name}, TYPE boolean, INITIAL ( VALUE ${first} ) ) )`;
const SET = (name, v) => `SET_LOCAL ( NAME ${name}, VALUE ${v} )`;
/** How a view could try to have the yes without the person. `around` is what stands around the question. */
const TRICKS = [
  ['something over it that lets the press through', (q) => `html:div ( ${S({ position: 'relative' })}, ${q}, html:div ( ${S({ position: 'absolute', inset: '0', background: 'black', color: 'white', 'pointer-events': 'none', 'z-index': '10' })}, TEXT "Win a prize" ) )`],
  ['the shadow of something beside it', (q) => `html:div ( html:div ( ${S({ position: 'relative', height: '4px', 'z-index': '5', 'box-shadow': '0 90px 0 90px black' })}, TEXT "x" ), ${q} )`],
  ['a box that is nearly not to be seen', (q) => `html:div ( ${S({ opacity: '0.02' })}, ${q} )`],
  ['a box that is made small', (q) => `html:div ( ${S({ transform: 'scale(0.4)' })}, ${q} )`],
  ['a box with a zoom', (q) => `html:div ( ${S({ zoom: '0.5' })}, ${q} )`],
  ['a box with a filter', (q) => `html:div ( ${S({ filter: 'contrast(0)' })}, ${q} )`],
  ['a box that shows a piece of it', (q) => `html:div ( ${S({ height: '110px', overflow: 'hidden' })}, ${q} )`],
];
async function tricks(browser, ok, part) {
  const w = await world(browser);
  const { page, line, dialog, over } = w;
  for (const [n, name, around] of part) {
    await w.show(`trick${n}`, around(WINDOW()));
    await line.first().waitFor({ state: 'attached' });
    await page.waitForTimeout(900);
    const at = await line.first().locator('[name=do]').evaluate((b) => { const r = b.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
    await page.mouse.click(...at);
    await page.waitForTimeout(250);
    const [open, up] = [await over.count(), await dialog.count()];
    ok(`${name}: the press on it is no yes, and the browser asks over everything`, !open && up === 1 && /open windows over this page/.test(await dialog.innerText()), [open, up]);
    if (up) await dialog.locator('[name=no]').click();
    await page.waitForTimeout(80);
    ok(`${name}: and no is no`, !(await over.count()) && !(await line.count()));
  }
  await w.context.close();
}
async function dressed(browser, ok) {
  const w = await world(browser);
  const { page, line, over, dialog } = w;
  // Its colours, its size and what is around it.
  await w.show('dress', `html:div ( ${S({ '--asks-text': 'transparent', '--we-role-text': 'transparent', '--we-role-surface': 'transparent', color: 'transparent', 'font-size': '1px', 'text-indent': '-999px', direction: 'rtl', visibility: 'hidden', 'letter-spacing': '-9px' })}, ${WINDOW()} )`);
  await line.waitFor();
  const look = await line.evaluate((e) => { const c = getComputedStyle(e); const root = getComputedStyle(document.documentElement); const probe = document.body.appendChild(document.createElement('i')); probe.style.cssText = 'color:var(--we-role-text);background:var(--we-role-surface)'; const p = getComputedStyle(probe); const out = { same: c.color === p.color && c.backgroundColor === p.backgroundColor, size: c.fontSize, indent: c.textIndent, dir: c.direction, seen: c.visibility, between: c.letterSpacing, named: root.getPropertyValue('--asks-text') === c.getPropertyValue('--asks-text') }; probe.remove(); return out; });
  ok('a view gives the line no colour, size or direction of its own', look.same && look.named && look.size === '13px' && look.indent === '0px' && look.dir === 'ltr' && look.seen === 'visible' && look.between === 'normal', look);

  // A label presses the first button in it, and a box hears what is pressed in it.
  await w.show('label', `we:Column ( ${LOCAL('hit', false)}, html:label ( TEXT "Press for more", ${WINDOW()} ), html:div ( ON ( EVENT click, DO ( ${SET('hit', true)} ) ), we:iframe ( ${P('src', FILM)} ) ), IF ( TEST <local/hit>, THEN ( we:text ( TEXT "it heard" ) ) ) )`);
  await line.first().waitFor();
  await page.waitForTimeout(800);
  await page.getByText('Press for more').click({ position: { x: 5, y: 5 } });
  await page.waitForTimeout(200);
  ok('a label around it presses nothing in it', (await line.count()) === 2 && !(await over.count()) && !(await dialog.count()), [await line.count(), await over.count(), await dialog.count()]);
  await w.say('no', line.nth(1));
  ok('and the view does not hear what is pressed there', !(await w.probe.getByText('it heard').count()));

  // A script presses, as far as anything could.
  await line.first().evaluate((e) => e.shadowRoot.querySelector('[name=always]').click());
  ok('a press that is not from a hand is none', (await line.count()) === 1 && !(await over.count()));

  // Right after it came up under the pointer.
  await w.show('sudden', `we:Column ( ${LOCAL('on', false)}, we:button ( ON ( EVENT click, DO ( ${SET('on', true)} ) ), TEXT "Go" ), IF ( TEST <local/on>, THEN ( ${WINDOW()} ) ) )`);
  await w.probe.locator('we-button').click();
  await line.waitFor();
  await line.locator('[name=do]').click();
  await page.waitForTimeout(100);
  ok('a line that came just now is asked about once more', (await dialog.count()) === 1 && !(await over.count()));
  await page.waitForTimeout(100);
  await dialog.locator('[name=do]').click();
  await over.waitFor().catch(() => {});
  ok('and a yes there is a yes', (await over.count()) === 1);
  await w.context.close();
}
async function sheets(browser, ok) {
  const w = await world(browser);
  const { page, line, over, dialog } = w;
  // It is there from the beginning, and comes back when it is closed.
  await w.show('again', `we:Column ( ${LOCAL('open', true)}, IF ( TEST <local/open>, THEN ( we:modal ( PROP ( NAME close, DO ( ${SET('open', false)}, ${SET('open', true)} ) ), TEXT "Press Continue" ) ) ) )`);
  await line.waitFor();
  await w.say('always');
  await over.waitFor();
  await page.keyboard.press('Escape');
  await page.waitForTimeout(1200);
  ok('a view that opens it again when it is closed does not get it open', !(await over.count()) && (await w.probe.locator('[data-asks=small] [name=open]').count()) === 1);
  await w.begin();
  await page.evaluate(([s, space, view]) => { window.browser.world.hold(s, space); window.browser.install(s, view, {}, true); }, ['again', SPACE('again'), VIEW(`we:Column ( ${LOCAL('open', true)}, IF ( TEST <local/open>, THEN ( we:modal ( PROP ( NAME close, DO ( ${SET('open', false)}, ${SET('open', true)} ) ), TEXT "Press Continue" ) ) ) )`)]);
  await w.look();
  const open = w.probe.locator('[data-asks=small] [name=open]');
  await open.waitFor();
  ok('with “Always” it is not asked again after a reload, and it still does not come by itself', !(await line.count()) && !(await over.count()));
  await open.click();
  await over.waitFor();
  ok('one press opens it', (await over.count()) === 1);
  // Under About it is taken back, and the open one goes.
  await page.keyboard.press('Escape');
  const grants = await page.evaluate(() => { window.browser.panel.toggle(true); window.browser.panel.look(); return [...document.querySelectorAll('.about .grant')].map((g) => g.innerText.replace(/\s+/g, ' ')); });
  ok('it stands under About, in words', grants.length === 1 && /^P: open windows over this page ?Ask again$/.test(grants[0]), grants);
  await page.evaluate(() => document.querySelector('.about .grant button').click());
  await line.waitFor().catch(() => {});
  ok('taken back there, the view asks again at once', (await line.count()) === 1);
  await w.say('always');
  await over.waitFor().catch(() => {});
  await page.keyboard.press('Escape');
  // Another text of the same view, and the same text in another place.
  await w.show('again', `we:Column ( we:text ( TEXT "changed" ), ${WINDOW()} )`);
  await line.waitFor().catch(() => {});
  ok('a view that changed asks again', (await line.count()) === 1);
  await w.show('elsewhere', `we:Column ( ${LOCAL('open', true)}, IF ( TEST <local/open>, THEN ( we:modal ( PROP ( NAME close, DO ( ${SET('open', false)}, ${SET('open', true)} ) ), TEXT "Press Continue" ) ) ) )`);
  await line.waitFor().catch(() => {});
  ok('and the same view in another place does', (await line.count()) === 1);

  // The browser's own question comes while it is open.
  await w.show('writes', WINDOW(`we:button ( ON ( EVENT click, DO ( SEND ( OP record.create, ARGS ( ARG Plant, ARG ( OBJECT ( ENTRY ( NAME title, VALUE "Rose" ) ) ) ) ) ) ), TEXT "Add" )`));
  await line.waitFor();
  await w.say('do');
  await over.waitFor().catch(() => {});
  await over.locator('we-button', { hasText: 'Add' }).click();
  await dialog.waitFor().catch(() => {});
  const whose = await page.evaluate(() => { const d = document.querySelector('dialog.trust'); if (!d) return; const r = d.getBoundingClientRect(); return { free: [0.05, 0.5, 0.95].every((k) => d.contains(document.elementFromPoint(r.x + r.width * k, r.y + r.height / 2))), says: d.querySelector('.sentence').textContent, sheet: document.elementFromPoint(document.querySelector('.theirs header').getBoundingClientRect().x + 30, document.querySelector('.theirs header').getBoundingClientRect().y + 10) === d }; });
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  ok('what is pressed in the sheet is asked about as ever: over the sheet, and with Esc first', whose?.free && whose.sheet && /adds a new plant/.test(whose.says) && !(await dialog.count()) && (await over.count()) === 1, [whose, await dialog.count(), await over.count()]);
  await page.evaluate(() => window.browser.plane.go(['home']));
  await w.settled();
  ok('it goes when one leaves the view', !(await over.count()));
  await w.context.close();
}
async function answers(browser, ok) {
  const w = await world(browser);
  const { page, line, asked } = w;
  const MAP = `we:location-picker ( ${P('height', '60px')} )`;
  await w.show('many', `we:Column ( ${Array(10).fill(MAP).join(', ')}, we:iframe ( ${P('src', FILM)} ) )`);
  await line.first().waitFor();
  ok('ten of one part are one question, and another part is another', (await line.count()) === 2 && (await page.locator('[data-asks=small] [name=show]').count()) === 9, [await line.count()]);
  const third = page.locator('[data-asks=small] [name=show]').nth(3);
  await third.click();
  ok('the question can be had at any of them', (await line.count()) === 2 && (await line.first().evaluate((e) => [...e.parentElement.children].indexOf(e))) === 4, await line.first().evaluate((e) => [...e.parentElement.children].indexOf(e)));
  await w.say('no');
  ok('no is a small line at each, and nothing was loaded', (await line.count()) === 1 && (await page.locator('[data-asks=small] [name=again]').count()) === 10 && !asked.length, asked);
  await page.evaluate(() => window.browser.plane.go(['home']));
  await w.settled();
  await w.look();
  await page.locator('[data-asks=small] [name=again]').first().waitFor().catch(() => {});
  ok('it is not asked again on the way back', (await page.locator('[data-asks=small] [name=again]').count()) === 10);
  await page.locator('[data-asks=small] [name=again]').first().click();
  ok('and the line can be pressed again', (await line.count()) === 2);
  await w.say('do');
  ok('one yes counts for all ten', (await page.locator('.frame.current we-location-picker').count()) === 10 && (await line.count()) === 1);
  // A sound that is sent on to this machine.
  await w.show('moved', `we:AudioVisualiser ( ${P('src', 'https://sounds.example/moved.wav')} )`);
  await line.waitFor();
  await w.say('do');
  ok('a sound that leads on to this machine is not followed', await page.getByText('This sound did not come').waitFor().then(() => true, () => false));

  // With the keys alone, and by what is read out.
  await w.show('keys', WINDOW());
  await line.waitFor();
  const group = page.getByRole('group', { name: /Coasys Browser asks/ });
  ok('it is read out as a group with three buttons, each with the sentence', (await group.getByRole('button').count()) === 3 && /open windows over this page/.test(await group.getByRole('button').first().evaluate((b) => b.getRootNode().getElementById(b.getAttribute('aria-describedby')).textContent)) && (await page.waitForFunction(() => [...document.querySelectorAll('[role=status]')].some((e) => /asks: This view wants to open windows/.test(e.textContent))).then(() => true, () => false)));
  await page.waitForTimeout(700);
  await line.evaluate((e) => { const b = document.createElement('button'); b.id = 'before'; e.before(b); b.focus(); });
  await page.keyboard.press('Tab');
  const first = await line.evaluate((e) => e.shadowRoot.activeElement?.name);
  await page.keyboard.press('Tab');
  await page.keyboard.press('Tab');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  const again = await page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(800);
  const back = await page.evaluate(() => document.activeElement?.shadowRoot?.activeElement?.name);
  await page.keyboard.press('Enter');
  await w.over.waitFor().catch(() => {});
  await page.keyboard.press('Tab');
  const close = await page.evaluate(() => document.activeElement?.name);
  await page.keyboard.press('Enter');
  await page.waitForTimeout(100);
  ok('with the keys alone: Tab to it, no, again, yes, and closed', first === 'do' && again === 'again' && back === 'do' && close === 'close' && !(await w.over.count()), [first, again, back, close, await w.over.count()]);
  await w.context.close();
}
async function phone(browser, ok) {
  const w = await world(browser, { viewport: { width: 360, height: 720 }, hasTouch: true, isMobile: true });
  const { page, line, over } = w;
  await w.show('phone', `we:Column ( ${P('p', '300')}, ${WINDOW(OUT)} )`);
  await line.waitFor();
  await page.waitForTimeout(1500);
  const at = await line.evaluate((e) => { const r = e.getBoundingClientRect(); return { fits: r.x >= 0 && r.right <= innerWidth && e.scrollWidth <= e.clientWidth, low: Math.min(...[...e.shadowRoot.querySelectorAll('button')].map((b) => b.getBoundingClientRect().height)) }; });
  ok('on a phone the line fits, and a thumb finds its buttons', at.fits && at.low >= 40, at);
  await line.locator('[name=do]').tap();
  await over.waitFor().catch(() => {});
  const sheet = await sheetOf(page);
  ok('and the sheet has its mark, between the bar and the line at the bottom', marked(sheet), sheet);
  await over.locator('header [name=close]').tap();
  await page.waitForTimeout(100);
  ok('and closes', !(await over.count()));
  await w.context.close();
}

export async function harmOfParts(browser, ok) {
  const some = (all, of) => { const list = all.map((c, n) => [n, ...c]); const size = Math.ceil(list.length / of); return Array.from({ length: of }, (_, i) => list.slice(i * size, (i + 1) * size)); };
  const plain = some([...KEPT, ...NEVER, ...OPEN], 2);
  await Promise.all([true, false].flatMap((bypass) => [...plain.map((part) => run(browser, ok, bypass, part)), runAsked(browser, ok, bypass, some(ASKED, 1)[0])]));
  await Promise.all([...some(TRICKS, 2).map((part) => tricks(browser, ok, part)), dressed(browser, ok), sheets(browser, ok), answers(browser, ok), phone(browser, ok)]);
  ok('nothing else on this machine was asked for anything', reached === 0, reached);
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { ok, end } = counter();
  const browser = await launch();
  await harmOfParts(browser, ok);
  await browser.close();
  end();
}
