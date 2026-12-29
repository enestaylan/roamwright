/**
 * What of a roof with a ridge stops a flyer: its slopes, its hips and the tiles that ride them, as a few shapes for `solidUnder` (motion/solids/sloped-solid.js), whether it is hipped, gabled or
 * sags. Worker-safe.
 *
 * ```js
 * import { ridgedCover } from 'roamwright/geometry/towns/ridged-cover.js';
 *
 * const point = (along, side) => [along, 3, side * 3], // the eaves, and the ridge over them
 *   shapes = ridgedCover({ long: 9, lean: 2, eave: point, crest: along => [along, 4.4, 0], caps: true });
 * console.log(shapes.length); // the middle and the two hipped ends, then the ridge and four hips
 * ```
 *
 * @level part
 * @module
 */
import { barOver, planeThrough } from '../../math/plane/slopes.js';

const PIECES = 4, // of a ridge that sags: each is laid as if it were straight
  CAP = { half: 0.11, over: 0.07 }, // the tiles over a ridge, metres
  DEEP = 0.1; // metres its shapes go down under the eaves

const onGround = ([x, , z]) => [x, z];

/**
 * The shapes of a roof with a ridge.
 *
 * @param {object} roof
 * @param {number} roof.long How long it is with its eaves, metres.
 * @param {number} roof.lean How far in from each end its ridge begins, metres; 0 for gables.
 * @param {(along: number, side: number) => number[]} roof.eave A point of the eaves in the world, `[x, y, z]`: metres from its middle along it, and -1 or 1 for the side.
 * @param {(along: number) => number[]} roof.crest A point of the ridge.
 * @param {boolean} [roof.sags=false] Whether they hang between their ends.
 * @param {boolean} [roof.caps=false] Whether tiles ride its ridge and hips.
 * @returns {object[]} What `solidUnder` takes.
 */
export function ridgedCover({ long, lean, eave, crest, sags = false, caps = false }) {
  const end = long / 2,
    core = end - lean,
    pieces = sags ? PIECES : 1,
    ridge = Array.from({ length: pieces + 1 }, (_, i) => -core + (2 * core * i) / pieces),
    cuts = lean > 0.05 ? [-end, ...ridge, end] : ridge,
    shapes = [];
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [from, to] = [cuts[i], cuts[i + 1]],
      isHip = Math.max(Math.abs(from), Math.abs(to)) > core + 1e-6,
      corners = [eave(from, -1), eave(to, -1), eave(to, 1), eave(from, 1)],
      [first, last] = [from, to].map(at => crest(Math.max(-core, Math.min(core, at)))),
      head = first.map((v, k) => (v + last[k]) / 2),
      slopes = [planeThrough(corners[0], corners[1], head), planeThrough(corners[3], corners[2], head)];
    if (isHip) slopes.push(from < 0 ? planeThrough(corners[0], corners[3], head) : planeThrough(corners[1], corners[2], head));
    shapes.push({ points: corners.map(onGround), y0: Math.min(...corners.map(([, y]) => y)) - DEEP, slopes: slopes.filter(Boolean) });
    if (!caps) continue;
    if (!isHip) shapes.push(barOver(first, last, CAP));
    else for (const side of [-1, 1]) shapes.push(barOver(eave(from < 0 ? from : to, side), head, CAP));
  }
  return shapes;
}
