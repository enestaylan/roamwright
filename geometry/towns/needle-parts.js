/**
 * A needle of one stone: an obelisk, or a pyramid drawn out tall. It may be withered by weather or fire on every side but its front, which was dressed smooth and
 * keeps its lines for whatever is cut into it.
 *
 * ```js
 * import { createHouseKit, createUnitShapes } from 'roamwright';
 * import { needle } from 'roamwright/geometry/towns/needle-parts.js';
 * import { signRows } from 'roamwright/geometry/towns/wall-marks.js';
 *
 * const houses = createHouseKit({ shapes: createUnitShapes() });
 * const into = houses.site(houses.kitNew(), { seed: 4 });
 * const { face } = needle(into, { wide: 2.6, head: 0.5, high: 9.5, withered: 0.5 });
 * signRows(into, { at: face.at, up: 1.4, columns: 8, rows: 11, line: 0.6, narrows: 0.6 });
 * ```
 *
 * @level part
 * @need an obelisk, a needle of stone or a tall pyramid, whole or withered on all sides but one
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';
import { inFrame } from '../builder/assemble.js';
import { placedPart } from '../builder/placed-part.js';
import { writeShared } from '../props/shared-corners.js';
import { uprightJoint } from './house-parts.js';
import { stoneOf } from './stonework-parts.js';

const SIDES = 4;

/**
 * The needle, the middle of its foot at the joint. Joints: `top`; `face`, the foot of its dressed front, leaning back as that does; and `solids`.
 */
export const needle = placedPart(
  'needle',
  {
    wide: [2, 0.1, 60, 'm'], // each side at its foot
    head: [0.4, 0.01, 40, 'm'], // and at its top
    high: [9, 0.2, 200, 'm'],
    sunk: [0.3, 0, 20, 'm'],
    withered: [0, 0, 1], // how far its other sides have shrunk in, in folds and hollows
    course: [0.45, 0.05, 10, 'm'], // from one row of its corners to the next: how finely it is worn
    stone: [null],
    vary: [0.06, 0, 1],
    stuff: ['stone'],
    solid: [true],
  },
  (into, own) => {
    const { wide, head, high, sunk, withered, course, vary, seed } = own,
      { fbm } = createNoise(seed),
      rows = Math.max(1, Math.ceil(high / course)),
      cells = withered ? 7 : 1,
      halfAt = up => (wide + (head - wide) * Math.max(0, up / high)) / 2,
      color = stoneOf(into, own.stone),
      builder = into[own.stuff];
    // how far in a side has withered at a place, `along` it from -1 to 1: nothing on the front, and as much on both sides of a corner
    function eaten(side, along, up) {
      const front = side === 0 ? 0 : side === 2 ? 1 : (1 + (side === 1 ? along : -along)) / 2,
        round = side + along / 2,
        [x, z] = [Math.cos((round * Math.PI) / 2), Math.sin((round * Math.PI) / 2)],
        folds = fbm(x * 3.4 + 7, z * 3.4 + up * 0.16, 3, 5),
        hollows = fbm(x * 5 + 3, z * 5 + up * 0.9, 2, 9);
      return withered * front ** 0.6 * (0.55 * folds + 0.25 * hollows) * Math.sin(Math.PI * Math.min(1, 0.12 + (0.88 * up) / high)) ** 0.5;
    }
    inFrame(into, own, () => {
      for (let side = 0; side < SIDES; side++) {
        const [sin, cos] = [Math.sin((side * Math.PI) / 2), Math.cos((side * Math.PI) / 2)],
          pointAt = (across, row) => {
            const up = (row / rows) * high,
              along = (across / cells) * 2 - 1,
              half = halfAt(up) * (1 - eaten(side, along, up)),
              [x, z] = [along * half, half];
            return [x * cos + z * sin, row ? up : -sunk, z * cos - x * sin];
          },
          normalAt = (across, row) => {
            const [a, b] = [pointAt(Math.max(0, across - 1), row), pointAt(Math.min(cells, across + 1), row)],
              [c, d] = [pointAt(across, Math.max(0, row - 1)), pointAt(across, Math.min(rows, row + 1))],
              [ux, uy, uz] = a.map((value, axis) => b[axis] - value),
              [vx, vy, vz] = c.map((value, axis) => d[axis] - value),
              out = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx],
              long = Math.hypot(...out) || 1;
            return out.map(value => value / long);
          },
          corners = [],
          triangles = [];
        for (let row = 0; row <= rows; row++)
          for (let across = 0; across <= cells; across++) {
            const here = corners.length,
              tone =
                1 +
                vary * 2 * (fbm(across * 0.7 + side * 9, row * 0.5, 2, 13) - 0.5) -
                0.5 * eaten(side, (across / cells) * 2 - 1, (row / rows) * high);
            corners.push([...pointAt(across, row), ...normalAt(across, row), tone]);
            if (row < rows && across < cells) triangles.push(here, here + 1, here + cells + 2, here, here + cells + 2, here + cells + 1);
          }
        writeShared(builder, corners, triangles, color);
      }
      const top = halfAt(high) * 0.98;
      builder.box(0, high - 0.02, 0, top * 2, 0.02, top * 2, color);
    });
    return {
      top: uprightJoint(own, [0, high, 0], { wide: head, deep: head }),
      face: uprightJoint(own, [0, 0, wide / 2], { wide, deep: high }, 0, Math.atan2((wide - head) / 2, high)),
      solids: own.solid ? [uprightJoint(own, [0, 0, 0], { wide, deep: wide })] : [],
    };
  },
);
