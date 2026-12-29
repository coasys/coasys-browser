/** Pictures of the DNA page, of a made-up garden street: `PORT=… node scripts/shots-modules.mjs <folder> [light]`. */
import { mkdirSync } from 'node:fs';
import { launch, person } from './lib.mjs';
import { garden } from './modules-street.mjs';
const out = process.argv[2];
const light = process.argv[3] === 'light';
mkdirSync(out, { recursive: true });
// Whatever hangs is over after a minute.
setTimeout(() => { console.error('It took more than a minute'); process.exit(1); }, 60_000).unref();
const browser = await launch();
const ways = [['1-first', ''], ['2-tasks', '@tasks'], ['3-state-of-affairs', '@affairs'], ['4-together', '@'], ['5-library', '@+'], ['6-kind', 'Task'], ['6b-flow', 'Task>Doing'], ['8-made-here', '@own'], ['9-decisions', '@decisions']];
const one = async (size, list, how = {}) => {
  const w = await person(await browser.newContext({ viewport: size, colorScheme: light ? 'light' : 'dark' }), { shut: true });
  if (light) await w.page.evaluate(() => window.browser.look.choose('glow-light'));
  await w.page.evaluate((t) => window.browser.world.hold('garden', t), garden(how));
  await w.go('garden|');
  // The line as it is where a node carries the place and has a model: a page of the browser itself has neither.
  await w.page.evaluate(() => { const { agent, plane } = window.browser; Object.defineProperty(agent, 'state', { get: () => ({ ready: true, busy: false, why: '' }) }); agent.offers = (spot) => plane.current.startsWith('garden|') || Boolean(spot); window.browser.ask.look(); });
  for (const [name, word] of list) {
    await w.page.evaluate((x) => window.browser.flip.open('garden', { word: x }), word);
    await w.settle(350);
    await w.page.evaluate(() => document.activeElement?.blur());
    await w.page.mouse.move(5, size.height / 2);
    await w.page.screenshot({ path: `${out}/${name}.png` });
  }
  if (w.errors.length) console.log(w.errors);
};
// One window after the other: several at once take strips of each other's pictures along.
await one({ width: 1440, height: 900 }, ways);
await one({ width: 390, height: 844 }, [['7-phone', ''], ['7b-phone-tasks', '@tasks'], ['7c-phone-affairs', '@affairs'], ['7d-phone-kind', 'Task'], ['7e-phone-library', '@+']]);
await one({ width: 1440, height: 900 }, [['3b-affairs-with-flows', '@affairs'], ['4b-together', '@'], ['1b-first', '']], { flows: true });
await one({ width: 390, height: 844 }, [['7f-phone-affairs-flows', '@affairs'], ['7g-phone-decisions', '@decisions']], { flows: true });
await browser.close();
