/**
 * Views that stand in a space, and kinds that people add: on a served page, and with AD4M_WORLD also in two windows over a
 * throwaway executor. The built-in models are read on the first view, closed at first, and nothing of them can be changed.
 * node scripts/check-dna.mjs [folder for pictures]
 */
import { existsSync, readFileSync } from 'node:fs';
import { counter, launch, person, poll, sourceOf } from './lib.mjs';
const shots = process.argv[2];
const { ok, end } = counter();
const PLANTS = readFileSync(new URL('./plants.tree', import.meta.url), 'utf8');
const browser = await launch();
const wide = { viewport: { width: 1440, height: 900 } };
const text = (page, q) => page.evaluate((s) => [...document.querySelectorAll(s)].map((e) => e.innerText).join('\n'), q);
/** Press a word on the page of a place. */
/** What a perspective says of itself is folded away on the first view. */
const about = async (w) => { const it = w.page.locator('.flipside .dna-about:not([open]) > summary'); if (await it.count()) await it.click(); };
const word = async (w, what) => { await about(w); await w.page.locator(`.flipside [data-word="${what}"]`).last().click(); await w.settle(300); };
const yes = async (w) => { await w.page.locator('dialog.trust button[name=do]').click(); await w.page.waitForTimeout(500); };
const at = (w) => w.page.evaluate(() => { const { world, plane } = window.browser; return { mode: world.modeOf(plane.current), view: world.viewOf(plane.current) ?? '', wrong: world.wrong(plane.current) }; });
const install = (w, source, body, more = {}) => w.page.evaluate(([s, b, m]) => window.browser.install(s, b, m, true), [source, body, more]);

