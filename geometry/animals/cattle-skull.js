/**
 * The head of a cloven-footed beast as parts of a body's field (geometry/bodies/creature-field.js): its own kind's skull (bovine-skull.js, caprine-skull.js,
 * camel-skull.js), hung at the poll in the size and at the slope the build carries it.
 *
 * @level part
 * @module
 */

import { bovineSkull } from './bovine-skull.js';
import { camelSkull } from './camel-skull.js';
import { headKind } from './cattle-head-marks.js';
import { caprineSkull } from './caprine-skull.js';

const SKULLS = { cattle: bovineSkull, bison: bovineSkull, sheep: caprineSkull, goat: caprineSkull, deer: caprineSkull, camel: camelSkull };

/**
 * The parts of a build's head, hung in its frame.
 * @param {object} p The build.
 * @param {(across: number, out: number, along: number) => number[]} head The head's frame (`cattleHeadFrame`).
 * @param {object} A The build's landmarks.
 */
function cattleSkull(p, head, A) {
  const k = A.head,
    long = part => part.map(v => v * k);
  return SKULLS[headKind(p)](p).map(part => {
    const { turn = 0, k: melt = 0.02, ...rest } = part,
      made = { ...rest, k: melt * k };
    if (part.loft)
      made.loft = part.loft.map(([along, top, low, half, a = 2.2, b = 2.2]) => {
        const c = head(0, (top + low) / 2, along);
        return [c[1], c[2], ((top - low) / 2) * k, ((top - low) / 2) * k, half * k, a, b];
      });
    if (part.muscle) made.muscle = part.muscle.map(([x, up, along, r]) => [...head(x, up, along), r * k]);
    if (part.ball) Object.assign(made, { ball: head(...part.ball), r: long(part.r), tilt: A.slope + turn });
    if (part.swell) Object.assign(made, { swell: head(...part.swell), r: long(part.r), by: part.by * k, tilt: A.slope + turn });
    return made;
  });
}

export { cattleSkull };
