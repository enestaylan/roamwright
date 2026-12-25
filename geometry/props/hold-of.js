/**
 * How a thing is taken in the hand, read off its shape, for one that nobody told it of: by its middle where a hand goes round it there, by its neck, its stem or its ring
 * where that is the narrower, and in both arms where no hand goes round it at all.
 *
 * ```js
 * import { holdOf } from 'roamwright/geometry/props/hold-of.js';
 *
 * const staff = holdOf([0, 0, 0.02, 0.02, 0, -0.02, 0, 1.6, 0, -0.02, 0, -0.02, 0, 0, 0.02, 0, 1.6, 0]); // its corners, three to a triangle
 * staff.cup.held; // 0.83 metres up it. On a mesh's `userData`, `createSceneProps` has the mesh held so
 * ```
 * @level matter
 * @need a hand that takes a thing where a hand would
 * @module
 */
const BANDS = 24, // from its foot to its top
  LOWEST = 0.2, // a hand goes no lower on it than this share of its height, or its fingers are on the table
  EASY = 0.055, // metres: a radius the fingers close round
  MOST = 0.1, // and the widest that one hand holds
  THIN = 0.008,
  ARMS = { up: 0.35, in: 0.96, before: 0.08, least: 0.12, over: 0.04 }; // where two arms have a load, as shares of its size and metres before the body

/**
 * @param {ArrayLike<number>} positions Its points, x, y and z in turn, metres.
 * @param {ArrayLike<number> | null} [index] Which three of them make each triangle; each three in turn without it.
 * @returns {{ grip: number, cup: { held: number, foot: number } } | { grip: number, twoHanded: true, carryGrips: number[][], carryOffset: number[] }}
 *   What `createSceneProps` reads from an object's `userData`.
 */
export function holdOf(positions, index = null) {
  const least = [Infinity, Infinity, Infinity],
    most = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < positions.length; i++) {
    const k = i % 3;
    if (positions[i] < least[k]) least[k] = positions[i];
    if (positions[i] > most[k]) most[k] = positions[i];
  }
  const [wide, high, deep] = most.map((to, k) => to - least[k]),
    // how far the thing reaches from the line through its middle, across its narrower way, in each band of its height
    k = wide <= deep ? 0 : 2,
    middle = (least[k] + most[k]) / 2,
    reach = new Float64Array(BANDS);
  const heightOf = point => ((positions[point * 3 + 1] - least[1]) / (high || 1)) * BANDS,
    bandOf = height => Math.min(BANDS - 1, Math.floor(height));
  // along each edge, so that a straight side counts between its ends too
  function along(from, to) {
    const h0 = heightOf(from),
      h1 = heightOf(to),
      r0 = positions[from * 3 + k] - middle,
      r1 = positions[to * 3 + k] - middle,
      [low, top] = h0 <= h1 ? [h0, h1] : [h1, h0];
    for (let band = bandOf(low); band <= bandOf(top); band++) {
      const height = Math.min(top, Math.max(low, band + 0.5)),
        share = h1 === h0 ? 0 : (height - h0) / (h1 - h0);
      reach[band] = Math.max(reach[band], Math.abs(r0 + (r1 - r0) * share), h1 === h0 ? Math.abs(r1) : 0);
    }
  }
  const corner = index ? i => index[i] : i => i;
  for (let i = 0; i < (index ? index.length : positions.length / 3); i += 3)
    for (let j = 0; j < 3; j++) along(corner(i + j), corner(i + ((j + 1) % 3)));
  let at = BANDS >> 1;
  if (reach[at] > EASY)
    for (let band = Math.ceil(BANDS * LOWEST); band < BANDS; band++) if (reach[band] >= THIN && reach[band] <= reach[at]) at = band;
  if (reach[at] <= MOST) return { grip: Math.max(THIN, reach[at]), cup: { held: least[1] + ((at + 0.5) / BANDS) * high, foot: least[1] } };
  const up = least[1] + high * ARMS.up,
    side = (wide / 2) * ARMS.in,
    x = (least[0] + most[0]) / 2,
    z = (least[2] + most[2]) / 2;
  return {
    grip: THIN,
    twoHanded: true,
    carryGrips: [
      [x - side, up, z],
      [x + side, up, z],
    ],
    carryOffset: [-x, ARMS.over - up, Math.max(ARMS.least, deep / 2 + ARMS.before) - z],
  };
}
