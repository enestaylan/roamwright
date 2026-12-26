/**
 * The coat of an ape: long loose hair on the back, the flanks and the limbs, thin on the belly, and none on the face, the ears, the hands and the
 * feet, which are creased leather. A build with no `fur` is bare all over.
 *
 * @level part
 * @module
 */
import { lerp, sstep } from '../../math/numbers/scalar.js';
import { mixInto } from '../../math/numbers/vectors.js';

// how bare the face is at a place of the head: all before a line from the brow round the cheeks
const bareFace = ({ across, up, along }) =>
  sstep(0.5, 0.58, along + 0.1 * Math.max(0, up) - 0.2 * Math.max(0, up - 0.22) - 0.12 * Math.max(0, Math.abs(across) - 0.2)) *
  sstep(0.36, 0.31, up) *
  Math.max(sstep(-0.42, -0.37, up - 0.1 * (1 - along)), sstep(0.5, 0.62, along));

/**
 * The bare skin of an ape of a build, linear.
 *
 * @param {object} p The animal's build.
 */
const leatherOf = p => p.flesh ?? [0.05, 0.038, 0.034];

/**
 * The marks of an ape's coat at a point: a dark face and hands, a pale back on an old one, patches where its build says so, laid over
 * its colour in place.
 *
 * @param {number[]} col The linear colour there; changed.
 * @param {import('./beast-coat.js').CoatPlace} at The point.
 * @param {object} coat The coat's colours, linear, and its `seed`.
 * @param {number[]} coat.body Its main colour.
 * @param {object} build The animal's build.
 */
function primateMarks(col, { x, y, z, face, across, up, along, detail, fbm }, { body, dark, pale, seed }, build) {
  // a hide in patches, brown and tan, or grey and black
  if (build.mottle) {
    const patch = sstep(0.5, 0.62, fbm(z * 6 + x * 3 + 9, y * 6 - x * 2, 3, seed + 5));
    mixInto(col, pale, build.mottle * patch);
    mixInto(col, dark, build.mottle * 0.8 * sstep(0.5, 0.62, fbm(z * 5 - 4, y * 5 + x * 5, 3, seed + 8)));
  }
  // what hair a starved one has left, over its shoulders, is dark
  if (build.gaunt) mixInto(col, dark, 0.85 * build.gaunt * (1 - face) * sstep(0.1, 0.26, z) * sstep(0.68, 0.82, y));
  if (!face) return;
  const bare = face * Math.max(bareFace({ across, up, along }), build.fur < 0.5 ? 0.6 : 0),
    skin = leatherOf(build),
    // creases: across the brow, fanning under the eyes and down beside the mouth
    creased =
      detail > 1
        ? 0.5 * Math.max(0, Math.sin(up * 150 + 3 * Math.cos(across * 14))) * sstep(0.24, 0.3, up) +
          0.5 *
            Math.max(0, Math.sin((Math.abs(across) * 0.9 - up) * 120)) *
            sstep(0.13, 0.05, up) *
            sstep(0.05, 0.12, Math.abs(across)) *
            sstep(0.92, 0.8, along)
        : 0;
  for (let i = 0; i < 3; i++)
    col[i] += (skin[i] * (1 - 0.45 * creased) * (0.85 + 0.3 * fbm(across * 9, up * 9 + along * 5, 2, seed)) - col[i]) * bare;
  mixInto(col, body, 0.15 * bare);
}

/**
 * Where an ape's hair is long: the back, the flanks, the shoulders and down the outsides of the limbs, standing off as a ruff about
 * the cheeks.
 *
 * @param {object} build The animal's build.
 * @returns {Function} The growth, asked with a point, the way out and the place on the body.
 */
function primateGrowth(build) {
  return ([x, y, z], [nx, ny, nz], at, out) => {
    const { face, along } = at,
      bare = face ? bareFace(at) : 0;
    if (bare > 0.3 || y < 0.16 || (face && along > 0.42 && at.up < -0.12)) return;
    const front = sstep(0.1, -0.5, ny) * sstep(0.45, 0.55, y), // the breast and the belly
      inside = sstep(0.1, -0.5, nx * Math.sign(x)) * sstep(0.6, 0.45, y),
      cheek = face * sstep(0.25, 0.45, along),
      rich = Math.max(0, 1 - 0.65 * front - 0.5 * inside) * lerp(1, 0.55, face * (1 - cheek)),
      tuft = build.ruff * sstep(0.12, 0.3, z) * sstep(0.7, 0.85, y) * sstep(-0.4, 0.2, ny); // over the shoulders and the nape
    out.dense = (0.85 + 0.6 * rich) * lerp(1, 0.25 + tuft, build.gaunt);
    out.length =
      build.fur *
      lerp(0.045, 0.085, rich) *
      lerp(1, 0.4, face * (1 - 0.5 * cheek)) *
      lerp(0.55, 1, sstep(0.18, 0.4, y)) *
      (1 + 0.8 * build.gaunt * tuft);
    out.half = lerp(0.0026, 0.0036, rich);
    out.lift = lerp(0.05, 0.1, rich) + 0.05 * Math.max(0, nz) * cheek;
  };
}

export { leatherOf, primateGrowth, primateMarks };
