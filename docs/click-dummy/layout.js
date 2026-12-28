/* layout.js: places for ANY tree. No words, no page.
   Layout.place(nodes, opt) -> { x, y, r, E, cx, cy }   (arrays, one entry per node, in the order of `nodes`)
     nodes[i] = { parent: index of the parent (-1 or null for the top), weight: a number > 0 (how much it is; only read on things without children) }
     opt      = { R: radius of the whole (default 300), angle: where the first child of the top stands (default -90 degrees) }
     x, y = middle of the node's body;  r = radius of the body;  E = its extent: the radius of the disc that holds it and all below it;
     cx, cy = middle of that disc. It is the body's middle, except when a node has ONE child with children: then body and child stand side by side in the disc.
   Rule: every child with children gets its own disc on ONE orbit round its parent (two orbits from 12 on, if that gives larger discs);
         all below it is laid out the same way and SCALED into that disc, so depth never makes an arm longer;
         children without children are points close round the parent's body.
         a child alone is 0.8 of its parent's body and stands beside it, so a chain keeps its size; points are never larger than half the smallest disc beside them.
   The order of the children is the order in `nodes`; the first stands where its parent points to, also when one more comes. Same input = same places. */
const Layout = (() => {
  const TAU = Math.PI * 2, GA = 2.399963229728653, clamp = (v, a, b) => v < a ? a : v > b ? b : v;
  // points close round a body: on one ring when few, as a sunflower when many. Returns [[x, y, q], ...] and the outer radius.
  function corona(m, r0, rMax, wf, qMax) { qMax = qMax || 1e9;
    const out = []; if (!m) return { out, rc: r0 };
    if (m <= 8) { const room = rMax - r0, rho = r0 + room * (m <= 3 ? .5 : .55), q = Math.min(room * .3, m > 1 ? rho * Math.sin(Math.PI / m) * .62 : room * .3, r0 * .55, qMax / 1.3);
      for (let j = 0; j < m; j++) { const a = TAU * j / m; out.push([rho * Math.cos(a), rho * Math.sin(a), q * wf[j]]); } return { out, rc: rho + q * 1.45 }; }
    let lo = 0, hi = rMax; const fits = c => { const q = c / 2.7, a = r0 + c * .8; return Math.sqrt(a * a + (m - 1) * c * c / Math.PI) + q * 1.3 <= rMax; };
    for (let i = 0; i < 40; i++) { const c = (lo + hi) / 2; fits(c) ? lo = c : hi = c; }
    const c = Math.min(lo, r0 * 1.1, qMax / 1.3 * 2.7), q = c / 2.7, a0 = r0 + c * .8; let rc = r0;
    for (let j = 0; j < m; j++) { const rho = Math.sqrt(a0 * a0 + j * c * c / Math.PI), a = j * GA; out.push([rho * Math.cos(a), rho * Math.sin(a), q * wf[j]]); rc = Math.max(rc, rho + q * wf[j]); }
    return { out, rc, q };
  }
  // one node in its own unit (extent 1): its body r0, its inner children as discs [x, y, d], its leaves as points [x, y, q]
  function local(Wk, Wl, fk, top) {
    const k = Wk.length, m = Wl.length, med = Wl.slice().sort((a, b) => a - b)[m >> 1] || 1, wf = Wl.map(w => clamp(Math.sqrt(w / med), .7, 1.3));
    if (!k) { const r0 = .34, c = corona(m, r0, 1, wf); return { r0, body: [0, 0], discs: [], pts: c.out, ext: Math.min(1, c.rc) }; }   // few points: the disc is filled by scaling up
    if (k === 1 && !top) { // one child with children: it stands beside its parent and is 0.8 of it, so a chain does not shrink away. Not at the top: the whole keeps its body in the middle
      const cr = m ? (m <= 8 ? 1.05 : 1.8) : 0, g = .04, f = clamp(fk[0], .04, .6), b = Math.min(.34, (1 - g / 2) * f / (.8 + f * (1 + cr))), e = 1 - b * (1 + cr) - g / 2, a = 1 - b * (1 + cr);
      const c = corona(m, b, b * (1 + cr), wf, e * f * .6); return { solo: true, r0: b, body: [-a, 0], discs: [[1 - e, 0, e]], pts: c.out.map(p => [p[0] - a, p[1], p[2]]), ext: 1 }; }
    const mean = Wk.reduce((a, b) => a + b, 0) / k, mx = Math.max(...Wk), few = k <= 5, cap = few ? .54 : .45, amt = Wk.map(w => clamp(Math.sqrt(w / mx), few ? .8 : .62, 1));   // few children: larger discs, nearer in size
    const v = Wk.map(w => clamp(Math.sqrt(w / mean), .78, 1.28)), sv = v.reduce((a, b) => a + b, 0), wd = v.map(x => TAU * x / sv);
    let best = null;
    for (let f = 1; f > .4; f *= .9) {
      // one orbit: slots a little wider for the heavier; every disc as large as its slot lets it be, the largest touches the rim
      const s = wd.map((w, i) => f * amt[i] * Math.min(cap, .9 * Math.sin(Math.min(w, Math.PI) / 2))), smax = Math.max(...s), Ro = 1 / (1 + smax); let a = -wd[0] / 2;
      let discs = wd.map((w, i) => { a += w / 2; const d = [Ro * Math.cos(a), Ro * Math.sin(a), s[i] * Ro]; a += w / 2; return d; }), rin = Ro - smax * Ro - .03, dOne = smax * Ro;
      // from 12 on: two orbits of equal discs, the inner ones in the gaps, if that gives larger discs
      if (k >= 12) { let two = null; for (let k1 = Math.round(k * .25); k1 <= Math.round(k * .45); k1++) { const k2 = k - k1; let lo = 0, hi = .4;
          const ok = d => { const R2 = 1 - d, R1 = R2 - 1.85 * d; return R1 - d > .16 && R2 * Math.sin(Math.PI / k2) >= 1.06 * d && (k1 < 2 || R1 * Math.sin(Math.PI / k1) >= 1.06 * d); };
          for (let i = 0; i < 30; i++) { const d = (lo + hi) / 2; ok(d) ? lo = d : hi = d; } if (lo > 0 && (!two || lo > two.d)) two = { d: lo, k1, k2 }; }
        if (two && two.d * f > dOne * 1.08) { const d = two.d * f, R2 = 1 - two.d, R1 = R2 - 1.85 * two.d; discs = [];
          for (let i = 0; i < k; i++) { const inner = i >= two.k2, j = inner ? i - two.k2 : i, cnt = inner ? two.k1 : two.k2, a2 = TAU * j / cnt + (inner ? Math.PI / two.k2 : 0), R = inner ? R1 : R2; discs.push([R * Math.cos(a2), R * Math.sin(a2), d * amt[i]]); }
          rin = R1 - d - .03; } }
      let r0 = clamp(rin * (m ? .5 : .62), .05, .26); const dmin = Math.min(...discs.map(d => d[2]));
      if (few) r0 = clamp(Math.max(...discs.map((d, i) => d[2] * fk[i])) / .8, .08, r0);            // few children: the parent's body is not much larger than theirs
      const c = corona(m, r0, rin, wf, dmin * .5), q = m > 8 ? c.q : 1;
      best = { r0, body: [0, 0], discs, pts: c.out, ext: 1 }; if (!m || m <= 8 || q >= .016) break;      // the points have room; else make the discs smaller and try again
    }
    return best;
  }
  function place(nodes, opt) {
    opt = opt || {}; const n = nodes.length, kids = Array.from({ length: n }, () => []); let root = 0;
    for (let i = 0; i < n; i++) { const p = nodes[i].parent; if (p == null || p < 0) root = i; else kids[p].push(i); }
    const order = [root]; for (let h = 0; h < order.length; h++) for (const c of kids[order[h]]) order.push(c);
    const W = new Float64Array(n); for (let h = n - 1; h >= 0; h--) { const i = order[h]; if (kids[i].length) { let s = 0; for (const c of kids[i]) s += W[c]; W[i] = s; } else W[i] = Math.max(1e-9, +nodes[i].weight || 1); }
    const kin = i => kids[i].filter(c => kids[c].length), klf = i => kids[i].filter(c => !kids[c].length), LL = new Array(n), fr = new Float64Array(n);
    for (let h = n - 1; h >= 0; h--) { const i = order[h]; if (!kids[i].length) continue; const inner = kin(i); LL[i] = local(inner.map(c => W[c]), klf(i).map(c => W[c]), inner.map(c => fr[c]), i === root); fr[i] = LL[i].r0 / LL[i].ext; }
    const x = new Float64Array(n), y = new Float64Array(n), r = new Float64Array(n), E = new Float64Array(n), cx = new Float64Array(n), cy = new Float64Array(n), head = new Float64Array(n), dep = new Int32Array(n);
    E[root] = opt.R || 300; head[root] = opt.angle == null ? -Math.PI / 2 : opt.angle;
    for (const i of order) { if (!kids[i].length) { if (i === root) r[i] = E[i]; continue; } const L = LL[i], S = E[i] / L.ext, hd = head[i] + (L.solo ? (dep[i] % 2 ? .95 : -.95) : 0), co = Math.cos(hd), si = Math.sin(hd),   // a chain bends to and fro, so it does not grow into a long line
        at = p => [cx[i] + (p[0] * co - p[1] * si) * S, cy[i] + (p[0] * si + p[1] * co) * S];
      const b = at(L.body); x[i] = b[0]; y[i] = b[1]; r[i] = L.r0 * S;
      kin(i).forEach((c, j) => { const d = L.discs[j], p = at(d); cx[c] = p[0]; cy[c] = p[1]; E[c] = d[2] * S; dep[c] = dep[i] + 1; head[c] = Math.hypot(p[0] - b[0], p[1] - b[1]) > 1e-12 ? Math.atan2(p[1] - b[1], p[0] - b[0]) : head[i]; });
      klf(i).forEach((c, j) => { const d = L.pts[j], p = at(d); x[c] = cx[c] = p[0]; y[c] = cy[c] = p[1]; r[c] = E[c] = d[2] * S; }); }
    return { x, y, r, E, cx, cy };
  }
  return { place };
})();
if (typeof module !== 'undefined') module.exports = { Layout };
