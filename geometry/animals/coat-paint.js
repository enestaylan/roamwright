/**
 * A coat painted from its shares (coat-shares.js): the colours of its parts, its white and its marks at a point of a beast. `COAT_PAINT` are its numbers,
 * which the shader of a herd's beasts paints by too (rendering/materials/coat-marks.js), pixel by pixel; `paintCoat` is the same sum for a beast drawn alone,
 * whose corners it colours once.
 *
 * ```js
 * const hair = [0.8, 0.8, 0.8]; // a share of its colour, as the skin has it at this point
 * paintCoat(hair, coatBySeed(COATS.ox, 7), [0.1, 0.9, 0.3, 0], [0, 0, 0]); // now the coat's own colour there
 * ```
 *
 * @level matter
 * @need a beast's coat with white socks, a dark back and patches, at any spot of it
 * @module
 */
import { fraction, lerp, sstep } from '../../math/numbers/scalar.js';
import { mixInto } from '../../math/numbers/vectors.js';
import { FULL, askedAt, isHair, keepPatch, strandRoot } from './coat-shares.js';

/** The linear colours of hair that no breed's own colour gives: white hair, black points, a pale belly, grease and mud. */
const COAT_PAINT = {
  white: [0.7, 0.655, 0.57], // white hair, never as white as paint
  black: [0.021, 0.0165, 0.0135], // black points
  cream: [0.46, 0.37, 0.265], // a pale belly on a beast of any darker colour
  stain: [0.6, 0.52, 0.4], // how a fleece's grease and dirt darken it
  mud: [0.105, 0.077, 0.05],
};

/** How much of the sum that turns a coat white lies between a patch's edge and the furthest a corner is told apart from it. */
const PATCH_DEPTH = 0.4;

/** How far a patch's middle is kept within its edge, of the noise's whole range of 1. */
const PATCH_WHOLE = 0.3;

function hash(x, y) {
  let a = fraction(x * 0.1031),
    b = fraction(y * 0.1031),
    c = fraction(x * 0.1031);
  const d = a * (b + 33.33) + b * (c + 33.33) + c * (a + 33.33);
  a += d;
  b += d;
  c += d;
  return fraction((a + b) * c);
}
function noise(x, y) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = sstep(0, 1, x - ix),
    fy = sstep(0, 1, y - iy);
  return lerp(lerp(hash(ix, iy), hash(ix + 1, iy), fx), lerp(hash(ix, iy + 1), hash(ix + 1, iy + 1), fx), fy) - 0.5;
}

/**
 * The noise that makes patches: `noise`, its values at the corners of its net held off from where the coat turns white, so that a patch is whole or is
 * not there and none lies on the coat as a speck.
 * @param {number} x
 * @param {number} y
 * @param {number} edge The value from which on the coat is white.
 * @returns {number}
 */
function patches(x, y, edge) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    fx = sstep(0, 1, x - ix),
    fy = sstep(0, 1, y - iy),
    held = (i, j) => {
      const off = hash(ix + i, iy + j) - 0.5 - edge;
      return off * (1 + PATCH_WHOLE / Math.sqrt(off * off + PATCH_WHOLE * PATCH_WHOLE * 0.1));
    };
  return edge + lerp(lerp(held(0, 0), held(1, 0), fx), lerp(held(0, 1), held(1, 1), fx), fy);
}

/**
 * Paints one point of a beast in its coat.
 * @param {number[]} col The point's shares, written over with its colour, linear.
 * @param {object} coat `coatBySeed`'s (geometry/animals/coat-breeds.js).
 * @param {number[]} place Where the point is on the beast at rest, in withers heights, across, up and along; and what part of the body it is
 *   of, -1 the muzzle to 1 the hooves.
 * @param {number[]} patch Written over with the colour it has where the coat is white.
 * @returns {number} How far within the white it is (`keepPatch`), -1 on a beast with none.
 */
