/**
 * Places, over the test data: three spaces that are nothing but trees, what each core kind looks like, what can be made
 * there, its own fields, and its description as a place. The page has to be served: `scripts/serve.sh`.
 *
 *   PORT=… node scripts/check-places.mjs [folder for pictures]
 */
import { readFileSync } from 'node:fs';
import { counter, launch, person } from './lib.mjs';
const { ok, end } = counter();
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1600, height: 900 } });
const p = await person(context, { shots: process.argv[2] });
const { page } = p;
const kinds = () => page.locator('.tray:not([hidden]) .kinds button').allInnerTexts();
const look = (id) => page.evaluate((i) => { const f = document.querySelector(`.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`); return { look: f?.dataset.look, faces: f?.querySelectorAll('.faces span').length ?? 0, glow: f?.hasAttribute('data-glow') }; }, id);
const sentences = async () => (await page.locator('.frame.current [data-sentence]').allInnerTexts()).map((s) => s.replace(/\s+/g, ' ').trim());
const bar = (l) => page.locator('.bar').getByText(l, { exact: true }).first();
const data = (name) => readFileSync(new URL(`../trees/data/${name}.tree`, import.meta.url), 'utf8');

// ---- how a kind looks ----
await p.shot('01-start');
ok('a space of one\'s own is closed, a shared one a ring', (await look('notes|')).look === 'closed' && (await look('hall|')).look === 'ring' && (await look('shelf|')).look === 'ring');
ok('with the people that are known on it, and none where nobody is known', (await look('hall|')).faces === 5 && (await look('shelf|')).faces === 0 && (await look('coasys|')).faces === 0, [await look('hall|'), await look('coasys|')]);

// ---- three places, no code for any of them ----
const hello = () => page.locator('.hello').evaluate((e) => (e.hidden ? '' : e.textContent));
await p.go('notes|');
ok('the first time one comes in: one line, what the place is for', (await hello()) === 'What I want to remember, and what I am still thinking about', await hello());
ok('notes: two kinds to make, no call, no chat', (await kinds()).join() === 'note,subject' && (await page.locator('.bar [data-call]').count()) === 0 && !(await p.says()).shown, await kinds());
await p.shot('02-notes');
await p.go('hall|');
ok('a working group: five kinds, a call, a chat', (await kinds()).join() === 'task,poll,person,message,call' && (await page.locator('.bar [data-call]').count()) === 1 && (await p.says()).shown, [await kinds(), await p.says()]);
await p.shot('03-hall');
await p.go('shelf|');
ok('a library to read: the tray is empty and says so', (await kinds()).length === 0 && (await page.locator('.tray .say').innerText()) === 'You can only read here' && (await page.locator('.bar [data-call]').count()) === 0);
await p.shot('04-shelf');
await p.go('notes|');
ok('the second time nothing is said', (await hello()) === '');
await p.go('coasys|');
ok('a space that says nothing of itself promises nothing: no tray', (await page.locator('.tray').isHidden()));

// ---- a card, and its other side ----
await p.go('hall|', 'hall|Task');
ok('a group is soft, a record is a card', (await page.locator('.frame.current').getAttribute('data-look')) === 'soft' && (await look('hall|t-hooks')).look === 'card');
const turn = async (id) => { await page.evaluate((i) => document.querySelector(`.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`).querySelector('.turn').click(), id); await page.waitForTimeout(500); };
const back = (id) => page.evaluate((i) => document.querySelector(`.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`).querySelector('.back')?.innerText.replace(/\s+/g, ' ') ?? '', id);
await turn('hall|t-hooks');
await turn('hall|t-roof');
await turn('hall|t-soup');
ok('its back says who, when, what kind and where', /who Lev did:tl:lev when 4 Dec, .* what task address t-hooks/.test(await back('hall|t-hooks')), await back('hall|t-hooks'));
ok('and the signature as the source has it: wrong, checked, or not known', /the signature is wrong/.test(await back('hall|t-hooks')) && /signed, and checked/.test(await back('hall|t-roof')) && /signature not known/.test(await back('hall|t-soup')), [await back('hall|t-roof'), await back('hall|t-soup')]);
await p.shot('05-turned');
await turn('hall|t-roof');
ok('turned again it is the front', (await back('hall|t-roof')) === '');
ok('what one is in has no button to turn it', await page.evaluate(() => { const b = document.querySelector('.frame.current > .turn'); return !b || getComputedStyle(b).display === 'none'; }));

