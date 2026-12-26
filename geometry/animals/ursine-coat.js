/**
 * The marks of a bear's coat: one colour, darker down the legs, the short hair of the muzzle paler (`mask` below 0), and the long hair of the neck, the
 * hump and the flanks.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { ursineHead } from './ursine-head.js';
import { mixInto } from '../../math/numbers/vectors.js';

const EYE = ursineHead().eye,
  BROW = { along: 0.44, up: 0.2 },
  SHORT_FROM = 0.66; // how far down the head, in its lengths, its hair stands off the skin

/**
 * The marks of a bear's coat at a point: a paler muzzle, dark legs, light tips over the shoulders, laid over its colour in place.
 *
 * @param {number[]} col The linear colour there; changed.
 * @param {import('./beast-coat.js').CoatPlace} at The point.
 * @param {object} coat The coat's colours, linear, and its `seed`.
 * @param {number[]} coat.body Its main colour.
 * @param {number[]} coat.pale The colour of its light hairs.
 * @param {object} p The animal's build.
 */
function ursineMarks(col, { y, z, face, across, up, along, fbm }, { body, dark, pale, seed }, p) {
  if (!face) {
    const frost = p.agouti * sstep(0.7, 0.95, y) * sstep(0.45, 0.7, fbm(z * 7, y * 7, 2, seed)); // tips bleached by the sun
    mixInto(col, pale, 0.35 * frost);
    return;
  }
  const muzzle = sstep(0.54, 0.7, along + 0.25 * (0.1 - up)),
    to = p.mask < 0 ? [0, 1, 2].map(i => body[i] * 1.35 + [0.1, 0.075, 0.045][i]) : dark;
  mixInto(col, to, face * Math.abs(p.mask) * muzzle);
  // the skin about an eye is dark, and so is the hair before it
  const past = along - EYE.at[2],
    away = Math.hypot(Math.abs(across) - EYE.at[0], up - EYE.at[1], (past > 0 ? 0.6 : 0.9) * past) / EYE.r;
  mixInto(col, dark, 0.75 * face * sstep(2.6, 1.1, away));
}

/**
 * Where a bear's hair is long: over the neck, the hump, the flanks and the breeches, hanging behind the forearms; short on the muzzle.
 *
 * @param {object} build The animal's build.
 * @returns {Function} The growth, asked with a point, the way out and the place on the body.
 */
function ursineGrowth(build) {
  return ([, y, z], [, ny, nz], { face, tail, across, up, along }, out) => {
    // the muzzle and the lids wear short hair alone; what grows before an eye lies back towards it
    if (face && (along > SHORT_FROM || Math.hypot(Math.abs(across) - EYE.at[0], up - EYE.at[1], 0.6 * (along - EYE.at[2])) < 2.6 * EYE.r))
      return;
    if (face && along > BROW.along && up > BROW.up) return; // none on the ridge over the eyes, where a tuft would show its underside
    const ruff = Math.max(face, sstep(0.25, 0.5, z)) * build.ruff,
      under = sstep(-0.2, -0.8, ny) * sstep(0.32, 0.42, y),
      behind = sstep(-0.2, -0.8, nz),
      rich = Math.max(0.75 * ruff, 0.8 * under, 0.7 * behind, 0.5 * sstep(0.7, 0.9, y), tail ? 0.6 : 0);
    out.dense = (0.9 + 0.6 * rich) * lerp(1, 2, face);
    out.length =
      build.fur * lerp(0.045, 0.1, Math.min(1, rich)) * lerp(0.45, 1, sstep(0.15, 0.4, y)) * lerp(1, 0.3, face * sstep(0.2, 0.5, along));
    out.half = lerp(0.0034, 0.0048, Math.min(1, rich)) * lerp(1, 0.6, face * sstep(0.2, 0.5, along));
    out.lift = lerp(0.1, 0.2, Math.min(1, rich)) * lerp(1, 0.35, face * sstep(0.15, 0.4, along));
  };
}

export { ursineGrowth, ursineMarks };
