/**
 * Sand or snow that the wind has laid against something or over it: a low mound with a long flank to the wind and a short one behind its crest, thinning to
 * nothing at its edge, on the ground under it.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { windDrift } from 'roamwright/geometry/props/wind-drift.js';
 *
 * windDrift(into, { at: standing(2, 0, 0), wide: 6, deep: 3, high: 0.7 }); // the wind comes from +z
 * ```
 *
 * @level part
 * @need sand or snow banked against a wall, a road or a wreck, or a tongue of it over a pavement
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { underOf, within } from './craft.js';
import { writeShared } from './shared-corners.js';

const ROWS = 9,
  LINES = 7,
  crest = share => (share < 0.62 ? sstep(0, 0.62, share) : 1 - sstep(0.62, 1, share)); // from the windward edge, 0, to the lee, 1

/** The drift. It is drawn with natural rock, unless told another stuff: soft ash or snow shows no stone. */
export const windDrift = definePart(
  'windDrift',
  {
    wide: [5, 0.2, 200, 'm'],
    deep: [2.6, 0.2, 200, 'm'],
    high: [0.6, 0.02, 30, 'm'],
    sunk: [0.12, 0, 4, 'm'], // how far its edge goes under
    sand: [0xcdb586],
    vary: [0.04, 0, 1],
    groundAt: [null], // the ground's height by place, `(x, z) => y`, in the frame the whole is built in; `true`, as its site knows it; level if not said
    stuff: ['rock'],
  },
  (into, own) => {
    const { wide, deep, high, sunk, sand, vary } = own,
      under = underOf(own, into),
      chance = mulberry32(own.seed),
      [bow, shift] = [chance() * 0.5, (chance() - 0.5) * 0.2],
      height = (u, v) => {
        const over = u * 2 - 1 + shift * (1 - Math.abs(u * 2 - 1)),
          round = Math.max(0, 1 - over * over),
          x = (u - 0.5) * wide,
          z = (0.5 - v) * deep * (0.35 + 0.65 * Math.sqrt(round)) + bow * deep * over * over * 0.4; // its horns run on before the wind
        return [x, under(x, z) - sunk + (high + sunk) * round * crest(v), z];
      },
      corners = [],
      triangles = [];
    for (let i = 0; i <= ROWS; i++)
      for (let k = 0; k <= LINES; k++) {
        const at = height(i / ROWS, k / LINES),
          less = (a, b) => a.map((value, axis) => value - b[axis]),
          along = less(height(Math.min(1, i / ROWS + 0.03), k / LINES), height(Math.max(0, i / ROWS - 0.03), k / LINES)),
          back = less(height(i / ROWS, Math.min(1, k / LINES + 0.03)), height(i / ROWS, Math.max(0, k / LINES - 0.03))),
          normal = [
            along[1] * back[2] - along[2] * back[1],
            along[2] * back[0] - along[0] * back[2],
            along[0] * back[1] - along[1] * back[0],
          ],
          up = Math.sign(normal[1]) || 1,
          size = Math.hypot(...normal) || 1;
        corners.push([...at, ...(size > 1e-9 ? normal.map(value => (value * up) / size) : [0, 1, 0]), 1]);
        if (i && k) {
          const here = i * (LINES + 1) + k;
          triangles.push(here, here - 1, here - LINES - 2, here, here - LINES - 2, here - LINES - 1);
        }
      }
    within(into, own.stuff, own, builder => writeShared(builder, corners, triangles, C(sand, vary, chance)));
    return {};
  },
);
