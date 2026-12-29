/**
 * What part of a coat each corner of a beast's skin is, for a skin that many beasts of many colours wear. In place of a colour a hair corner has three
 * shares: how light it is, whether it belongs to the dark points or to the pale parts, and how soon it turns white on a beast with white on it; beside
 * them, for the pattern to lie still on a body that moves, where the corner was before the beast was posed. Bare skin, horn and eyes keep their colours.
 *
 * ```js
 * const hair = isHair(0.4); // whether a corner's tag is of its coat, and so takes each beast's own colour
 * ```
 *
 * @level matter
 * @need one skin for a whole herd whose beasts are all of other colours
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { TUFT_TAG, offRoot } from './coat-tags.js';

/** The third of a full light a coat's own colour is drawn at: a share may be half as light again. */
const FULL = 1 / 1.5,
  /** The shares of a coat's parts: its body, its dark `POINTS` (muzzle, legs, tail), its pale `UNDER`side. */
  BODY = [FULL, 0.5, 0],
  POINTS = [FULL, 1, 0],
  UNDER = [FULL, 0, 0],
  PATCH = { middle: 0.7, half: 0.15 }, // a beast drawn alone keeps its patches there instead, their edge at `middle` of the fourth number, `half` to either side
  REST_SPAN = 2, // a resting place is kept as a share of this many withers heights
  REST_MOST = 32767,
  FACE = -0.15, // from the brow down `partOf` is below this,
  SHORT = [0.05, 0.11]; // and there a hair counts as short up to the second of these, in withers heights, elsewhere up to the first

/** Whether a tag is one of hair's (geometry/animals/coat-tags.js; animal-horse-hair.js has a tag for its loose strands). */
const isHair = tag => tag >= 6.5 || (tag >= 0.4 && tag <= 0.63) || (tag >= 0.87 && tag <= 0.89);

/**
 * The corner a corner's coat is asked at: its own on the skin; for a tuft the first corner of the strand it is of (`drawStrand` of creature-hair.js draws
 * both corners of the root before any other), so that the whole of a tuft is of one colour.
 * @param {Float32Array} aTag The corners' tags.
 * @param {number} i The corner.
 * @param {number} root What this gave for the corner before it.
 * @returns {number}
 */
const strandRoot = (aTag, i, root) => (offRoot(aTag[i]) || (aTag[i] >= TUFT_TAG && offRoot(aTag[i + 1] ?? 0)) ? root : i);

/**
 * The corner whose place is asked: the root of the strand (`strandRoot`), but a hair shorter than SHORT asks each of its corners, so that on a face or a
 * shin, which are seen from arm's length, a patch ends in a clean line and no tuft across it notches it.
 * @param {Float32Array} position
 * @param {number} i The corner.
 * @param {number} root Its strand's.
 * @param {number} scale Metres to a withers height.
 * @param {(x: number, y: number, z: number) => number} partOf What part of the body a point is of (`restOf`).
 * @returns {number}
 */
function askedAt(position, i, root, scale, partOf) {
  if (i === root) return i;
  const [a, b] = [i * 3, root * 3],
    long = Math.hypot(position[a] - position[b], position[a + 1] - position[b + 1], position[a + 2] - position[b + 2]) / scale;
  if (long < SHORT[0]) return i;
  return long < SHORT[1] && partOf(position[b] / scale, position[b + 1] / scale, position[b + 2] / scale) < FACE ? i : root;
}

/**
 * The resting places of a beast's corners, for its `aRest`: across, up and along in withers heights, and what part of the body it is of, from -1 at the
 * muzzle over 0 on the trunk to 1 at the hooves. A tuft rests whole where it is rooted, for a hair is of one colour all along.
 * @param {{ position: Float32Array, aTag: Float32Array }} parts Its corners, in metres, and their tags.
 * @param {number} K Metres to a withers height.
 * @param {(x: number, y: number, z: number) => number} partOf
 * @returns {Int16Array}
 */
function restOf({ position, aTag }, K, partOf) {
  const count = position.length / 3,
    out = new Int16Array(count * 4),
    keep = v => Math.round((Math.max(-REST_SPAN, Math.min(REST_SPAN, v)) / REST_SPAN) * REST_MOST);
  for (let i = 0, root = 0; i < count; i++) {
    root = strandRoot(aTag, i, root);
    const at = askedAt(position, i, root, K, partOf) * 3,
      x = position[at] / K,
      y = position[at + 1] / K,
      z = position[at + 2] / K;
    out[i * 4] = keep(x);
    out[i * 4 + 1] = keep(y);
    out[i * 4 + 2] = keep(z);
    out[i * 4 + 3] = keep(partOf(x, y, z));
  }
  return out;
}

