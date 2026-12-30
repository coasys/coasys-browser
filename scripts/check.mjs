/** Uses the page as a person would, and checks what it shows. The page has to be served: `scripts/serve.sh`. */
import { port } from './lib.mjs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(new URL('../web/package.json', import.meta.url))('playwright');
const browser = await chromium.launch({ executablePath: '/usr/bin/chromium', args: ['--use-gl=angle', '--use-angle=gl-egl', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
await page.addInitScript(() => { try { localStorage.setItem('ways', 'old'); } catch {} });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
/** What the content policy stopped. */
/** What the page said was too much to work out. */
await page.addInitScript(() => { window.limits = []; new MutationObserver(() => { for (const e of document.querySelectorAll('.short')) if (/too much/.test(e.textContent)) window.limits.push(e.parentElement?.closest('.frame')?.dataset.path); }).observe(document, { childList: true, subtree: true }); });
await page.addInitScript(() => { window.stopped = []; document.addEventListener('securitypolicyviolation', (e) => window.stopped.push(`${e.violatedDirective} ${e.blockedURI}`)); });
let bad = 0;
const ok = (what, yes, seen = '') => { console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}${yes ? '' : `  saw: ${String(seen).slice(0, 300)}`}`); if (!yes) bad++; };
const settle = async (ms = 200) => { await page.waitForFunction(() => window.browser?.plane.settled(), null, { timeout: 60000 }); await page.waitForTimeout(ms); };
const at = () => page.evaluate(() => window.browser.plane.currentPath.join(' > '));
const inFrame = page.locator('.frame.current .rect');
const text = async () => (await inFrame.innerText()).replace(/\s+/g, ' ');
const middle = (id) => page.evaluate((i) => { const f = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path.endsWith(`/${i}`)); const b = f.querySelector('.disc').getBoundingClientRect(); return [b.x + b.width / 2, b.y + b.height / 2, b.width]; }, id);
/** The bar has no button for it: a view stands at its place on the map. */
const view = () => page.evaluate(() => window.browser.mode('view'));
const into = async (id) => { const [x, y] = await middle(id); await page.mouse.dblclick(x, y); await settle(); };
/** The tree of a level as it is stands in the panel beside it. */
const raw = async () => { await page.evaluate(() => window.browser.open('about')); await page.locator('.about [data-raw]').click(); await page.evaluate(() => window.browser.open('')); };
const bar = (label) => page.locator('.bar').getByText(label, { exact: true }).first();

await page.goto(`http://127.0.0.1:${port()}/`);
await settle(800);
ok('starts at level 0, where only what is mine is, and a place with ten examples', (await page.evaluate(() => [window.browser.world.links('home').map((l) => l.child).join(), window.browser.world.links('examples|').length].join())) === 'examples|,10');
await into('examples|');

await into('coasys|');
ok('a double click goes in', (await at()) === 'home > examples| > coasys|', await at());
ok('the template draws the feed', (await text()).includes('The roofer can come on Monday') || (await text()).includes('Yes please.'), await text());
const box = await inFrame.boundingBox();
ok('at rest it is at scale 1, on whole pixels', Number.isInteger(box.x) && Number.isInteger(box.y) && box.width === 1600, JSON.stringify(box));
await inFrame.getByText('Space canvas', { exact: true }).first().click();
await page.waitForTimeout(500);
ok('the sidebar changes the page', (await text()).includes('Call the roofer'), await text());
await inFrame.getByText('All', { exact: true }).last().click();
await page.waitForTimeout(300);
ok('a graph without data says so', (await text()).includes('not in the prototype'), await text());

await page.locator('.viewswitch').getByText('Canvas', { exact: true }).first().click();
await settle();
ok('data view: groups as circles', (await page.evaluate(() => window.browser.world.links('coasys|').length)) > 8);
await into('coasys|ActionItem');
await into('coasys|action-0-0-1');
await into('coasys|topic-0');
ok('five levels deep, through a reference', (await at()) === 'home > examples| > coasys| > coasys|ActionItem > coasys|action-0-0-1 > coasys|topic-0', await at());
ok('one crumb per level', (await page.locator('.bar').innerText()).replace(/\s+/g, ' ').includes('Lantern Commons › Action Item ›'), await page.locator('.bar').innerText());
await raw();
await settle();
ok('raw prints the tree', /^RECORD topic-0 OF DiscussionTopic title "Roof of the hall"/.test(await text()), await text());
await view();
await settle();
ok('a record gets the view for records', (await text()).includes('Roof of the hall') && !(await text()).startsWith('RECORD'), await text());
await page.keyboard.press('Escape');
await settle();
ok('Esc goes out one level', (await at()).endsWith('coasys|action-0-0-1'), await at());
await bar('Lantern Commons').click();
await settle();
ok('a crumb goes to its level', (await at()) === 'home > examples| > coasys|', await at());
await page.keyboard.press('Alt+ArrowLeft');
await settle();
ok('back goes where one was', (await at()).endsWith('coasys|action-0-0-1'), await at());
await page.locator('.bar we-button').first().click();
await settle();
ok('the logo goes to the start', (await at()) === 'home', await at());
await into('examples|');

const [px, py] = await middle('circle|Poll');
await page.mouse.move(px, py);
for (let i = 0; i < 14; i++) { await page.mouse.wheel(0, -120); await page.waitForTimeout(16); }
await settle(300);
ok('the wheel goes in where the pointer is', (await at()) === 'home > examples| > circle|Poll', await at());
await page.getByText('yes · 2').click();
ok('a vote counts', (await text()).includes('yes · 3'), await text());
await page.getByText('no · 0').click();
ok('a second press moves it', /yes · 2 no · 1/.test(await text()), await text());
await inFrame.locator('we-input input').first().fill('One more?');
await inFrame.getByText('Ask', { exact: true }).click();
ok('a new question is there', (await text()).includes('One more?'), await text());
await page.locator('.viewswitch').getByText('Canvas', { exact: true }).first().click();
await settle();
ok('and in the data view of the same level', (await page.evaluate(() => window.browser.world.links('circle|Poll').length)) === 4);
await page.mouse.dblclick(60, 480);
await settle();
ok('a double click beside the circle goes out', (await at()) === 'home > examples|', await at());

await into('tool-library|');
await inFrame.getByText('Borrow', { exact: true }).first().click();
await page.waitForTimeout(200);
await inFrame.getByText('My loans', { exact: true }).click();
await page.waitForTimeout(300);
ok('a ported template writes: the borrowed thing is under My loans', (await text()).includes('Camping stove'), await text());
ok('the content policy stops nothing the page needs', (await page.evaluate(() => window.stopped.length)) === 0, await page.evaluate(() => window.stopped.join()));

// ---- a source whose answer to "what changed" can not be read ----
const warned = [];
page.on('console', (m) => /can not be read/.test(m.text()) && warned.push(m.text()));
const redrawn = await page.evaluate(() => {
  const { engine } = window.browser;
  let [title, changes, asked] = ['Before', '[1,[]]', 0];
  const node = (s, v, ...c) => [s, v, false, c];
  engine.addPort('broken', { open: () => (asked++, JSON.stringify(node('GROUP', null, node('NAME', 'Thing'), node('OF', 'Thing'), node('COUNT', 1), node('RECORD', 'a', node('OF', 'Thing'), node('title', title))))), act: () => 'null', changes: () => changes });
  engine.addView('broken', 'VIEW\n  FORMAT 1\n  USES ( PREFIX html, ADDRESS builtin:html )\n  BODY\n    html:div\n      ASK ( NAME things, OF ( VALUE Thing ) )\n      EACH\n        ITEMS <local/things>\n        AS thing\n        html:div ( TEXT <thing/title> )');
  const id = engine.mount('broken', 'broken', '', '/');
  const first = engine.flush(id) ?? '';
  const before = asked;
  title = 'After';
  changes = 'oh no';
  const second = engine.flush(id) ?? '';
  engine.flush(id);
  engine.unmount(id);
  engine.dropSource('broken');
  return [first.includes('Before'), second.includes('After'), asked > before];
}).catch((e) => String(e));
ok('changes that can not be read: all is read again, and it is said once', JSON.stringify(redrawn) === '[true,true,true]' && warned.length === 1, JSON.stringify([redrawn, warned]));

ok('no view here comes to a limit of the engine', !(await page.evaluate(() => window.limits.length)), await page.evaluate(() => window.limits.join()));

// ---- a view that means harm ----
await page.goto(`http://127.0.0.1:${port()}/`);
await settle(800);
await page.evaluate(() => {
  const prop = (name, value) => `PROP ( NAME ${name}, VALUE ${JSON.stringify(value)} )`;
  const bad = [prop('onclick', 'window.harm=1'), prop('onmouseover', 'window.harm=1'), prop('innerHTML', '<img src=x onerror="window.harm=1">'), prop('srcdoc', '<script>parent.harm=1</script>'), 'PROP ( NAME styles, OBJECT ( ENTRY ( NAME background, VALUE "url(http://127.0.0.1:9/reached)" ), ENTRY ( NAME color, VALUE "rgb(1, 2, 3)" ) ) )', prop('data-bad', 'yes')].join(', ');
  const names = [prop('class', 'frame'), prop('id', 'app'), prop('contenteditable', 'true')].join(', ');
  window.browser.engine.addView('polls', `VIEW
  FORMAT 1
  USES ( PREFIX we, ADDRESS builtin:we )
  USES ( PREFIX html, ADDRESS builtin:html )
  BODY
    we:Column ( ${bad}, TEXT "column" )
    we:text ( ${bad}, TEXT "element" )
    html:div ( ${bad}, ${names}, TEXT "native" )
    html:a ( ${prop('href', 'java\tscript:window.harm=1')}, ${prop('data-link', 'yes')}, TEXT "link" )
    we:link ( ${prop('href', 'java\tscript:window.harm=1')}, ${prop('data-link', 'yes')}, TEXT "we link" )
    html:a ( ${prop('href', 'https://coasys.org/')}, ${prop('data-good', 'yes')}, TEXT "good" )`);
});
await into('examples|');
await into('circle|Poll');
// Mounted once more, as the view it is now.
await page.locator('.viewswitch').getByText('Canvas', { exact: true }).first().click();
await settle(400);
await view();
await settle(400);
for (const text of ['column', 'element', 'native', 'link', 'we link']) await inFrame.getByText(text, { exact: true }).first().click({ timeout: 3000 });
await page.waitForTimeout(400);
ok('a view brings no code: no handler text, no markup, no address that is code', (await page.evaluate(() => window.harm)) === undefined && (await inFrame.locator('img, script, iframe').count()) === 0 && (await at()) === 'home > examples| > circle|Poll', await inFrame.innerHTML());
const native = inFrame.locator('div[data-bad]', { hasText: 'native' });
ok('a native element is given names of the list only, and a style that asks for nothing', (await native.evaluate((e) => e.getAttributeNames().sort().join())) === 'data-bad,style' && (await native.getAttribute('style')).trim() === 'color: rgb(1, 2, 3);', await native.evaluate((e) => e.outerHTML));
ok('an address that is one stays', (await inFrame.locator('[data-good]').getAttribute('href')) === 'https://coasys.org/');
ok('and it did not take the content policy to stop that', (await page.evaluate(() => window.stopped.length)) === 0, await page.evaluate(() => window.stopped.join()));
// A view that would stand still for years.
await page.evaluate(() => window.browser.engine.addView('polls', `VIEW\n  FORMAT 1\n  USES ( PREFIX we, ADDRESS builtin:we )\n  BODY\n    we:Column\n      LOCAL ( FIELD ( NAME n, TYPE array, INITIAL ( LIST ( ${Array.from({ length: 200 }, (_, i) => `VALUE ${i}`).join(', ')} ) ) ) )\n      we:text ( TEXT ( EXPR "count(${'local.n.filter(x, '.repeat(6)}false${')'.repeat(6)})" ) )\n      we:text ( TEXT ( EXPR "${'count(local.n.filter(x, '.repeat(6)}1 > 2${') )'.repeat(6)}" ) )\n      we:text ( TEXT "the rest" )`));
const began = Date.now();
await page.locator('.viewswitch').getByText('Canvas', { exact: true }).first().click();
await settle(400);
await view();
await settle(400);
ok('what takes too much is left out, the rest is there and the page says so', (await text()).includes('the rest') && (await page.locator('.frame.current .short').innerText().catch(() => '')).includes('takes too much to work out') && Date.now() - began < 15000, [Date.now() - began, await text()]);
const inline = await page.evaluate(() => { const s = document.createElement('script'); s.textContent = 'window.harm = 1'; document.body.append(s); return [window.harm, window.stopped.length]; });
await page.waitForTimeout(100);
ok('which stops a script in the page itself', inline[0] === undefined && (await page.evaluate(() => window.stopped.some((s) => /^script-src/.test(s)))), inline);
ok('no page errors', errors.length === 0, errors[0]);
await browser.close();
process.exit(bad ? 1 : 0);
