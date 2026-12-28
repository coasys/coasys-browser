/**
 * Making a space on a node that is slow, forgets to tell of it, or refuses: what somebody sees who made it. The line is
 * the real one, held back here. Needs the world of `ad4m-world.mjs`.
 *
 *   AD4M_WORLD=… PORT=4179 node scripts/check-late.mjs
 */
import { readFileSync } from 'node:fs';
import { Ad4mClient, counter, launch, person } from './lib.mjs';
const world = JSON.parse(readFileSync(`${process.env.AD4M_WORLD}/world.json`, 'utf8'));
const { ok, end } = counter();
const outside = new Ad4mClient(world.url, world.admin);
const browser = await launch();
const NAME = 'Slowly made';

/** `make`: ms the node takes. `news`: ms it is told late, or never. `no`: it refuses. */
async function made({ make = 0, news = 0, no }) {
  const c = await browser.newContext({ viewport: { width: 1600, height: 900 } });
  await c.routeWebSocket(/api\/v1\/ws/, (ws) => {
    const real = ws.connectToServer();
    ws.onMessage((m) => {
      const f = JSON.parse(m);
      if (f.type !== 'perspective.create') return real.send(m);
      setTimeout(() => (no ? ws.send(JSON.stringify({ id: f.id, error: { code: 500, message: no } })) : real.send(m)), make);
    });
    real.onMessage((m) => { if (!/"type":"perspective-added"/.test(String(m))) ws.send(m); else if (news !== Infinity) setTimeout(() => ws.send(m), news); });
  });
  const o = await person(c, { ...world, token: world.admin });
  await o.go();
  await o.page.locator('.land-words [data-make=create]').click();
  await o.page.locator('.land-ask [data-kit=""]').click();
  await o.type(NAME);
  const at = Date.now();
  const look = () => o.page.evaluate((n) => ({ there: window.browser.world.links('home').some((l) => window.browser.world.label(l.child).name === n), says: document.querySelector('.making:not([hidden])')?.textContent ?? '', note: document.body.innerText }), NAME);
  const first = await look();
  let silent = 0;
  let now = first;
  while (!now.there && Date.now() - at < 15_000 && !(no && now.note.includes(no))) { if (!now.says) silent++; await o.page.waitForTimeout(100); now = await look(); }
  const took = Date.now() - at;
  await o.page.waitForTimeout(400);
  const last = await look();
  for (const p of await outside.perspective.all()) if (p.name === NAME) await outside.perspective.remove(p.uuid);
  await c.close();
  return { first, silent, took, last };
}

const slow = await made({ make: 7000 });
ok(`a node that takes 7 s: all the while it is said that the space is being made, and then it is there (${slow.took} ms)`, slow.first.says.includes(NAME) && !slow.silent && slow.last.there && !slow.last.says, slow);
const late = await made({ news: 9000 });
ok(`the news comes 9 s after the answer: the list is read again before (${late.took} ms)`, !late.silent && late.last.there && !late.last.says && late.took < 6000, late);
const lost = await made({ news: Infinity });
ok(`the news never comes: it is there all the same (${lost.took} ms)`, !lost.silent && lost.last.there && !lost.last.says, lost);
const refused = await made({ make: 300, no: 'the disk is full' });
ok('a node that refuses it: why is said, and nothing is coming any more', refused.last.note.includes('the disk is full') && !refused.last.there && !refused.last.says, refused);
end();