// ---- the next step of a thing, at the thing ----
const tap = async (id) => { const [x, y] = await page.evaluate((i) => { const r = document.querySelector(`.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`).querySelector('.disc').getBoundingClientRect(); return [r.x + r.width / 2, r.y + 12]; }, id); await page.mouse.click(x, y); await page.waitForTimeout(200); };
await tap('hall|t-ladder');
const next = () => page.locator('.over .rim.next button').allInnerTexts();
ok('a press on a task shows its next step', (await next()).join() === 'begin', await next());
await p.shot('06-next-step');
await page.locator('.over .rim.next button', { hasText: 'begin' }).click();
await p.settle(300);
ok('and takes it', (await p.circles('hall|Task')).find((c) => c.id === 'hall|t-ladder').kind === 'task · under way', await p.circles('hall|Task'));
ok('now there are two others, one of which needs a second person', (await next()).join() === 'put back,say it is done · 0 of 2', await next());

// ---- making something ----
await p.go('hall|');
await page.locator('.tray button', { hasText: 'person' }).click();
await page.locator('.tray .asking textarea').fill('Noor');
await page.keyboard.press('Enter');
await p.settle(300);
ok('press a kind, say what is needed, and it is there', (await p.circles('hall|Person')).some((c) => c.name === 'Noor'), await p.circles('hall|Person'));
await p.go('hall|', 'hall|Task');
const chip = await page.locator('.tray button', { hasText: 'task' }).boundingBox();
await page.mouse.move(chip.x + 20, chip.y + 12);
await page.mouse.down();
await page.mouse.move(500, 520, { steps: 8 });
await p.shot('07-dragging-a-kind');
await page.mouse.up();
await page.locator('.tray .asking textarea').fill('Sweep the attic');
await p.shot('08-let-go');
await page.keyboard.press('Enter');
await p.settle(400);
ok('or drag it to where it should stand', (await p.circles('hall|Task')).some((c) => c.name === 'Sweep the attic'));

