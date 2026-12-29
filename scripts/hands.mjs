/** What the checks of the hand share: a person at the map of a place, who chooses, drags and presses as one does, and the node seen from outside. */
import { person, poll, sourceOf } from './lib.mjs';

/** Somebody at the map of a place. `phone`: with a finger. */
export async function atMap(browser, world, who, place, { shots, name = `${who}-`, light = false, phone = false } = {}) {
  const how = phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: 1440, height: 900 } };
  const p = await person(await browser.newContext({ ...how, colorScheme: light ? 'light' : 'dark' }), { ...world[who], one: true, shut: true, strip: true, shots, name });
  const { page } = p;
  const level = `${sourceOf(world[who], who === 'yuki' ? place.yuki : place.uuid)}|`;
  const self = {
    ...p, level,
    open: async (least) => { if (light) await page.evaluate(() => window.browser.look.choose('glow-light')); await p.go(level); await p.until((n) => window.browser.world.map(window.browser.plane.current)?.things.length >= n, least, 25000); await p.settle(900); },
    id: (n) => page.evaluate((x) => { const { world, plane } = window.browser; return world.map(plane.current)?.things.find((t) => t.name === x)?.id; }, n),
    names: () => page.evaluate(() => { const { world, plane } = window.browser; return (world.map(plane.current)?.things ?? []).map((t) => t.name); }),
    /** What a thing hangs on, by name; and the map's own word for where it stands: its middle, as parts of the free window. */
    up: (n) => page.evaluate((x) => { const { world, plane } = window.browser; const m = world.map(plane.current); const i = m.things.findIndex((t) => t.name === x); return i < 0 ? undefined : (m.things[m.by[i]]?.name ?? ''); }, n),
    spots: () => page.evaluate(() => { const { world, plane } = window.browser; const m = world.map(plane.current); return Object.fromEntries(m.things.map((t, i) => [t.name, [m.x[i] / world.field.w, m.y[i] / world.field.h, m.r[i]]])); }),
    /** Where it is in the window. */
    at: (n) => page.evaluate((x) => { const { world, plane, map } = window.browser; const i = world.map(plane.current).things.findIndex((t) => t.name === x); const s = map.spots(); const r = document.querySelector('.stage').getBoundingClientRect(); return i < 0 ? undefined : [s.x[i] + r.x, s.y[i] + r.y]; }, n),
    /** The same, once it does not move any more: the map makes room for a panel, or for what came. */
    still: async (n) => { let was = ''; for (let i = 0; i < 40; i++) { const now = await self.at(n); if (now && JSON.stringify(now) === was) return now; was = JSON.stringify(now); await page.waitForTimeout(120); } return self.at(n); },
    size: (n) => page.evaluate((x) => { const { world, plane, map } = window.browser; const i = world.map(plane.current).things.findIndex((t) => t.name === x); return map.spots().r[i]; }, n),
    clear: async () => { if (await page.evaluate(() => { window.browser.ask.field.blur(); return Boolean(window.browser.hands.chosen); })) await page.keyboard.press('Escape'), await p.settle(350); },
    choose: async (n) => { await self.clear(); const xy = await self.still(n); await (phone ? page.touchscreen.tap(...xy) : page.mouse.click(...xy)); await p.settle(700); },
    chosen: () => page.evaluate(() => { const { hands, world } = window.browser; return hands.chosen && world.label(hands.chosen).name; }),
    says: () => page.evaluate(() => { const e = document.querySelector('.saying'); return e && !e.hidden ? e.textContent : ''; }),
    undoTitle: () => page.evaluate(() => document.querySelector('.tools [data-tool=undo]')?.title ?? ''),
    back: async (times = 1) => { for (let i = 0; i < times; i++) await page.keyboard.press('Control+z'); },
    again: async (times = 1) => { for (let i = 0; i < times; i++) await page.keyboard.press('Control+Shift+z'); },
    tree: async (on = true) => { await page.locator(on ? '.viewswitch [data-way=tree]' : '.viewswitch [data-way=map]').click(); await p.settle(1300); },
    /** Take a thing and pull it to a point of the window, in steps, and let it go there unless `hold`. */
    drag: async (from, to, { hold = false, steps = 12 } = {}) => {
      const a = typeof from === 'string' ? await self.still(from) : from;
      const b = typeof to === 'string' ? await self.at(to) : to;
      await page.mouse.move(...a);
      await page.mouse.down();
      await page.mouse.move(...b, { steps });
      if (!hold) await page.mouse.up();
    },
  };
  return self;
}
/** The node, seen from outside: what stands at a record, who said it, and when. */
export function outside(client, uuid) {
  const links = (q) => client.perspective.queryLinks(uuid, q);
  const word = (t) => decodeURIComponent(t.replace(/^literal:(\/\/)?(string|number|boolean):/, ''));
  return {
    links,
    value: async (id, predicate) => (await links({ source: id, predicate })).map((l) => word(l.data.target)).join(),
    needs: async (id) => (await links({ source: id, predicate: 'soa://rel_requires' })).map((l) => l.data.target).sort(),
    signed: async (id) => [...await links({ source: id }), ...await links({ target: id })].map((l) => JSON.stringify([l.author, l.timestamp, l.data.source, l.data.predicate, l.data.target])).sort().join('\n'),
  };
}
export { poll };
