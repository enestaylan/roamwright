/**
 * The hand of somebody of a crowd or far off, for few triangles: a palm of a few flat sides and five fingers, laid along the joints of the sculpted
 * hand (hand-form.js), each corner on its skin. Thinned so far, the sculpted one would lose its fingers first.
 *
 * @level part
 * @module
 */
import { minus, moved, unit } from '../../math/numbers/vectors.js';

/**
 * @typedef {object} PlainForm
 * @property {number} palm - The sides of the palm.
 * @property {number[]} heights - Of the palm's rings, from within the arm's end to where the fingers part.
 * @property {number} sides - Of a finger.
 * @property {number[][]} stops - For each finger from the first on, and then the thumb: where its rings lie, in bones from its root; the last is its end.
 */
const AXIS = [0.002, 0.003], // where the palm's middle runs: toward the palm's side, and across
  SUNK = 0.35, // how far a finger's first ring lies back within the palm, as a share of its first bone
  ROOT = 0.55, // and how broad it is there, as a share of the finger: the flat palm would else show its corners on the back of the hand
  SHORT = 0.004, // how far before a finger's end its last ring lies (metres)
  REACH = { palm: 0.075, finger: 0.013 }, // farther out than any skin
  STEPS = 12;

const middleOf = points => [0, 1, 2].map(k => points.reduce((sum, point) => sum + point[k], 0) / points.length);

// The triangles of a run of rings joined to one another and closed at its end, and at its start too if asked, each seen from without.
function joined(rings, first, startClosed) {
  const index = [],
    sides = rings[0].length,
    put = (corners, within) => {
      const [a, b, c] = corners.map(i => rings[Math.floor(i / sides)][i % sides]),
        [e, f] = [minus(b, a), minus(c, a)],
        facing = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]],
        out = middleOf([a, b, c]).reduce((sum, v, k) => sum + (v - within[k]) * facing[k], 0);
      index.push(...(out < 0 ? [corners[0], corners[2], corners[1]] : corners).map(i => first + i));
    };
  for (let r = 0; r + 1 < rings.length; r++)
    for (let k = 0; k < sides; k++) {
      const [a, b] = [r * sides + k, r * sides + ((k + 1) % sides)],
        within = middleOf([...rings[r], ...rings[r + 1]]);
      put([a, b, a + sides], within);
      put([b, b + sides, a + sides], within);
    }
  const last = (rings.length - 1) * sides;
  for (let k = 1; k + 1 < sides; k++) {
    put([last, last + k, last + k + 1], middleOf(rings[rings.length - 2]));
    if (startClosed) put([0, k, k + 1], middleOf(rings[1]));
  }
  return index;
}

/**
 * @param {(point: number[]) => number} depth - Below 0 within the sculpted hand.
 * @param {Array<{ joints: number[][], frames: Array<{ way: number[], back: number[], across: number[] }> }>} chains - The hand's, as it was sculpted.
 * @param {PlainForm} form
 * @returns {{ position: Float64Array, index: Uint32Array }} In the arm's frame, open at the wrist, its triangles wound outward.
 */
function plainHand(depth, chains, form) {
  const position = [],
    index = [];
  // where the skin is, going out from within
  const skinFrom = (from, way, reach) => {
    let [within, out] = [0, reach];
    for (let n = 0; n < STEPS; n++) {
      const middle = (within + out) / 2;
      if (depth(moved(from, way, middle)) < 0) within = middle;
      else out = middle;
    }
    return moved(from, way, within);
  };
  const run = (rings, startClosed) => {
    index.push(...joined(rings, position.length / 3, startClosed));
    for (const ring of rings) for (const point of ring) position.push(...point);
  };
  run(
    form.heights.map(height =>
      Array.from({ length: form.palm }, (_, k) => {
        const round = ((k + 0.5) / form.palm) * 2 * Math.PI;
        // a palm is broader than deep: its corners stand closer about its two edges
        return skinFrom([AXIS[0], height, AXIS[1]], unit([Math.cos(round) * 0.5, 0, Math.sin(round)]), REACH.palm);
      }),
    ),
    false,
  );
  chains.forEach(({ joints, frames }, finger) => {
    const bones = joints.length - 1;
    run(
      form.stops[finger].map(stop => {
        const bone = Math.min(Math.floor(stop), bones - 1),
          { way, back, across } = frames[bone],
          long = Math.hypot(...joints[bone + 1].map((v, k) => v - joints[bone][k])),
          along = (stop - bone) * long - (stop === 0 ? SUNK * long : stop >= bones ? SHORT : 0),
          from = moved(joints[bone], way, along);
        return Array.from({ length: form.sides }, (_, k) => {
          const round = (k / form.sides) * 2 * Math.PI;
          const skin = skinFrom(from, unit(back.map((v, n) => v * Math.cos(round) + across[n] * Math.sin(round))), REACH.finger);
          return stop === 0 ? skin.map((v, n) => from[n] + (v - from[n]) * ROOT) : skin;
        });
      }),
      true,
    );
  });
  return { position: Float64Array.from(position), index: Uint32Array.from(index) };
}

export { plainHand };