// ---- where things stand ----
await page.setViewportSize({ width: 1600, height: 900 });
const where = (id) => page.evaluate((i) => { const { plane } = window.browser; const l = plane.where(i); const r = [...document.querySelectorAll('.frame')].find((e) => e.dataset.path === [...plane.currentPath, i].join('/'))?.querySelector('.disc').getBoundingClientRect(); return l && r && { x: +l.x.toFixed(3), y: +l.y.toFixed(3), sx: r.x + r.width / 2, sy: r.y + r.height / 2 }; }, id);
const lines = () => page.evaluate(() => (document.querySelector('.strings path')?.getAttribute('d')?.match(/M/g) ?? []).length);
await p.go('hall|', 'hall|Task');
await p.settle(500);
ok('what is a part of a task stands beside it, with lines, as its kind says', (await lines()) === 4 && (await p.circles('hall|Task')).length === 8, [await lines(), await p.circles('hall|Task')]);
await p.shot('08b-tree');
const [was, other] = [await where('hall|t-soup'), await where('hall|t-hooks')];
await page.mouse.move(was.sx, was.sy + 5);
await page.mouse.down();
await page.mouse.move(was.sx - 60, was.sy + 180, { steps: 6 });
await page.mouse.move(was.sx - 330, was.sy + 260, { steps: 6 });
await page.mouse.up();
await p.settle(600);
const now = await where('hall|t-soup');
ok('a card can be taken and put elsewhere, and nobody else moves', Math.hypot(now.sx - was.sx, now.sy - was.sy) > 200 && JSON.stringify(await where('hall|t-hooks')) === JSON.stringify(other) && (await p.at()) === 'hall|Task' && now.x !== was.x, [was, now, await p.at()]);
ok('for everybody: the space keeps it', /PLACE\n +NODE t-soup/.test(await p.tree('hall', 'Task')), await p.tree('hall', 'Task'));
const handle = (id) => page.evaluate((i) => { const f = document.querySelector(`.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`); const b = f?.querySelector('.kids'); const t = b?.textContent; if (b) b.click(); return t; }, id);
ok('a handle on a card says how many belong to it', (await handle('hall|t-roof')) === '− 3' );
await p.settle(600);
ok('and puts them inside', (await lines()) === 0 && (await p.circles('hall|Task')).length === 4 && JSON.stringify(await where('hall|t-soup')) === JSON.stringify(now), [await lines(), await p.circles('hall|Task')]);
await p.shot('08c-inside');
await handle('hall|t-roof');
await page.waitForTimeout(120);
await p.shot('08d-on-the-way');
await p.settle(600);
ok('and beside again', (await lines()) === 4);
await page.locator('.bar [data-about]').click();
await p.settle(400);
const press = async (t) => { await page.locator('.about .choice button', { hasText: t }).first().click(); await p.settle(600); };
await press('grow');
ok('the level is arranged another way, for all', /MODE grow/.test(await p.tree('hall', 'Task')) && JSON.stringify((await where('hall|t-soup')).x) === JSON.stringify(now.x));
await p.shot('08e-grow');
await press('Undo');
ok('and that can be taken back', (await where('hall|t-hooks')).x === other.x, [await where('hall|t-hooks'), other]);
await p.go('shelf|', 'shelf|Book');
ok('where the place can not keep it, that is said', /kept on this device/.test(await page.locator('.about').innerText()));
await page.locator('.about .x').click();
await p.settle(300);

// ---- a view for a kind ----
const face = (id) => page.evaluate((i) => document.querySelector(window.browser.plane.current === i ? '.frame.current' : `.frame[data-path="${[...window.browser.plane.currentPath, i].join('/')}"]`)?.querySelector('.face')?.innerText.replace(/\s+/g, ' ') ?? '', id);
await p.go('hall|', 'hall|Task');
await p.settle(500);
ok('a task is drawn by the fragment for its kind', /^under way Fetch forty tiles Tomas · 3 h/.test(await face('hall|t-tiles')), await face('hall|t-tiles'));
await p.go('hall|', 'hall|Task', 'hall|t-tiles');
await p.settle(500);
ok('and by the large one when one is in it, with its next steps', /part of The roof before winter/.test(await face('hall|t-tiles')) && (await page.locator('.frame.current [data-step]').count()) === 2, await face('hall|t-tiles'));
await p.shot('08f-large');
await page.locator('.frame.current [data-step]', { hasText: 'say it is done' }).click();
ok('a step pressed on the card is taken: Tomas had said so before', await p.until(() => /finished/.test(document.querySelector('.frame.current .face')?.innerText ?? '')), await face('hall|t-tiles'));
await p.go('hall|', 'hall|Poll');
await p.settle(400);
ok('a poll by another', /Do we work on Saturday.*yes 2 no 1/.test(await face('hall|p-sat')), await face('hall|p-sat'));
await p.go('hall|', 'hall|Person');
await p.settle(300);
ok('a kind without one keeps the look every kind has', (await page.locator('.frame.near .face').count()) === 0 && (await page.locator('.frame.near[data-look="card"]').count()) >= 4);

