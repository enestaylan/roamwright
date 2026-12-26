/**
 * A creature's tail, for a body put together from parts (creature-parts.js).
 *
 * ```js
 * import { trunk } from 'roamwright/geometry/animals/creature-parts.js';
 * import { buildOfShape, createCreatureShape } from 'roamwright/geometry/animals/creature-shape.js';
 * import { tail } from 'roamwright/geometry/animals/creature-tail.js';
 *
 * const shape = createCreatureShape();
 * const { dock } = trunk(shape, { high: 1.4 }); // metres; the dock is where a tail stands
 * tail(shape, { at: dock.at, fits: dock, long: 0.9, brush: 0.2 });
 * const build = buildOfShape(shape);
 * ```
 *
 * @level part
 * @need a tail, for a beast of my own
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { placeOf, jointOf } from './creature-parts.js';

const TAIL_BONES = 5,
  LEAST_TAIL = 0.019; // how thin a tail may be, of its root's height, before the net of the skin would lose it

/**
 * A tail. `up` is how it is carried, radians from level: less than 0 hanging. `droop` is how much more it hangs towards its end. `brush` is how long the hair at
 * its end is. Joint: `tip`.
 */
export const tail = definePart(
  'tail',
  {
    long: [0.6, 0.01, 60, 'm'],
    thick: [null, 0.002, 12, 'm'],
    narrows: [0.3, 0.02, 1.5],
    up: [-0.9, -1.55, 1.5, 'radians'],
    droop: [0.5, -2, 2, 'radians'],
    brush: [0, 0, 2, 'm'],
  },
  (shape, { at, fits, long, thick, narrows, up, droop, brush }) => {
    const [, y0, z0] = placeOf(at),
      stout = 0.5 * (thick ?? fits?.wide ?? 0.12 * long),
      lies = !!fits?.lies,
      least = LEAST_TAIL * (lies ? 0.3 * long : y0),
      count = 12,
      thin = u => Math.max(least, stout * lerp(1, narrows, u ** 0.8)),
      line = [[y0, z0, stout]];
    for (let i = 1; i <= count; i++) {
      const u = i / count,
        // it leaves the body behind it before it hangs or stands
        a = clamp(lerp(0.25 * up, up - droop * u, Math.min(1, 2.6 * u)), -1.54, 1.54),
        [y, z] = line[i - 1];
      if (lies) line.push([thin(u), z - long / count, thin(u)]);
      else line.push([Math.max(0.03 * long, y + (Math.sin(a) * long) / count), z - (Math.cos(a) * long) / count, thin(u)]);
    }
    // a body is no thinner where a stout tail leaves it than the tail is
    for (const row of lies ? [] : shape.runs.trunk) {
      const share = sstep(3 * stout, 0, row[1] - z0) * sstep(0.03, 0.06, stout / y0);
      row[0] = lerp(row[0], y0, share);
      for (const c of [2, 3, 4]) row[c] = Math.max(row[c], 0.97 * stout * share);
    }
    const boneAt = u => 'tail' + (1 + Math.min(TAIL_BONES - 1, Math.floor(u * TAIL_BONES)));
    shape.runs.tail.push(
      ...line
        .map(([y, z, r], i) => [y, z, r, r, 0.94 * r, 2, 2, boneAt(i / count)])
        .slice(1)
        .reverse(),
    );
    for (let k = 0; k < TAIL_BONES; k++) shape.joints['tail' + (k + 1)] = line[Math.round((k * count) / TAIL_BONES)].slice(0, 2);
    shape.tail = { line, bare: false, brush };
    const [y, z] = line[count];
    return { tip: jointOf([0, y, z], { up: Math.PI, wide: 2 * thin(1), deep: 2 * thin(1), bone: 'tail5' }) };
  },
);
