/**
 * The marks of a wild boar's coat: grizzled brown-black, darker down the legs, the brow and the cheeks frosted with the pale ends of its bristles, the
 * hollow of the eye, the ears and the bare snout dark; and the bristles themselves, longest in the mane that stands along the ridge of its back.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { swineHead } from './swine-head.js';
import { mixInto } from '../../math/numbers/vectors.js';

const EYE = swineHead().eye,
  BRISTLED_TO = 0.56, // how far down the head the cheeks' bristles grow, in its lengths
  BARE_FROM = 0.86; // and where the bare hide of the snout begins

// How far a point of the head is from the middle of its eye, in the eye's radii; `before` it lengths count for less or more.
const fromEye = (across, up, along, before = 0.8) => {
  const past = along - EYE.at[2];
  return Math.hypot(Math.abs(across) - EYE.at[0], up - EYE.at[1], (past > 0 ? before : 0.8) * past) / EYE.r;
};

/**
 * The marks of a boar's coat at a point: a frosted face with dark eyes and a dark snout, dark feet and crest, laid over its colour in place.
 *
 * @param {number[]} col The linear colour there; changed.
 * @param {import('./beast-coat.js').CoatPlace} at The point.
 * @param {object} coat The coat's colours, linear, and its `seed`.
 * @param {number[]} coat.pale The colour of its light hairs, and
 * @param {number[]} coat.bright that of the lightest.
 * @param {object} p The animal's build.
 */
function swineMarks(col, { y, z, face, across, up, along, fbm }, { dark, pale, bright, seed }, p) {
  const frost = Math.abs(p.agouti),
    grain = fbm(z * 24, y * 24 + 5, 2, seed + 1);
  mixInto(col, pale, 0.4 * frost * sstep(0.5, 0.75, grain) * (1 - face));
  if (!face) return;
  const x = Math.abs(across),
    speck = fbm(across * 34 + 11, along * 26 + up * 20, 2, seed + 7),
    bridge = sstep(0.2, 0.04, x) * sstep(0.12, 0.36, along) * sstep(0.84, 0.55, along) * sstep(-0.05, 0.08, up),
    cheek = sstep(0.08, 0.3, along + 0.12 * speck) * sstep(0.74, 0.5, along) * sstep(0.1, -0.12, up),
    away = fromEye(across, up, along);
  mixInto(col, bright, face * frost * lerp(0.15, 0.7, sstep(0.3, 0.7, speck)) * Math.max(0.4 * bridge, 0.8 * cheek));
  mixInto(col, dark, face * Math.max(0.7 * sstep(4.4, 1.5, away + 1.2 * speck), 0.75 * sstep(0.7, BARE_FROM, along)));
}

/**
 * Where a boar's bristles are long: along the crest of its neck and back, and on its cheeks, from behind the eye down. The brow and the bridge wear short
 * close hair, and none hangs over an eye.
 *
 * @param {object} build Its build.
 * @returns {Function} The growth, asked with a point, the way out and the place on the body.
 */
function swineGrowth(build) {
  return ([x, y, z], [, ny, nz], { face, tail, across, along, up }, out) => {
    if (y < 0.22) return;
    const clear = face * sstep(2.6, 3.8, fromEye(across, up, along, 0.42)), // the hair before an eye lies back towards it
      cheek = clear * sstep(BRISTLED_TO, 0.36, along) * sstep(0.12, -0.02, up) * sstep(0.1, 0.18, Math.abs(across)),
      brow =
        clear *
        sstep(0.68, 0.58, along) *
        (1 - sstep(0.33, 0.37, along) * sstep(0.52, 0.48, along) * sstep(0.17, 0.19, up) * sstep(0.03, 0.06, Math.abs(across))) *
        sstep(-0.04, 0.04, up) *
        (1 - cheek);
    if (face > 0.5 && Math.max(cheek, brow) < 0.08) return;
    const ridge = (1 - face) * sstep(0.055, 0.02, Math.abs(x)) * sstep(0.35, 0.8, ny) * sstep(-0.35, -0.05, z),
      rich = Math.max(ridge * build.ruff, 0.35 * sstep(-0.3, -0.8, nz), tail > 0.7 ? 0.9 : 0);
    out.dense = 0.95 + 0.7 * rich + 1.3 * cheek + 2.6 * brow;
    out.length = build.fur * lerp(lerp(lerp(0.05, 0.13, rich), 0.062, cheek), 0.03, brow) * lerp(0.5, 1, sstep(0.22, 0.5, y));
    out.half = lerp(lerp(lerp(0.0038, 0.0046, rich), 0.003, cheek), 0.0019, brow);
    out.lift = lerp(0.12, 0.55, ridge) + 0.12 * cheek - 0.08 * brow;
  };
}

export { swineGrowth, swineMarks };