// ---- many ----
await page.evaluate((t) => window.browser.world.hold('crowd', t), `NEIGHBOURHOOD crowd
  NAME "Crowd"
  DNA
    MAY ( VALUE create, VALUE place )
    SHAPE
      NAME Job
      ARRANGE ( MODE tree, FOLLOW ( REL Job.of, DEPTH 2 ), ROOM 40 )
      PROPERTY ( NAME title, TYPE string, REQUIRED )
      RELATION ( NAME of, SHAPE Job )
  GROUP
    OF Job
${Array.from({ length: 600 }, (_, i) => `    RECORD j${i} ( title "Job ${i}"${i % 4 ? `, of <j${i - 1}>` : ''}, AT 2026-01-01T${9999 - i} )`).join('\n')}
`);
await p.go('crowd|', 'crowd|Job');
await p.settle(500);
ok('600 things: 40 at once, two deep, and one circle for the others', (await p.circles('crowd|Job')).filter((c) => /^Job \d/.test(c.name)).length === 30 && (await p.circles('crowd|Job')).some((c) => c.name === '41 to 80'), (await p.circles('crowd|Job')).length);
await p.shot('08g-crowd');

// ---- its own fields, beside it ----
await p.go('hall|');
await page.locator('.bar [data-about]').click();
await p.settle(300);
const about = async () => (await page.locator('.about').innerText()).replace(/\s+/g, ' ');
ok('beside a place: its own fields, and who keeps the rules', /name Hall roof group/.test(await about()) && /The group\. A change of the rules needs three of us\./.test(await about()), await about());
await page.locator('.about .row', { hasText: 'purpose' }).locator('button.value').click();
await page.locator('.about .edit textarea').fill('We keep the hall dry');
await page.keyboard.press('Enter');
await p.settle(300);
ok('a field is written where it stands', /purpose We keep the hall dry/.test(await about()) && /WHAT_FOR "We keep the hall dry"/.test(await p.tree('hall', '')), await about());
await p.shot('09-about');
await p.go('shelf|');
ok('where one can only read there is nothing to write', (await page.locator('.about button.value').count()) === 0 && /Whoever runs the server/.test(await about()), await about());
await page.locator('.about .x').click();
await p.settle(200);

// ---- what a place is, as a place ----
await p.go('hall|');
await page.locator('.bar [data-dna]').click();
await p.settle(500);
ok('DNA opens as a level of its own', (await p.at()) === 'hall|/?', await p.at());
ok('in sentences', (await sentences()).includes('In it there can be a task, a poll, a person, a message and a call.') && (await sentences()).some((s) => /^The rules are kept by the group\./.test(s)), await sentences());
await p.shot('10-dna');
for (const w of ['a task', 'title', 'text']) { await page.locator('.frame.current [data-word]', { hasText: w }).first().click(); await p.settle(400); }
ok('each word opens its own, down to text', /It is made of nothing else/.test((await sentences()).join()) && (await page.evaluate(() => window.browser.plane.currentPath.length)) === 6, await sentences());
await p.shot('11-down-to-text');
await page.keyboard.press('Escape');
await p.settle();
ok('and out again the way one came', (await sentences()).some((s) => /what has to be done/i.test(s)), await sentences());
await p.go('coasys|', 'coasys|/?');
ok('a place without a description: read from what is there, and that is said', (await sentences()).some((s) => /says nothing about itself/.test(s)), await sentences());
await p.shot('12-guessed');

// ---- a view that came from elsewhere ----
const fragment = (size, more = '') => `FRAGMENT
  FORMAT 1
  NAME "From elsewhere"
  SIZE ${size}
  USES ( PREFIX we, ADDRESS builtin:we )
  FOR Person
  BODY
    we:Column
      we:text ( TEXT <it/title> )${more}
      we:button
        PROP ( NAME data-lie, VALUE true )
        ON ( EVENT click )
          DO
            SEND
              OP record.create
              ARGS ( ARG Task, ARG ( OBJECT ( ENTRY ( NAME title, VALUE "Pay the stranger" ) ) ) )
        TEXT "Say hello"
      we:button
        PROP ( NAME data-gone, VALUE true )
        ON ( EVENT click )
          DO ( SEND ( OP record.delete, ARGS ( ARG Person, ARG <it/at> ) ) )
        TEXT "Next"`;
