/**
 * The least of a small animal, for one of thousands or one far off: from its light skin, a body of four sides through the same outline
 * and colours, its wings as they are, and each leg two slivers that still step (some sixty triangles in all).
 *
 * ```js
 * const speck = geometryOf(speckBody(spiderBody({ far: true }), SPIDER_LEGS));
 * ```
 *
 * @level part
 * @need thousands of small animals far off, a few triangles each
 * @module
 */

import { HideBuilder } from './hide-builder.js';
import { HIDE } from './hide-tags.js';

const STATIONS = 6;

/**
 * A small creature in the fewest triangles that still have its outline, for one that is a few pixels across.
 *
 * @param {object} far The arrays of its light skin, with the limb of each point (`aLimb`).
 * @param {object[]} [legs] Its walking legs (`legsOf`): one on foot; none, and its wings are kept instead.
 * @returns {object} Its arrays, for `geometryOf`.
 */
export function speckBody(far, legs = null) {
  const { position, color, aLimb, aHide, index } = far,
    builder = new HideBuilder(),
    trunk = [];
  for (let i = 0; i < aLimb.length; i++) if (!aLimb[i]) trunk.push(i);
  const zs = trunk.map(i => position[i * 3 + 2]),
    lo = Math.min(...zs),
    step = (Math.max(...zs) - lo) / (STATIONS - 1),
    tone = i => [0, 1, 2].map(k => color[i * 3 + k] / 255),
    mean = of => of.reduce((sum, i) => tone(i).map((v, k) => sum[k] + v / of.length), [0, 0, 0]),
    stations = Array.from({ length: STATIONS }, (_, s) => {
      const z = lo + s * step,
        near = trunk.filter(i => Math.abs(position[i * 3 + 2] - z) <= step * 0.7),
        of = near.length ? near : trunk,
        ys = of.map(i => position[i * 3 + 1]),
        low = Math.min(...ys),
        high = Math.max(...ys),
        wide = Math.max(...of.map(i => Math.abs(position[i * 3]))),
        half = (high - low) / 2;
      return { row: [0, low + half, z, wide, half, half], tone: mean(of) };
    });
  builder.loft(
    stations.map(s => s.row),
    { sides: 4, steps: 1, hide: () => [1, 0, HIDE.chitin, 0.3], color: u => stations[Math.round(u * (STATIONS - 1))].tone },
  );
  if (legs) {
    const dark = mean([...aLimb.keys()].filter(i => aLimb[i] > 0)),
      hide = [1, 0, HIDE.chitin, 0.3],
      up = [0, 1, 0];
    legs.forEach((leg, i) => {
      const thick = Math.hypot(leg.toe[0] - leg.hip[0], leg.toe[2] - leg.hip[2]) * 0.05,
        beside = [-(leg.toe[2] - leg.hip[2]), 0, leg.toe[0] - leg.hip[0]].map(
          v => (v / Math.hypot(leg.toe[0] - leg.hip[0], leg.toe[2] - leg.hip[2])) * thick,
        ),
        at = (p, way, limb) =>
          builder.point(
            p.map((v, k) => v + way * beside[k]),
            up,
            dark,
            hide,
            undefined,
            i * 4 + limb,
          );
      builder.index.push(at(leg.hip, 1, 1), at(leg.hip, -1, 1), at(leg.knee, 0, 1));
      builder.index.push(at(leg.knee, 1, 1), at(leg.knee, -1, 1), at(leg.toe, 0, 3));
    });
  } else {
    const kept = new Map();
    for (let t = 0; t < index.length; t++) {
      const i = index[t];
      if (aLimb[i] >= 0) continue;
      if (!kept.has(i))
        kept.set(
          i,
          builder.point(
            [position[i * 3], position[i * 3 + 1], position[i * 3 + 2]],
            [0, 1, 2].map(k => far.normal[i * 3 + k] / 127),
            tone(i),
            [0, 1, 2, 3].map(k => aHide[i * 4 + k]),
            undefined,
            aLimb[i],
          ),
        );
      builder.index.push(kept.get(i));
    }
  }
  return builder.parts({ skinned: false, limbs: true });
}