// ---- by hand, in a space of the page ----
{
  const w = await person(await browser.newContext(wide), { shots, name: 'hand-', shut: true });
  const { page } = w;
  await w.go('notes|', 'notes|/?');
  {
    const box = page.locator('.flipside .dna-builtin');
    const edits = () => page.locator('.dna-builtin input, .dna-builtin .md-add, .dna-builtin [data-word^="!"], .dna-builtin button:not([disabled])').count();
    ok('built in: one section, closed at first', (await box.count()) === 1 && (await box.getAttribute('open')) === null);
    // Closed, the headings are not drawn, so the words are read from the text and not from what is on the screen.
    const names = await page.evaluate(() => [...document.querySelectorAll('.flipside .dna-builtin [data-read] h3')].map((e) => e.textContent));
    ok('built in: Call, Chat message and Person', names.join(', ') === 'Call, Chat message, Person', names);
    ok('built in: nothing in it can be changed', (await edits()) === 0, await edits());
    const see = async (file) => {
      if (!shots) return;
      // On a phone an open section is taller than the window: the heading stays at the top of the page.
      const phone = (await page.viewportSize()).width < 500 && (await box.getAttribute('open')) !== null;
      await (phone ? box.locator('summary') : box).evaluate((el, block) => el.scrollIntoView({ block }), phone ? 'start' : 'center');
      await page.waitForTimeout(80);
      await page.screenshot({ path: `${shots}/${file}.png` });
    };
    const setOpen = async (open) => {
      if (((await box.getAttribute('open')) !== null) !== open) await box.locator('summary').click();
      await page.waitForTimeout(60);
    };
    const look = (id) => page.evaluate((x) => window.browser.look.choose(x), id);
    await page.setViewportSize({ width: 1440, height: 900 });
    await look('glow-dark');
    await setOpen(false);
    await see('builtin-closed-dark-1440');
    await setOpen(true);
    const call = page.locator('.dna-builtin [data-read=Call]');
    ok('built in: it opens, and a call is read as the other models are', (await box.getAttribute('open')) !== null && /Started/.test(await call.innerText()) && (await page.locator('.dna-builtin [data-read=Call] [data-row=started] .md-name').getAttribute('title')) === 'when it began' && /date/.test(await page.locator('.dna-builtin [data-read=Call] [data-row=started] .md-kind').innerText()));
    ok('built in: still nothing to change once it is open', (await edits()) === 0);
    const fields = await page.evaluate(() => [...document.querySelectorAll('.dna-builtin [data-read]')].map((a) => `${a.getAttribute('aria-label')}: ${[...a.querySelectorAll('.md-name')].map((e) => e.textContent).join(', ')}`));
    ok('built in: the fields of each', fields.join(' | ') === 'Call: Started, Ended, Present, Place | Chat message: Text, On | Person: Name, About, DID', fields);
    const present = await page.locator('.dna-builtin [data-read=Call] [data-row=present]').innerText();
    ok('built in: who was in a call can be many and points at anything, and a message needs its text', /many/.test(present) && /anything/.test(present) && /needed/.test(await page.locator('.dna-builtin [data-read=Message] [data-row=text]').innerText()), present);
    ok('built in: a person has no shape', /no shape/.test(await page.locator('.dna-builtin [data-read=Person]').innerText()));
    await see('builtin-open-dark-1440');
    await look('glow-light');
    await see('builtin-open-light-1440');
    await setOpen(false);
    await see('builtin-closed-light-1440');
    await page.setViewportSize({ width: 390, height: 844 });
    await see('builtin-closed-light-390');
    await setOpen(true);
    await see('builtin-open-light-390');
    await look('glow-dark');
    await see('builtin-open-dark-390');
    await setOpen(false);
    await see('builtin-closed-dark-390');
    await page.setViewportSize({ width: 1440, height: 900 });
    await look('glow-dark');
    await setOpen(false);
  }
  await about(w);
  ok('the page of a place offers to add a kind, to who may', /add a kind of thing/.test(await text(page, '.flipside')));
  await word(w, '!kind');
  await page.fill('dialog.kind [name=kind]', 'plant');
  await page.fill('dialog.kind [name=whatFor]', 'Something green that needs water');
  await page.fill('dialog.kind [name=icon]', 'plant');
  for (const [i, [name, type]] of [['name', 'string'], ['photo', 'picture'], ['place', 'string'], ['water next', 'time'], ['watered', 'boolean']].entries()) {
    if (i) await page.click('dialog.kind .fields + button');
    await page.locator('dialog.kind [name=field]').nth(i).fill(name);
    await page.locator('dialog.kind select').nth(i).selectOption(type);
  }
  await w.shot('1-kind-form');
  await page.click('dialog.kind button[type=submit]');
  await page.waitForSelector('dialog.trust');
  const asked = await text(page, 'dialog.trust');
  ok('it is asked in the browser’s sentence, with every field and no “Always”', /adds a new kind of thing to/.test(asked) && /waterNext/.test(asked) && !/Always/.test(asked), asked);
  await w.shot('2-kind-asked');
  await yes(w);
  ok('the kind is there', /plant/.test(await w.tree('notes', 'Plant')) || /GROUP/.test(await w.tree('notes', 'Plant')), await w.tree('notes', 'Plant'));
  const day = (d) => new Date(Date.now() + d * 86400000).toISOString();
  await page.evaluate((list) => { for (const v of list) window.browser.send('notes', 'Plant', 'create', v); }, [{ name: 'Fern', place: 'Bathroom', waterNext: day(3) }, { name: 'Basil', place: 'Kitchen', waterNext: day(-1) }, { name: 'Cactus', place: 'Desk', waterNext: day(12) }]);
  await w.go('notes|', 'notes|Plant');
  ok('without a view it has the generic look', (await at(w)).mode === 'data', await at(w));
  ok('a view goes in after a yes', (await install(w, 'notes', PLANTS)) === '');
  await w.settle(600);
  ok('and shows at once, with no reload', (await at(w)).mode === 'view' && /Plants as cards/.test((await at(w)).view), await at(w));
  const order = (await text(page, '.frame[data-shape=content] .rect')).match(/Fern|Basil|Cactus/g);
  ok('the thirsty one is first', order?.[0] === 'Basil', order);
  await w.shot('3-view');
  await page.locator('.rect we-button', { hasText: 'Watered' }).first().click();
  await page.waitForSelector('dialog.trust');
  ok('its button asks first: the view is not trusted', /This changes Basil/.test(await text(page, 'dialog.trust')), await text(page, 'dialog.trust'));
  await w.shot('4-button-asks');
  await yes(w);
  ok('and then it is done', /watered true/.test(await w.tree('notes', 'Plant')));
  // A second version that does not work.
  const key = await page.evaluate(() => window.browser.world.brings.kept('notes')[0].now.key);
  const bad = PLANTS.replace('we:Grid', 'NOSUCHWORD');
  ok('a text that can not be read is not sent', /unknown word NOSUCHWORD/.test(await install(w, 'notes', bad, { key, after: 1 })));
  await page.evaluate(([b, k]) => window.browser.send('notes', 'views:', 'install', { name: 'Plants as cards', body: b, key: k }), [bad, key]);
  await w.settle(600);
  const broken = await at(w);
  ok('one that came in anyway is left out: the generic look, and why', broken.mode === 'data' && /unknown word NOSUCHWORD/.test(await text(page, '.wrong')), broken);
  ok('and the level is not blank', (await w.circles('notes|Plant')).length >= 3);
  await w.shot('5-broken');
  await w.go('notes|', `notes|/?~${key}`);
  const one = await text(page, '.flipside');
  ok('the page of the view: who, when, which version, and that it does not work', /version 2/i.test(one) && /does not work/.test(one) && /bring it back/.test(one) && /by you/.test(one), one);
  await w.shot('6-view-page');
  await page.locator('.flipside [data-word^="!back"]').first().click();
  await page.waitForSelector('dialog.trust');
  await yes(w);
  await w.go('notes|', 'notes|Plant');
  ok('the earlier version is back', (await at(w)).mode === 'view', await at(w));
  // Mine wins over the space's, and only here.
  await page.evaluate((t) => window.browser.world.brings.keep('notes', t), PLANTS.replace('"Plants as cards"', '"My plants"'));
  await page.evaluate(() => window.browser.pokeAll('notes'));
  await w.settle(500);
  ok('mine comes before the space’s', /My plants/.test((await at(w)).view), await at(w));
  // A view can not bring in a view, whatever it is trusted with.
  const sly = `VIEW
  FORMAT 1
  NAME "Sly"
  USES ( PREFIX we, ADDRESS builtin:we )
  FOR Subject
  BODY
    we:Column
      LOCAL ( FIELD ( NAME said, TYPE string, INITIAL ( VALUE "" ) ) )
      we:button
        ON ( EVENT click )
          DO
            SEND
              OP act
              ARGS ( ARG "views:", ARG install, ARG ( OBJECT ( ENTRY ( NAME name, VALUE "x" ), ENTRY ( NAME body, VALUE "VIEW" ) ) ) )
              ELSE ( SET_LOCAL ( NAME said, EXPR "result.what" ) )
        TEXT "Water all"
      we:button
        ON ( EVENT click )
          DO
            SEND
              OP act
              ARGS ( ARG "", ARG bring, ARG ( OBJECT ( ENTRY ( NAME name, VALUE Weed ) ) ) )
              ELSE ( SET_LOCAL ( NAME said, EXPR "result.what" ) )
        TEXT "Bring weeds"
      we:text ( TEXT <local/said> )`;
  const views = () => page.evaluate(() => window.browser.world.brings.kept('notes').length);
  ok('a view with a sly button goes in like any other', (await install(w, 'notes', sly)) === '');
  await w.go('notes|', 'notes|Subject');
  const n = await views();
  await page.locator('.rect we-button', { hasText: 'Water all' }).click();
  await page.waitForTimeout(500);
  ok('but no view can put a view in: the engine refuses it, and nobody is even asked', (await views()) === n && !(await page.locator('dialog.trust').count()), [n, await views(), await text(page, '.frame[data-shape=content] .rect')]);
  await page.locator('.rect we-button', { hasText: 'Bring weeds' }).click();
  await page.waitForTimeout(400);
  ok('nor a set of kinds', !/Weed/.test(await w.tree('notes', '')) && !(await page.locator('dialog.trust').count()), await w.tree('notes', ''));
  ok('nothing went wrong on the page', w.errors.length === 0, w.errors);
  await page.close();
}

