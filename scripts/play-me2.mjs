/** Plays the second mock-up by steps: time stands still but for them, so every picture is the same on any computer. For the strips and the film. */
export const FPS = 30;
export async function begin(page, at, query, { words = true, view = [980, 520] } = {}) {
  await page.clock.install({ time: new Date('2026-12-29T09:12:00') });
  await page.goto(`${at}?mock=me&${query}`);
  for (let i = 0; i < 400 && !(await page.evaluate(() => Boolean(window.mock && window.browser?.plane.settled()))); i++) { await page.clock.runFor(50); await new Promise((r) => setTimeout(r, 20)); }
  await page.clock.pauseAt(new Date('2026-12-29T09:14:00'));
  await page.clock.runFor(1500);
  await page.evaluate((shown) => {
    const p = document.createElement('div');
    p.innerHTML = '<svg width="26" height="30" viewBox="0 0 26 30"><path d="M3 2v21l5.600-5 3.700 8.400 3.900-1.700-3.700-8.200H20Z" fill="#fff" stroke="#10122e" stroke-width="1.800" stroke-linejoin="round"/></svg><i></i>';
    p.style.cssText = `position:fixed;left:0;top:0;z-index:99999;pointer-events:none;${shown ? '' : 'display:none'}`;
    p.querySelector('i').style.cssText = 'position:absolute;left:-15px;top:-15px;width:36px;height:36px;border-radius:50%;border:3px solid #7bf0b2;opacity:0';
    const c = document.createElement('div');
    c.style.cssText = 'position:fixed;left:50%;translate:-50% 0;z-index:99998;pointer-events:none;padding:9px 20px;border-radius:99px;background:#f4f5ff;color:#10122e;font-weight:650;font-size:17px;white-space:nowrap;opacity:0;box-shadow:0 8px 30px rgb(0 0 0/.35)';
    document.body.append(c, p);
    const seen = new WeakMap();
    window.filmStep = (dt, hand, say, ring) => {
      for (const a of document.getAnimations()) {
        if (!seen.has(a)) { a.pause(); seen.set(a, 0); a.currentTime = 0; continue; }
        const t = seen.get(a) + dt;
        seen.set(a, t);
        if (t >= a.effect.getComputedTiming().endTime) a.finish(); else a.currentTime = t;
      }
      p.style.transform = `translate(${hand[0]}px, ${hand[1]}px)`;
      const i = p.querySelector('i');
      i.style.opacity = ring > 0 ? String(ring) : '0';
      i.style.transform = `scale(${1.5 - ring * 0.9})`;
      if (say[0]) c.textContent = say[0], c.style.top = `${say[2]}px`;
      c.style.opacity = String(say[1]);
    };
  }, words);
}