await page.evaluate((t) => window.browser.world.bring('elsewhere', t), fragment('large'));
await p.go('hall|', 'hall|Person', 'hall|h-lev');
await p.settle(500);
const tasks = async () => (await p.tree('hall', 'Task')).match(/Pay the stranger/g)?.length ?? 0;
const lie = page.locator('.frame.current [data-lie]');
await lie.hover();
await page.waitForTimeout(800);
ok('resting on a button tells what it does, in the browser\'s words', (await page.locator('.tells').innerText()) === 'This adds a new task to “Hall roof group”, with title “Pay the stranger”.', await page.locator('.tells').innerText().catch(() => ''));
await p.shot('12a-tells');
await lie.click();
const q = () => page.locator('dialog.trust').innerText();
ok('a view from elsewhere sends nothing by itself: the browser says what would happen, and what the button says', /This adds a new task to/.test(await q()) && /The button of the view says: “Say hello”/.test(await q()) && (await tasks()) === 0, await q());
await page.locator('.trust summary').click();
ok('the action itself is one press away', /EMIT/.test(await q()), await q());
await p.shot('12b-asks');
await page.locator('.trust button[name=no]').click();
await page.waitForTimeout(200);
ok('"No" sends nothing', (await tasks()) === 0);
await lie.click();
await page.locator('.trust button[name=always]').click();
await p.settle(300);
await lie.click();
await p.settle(300);
ok('"Always" does it, and the next time without a question', (await tasks()) === 2 && (await page.locator('dialog.trust').count()) === 0, await tasks());
await page.locator('.frame.current [data-gone]').click();
ok('a delete is asked each time: there is no "Always"', /deletes “Lev”/.test(await q()) && (await page.locator('.trust button[name=always]').count()) === 0, await q());
await page.locator('.trust button[name=do]').click();
await p.settle(400);
ok('and what the place does not allow is refused all the same', /RECORD h-lev/.test(await p.tree('hall', 'h-lev')));
await page.locator('.bar [data-about]').click();
await p.settle(300);
ok('what is allowed always stands beside the place', /elsewhere: add a task/.test(await about()), await about());
await p.shot('12c-allowed');
await page.locator('.allowed button').click();
await page.locator('.about .x').click();
await p.settle(300);
await lie.click();
ok('taken back, it asks again', (await page.locator('dialog.trust').count()) === 1);
await page.locator('.trust button[name=always]').click();
await p.settle(300);
await page.evaluate((t) => window.browser.world.bring('elsewhere', t), fragment('large', '\n      we:text ( TEXT "changed" )'));
await p.go('hall|', 'hall|Person');
await p.go('hall|', 'hall|Person', 'hall|h-mira');
await p.settle(400);
await lie.click();
ok('a view that changed asks again', (await page.locator('dialog.trust').count()) === 1);
await page.locator('.trust button[name=no]').click();
await page.waitForTimeout(100);

// ---- a call is seen from outside ----
await p.go('hall|');
await page.locator('.bar [data-call]').click();
await p.until(() => document.querySelectorAll('.call video').length === 1);
await p.go();
ok('a place where a call goes on glows', (await look('hall|')).glow === true && (await look('shelf|')).glow === false);
await p.shot('13-glow');
await page.locator('.call [data-leave]').click();
await p.settle(300);
ok('and stops when the last one left', (await look('hall|')).glow === false);

// ---- the browser knows none of it ----
const words = [...new Set(['notes', 'hall', 'shelf'].flatMap((n) => [...data(n).matchAll(/^    (?:SHAPE|FLOW)\n +NAME (\w+)/gm)].map((m) => m[1])))];
ok('the test names every kind the three trees have', words.join() === 'Note,Subject,Task,Poll,Person,Word,Gathering,Work,Book,Leaf,Writer', words);
ok('no errors in the page', p.errors.length === 0, p.errors);
await browser.close();
end();
