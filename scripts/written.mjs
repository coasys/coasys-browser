/** Everything that is written and can be seen: its words, its size on the screen and its contrast against what is behind it. */
export const written = (page) => page.evaluate(() => {
  const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (c) => { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = '#000'; canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2], d[3] / 255]; };
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const light = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const out = [];
  const up = (n) => n.assignedSlot ?? n.parentElement ?? n.getRootNode().host ?? null;
  const visit = (root) => {
    const walk = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);
    for (let n = walk.currentNode; n; n = walk.nextNode()) {
      if (n.nodeType === 1) { if (n.shadowRoot) visit(n.shadowRoot); continue; }
      const text = n.textContent.trim();
      if (!text) continue;
      const e = n.parentElement;
      if (!e || /^(style|script|title)$/i.test(e.tagName)) continue;
      const range = document.createRange();
      range.selectNodeContents(n);
      const r = range.getBoundingClientRect();
      if (r.width < 1 || r.height < 1 || r.right < 0 || r.bottom < 0 || r.x > innerWidth || r.y > innerHeight) continue;
      let see = true;
      for (let x = e; x && see; x = up(x)) { const s = getComputedStyle(x); see = s.visibility !== 'hidden' && s.display !== 'none' && Number(s.opacity) >= 0.05; }
      if (!see) continue;
      let fade = 1;
      const behind = [];
      for (let x = e; x; x = up(x)) {
        const s = getComputedStyle(x);
        if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) < 0.05) { see = false; break; }
        fade *= Number(s.opacity);
        if (/gradient/.test(s.backgroundImage) && x.id !== 'app') { const first = [...s.backgroundImage.matchAll(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g)].map((m) => rgba(m[0])).filter((c) => c[3] > 0.5); if (first.length) { behind.push(...first.slice(0, 1)); break; } }
        const c = rgba(s.backgroundColor);
        if (c[3] > 0) { behind.push(c); if (c[3] > 0.98) break; }
        // A card is drawn beside its words, not around them.
        // The name of an orb stands under it, on the ground.
        const disc = (x.classList?.contains('cap') && !/^(ring|closed)$/.test(x.parentElement.dataset.look ?? '')) || x.classList?.contains('face') ? x.parentElement.querySelector(':scope > .disc') : null;
        if (disc) { const d = getComputedStyle(disc); const g = [...d.backgroundImage.matchAll(/(?:rgba?|oklch|oklab|color)\([^()]*\)/g)].map((m) => rgba(m[0])); const c = g.at(-1) ?? rgba(d.backgroundColor); if (c[3] > 0.5) { behind.push(c); break; } }
      }
      if (!see) continue;
      const ground = rgba(getComputedStyle(document.body).backgroundColor);
      const bg = behind.reverse().reduce((b, a) => over(a, b), ground);
      const s = getComputedStyle(e);
      // How big it is after all that scales it.
      const box = e.getBoundingClientRect();
      const scale = e.offsetWidth ? box.width / e.offsetWidth : 1;
      const size = parseFloat(s.fontSize) * (scale > 0.02 && Math.abs(scale - 1) > 0.05 ? scale : 1);
      const ink = rgba(s.color);
      const fg = over([ink[0], ink[1], ink[2], ink[3] * fade], bg);
      const [a, b] = [light(fg), light(bg)].sort((x, y) => y - x);
      out.push({ text: text.slice(0, 40), size: +size.toFixed(1), contrast: +((a + 0.05) / (b + 0.05)).toFixed(2), bold: Number(s.fontWeight) >= 700, off: Boolean(e.closest('[disabled]') || e.getRootNode().host?.hasAttribute?.('disabled')), at: [Math.round(r.x), Math.round(r.y)] });
    }
  };
  visit(document.body);
  return out;
});
