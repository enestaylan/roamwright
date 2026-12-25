// What each big subtree of a page's scene costs its frame as drawn.
'use strict';

/**
 * Hides each big subtree for a few frames and reads the triangles and calls the renderer then reports (every pass of the
 * frame), against the frame with everything. Run in the page: `page.evaluate(groupsInPage, { debug: driver.contract, top: 30 })`.
 * @param {{ debug: string, top: number }} options `debug` names the page's debug handles; `top` how many subtrees are told.
 * @returns {Promise<{ base: number[], rows: Array<{ name: string, subtree: number, drawn: number, calls: number }> }>} `base` is
 *   the whole frame's triangles and calls.
 */
async function groupsInPage({ debug, top }) {
  const app = window[debug],
    r = app.renderer,
    scene = app.fxScene ?? app.scene,
    frames = n => new Promise(go => (n > 1 ? requestAnimationFrame(() => frames(n - 1).then(go)) : requestAnimationFrame(go))),
    // a phone's shadow map is drawn every other frame, so the mean of eight frames is read
    read = async () => {
      await frames(2);
      let t = 0,
        k = 0;
      for (let i = 0; i < 8; i++) {
        await frames(1);
        t += r.info.render.triangles;
        k += r.info.render.calls;
      }
      return [Math.round(t / 8), Math.round(k / 8)];
    };
  const size = new Map(),
    tally = o => {
      let n = 0;
      if (o.isMesh && o.geometry) n += (o.geometry.index?.count ?? o.geometry.attributes.position?.count ?? 0) / 3;
      for (const c of o.children) if (c.visible) n += tally(c);
      size.set(o, n);
      return n;
    };
  tally(scene);
  const name = o => {
    const chain = [];
    for (let p = o; p && p !== scene; p = p.parent) chain.unshift(p.name || p.type);
    return chain.join('>');
  };
  const candidates = [];
  const walk = (o, depth) => {
    for (const c of o.children) {
      if (!c.visible || c.isMesh) continue;
      if (size.get(c) > 4000) candidates.push(c);
      if (depth < 3) walk(c, depth + 1);
    }
  };
  walk(scene, 0);
  candidates.sort((a, b) => size.get(b) - size.get(a));
  const base = await read(),
    rows = [];
  for (const c of candidates.slice(0, top)) {
    c.visible = false;
    const [t, k] = await read();
    c.visible = true;
    rows.push({ name: name(c), subtree: Math.round(size.get(c)), drawn: base[0] - t, calls: base[1] - k });
  }
  return { base, rows };
}

module.exports = { groupsInPage };
