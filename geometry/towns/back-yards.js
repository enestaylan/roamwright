/**
 * The ground behind close-set houses, parted into yards: behind each house as broad and as deep a piece as is free, never on a lane, in
 * another house or in another's yard, and the plots nobody has built on. `planBackYards` says where, `standYards` builds them (`houseYard`). Worker-safe.
 *
 * ```js
 * import { planBackYards } from 'roamwright/geometry/towns/back-yards.js';
 * import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';
 *
 * const lanes = [{ line: [[-60, 0], [60, 8]], width: 3 }];
 * const plots = planCloseRows({ lanes, empty: 0.15, keepEmpty: true, seed: 7 });
 * const yards = planBackYards({ plots, lanes }); // each { x, z, wide, deep, turn, plot }, its front towards its house, or its lane
 * ```
 *
 * @level place
 * @need yards and gardens behind the houses of an old town, instead of bare ground
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { spacedCurve } from '../../math/plane/curve.js';
import { rectangleCorners, rectanglesOverlap } from '../../math/plane/rectangles.js';
import { houseYard } from './house-yard.js';

const CELL = 24, // metres of the squares neighbours are looked for in
  STEP = 0.8, // metres between two points of a lane, and by which a yard is made less deep until it fits
  APART = 0.15; // metres left between a yard and what it lies against

/**
 * @typedef {object} BackYard
 * @property {number} x Its middle, metres.
 * @property {number} z
 * @property {number} wide Along its house's back.
 * @property {number} deep Away from it.
 * @property {number} turn Radians: its front, +z of its own frame, looks at its house; that of an empty plot at its lane.
 * @property {import('./close-rows.js').ClosePlot} plot Whose it is.
 */

/**
 * @param {object} options
 * @param {import('./close-rows.js').ClosePlot[]} options.plots The houses (`planCloseRows`); one with `isEmpty` is a yard as a whole.
 * @param {{ line: number[][], width?: number }[]} [options.lanes=[]] What no yard lies on: each lane's points and its width, 3 m unless given.
 * @param {[number, number]} [options.deep=[3, 11]] The least and the most a yard is deep, metres.
 * @param {number} [options.verge=0.4] Metres kept from a lane.
 * @param {(x: number, z: number) => boolean} [options.within] Whether a corner may lie there; everywhere unless given.
 * @param {{ x: number, z: number, reach: number }[]} [options.keepOff=[]] What stands there already, in circles.
 * @returns {BackYard[]}
 */
export function planBackYards({ plots, lanes = [], deep: [least, most] = [3, 11], verge = 0.4, within = () => true, keepOff = [] }) {
  const taken = new Map(),
    ways = new Map(),
    keyOf = (x, z) => `${Math.floor(x / CELL)},${Math.floor(z / CELL)}`,
    put = (kept, x, z, what) => (kept.get(keyOf(x, z)) ?? kept.set(keyOf(x, z), []).get(keyOf(x, z))).push(what),
    isAnyNear = (kept, x, z, isSo) => [-CELL, 0, CELL].some(dx => [-CELL, 0, CELL].some(dz => kept.get(keyOf(x + dx, z + dz))?.some(isSo))),
    yards = [];
  for (const { line, width = 3 } of lanes)
    for (const [x, z] of spacedCurve(line, STEP)) put(ways, x, z, { x, z, reach: width / 2 + verge });
  for (const { x, z, wide, deep, turn, isEmpty } of plots) if (!isEmpty) put(taken, x, z, rectangleCorners(x, z, wide, deep, turn));

  function fits({ x, z, wide, deep, turn }, corners) {
    const [sine, cosine] = [Math.sin(turn), Math.cos(turn)],
      isNearer = spot => {
        const across = Math.max(0, Math.abs((spot.x - x) * cosine - (spot.z - z) * sine) - wide / 2),
          along = Math.max(0, Math.abs((spot.x - x) * sine + (spot.z - z) * cosine) - deep / 2);
        return across * across + along * along < spot.reach * spot.reach;
      };
    return (
      !keepOff.some(isNearer) &&
      !isAnyNear(ways, x, z, isNearer) &&
      !isAnyNear(taken, x, z, other => rectanglesOverlap(corners, other)) &&
      corners.every(([cx, cz]) => within(cx, cz))
    );
  }
  for (const plot of plots) {
    const { x, z, turn, wide, isEmpty } = plot,
      [sine, cosine] = [Math.sin(turn), Math.cos(turn)];
    for (let deep = isEmpty ? plot.deep : most; deep >= least; deep -= STEP) {
      const back = isEmpty ? (plot.deep - deep) / 2 : -(plot.deep + deep) / 2 - APART, // an empty plot keeps its front on the lane
        yard = { x: x + sine * back, z: z + cosine * back, wide: wide - APART * 2, deep, turn, plot },
        corners = rectangleCorners(yard.x, yard.z, yard.wide, deep, turn);
      if (!fits(yard, corners)) continue;
      put(taken, yard.x, yard.z, corners);
      yards.push(yard);
      break;
    }
  }
  return yards;
}

/**
 * Builds them: what each holds is left to chance.
 *
 * @param {BackYard[]} yards
 * @param {(x: number, z: number) => object} siteAt The house kit's site for a place, its ground known; with a `plant` (`createWorldGarden`) things grow.
 * @param {object} options
 * @param {(x: number, z: number) => number} options.groundAt The ground's height, metres.
 * @param {(chance: () => number, yard: BackYard) => object} [options.words] What differs in one, as `houseYard` takes it: its bounds, its colours, its `detail`.
 * @param {[number, number]} [options.size=[0.55, 0.9]] The least and the greatest of its trees, beside one full grown.
 * @param {number} [options.seed=0]
 * @returns {{ solids: object[], trees: { x: number, z: number, size: number }[], roofs: object[] }} What stops a walker, as joints; where a tree stands, for `standWorldTrees`; and the sheds as
 *   they stop who flies, for `addHouses`.
 */
export function standYards(yards, siteAt, { groundAt, words = () => ({}), size: [small, great] = [0.55, 0.9], seed = 0 }) {
  const chance = mulberry32(seed * 7 + 41),
    solids = [],
    roofs = [],
    trees = [];
  for (const yard of yards) {
    const { x, z, wide, deep, turn, plot } = yard,
      at = new Matrix4().makeRotationY(turn).setPosition(x, groundAt(x, z), z),
      own = { front: Boolean(plot.isEmpty), onGround: true, seed: Math.floor(chance() * 1e6), ...words(chance, yard) },
      made = houseYard(siteAt(x, z), { at, wide, deep, ...own });
    solids.push(...made.solids);
    roofs.push(...made.roofs);
    for (const { at: spot } of made.trees)
      trees.push({ x: spot.elements[12], z: spot.elements[14], size: small + chance() * (great - small) });
  }
  return { solids, trees, roofs };
}