function paintCoat(col, coat, place, patch) {
  const { tint, seed, white, points, pale, mark } = coat,
    [x, y, z, part] = place,
    light = col[0],
    kind = col[1],
    reach = col[2],
    { black, cream, stain, mud } = COAT_PAINT,
    leg = Math.max(part, 0),
    head = Math.max(-part, 0),
    ends = sstep(0.03, 0.3, Math.max(leg, head)),
    trunk = 1 - ends,
    px = z + seed * 3.7,
    py = y + seed * 1.9,
    fleece = mark === 5;
  for (let i = 0; i < 3; i++) col[i] = tint[i];
  // a herd's hides are painted at thousands of points a horse: no list is made for a point
  const dark = Math.max(0, Math.min(1, kind * 2 - 1)) * lerp(0.35, 1, points),
    belly = Math.max(0, Math.min(1, 1 - kind * 2)) * pale;
  for (let i = 0; i < 3; i++) {
    const v = tint[i];
    col[i] += (lerp(v * 0.62, black[i], points) - col[i]) * dark;
    col[i] += ((fleece ? v * stain[i] : Math.max(v * 1.12, cream[i])) - col[i]) * belly;
  }
  if (mark === 1) {
    const stripe = noise(px * 105 + 11 * noise(py * 4, px * 4), py * 7 + x * 6);
    for (let i = 0; i < 3; i++) col[i] *= 1 - 0.6 * sstep(-0.04, 0.2, stripe) * lerp(1, 0.4, ends);
  } else if (mark === 2) {
    const round = noise(px * 15 + x * 8, py * 15) + 0.4 * noise(px * 31, py * 31 + x * 17);
    const hue = (Math.max(...tint) - Math.min(...tint)) / Math.max(...tint); // a grey's rounds are strong, a bay's faint
    for (let i = 0; i < 3; i++) col[i] *= 1 + lerp(1.1, 0.4, Math.min(1, 3 * hue)) * round * trunk;
  } else if (mark === 3) mixInto(col, COAT_PAINT.white, (0.36 + 0.06 * noise(px * 11, py * 9 + x * 7)) * lerp(0.15, 0.85, trunk));
  else if (mark === 4) mixInto(col, COAT_PAINT.white, 0.8 * sstep(0.17, 0.25, noise(px * 33 + x * 24, py * 33)));
  else if (mark === 6)
    mixInto(col, COAT_PAINT.black, 0.93 * sstep(-0.03, 0.05, noise(px * 7.5 + x * 6, py * 9) + 0.5 * noise(px * 23, py * 27 + x * 19)));
  const faded = 1 + 0.22 * noise(px * 4 + x * 2, py * 5 + 31);
  for (let i = 0; i < 3; i++) col[i] *= faded;
  for (let i = 0; i < 3; i++) patch[i] = COAT_PAINT.white[i];
  let within = -1;
  if (white > 0) {
    const own = (part > 0 ? hash(seed + (x > 0 ? 11 : 3), z > 0 ? 7 : 23) : hash(seed, 41)) - 0.45,
      short = 1.03 - white - reach - 0.62 * own * ends, // what the noise has to make up
      strong = lerp(1.05, 0.12, ends),
      wander = 0.13 * noise(px * 7 + x * 5, py * 8 + 9); // the edge wanders
    within = (strong * patches(px * 2.5 + x * 2.3 + wander, py * 2.8 - x * 1.4 - wander, short / strong) - short) / PATCH_DEPTH;
  }
  for (let i = 0; i < 3; i++) {
    col[i] *= light / FULL;
    patch[i] *= light / FULL;
  }
  // mud dried on the lower legs, the knees and the haunch a beast lies on
  const fouled =
      0.95 * hash(seed, 57) * (0.95 * leg + 0.42 * sstep(-0.15, -0.5, z) * sstep(0.95, 0.5, y)) + 0.55 * noise(px * 9 + x * 6, py * 9 + 60),
    muddied = 0.75 * sstep(0.22, 0.42, fouled);
  mixInto(col, mud, muddied);
  mixInto(patch, mud, muddied);
  return within;
}

/**
 * Paints a coat on a beast's corners, in place of the shares they carry, in steps (runtime/frames/in-steps.js). Where it has white on it, the white and how far
 * within it each corner is go beside the colours (`keepPatch`).
 *
 * @param {{ position: Float32Array, color: Uint8Array, aTag: Float32Array }} parts
 * @param {number} withers Metres to a withers height.
 * @param {object} coat
 * @param {(x: number, y: number, z: number) => number} partOf What part of the body a point is of (`restOf`).
 * @returns {Generator<void, void>} In steps; `parts.color` is changed in place, and a coat with white gives the parts an `aRest`.
 */
function* paintColours(parts, withers, coat, partOf) {
  const { position, color, aTag } = parts,
    col = [0, 0, 0],
    place = [0, 0, 0, 0],
    patch = [0, 0, 0],
    patches = coat.white > 0 ? new Int16Array(aTag.length * 4) : null;
  for (let i = 0, root = 0; i < aTag.length; i++) {
    if (i % 4096 === 0) yield;
    const hair = isHair(aTag[i]);
    if (!hair && !patches) continue;
    root = strandRoot(aTag, i, root); // a tuft is of the colour of the place it grows from
    const q = i * 3,
      from = askedAt(position, i, root, withers, partOf) * 3;
    for (let axis = 0; axis < 3; axis++) place[axis] = position[from + axis] / withers;
    place[3] = partOf(place[0], place[1], place[2]);
    for (let c = 0; c < 3; c++) col[c] = color[q + c] / 255;
    const within = paintCoat(col, coat, place, patch);
    if (!hair) for (let c = 0; c < 3; c++) patch[c] = color[q + c] / 255; // a nose and a hoof are of one colour within a patch and beside it
    if (patches) keepPatch(patches, i, patch, within);
    if (!hair) continue;
    for (let c = 0; c < 3; c++) color[q + c] = Math.round(255 * Math.max(0, Math.min(1, col[c])));
  }
  if (patches) parts.aRest = patches;
}

export { COAT_PAINT, PATCH_WHOLE, paintCoat, paintColours };
