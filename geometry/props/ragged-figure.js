/**
 * A small figure in rags with its arms up and out and its legs apart, looking to +z: a scarecrow on its stake, an effigy, somebody bound, for a field of them seen
 * from far off. It has no face and little shape; near ones are rounded.
 *
 * ```js
 * import { standing } from 'roamwright/geometry/props/craft.js';
 * import { raggedFigure } from 'roamwright/geometry/props/ragged-figure.js';
 *
 * raggedFigure(into, { at: standing(4, 1.3, 0), size: 0.9 });
 * ```
 *
 * @level part
 * @need a scarecrow or an effigy on its stake, or a field of bound figures seen from far off
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C, stick } from '../builder/primitives.js';
import { within } from './craft.js';
import { ringed } from './limb.js';

/** The figure, its hips at its joint. No joints of its own. */
export const raggedFigure = definePart(
  'raggedFigure',
  {
    size: [1, 0.1, 40], // 1 for one that is a metre and a quarter tall
    spread: [0.86, 0, 1.6, 'radians'], // how far its arms are from straight up
    astride: [0.42, 0, 1.4, 'radians'], // and its legs from straight down
    rags: [0x8a8474],
    skin: [0xb89a80],
    vary: [0.1, 0, 1],
  },
  (into, own) => {
    const { size, spread, astride, rags, skin, vary, detail } = own, // a far one is open at neck and hem
      chance = mulberry32(own.seed),
      [cloth, bare] = [C(rags, vary, chance), C(skin, vary, chance)],
      sides = detail ? 4 : 7,
      body = (rows, color) =>
        ringed(
          builderOf,
          rows.slice(...(detail ? [1, -1] : [])).map(([y, half, z = 0]) =>
            Array.from({ length: sides }, (_, k) => {
              const angle = ((k + 0.5) / sides) * Math.PI * 2;
              return [Math.sin(angle) * half * size, y * size, (z + Math.cos(angle) * half * 0.62) * size];
            }),
          ),
          color,
        );
    let builderOf = null;
    within(into, 'cloth', own, builder => {
      builderOf = builder;
      body(
        [
          [-0.3, 0.001],
          [-0.3, 0.17],
          [-0.04, 0.12],
          [0.16, 0.15],
          [0.2, 0.001],
        ],
        cloth,
      ); // prettier-ignore its shift
      body(
        [
          [0.2, 0.001, 0.02],
          [0.24, 0.07, 0.03],
          [0.32, 0.095, 0.05],
          [0.4, 0.07, 0.04],
          [0.42, 0.001, 0.03],
        ],
        bare,
      ); // prettier-ignore its head, sunk forward
      for (const side of [-1, 1]) {
        const reach = (from, angle, long) => [
            from[0] + side * Math.sin(angle) * long * size,
            from[1] + Math.cos(angle) * long * size,
            from[2],
          ],
          shoulder = [side * 0.1 * size, 0.14 * size, 0],
          hip = [side * 0.07 * size, -0.26 * size, 0];
        stick(builder, shoulder, reach(shoulder, spread, 0.6), 0.055 * size, bare);
        stick(builder, hip, reach(hip, Math.PI - astride, 0.56), 0.065 * size, bare);
      }
    });
    return {};
  },
);
