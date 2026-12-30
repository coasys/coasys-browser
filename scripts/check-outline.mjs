/**
 * The outline is the tree the map has. Four levels, folded below the second, a thing with two parents under the one
 * the map uses, and no person, kind or message. A long list draws only the rows in sight.
 *
 *   PORT=… node scripts/check-outline.mjs [folder for pictures]
 */
import { counter, launch, person } from './lib.mjs';
process.env.WAYS = 'one';
const { ok, end } = counter();
const shots = process.argv[2];
const MESSAGE = 'https://coasys.org/sdna/talk#MessageShape';
const kind = (name, ...more) => `    SHAPE\n      NAME ${name}\n${more.map((m) => `      ${m}\n`).join('')}      PROPERTY ( NAME title, TYPE string, REQUIRED )\n`;
const plot = kind('Plot', 'LABEL "plot"', 'ICON tree', 'COLOUR 155', 'RELATION ( NAME part_of, SHAPE Plot )', 'RELATION ( NAME also, SHAPE Plot )', 'ARRANGE ( MODE tree, FOLLOW ( REL Plot.part_of ), FOLLOW ( REL Plot.also ) )');
const grove = `NEIGHBOURHOOD grove
  NAME "Grove"
  DNA
    MAY ( VALUE create, VALUE edit )
${plot}${kind('Person', 'LABEL "person"', 'ICON user', 'COLOUR 25')}${kind('Word', 'LABEL "message"', `IS "${MESSAGE}"`, 'ICON chat-circle')}  GROUP
    OF Plot
    RECORD oak ( title "Oak", AT 2026-06-01T10:00:00 )
    RECORD branch ( title "Branch", part_of <oak>, AT 2026-06-01T10:01:00 )
    RECORD twig ( title "Twig", part_of <branch>, AT 2026-06-01T10:02:00 )
    RECORD leaf ( title "Leaf", part_of <twig>, AT 2026-06-01T10:03:00 )
    RECORD vein ( title "Vein", part_of <leaf>, AT 2026-06-01T10:04:00 )
    RECORD stem ( title "Stem", part_of <vein>, AT 2026-06-01T10:05:00 )
    RECORD shared ( title "Shared", part_of <oak>, also <branch>, AT 2026-06-01T10:06:00 )
  GROUP
    OF Person
    RECORD ada ( title "Ada", AT 2026-06-01T11:00:00 )
  GROUP
    OF Word
    RECORD hi ( title "Hello", AT 2026-06-01T11:01:00 )
`;
const many = `NEIGHBOURHOOD many
  NAME "Many"
  DNA
    MAY ( VALUE create, VALUE edit )
${kind('Plot', 'LABEL "plot"')}  GROUP
    OF Plot
${Array.from({ length: 40 }, (_, i) => `    RECORD p${i} ( title "Pebble ${String(i + 1).padStart(2, '0')}", AT 2026-06-02T10:${String(i).padStart(2, '0')}:00 )`).join('\n')}
`;
const browser = await launch();
const open = async (viewport, name) => person(await browser.newContext({ viewport, hasTouch: viewport.width < 500, isMobile: viewport.width < 500 }), { shots, name, shut: true, strip: true });
const rowsOf = (page) => page.locator('.outline .o-row').evaluateAll((l) => l.map((r) => ({ at: Number(/\((\d+)/.exec(r.style.transform)?.[1] ?? 0), text: r.querySelector('.w')?.textContent ?? '', n: r.querySelector('small')?.textContent ?? '', deep: Number(r.style.getPropertyValue('--deep')), open: r.getAttribute('aria-expanded'), level: r.getAttribute('aria-level'), chosen: r.classList.contains('chosen') })).sort((a, b) => a.at - b.at));
const parentOf = (rows, name) => { const i = rows.findIndex((r) => r.text === name); if (i < 0) return ''; for (let j = i - 1; j >= 0; j--) if (rows[j].deep === rows[i].deep - 1) return rows[j].text; return ''; };
const inView = (name) => [...document.querySelectorAll('.outline .o-row')].some((r) => { if (r.querySelector('.w')?.textContent !== name) return false; const sc = document.querySelector('.outline .rows').getBoundingClientRect(); const b = r.getBoundingClientRect(); return b.height > 0 && b.top >= sc.top - 2 && b.bottom <= sc.bottom + 2 && r.classList.contains('chosen'); });

const p = await open({ width: 1440, height: 900 }, '1440-');
const { page } = p;
await page.evaluate((t) => window.browser.world.hold('grove', t), grove);
await p.go('grove|');
await page.evaluate(() => window.browser.open('outline'));
await p.settle(400);
const first = await rowsOf(page);
const onMap = await page.evaluate(() => { const m = window.browser.world.allOf('grove'); const named = (n) => m.things.find((t) => t.name === n); const parent = (n) => { const t = named(n); const i = m.things.indexOf(t); const up = m.by[i]; return up < 0 ? '' : m.things[up].name; }; return { ada: Boolean(named('Ada')), hello: Boolean(named('Hello')), shared: parent('Shared'), n: m.things.filter((t) => t.name === 'Shared').length }; });
const at = (n) => first.find((r) => r.text === n);
ok('the outline is open, and the bar, the view switch and the tools are still there', (await page.locator('.west .outline').isVisible()) && (await page.locator('.bar').isVisible()) && (await page.locator('.viewswitch').isVisible()) && (await page.locator('.tools').isVisible()), first.map((r) => r.text));
ok('four levels stand open down to the second, and the next is folded with a count', at('Oak')?.deep === 0 && at('Oak')?.level === '1' && at('Oak')?.open === 'true' && at('Branch')?.deep === 1 && at('Twig')?.deep === 2 && at('Twig')?.open === 'true' && at('Leaf')?.deep === 3 && at('Leaf')?.level === '4' && at('Leaf')?.open === 'false' && at('Leaf')?.n === '2' && !at('Vein') && !at('Stem'), first);
ok('a thing with two parents stands once, under the one the map uses', first.filter((r) => r.text === 'Shared').length === 1 && onMap.n === 1 && parentOf(first, 'Shared') === onMap.shared && onMap.shared !== '', { outline: parentOf(first, 'Shared'), map: onMap.shared });
ok('no kind, person or message is a row', !(await page.locator('.o-head').count()) && onMap.ada && !at('Ada') && !at('Hello') && !first.some((r) => /^(plot|person|message|word|task)$/i.test(r.text)), { onMap, texts: first.map((r) => r.text) });
await p.shot('dark');
await page.evaluate(() => window.browser.look.choose('glow-light'));
await page.waitForFunction(() => document.documentElement.dataset.look === 'glow-light');
await p.shot('light');
await page.evaluate(() => window.browser.look.choose('glow-dark'));

await page.locator('.outline .o-row', { has: page.locator('.w', { hasText: /^Leaf$/ }) }).locator('.arrow').click();
const opened = await rowsOf(page);
ok('opening the folded row shows the next level, and not the one under that', opened.some((r) => r.text === 'Vein' && r.deep === 4 && r.open === 'false' && r.n === '1') && !opened.some((r) => r.text === 'Stem'), opened);
await page.locator('.outline .o-row', { has: page.locator('.w', { hasText: /^Leaf$/ }) }).locator('.arrow').click();
await page.locator('.outline input').fill('Leaf');
await page.waitForTimeout(150);
const found = await rowsOf(page);
ok('a word finds that thing and not the whole tree', found.some((r) => r.text === 'Leaf') && !found.some((r) => r.text === 'Oak' || r.text === 'Vein' || r.text === 'Ada'), found);
await page.locator('.outline input').fill('');
await page.waitForTimeout(100);

const stem = await page.evaluate(() => { const t = window.browser.world.allOf('grove').things.find((x) => x.name === 'Stem'); window.browser.hands.choosing(t.id); return t.id; });
ok('the chosen thing is opened, in view, and marked', await page.waitForFunction(inView, 'Stem', { timeout: 4000 }).then(() => true, () => false) && (await rowsOf(page)).every((r) => !['Oak', 'Branch', 'Twig', 'Leaf', 'Vein'].includes(r.text) || r.open === 'true' || r.text === 'Stem') && (await page.locator('.outline .o-row.chosen .w').innerText()) === 'Stem', await rowsOf(page));
await p.shot('chosen');
ok('choosing did not leave the space', (await p.at()) === 'grove|' && stem.startsWith('grove|'), await p.at());

await page.evaluate((t) => window.browser.world.hold('many', t), many);
await p.go('many|');
await page.evaluate(() => window.browser.open('outline'));
await p.settle(400);
const stat = await page.evaluate(() => { const m = window.browser.world.allOf('many'); const kept = m.things.filter((t) => t.kind).length; const last = [...m.things].reverse().find((t) => t.kind); const drawn = document.querySelectorAll('.outline .o-row').length; const sc = document.querySelector('.outline .rows').getBoundingClientRect(); const seen = [...document.querySelectorAll('.outline .o-row')].some((r) => r.querySelector('.w')?.textContent === last.name && r.getBoundingClientRect().top < sc.bottom); window.browser.hands.choosing(last.id); return { kept, drawn, name: last.name, seen }; });
ok('a thousand would stay smooth: forty things draw only the rows in sight', stat.kept >= 40 && stat.drawn < stat.kept && stat.drawn <= 36 && !stat.seen, stat);
ok('the chosen thing is scrolled into view', await page.waitForFunction(inView, stat.name, { timeout: 4000 }).then(() => true, () => false) && (await page.locator('.outline .o-row').count()) < stat.kept, stat);
ok('no errors on the wide page', !p.errors.length, p.errors);
await page.context().close();

const phone = await open({ width: 390, height: 844 }, '390-');
await phone.page.evaluate((t) => window.browser.world.hold('grove', t), grove);
await phone.go('grove|');
await phone.page.evaluate(() => window.browser.open('outline'));
await phone.settle(400);
const narrow = await rowsOf(phone.page);
ok('phone: the same tree, in a sheet the width of the window', narrow.some((r) => r.text === 'Oak' && r.deep === 0) && narrow.some((r) => r.text === 'Leaf' && r.deep === 3 && r.n === '2') && !narrow.some((r) => r.text === 'Ada' || r.text === 'Vein') && (await phone.page.evaluate(() => { const r = document.querySelector('.west').getBoundingClientRect(); return r.width >= 380 && r.width <= 390; })), narrow);
await phone.shot('dark');
await phone.page.evaluate(() => window.browser.look.choose('glow-light'));
await phone.page.waitForFunction(() => document.documentElement.dataset.look === 'glow-light');
await phone.shot('light');
ok('phone: no errors', !phone.errors.length, phone.errors);
await browser.close();
end();
