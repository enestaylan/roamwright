/**
 * A house with twin ends, mirrored bays and a set-back top floor.
 *
 * ```js
 * import { bayHouse } from 'roamwright/geometry/premises/bay-house.js';
 * const house = bayHouse({name:'Court',at:[0,0],length:28,frontLine:2,rearLine:-12,ends:{out:2,front:0,back:-10},setback:1,facade:[],rear:[],recess:{look:'stair',from:3,to:6,deep:1},looks:{stair:{windows:null}},main:{},upper:{},levels:[3,3],topHeight:3,roof:{kind:'flat'}});
 * ```
 *
 * @level whole
 * @need a house with twin ends, mirrored bays and a set-back top floor
 * @module
 */
import { baysOf, shellPlan, wallOf } from './shell-plan.js';
import { bentOutline } from '../../math/plane/curve.js';
/**
 * Mirror a sequence of front bays and rooftop towers between two projecting ends.
 * @param {object} o Plan with length, frontLine, rearLine, ends (out, front, back) and setback, in metres.
 * @param {object[]} o.facade Front bays. @param {object[]} o.rear Rear bays. @param {object} o.recess End recess.
 * @param {object} o.looks Bay finishes. @param {object} o.main Main front. @param {object} o.upper Recessed top front.
 * @param {number[]} o.levels Heights above the cellar. @param {number} o.topHeight Height of top floor.
 * @param {object} [o.cellar] Cellar storey. @param {number} [o.cellars] Count below grade.
 * @param {object} o.roof Roof finish. @param {object[]} [o.houses] Towers in front order. @param {object} [o.services] Pipes and vents.
 * @param {boolean} [o.isLeft] Keep the front in its original order.
 * @returns {object} Closed plan.
 */
export function bayHouse({
  length,
  frontLine,
  rearLine,
  ends,
  setback,
  facade,
  rear,
  recess,
  looks,
  main,
  upper,
  levels,
  topHeight,
  cellar,
  cellars = 0,
  roof,
  houses = [],
  services,
  isLeft = true,
  ...told
}) {
  const { out, front, back } = ends,
    outline = [[0, rearLine], [0, back], [-out, back], [-out, front], [0, front], [0, frontLine], [length, frontLine], [length, front], [length + out, front], [length + out, back], [length, back], [length, rearLine]], // prettier-ignore
    slot = side => ({ side, ...recess }),
    face = isLeft ? facade : facade.map(([look, from, to, deep]) => [look, length - to, length - from, deep]).reverse(),
    top = [[-out, back], [-out, front], [0, front], [0, frontLine - setback], [length, frontLine - setback], [length, front], [length + out, front], [length + out, back], [length, back], [length, rearLine + setback], [0, rearLine + setback], [0, back]], // prettier-ignore
    towers = houses.map(({ at: [x, z], ...row }) => ({ at: [isLeft ? x : length - x, z], ...row }));
  return shellPlan({
    ...told,
    outline,
    bays: [...baysOf(5, face), ...baysOf(11, rear), slot(2), slot(8)],
    looks,
    cellars,
    storeys: [
      ...Array.from({ length: cellars }, () => ({ ...cellar })),
      ...levels.map(height => ({ height })),
      { height: topHeight, outline: top },
    ],
    doors: [[length / 2, rearLine]],
    front: main,
    fronts: [
      [0, frontLine - setback, length],
      [length, rearLine + setback, 0],
    ].map(([from, z, to]) => ({
      near: [(from + to) / 2, z],
      storeys: [levels.length],
      ...upper,
    })),
    roof: {
      ...roof,
      parts: [[[-out, rearLine + setback], [-out, frontLine - setback], [length + out, frontLine - setback], [length + out, rearLine + setback]]], // prettier-ignore
      houses: towers,
    },
    around: { services: { ...services, seed: cellars + 3 } },
  });
}

/**
 * Turn the bent side of a polygon into flat walls with their own frames. The first two points close the straight back.
 * @param {number[][]} points Corners in order. @param {object} options As for bentOutline.
 * @returns {object} Arc, back corner and wall frames.
 */
export function bentFront(points, options) {
  const [far, back, ...bent] = bentOutline(points, options),
    arc = [...bent, far];
  return { arc, back, walls: arc.slice(1).map((to, i) => wallOf(arc[i], to)) };
}

/**
 * Recess a series of bays along a faceted front, with a lintel over each one.
 * @param {object[]} walls Wall frames in order, starting at side zero.
 * @param {object} o Bay count, width (wide), depth (deep), clear height (high) and coping height (top).
 * @param {number} [o.entry] Index of the door bay.
 * @param {object} o.face Lintel surface.
 * @param {object} o.ceiling Soffit finish.
 * @returns {object} Bays for the shell and lintels for its porches.
 */
export function recessedArcade(walls, { bays, wide, deep, high, top, entry, face, ceiling }) {
  const arcade = walls
    .slice(0, bays)
    .map(({ long }, side) => ({ side, look: side === entry ? 'way' : 'pier', from: (long - wide) / 2, to: (long + wide) / 2, deep }));
  const lintels = arcade.map(({ from, to, side }) => {
    const { at } = walls[side];
    return {
      outline: [at(from), at(to), at(to, -deep), at(from, -deep)],
      under: high,
      thick: top - high,
      ...face,
      piers: { places: [] },
      ceiling,
    };
  });
  return { arcade, lintels };
}
