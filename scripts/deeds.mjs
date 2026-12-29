/**
 * What somebody can do from the DNA page of a place, found by pressing: every button of the page that leads on is followed, and every
 * deed (`data-word="!…"`) is written down with the word it stands at. For `check-modules.mjs`, and to compare two builds of the page.
 */
export const deedsOf = async (w, source, most = 60) => {
  const { page } = w;
  const found = new Set();
  const seen = new Set();
  const go = async (word) => { await page.evaluate(([s, x]) => window.browser.flip.open(s, { word: x }, true), [source, word]); await page.waitForFunction(() => !window.browser.flip.turning); await page.waitForTimeout(60); };
  const ways = [''];
  await go('');
  for (const word of ways) {
    if (seen.has(word) || seen.size > most) continue;
    seen.add(word);
    await go(word);
    // What is closed is opened first, so that what is in it counts too.
    for (const q of ['.dna [data-builtin=closed]', '.dna summary']) for (const b of await page.locator(q).all()) await b.click({ timeout: 1500 }).catch(() => {});
    const here = await page.evaluate(() => {
      const say = (e) => e.dataset.word ?? (e.dataset.bundle ? `!bundle ${e.dataset.bundle}` : undefined);
      const all = [...document.querySelectorAll('.flipside .dna [data-word], .flipside .dna [data-bundle], .flipside .dna [data-kind], .flipside .dna [data-card], .flipside .dna [data-model]')];
      // A field is written in the card of the model itself: its last row is the way to one.
      const rows = [...document.querySelectorAll('.flipside .md-add')].map((e) => `!field ${e.closest('[data-model]').dataset.model}`);
      return { deeds: [...rows, ...all.map(say)].filter((x) => x?.startsWith('!')), look: Boolean(document.querySelector('.flipside .dna-look, .flipside .dna-name')), links: all.flatMap((e) => (e.dataset.word !== undefined ? [e.dataset.word] : e.dataset.kind ? [e.dataset.kind] : e.dataset.model ? [e.dataset.model] : [])), cards: all.filter((e) => e.dataset.card && !e.dataset.builtin).map((e) => e.dataset.card) };
    });
    for (const d of here.deeds) found.add(d);
    if (here.look) found.add('!look');
    // A card of a kind, a flow or a view of the old page says no word: its name does.
    for (const c of here.cards) if (c.startsWith('kind:')) ways.push(c.slice(5));
    for (const c of here.cards) if (c.startsWith('view:')) ways.push(`~${c.slice(5)}`);
    ways.push(...here.links.filter((x) => !x.startsWith('!') && !x.startsWith('=')));
  }
  return [...found].sort();
};