/**
 * Keeps a corner's patch for a beast drawn alone, in the four numbers of its `aRest`: the colour its hair has within the patch, and how far within it
 * the corner is. Its own colour is the coat's beside the patch, and the shader parts the two hair by hair (rendering/materials/coat-marks.js), where between
 * two corners of the net the edge runs.
 * @param {Int16Array} out The corners' numbers, written at `i`.
 * @param {number} i The corner.
 * @param {number[]} colour The linear colour within the patch, 0 to 1.
 * @param {number} within -1 well outside the patch to 1 well inside it, 0 on its edge; what is further is held there.
 */
function keepPatch(out, i, colour, within) {
  for (let c = 0; c < 3; c++) out[i * 4 + c] = Math.round(REST_MOST * Math.max(0, Math.min(1, colour[c])));
  out[i * 4 + 3] = Math.round(REST_MOST * (PATCH.middle + PATCH.half * Math.max(-1, Math.min(1, within))));
}

/**
 * How soon a place turns white on a beast on paws with white on it: first the feet, the breast and the end of the tail, then the belly and the collar; on the head the blaze and the muzzle first.
 *
 * @param {object} at The place, in withers heights.
 * @param {number} at.y Up. @param {number} at.z Along the body. @param {number} at.up How far the skin there looks up, -1 to 1.
 * @param {number} at.shoulder Where along the body the forelegs stand. @param {number} [at.tail=0] How far along the tail, 0 on the body.
 * @param {number} [at.face=0] How far onto the head, 0 to 1. @param {number} [at.across=0] From the middle of the face. @param {number} [at.along=0] From the skull to the nose, 0.35 being its whole length.
 * @returns {number} 0 last to 1 first.
 */
function pawedWhite({ y, z, up, shoulder, tail = 0, face = 0, across = 0, along = 0 }) {
  const body = Math.max(
    sstep(0.34, 0.02, y),
    0.86 * sstep(shoulder + 0.02, shoulder + 0.17, z) * sstep(0.5, -0.4, up),
    0.95 * sstep(0.72, 1, tail),
    0.6 * sstep(0.9, 0.55, y) + 0.3 * sstep(0.5, 0.1, y), // a white leg is white from the foot to a line round it
    0.5 * sstep(0.12, 0.03, Math.abs(z - shoulder - 0.12)),
  );
  if (!face) return body;
  const head = 0.26 + 0.24 * clamp(along / 0.3, 0, 1) + 0.5 * sstep(0.03, 0.008, Math.abs(across) - 0.02 * sstep(0.17, 0.21, along));
  return lerp(body, head, face);
}

/**
 * Makes shares of a skin's colours, in place, where it is hair: a builder has drawn it in `BODY`, `POINTS` and `UNDER`, each made lighter or darker
 * as a whole, and the lightness is parted from the kind here; how soon a corner turns white takes the third place.
 * @param {{ position: Float32Array, normal: Int8Array, color: Uint8Array, aTag: Float32Array }} parts
 * @param {number} scale Metres to a withers height.
 * @param {(x: number, y: number, z: number, ny: number) => number} reachOf How soon a point turns white, 0 last to 1 first.
 * @param {(x: number, y: number, z: number) => number} partOf
 */
function shareColours({ position, normal, color, aTag }, scale, reachOf, partOf) {
  for (let i = 0, root = 0; i < aTag.length; i++) {
    const start = i * 3;
    root = strandRoot(aTag, i, root);
    if (!isHair(aTag[i])) {
      // what is left of a share in the colour of skin half bare: a share has no blue
      if (aTag[i] > 0.85 && aTag[i] < 1.6 && color[start + 2] < 0.55 * color[start])
        [1.35, 1.15].forEach((v, c) => (color[start + c] = Math.min(color[start + c], Math.round(v * color[start + 2]))));
      continue;
    }
    const kind = (color[start + 1] * FULL) / Math.max(color[start], 1),
      at = askedAt(position, i, root, scale, partOf) * 3,
      up = aTag[root] >= TUFT_TAG ? (normal[root * 3 + 1] + normal[root * 3 + 4]) / 2 : normal[root * 3 + 1], // the skin's under a tuft lies between its two edges'
      reach = reachOf(position[at] / scale, position[at + 1] / scale, position[at + 2] / scale, up / 127);
    color[start + 1] = Math.round(255 * Math.min(1, kind));
    color[start + 2] = Math.round(255 * Math.max(0, Math.min(1, reach)));
  }
}

export { BODY, FULL, PATCH, POINTS, REST_SPAN, UNDER, askedAt, isHair, keepPatch, pawedWhite, restOf, shareColours, strandRoot };
