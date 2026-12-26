/**
 * The skeleton of a tree with one leader: a stem to its very top, whorl after whorl of limbs a year apart, each limb a drooping bough
 * with side shoots both ways, longest where it is oldest: spruces, firs, great redwoods. Its nodes are thickened and skinned as any
 * other tree's (tree-skeleton.js, tree-wood.js). Worker-safe: plain arithmetic.
 *
 * @level part
 * @module
 */

import { clamp, lerp, TAU } from '../../math/numbers/scalar.js';
import { boleNodes } from './tree-skeleton.js';

const GOLDEN = 2.39996;

// The value of evenly stepped shares at `t`, 0 to 1.
const along = (shares, t) => {
  const place = clamp(t, 0, 1) * (shares.length - 1),
    k = Math.min(shares.length - 2, Math.floor(place));
  return lerp(shares[k], shares[k + 1], place - k);
};

/**
 * Grows the nodes of a whorled tree, parents always before children; the stem's own come first and are marked `stem`.
 * @param {object} bole - `{ height, lean, wander }`: the stem's height to its tip, and how far that tip leans and it strays.
 * @param {object} whorls - How its limbs stand, in metres and radians.
 * @param {number} whorls.foot - Height of the lowest living whorl.
 * @param {number} whorls.apart - Metres between whorls low on the stem; they close to half that at its tip.
 * @param {number[]} whorls.limbs - Limbs to a whorl, [lowest, highest].
 * @param {number} whorls.reach - A limb's greatest length.
 * @param {number[]} whorls.profile - The limbs' lengths from the lowest whorl to the tip, as shares of `reach` at even steps.
 * @param {number[]} whorls.pitch - How far a limb rises (or, under 0, falls) as it leaves the stem, [lowest, highest].
 * @param {number} whorls.droop - How far it bends down along its length.
 * @param {number} whorls.lift - How far its last third turns up again to the light.
 * @param {number} whorls.sides - Metres between its side shoots.
 * @param {number} whorls.shoot - A side shoot's length, as a share of what is left of the limb beyond it.
 * @param {number} whorls.hang - How far the side shoots hang below the limb, 0 level to 1 straight down.
 * @param {number} [whorls.gaps=0] - The share of limbs that are lost.
 * @param {number} step - Metres between nodes.
 * @param {() => number} random - The tree's own stream.
 * @param {number[]} lean - Metres its tip stands off its foot, [x, z].
 * @returns {Array<{p: number[], parent: number, way: number[], stem?: boolean}>}
 */
export function whorlNodes(bole, whorls, step, random, lean) {
  const { foot, apart, limbs, reach, profile, pitch, droop, lift, sides, shoot, hang, gaps = 0 } = whorls,
    nodes = boleNodes({ height: bole.height, step, lean, wander: bole.wander, random });
  for (const node of nodes) node.stem = true;
  const stem = nodes.length,
    stemAt = y => clamp(1 + Math.round((y / bole.height) * (stem - 2)), 1, stem - 2),
    grow = (parent, way, length, bend) => {
      // a shoot of `length` from a node, its pitch bent by `bend(t)`; gives its nodes
      const count = Math.max(1, Math.round(length / step)),
        own = [];
      let from = parent;
      for (let k = 1; k <= count; k++) {
        const rise = way.pitch + bend(k / count) + (random() - 0.5) * 0.12,
          turn = way.turn + (random() - 0.5) * 0.14,
          level = Math.cos(rise),
          aim = [Math.cos(turn) * level, Math.sin(rise), Math.sin(turn) * level],
          { p } = nodes[from],
          run = length / count;
        nodes.push({ p: p.map((v, a) => v + aim[a] * run), parent: from, way: aim });
        from = nodes.length - 1;
        own.push(from);
      }
      return own;
    };
  let turn = random() * TAU;
  for (let y = foot; y < bole.height - 0.12; ) {
    const t = (y - foot) / (bole.height - foot),
      count = Math.round(lerp(limbs[0], limbs[1], t));
    turn += GOLDEN * 0.5;
    for (let k = 0; k < count; k++) {
      if (random() < gaps) continue;
      const length = reach * along(profile, t) * lerp(0.72, 1.12, random()),
        way = { turn: turn + ((k + (random() - 0.5) * 0.5) / count) * TAU, pitch: lerp(pitch[0], pitch[1], t) + (random() - 0.5) * 0.22 },
        sag = droop * clamp(length / reach + 0.25, 0, 1),
        limb = grow(stemAt(y + (random() - 0.5) * apart * 0.5), way, length, u => -sag * u + lift * Math.max(0, u - 0.62) * 2.6);
      const every = Math.max(1, Math.round(sides / step));
      for (let i = 0; i < limb.length - 1; i++) {
        const out = (i + 1) / limb.length;
        if (out < 0.22 || i % every) continue; // a bough is bare near the stem, where no light comes
        for (const side of [-1, 1]) {
          const long = Math.min(shoot * length * (1.05 - out) + step * 0.8, length * 0.5) * lerp(0.75, 1.15, random());
          grow(
            limb[i],
            { turn: way.turn + side * lerp(0.7, 1.05, random()), pitch: -hang * lerp(0.5, 1, random()) },
            long,
            u => -hang * 0.7 * u,
          );
        }
      }
    }
    y += apart * lerp(1, 0.5, t) * lerp(0.85, 1.15, random());
  }
  return nodes;
}
