/**
 * The marks of a rat's coat: brown grizzled with black above, grey below, and the coarse hair that stands along its back.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixInto } from '../../math/numbers/vectors.js';

/**
 * The marks of a rat's coat at a point: a dark back, a pale belly, bare pink feet, ears and tail, laid over its colour in place.
 *
 * @param {number[]} col The linear colour there; changed.
 * @param {import('./beast-coat.js').CoatPlace} at The point.
 * @param {object} coat The coat's colours, linear, and its `seed`.
 * @param {object} p The animal's build.
 */
function murineMarks(col, { y, z, ny, face, up, along, fbm }, { dark, pale, seed }, p) {
  const grain = fbm(z * 22, y * 22 + 3, 2, seed + 2);
  mixInto(col, dark, 0.5 * p.agouti * sstep(0.45, 0.75, grain) * sstep(-0.2, 0.5, ny));
  if (face) mixInto(col, pale, 0.8 * p.pale * Math.max(sstep(0.0, -0.1, up), 0.5 * sstep(0.7, 0.9, along)));
}

/**
 * Where a rat's hair is long: over its back and flanks, not on its muzzle, its feet or its tail.
 *
 * @param {object} p Its build.
 * @returns {Function} The growth, asked with a point, the way out and the place on the body.
 */
function murineGrowth(p) {
  return ([, y], [, ny, nz], { face, along }, out) => {
    if (face && along > 0.45) return;
    if (y < 0.2 && ny > -0.5) return;
    const back = Math.max(sstep(0.4, 0.8, ny), sstep(-0.3, -0.8, nz));
    out.dense = 1;
    out.length = p.fur * lerp(0.075, 0.13, back) * (face ? 0.6 : 1);
    out.half = lerp(0.005, 0.0062, back);
    out.lift = lerp(0.1, 0.2, back);
  };
}

export { murineGrowth, murineMarks };
