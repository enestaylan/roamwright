/**
 * What is worn before the breast: straps across it that follow the clothes, tools slung there with or without their sheaths, a pendant on a cord. Each is built onto a
 * figure that is being made, from `worn` of `createFigureBuilder` (figure-body.js).
 *
 * ```js
 * import { chestStrap, pendant, slungAtChest } from 'roamwright/geometry/people/chest-gear.js';
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 *
 * const { buildBody } = createFigureBuilder({
 *   worn(figure) {
 *     for (const side of [-1, 1]) chestStrap(figure, { side, off: side < 0 ? 0.008 : 0.005 });
 *     slungAtChest(figure, 'knife', { side: 1 });
 *     pendant(figure, { colour: 0xc4b393 });
 *   },
 * });
 * ```
 *
 * Metres on a person of size 1 at rest, facing +z; `side` is -1 the left, +1 the right.
 *
 * @level whole
 * @need straps, blades or a pendant on a person's breast
 * @module
 */
import { CHEST } from '../bodies/figure-bones.js';
import { paint } from '../builder/stuff.js';
import { buildSheath, buildTool, toolOf } from '../props/tool-kinds.js';
import { aimedFrame } from '../builder/aimed-frame.js';
import { part } from './figure-gear.js';
import { triangle } from '../shapes/sculpt.js';

/**
 * A strap from a shoulder across to the other hip, lying on whatever covers the breast. Two of them, one a little farther `off`, are crossed.
 *
 * @param {object} figure The figure being made: its `body`, `leather` and `trunk`, the dressed breast's measures.
 * @param {object} [options]
 * @param {-1 | 1} [options.side] The shoulder it comes over.
 * @param {[number, number]} [options.from] Where it begins, to that side and up,
 * @param {[number, number]} [options.to] and where it ends.
 * @param {number} [options.wide] How wide it is.
 * @param {number} [options.off] How far off the clothes it lies.
 * @param {number} [options.rows] In how many steps it follows the breast.
 * @param {number | number[]} [options.colour] The figure's own leather if not said.
 */
export function chestStrap(
  figure,
  { side = 1, from = [0.155, 1.55], to = [-0.16, 1.02], wide = 0.038, off = 0.005, rows = 8, colour = figure.leather } = {},
) {
  const { body, trunk } = figure,
    leather = paint(figure.body, colour);
  let previous;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows,
      x = side * (from[0] - (from[0] - to[0]) * t),
      y = from[1] - (from[1] - to[1]) * t,
      edge = [-wide / 2, wide / 2].map(aside => [x + aside, y, trunk.reach(y, 1, 1, x + aside) + off, 0, 0, 1]);
    if (previous) {
      triangle(body, previous[0], previous[1], edge[0], leather, CHEST);
      triangle(body, edge[0], previous[1], edge[1], leather, CHEST);
    }
    previous = edge;
  }
}

/**
 * A tool slung across the breast, its grip up by the shoulder.
 *
 * @param {object} figure The figure being made: its `body`, `trunk`, `lod`, `kit`, and what its gear is of: `leather`, `metal`, `steel`.
 * @param {string} name Which (props/tool-kinds.js), of the engine's or told of by the world.
 * @param {object} [options]
 * @param {-1 | 1} [options.side] The shoulder its grip is at.
 * @param {boolean} [options.sheathed] In its sheath with only the grip showing, or bare.
 * @param {[number, number]} [options.grip] Where the grip is, to the side and up.
 * @param {number[]} [options.along] The way it goes from there, for the right side.
 * @param {[number, number]} [options.lies] The place where the breast's depth is taken, to the side and up,
 * @param {number} [options.off] and how far before it the tool lies.
 */
export function slungAtChest(
  figure,
  name,
  { side = 1, sheathed = true, grip = [0.145, 1.47], along = [-0.47, -0.88, -0.035], lies = [0.08, 1.39], off = 0.015 } = {},
) {
  const { body, trunk, lod, leather, metal, steel } = figure,
    depth = trunk.reach(lies[1], 1, 1, lies[0] * side) + off,
    own = {
      at: aimedFrame([side * grip[0], grip[1], depth], [side * along[0], along[1], along[2]], [0, 0, 1]),
      bone: CHEST,
      detail: Math.min(lod, 2), // the coarsest a tool is made
    },
    stuffs = { leather, metal, steel, iron: metal };
  if (sheathed) {
    buildSheath(body, toolOf(name, figure.kit.kinds), { ...own, ...stuffs });
    buildTool(body, name, { ...own, blade: null }, { stuffs, list: figure.kit.kinds });
  } else buildTool(body, name, own, { stuffs, list: figure.kit.kinds });
}

/** A bone with a waist, as a finger's is: [how far down it, half its thickness, half its width], metres. */
const FINGER_BONE = [
  [0, 0.007, 0.006],
  [0.008, 0.009, 0.007],
  [0.022, 0.005, 0.005],
  [0.041, 0.008, 0.006],
  [0.046, 0.005, 0.005],
];

/**
 * A small thing on a cord round the neck, hanging against the breast.
 *
 * @param {object} figure The figure being made.
 * @param {object} [options]
 * @param {number[][]} [options.rings] The thing's own form, a finger's bone if not said: [how far down it, half its thickness, half its width] …
 * @param {number | number[]} [options.colour] Its colour,
 * @param {number | number[]} [options.cord] the cord's,
 * @param {number} [options.thin] and half the cord's thickness.
 * @param {number[]} [options.from] Where the cord comes over the clothes at the right of the neck,
 * @param {number[]} [options.falls] the way it goes from there,
 * @param {number} [options.long] and for how long; the left one likewise.
 * @param {number[]} [options.hangs] Where the thing hangs,
 * @param {number[]} [options.leans] and which way it points.
 */
export function pendant(
  figure,
  {
    rings = FINGER_BONE,
    colour = 0xc4b393,
    cord = 0x514538,
    thin = 0.003,
    from = [0.064, 1.54, 0.054],
    falls = [-0.064, -0.13, 0.103],
    long = 0.178,
    hangs = [0, 1.412, 0.158],
    leans = [0.14, -1, 0],
  } = {},
) {
  const { body } = figure,
    stuff = paint(figure.body, colour),
    hide = paint(figure.body, cord);
  for (const side of [-1, 1])
    part(body, CHEST, aimedFrame([side * from[0], from[1], from[2]], [side * falls[0], falls[1], falls[2]], [1, 0, 0])).rod([
      [0, thin, thin, hide],
      [long, thin, thin, hide],
    ]);
  part(body, CHEST, aimedFrame(hangs, leans, [1, 0, 0])).rod(rings.map(([z, thick, wide]) => [z, thick, wide, stuff]));
}
