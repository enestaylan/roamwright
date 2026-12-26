/**
 * A river laid out for its land's ground: the smooth line its channel is cut along, its water's level at every share of it, and
 * how far beside it the land is shaped ({@link geometry/land/land-waters!createLandWaters createLandWaters} cuts it).
 *
 * @level part
 * @module
 */

import { spacedCurve } from '../../math/plane/curve.js';
import { lerp } from '../../math/numbers/scalar.js';
import { pathBox, pathSections } from '../ground/path-field.js';
import { fallReaches } from './waterfall.js';

const EASE_SPACING = 12; // metres between the points a river's valley is eased by

// Whether a river winds so steeply that beside one of its bends, within `reach` metres, its water stands `most` metres higher in one
// reach than in the next: a valley that took its level from the nearest water alone would step there, along a line as straight as a
// ruler's. `line` is its points with their `levels`, `spacing` metres apart; a bend's way round is longer than its way across by BEND.
const BEND = 1.3;
function stepsAtBends(line, levels, spacing, reach, most) {
  for (let i = 0; i < line.length; i++)
    for (let j = i + 1; j < line.length; j++) {
      if (levels[i] - levels[j] < most) continue;
      const across = Math.hypot(line[j][0] - line[i][0], line[j][1] - line[i][1]);
      if (across < reach && (j - i) * spacing > BEND * across) return true;
    }
  return false;
}

/**
 * A river as the ground reads it.
 * @param {import('./land-waters-shape.js').River} river - The river as its land's data has it.
 * @param {object} options
 * @param {import('./land-waters-shape.js').Ford[]} options.fords - Where it is waded.
 * @param {number} options.pastMouth - Metres a river into the sea is cut on past its mouth.
 * @param {number} options.reach - Metres from its line its valley is shaped, unless the river says.
 * @param {number} options.bendStep - Metres its water may stand higher in one reach than in the next beside a bend before its valley is
 * eased between them.
 * @returns {object} The river with its `line` of `n` points (cut on past its mouth, which lies at the share `mouthT`), its `length` in
 * metres from source to mouth, its water's `level` at a share of its line, its `fords` and `reach`, and the metres
 * from its source to the foot of each of its falls (`feet`). `easing` holds the points,
 * and their water's levels, its valley's floor is eased by (null: it takes the level of the nearest water). `springs` is true: the
 * land clears it where the river comes out of other water.
 */
export function riverChannel(river, { fords, pastMouth, reach, bendStep }) {
  const line = river.line ? river.line.slice() : spacedCurve(river.pts, river.marks?.length ? 8 : 40),
    mouth = line[line.length - 1],
    upstream = line.length; // the points of the river itself, before its cut past the mouth
  // a river into the sea is cut on past its mouth, through the beach, so none stands across it
  let pastStep = 0; // metres between the points of the cut past its mouth
  if (!river.into && !river.dies) {
    const [ax, az] = line[line.length - 2];
    pastStep = Math.hypot(mouth[0] - ax, mouth[1] - az);
    for (let k = 1; k * pastStep <= pastMouth; k++) line.push([mouth[0] + (mouth[0] - ax) * k, mouth[1] + (mouth[1] - az) * k]);
  }
  const levels = river.marks?.length ? [[0, river.level[0]], ...river.marks, [1, river.level[1]]] : null;
  const n = line.length,
    level = levels
      ? t => {
          for (let i = 1; i < levels.length; i++) {
            const [end, low] = levels[i];
            if (t > end) continue;
            const [start, high] = levels[i - 1];
            return lerp(high, low, (t - start) / (end - start));
          }
          return river.level[1];
        }
      : t => lerp(river.level[0], river.level[1], 1 - (1 - t) ** 2), // steep where it leaves the hills, slack across the plain
    // a gorge's tableland reaches out past its walls over its shoulder
    shaped = river.gorge ? Math.max(reach, river.width * 0.5 + river.gorge.walls + river.gorge.shoulder) : (river.valley ?? reach);
  // where along the line (0 source, 1 the end of the cut) the mouth lies, and its metres from source to mouth
  const mouthT = (upstream - 1) / (n - 1);
  // a river that steps down is eased by each point of its line; one that only winds steeply by points of its own, near enough together
  // whatever its line's are. Past its mouth its level is the mouth's
  let easing = null;
  if (river.stepEase) easing = { line, levels: Float64Array.from(line, (_, i) => level(Math.min(1, i / (upstream - 1)))) };
  else if (!river.gorge && !river.sheer) {
    const points = spacedCurve(line, EASE_SPACING),
      levels = Float64Array.from(points, (_, i) => level(Math.min(1, i / (points.length - 1) / mouthT)));
    if (stepsAtBends(points, levels, EASE_SPACING, shaped, bendStep))
      easing = { line: points, levels, spacing: EASE_SPACING, reach: 2 * shaped };
  }
  let length = 0; // metres from source to mouth
  for (let i = 1; i < upstream; i++) length += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
  // metres along it of the foot of each of its falls, where the water has dug a pool (a gorge's walls stand at the water)
  const feet = river.gorge
    ? []
    : fallReaches(
        line.slice(0, upstream),
        line.slice(0, upstream).map((_, i) => level(i / (upstream - 1))),
      ).map(({ to }) => to);
  return {
    ...river,
    feet,
    line,
    n,
    length,
    springs: true,
    box: pathBox(line),
    sections: pathSections(line),
    level,
    easing,
    fords: river.gorge ? [] : fords, // a chasm is bridged, never waded
    mouth,
    mouthT,
    pastStep,
    reach: shaped,
  };
}