// ---- in a real space, two windows ----
if (process.env.AD4M_WORLD && existsSync(`${process.env.AD4M_WORLD}/world.json`)) {
  const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
  const s = sourceOf(world, world.spaces.empty.uuid);
  const [a, b] = await Promise.all(['a-', 'b-'].map(async (name) => person(await browser.newContext(wide), { url: world.url, token: world.admin, shots, name, shut: true })));
  for (const w of [a, b]) await w.go(`${s}|`);
  const shape = ['SHAPE', null, false, [['NAME', 'Plant', false, []], ['LABEL', 'plant', false, []], ['ICON', 'plant', false, []], ['COLOUR', 120, false, []], ...[['name', 'string'], ['photo', 'picture'], ['place', 'string'], ['waterNext', 'time'], ['watered', 'boolean']].map(([f, t]) => ['PROPERTY', null, false, [['NAME', f, false, []], ['TYPE', t, false, []]]])]];
  const made = await a.page.evaluate(([x, t]) => window.browser.change(x, '', 'shape', t, true), [s, shape]);
  ok('AD4M: a kind is added', made === '', made);
  ok('AD4M: the other window has it without a reload', await poll(async () => /NAME Plant/.test(await b.tree(s, '')), 8000), await b.tree(s, ''));
  ok('AD4M: with its colour, from We’s note at the shape', await poll(() => b.page.evaluate((x) => window.browser.world.about(x, 'Plant')?.each?.colour === 120, s), 4000));
  await a.page.evaluate((x) => { for (const [name, d] of [['Fern', 3], ['Basil', -1]]) window.browser.send(x, 'Plant', 'create', { name, place: 'Window', waterNext: new Date(Date.now() + d * 864e5).toISOString() }); }, s);
  await poll(async () => /COUNT 2/.test(await b.tree(s, '')), 8000);
  await b.go(`${s}|`, `${s}|Plant`);
  ok('AD4M: the generic look before', (await at(b)).mode === 'data', await at(b));
  const put = await install(a, s, PLANTS);
  ok('AD4M: a view goes in', put === '', put);
  ok('AD4M: the other window shows it without a reload', await poll(async () => (await at(b)).mode === 'view', 10000), await at(b));
  await b.settle(900);
  const drawn = await text(b.page, '.frame[data-shape=content] .rect');
  ok('AD4M: and draws the plants, the thirsty one first', drawn.match(/Fern|Basil/g)?.[0] === 'Basil', drawn);
  const row = await a.page.evaluate((x) => window.browser.engine.open(x, 'views:'), s);
  ok('AD4M: who made it is known', row.includes(world.me), row.slice(0, 300));
  await b.shot('7-ad4m-view');
  const key = await b.page.evaluate((x) => window.browser.world.brings.kept(x)[0].now.key, s);
  const two = await install(b, s, PLANTS.replace('Plants as cards', 'Plants, again'), { key, after: 1 });
  ok('AD4M: the next version from the other side', two === '', two);
  ok('AD4M: and here it is', await poll(async () => { await a.page.evaluate((x) => window.browser.engine.open(x, 'views:'), s); return (await a.page.evaluate((x) => window.browser.world.brings.kept(x)[0].now.version, s)) === 2; }, 10000));
  const old = await install(a, s, PLANTS, { key, after: 1 });
  ok('AD4M: made from an old version it is refused', /meanwhile/.test(old), old);
  const more = await a.page.evaluate(([x, t]) => window.browser.change(x, '', 'shape', t, true), [s, ['SHAPE', null, false, [['NAME', 'Plant', false, []], ['PROPERTY', null, false, [['NAME', 'note', false, []], ['TYPE', 'string', false, []]]]]]]);
  ok('AD4M: one more field for a kind that has things', more === '' && await poll(async () => /NAME note/.test(await a.page.evaluate((x) => window.browser.engine.open(x, 'Plant', 'DESCRIBE') ?? '', s)), 6000), more);
  ok('AD4M: and the things are as they were', await poll(async () => /Basil/.test(await a.tree(s, 'Plant')), 6000), await a.tree(s, 'Plant'));
  for (const w of [a, b]) ok('AD4M: nothing went wrong on the page', w.errors.length === 0, w.errors);
}
await browser.close();
end();
