/**
 * The sheet of a curtain of glass that hangs on cables between a line over it and a free edge under it: over a stage, before a hall, round a courtyard. Its lower edge is held at a few nodes and
 * bows up between them, as a net under tension does. `createPaneNet` (rendering/materials/pane-net.js) draws its panes from the metres this leaves in `uv`. Worker-safe.
 *
 * ```js
 * import { bowedEdge, paneCurtain } from 'roamwright/geometry/towns/pane-curtain.js';
 *
 * const foot = bowedEdge([[-9, 4, 0], [0, 4, 1], [9, 4, 0]], { bow: 1.2 });
 * const curtain = paneCurtain({ top: z => [z, 12 - (z * z) / 27, 0], foot, belly: [0, -0.4, 0.6] });
 * // curtain.position, .uv and .index for a geometry (`sheetMesh`), curtain.edge for the cable along its foot
 * ```
 *
 * @level part
 * @need a glass curtain over a stage, a net of panes with a scalloped edge, a hanging screen of glass
 * @module
 */

/**
 * A line held at nodes that bows up between them.
 *
 * @param {number[][]} nodes `[x, y, z]`, two or more.
 * @param {{ bow?: number, step?: number }} [o] How far the middle between two lies over the straight line, metres; how far its points are apart.
 * @returns {number[][]}
 */
export function bowedEdge(nodes, { bow = 1.9, step = 1.5 } = {}) {
  const line = [nodes[0]];
  for (let i = 1; i < nodes.length; i++) {
    const [a, b] = [nodes[i - 1], nodes[i]],
      count = Math.max(1, Math.ceil(Math.hypot(...b.map((value, axis) => value - a[axis])) / step));
    for (let k = 1; k <= count; k++) {
      const share = k / count;
      line.push(a.map((value, axis) => value + (b[axis] - value) * share + (axis === 1 ? bow * 4 * share * (1 - share) : 0)));
    }
  }
  return line;
}

/**
 * @param {object} o
 * @param {(point: number[], i: number) => number[]} o.top `[x, y, z]` over a point of the foot. @param {number[][]} o.foot Its lower edge.
 * @param {number[]} [o.belly=[0, 0, 0]] How far its middle hangs out of the straight between them, `[x, y, z]`, metres. @param {number} [o.down=8] Pieces from the top to the foot.
 * @returns {{ position: Float32Array, uv: Float32Array, index: Uint32Array, edge: number[][] }} Metres: `uv` along the foot and up from it.
 */
export function paneCurtain({ top, foot, belly = [0, 0, 0], down = 8 }) {
  const [position, uv, index] = [[], [], []];
  let along = 0;
  foot.forEach((low, i) => {
    const high = top(low, i),
      long = Math.hypot(...low.map((value, axis) => value - high[axis]));
    if (i) along += Math.hypot(low[0] - foot[i - 1][0], low[2] - foot[i - 1][2]);
    for (let k = 0; k <= down; k++) {
      const share = k / down;
      position.push(...high.map((value, axis) => value + (low[axis] - value) * share + Math.sin(Math.PI * share) * belly[axis]));
      uv.push(along, long * (1 - share));
      if (!i || !k) continue;
      const at = i * (down + 1) + k,
        before = at - down - 1;
      index.push(before - 1, before, at - 1, before, at, at - 1);
    }
  });
  return { position: new Float32Array(position), uv: new Float32Array(uv), index: new Uint32Array(index), edge: foot };
}
