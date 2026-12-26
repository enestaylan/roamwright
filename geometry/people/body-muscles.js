/**
 * The muscles and bones that show under the skin of a man who goes bare to the waist, as a relief on the sculpted body
 * (body-form.js): how far each point of it stands out, metres, or lies in. The sculpted body is what cloth is hung on and is smooth;
 * bare, the same skin wants the edges a clothed one hides: the plates of the breast from the breastbone to the armpit and the line
 * under them, the collarbones, the arch of the ribs and the ribs in the flanks, the belly in its rows, the broad muscle of the back
 * seen from before on either side of the ribs, the blades and the furrow between them; on an arm the round of the shoulder that
 * ends in a point, the two muscles of the upper arm with the line between them, and the forearm that swells under the elbow and
 * goes down to a flat wrist.
 *
 * A point is told by where it is on the sculpted body, so that what is worn over the skin goes out and in with it.
 *
 * @level part
 * @module
 */
import { bell, clamp, sstep } from '../../math/numbers/scalar.js';
import { PROPORTION_LIMITS } from './body-proportions.js';

/** How much muscle a bare man shows whose look names none: a soldier's or a labourer's, where 1 is a champion's. */
const MIDDLING = 0.5,
  UNDER_CLOTH = 0.6; // and what of a champion's a dressed one shows, in his limbs

/**
 * How much of his muscles and of his bones a man's body shows. One who is `bare` shows a middling man's, or as much as his
 * `proportions` name; under clothes only one who names them has any, and in his limbs alone. Fat hides them, age and hunger take them, and
 * hunger brings out the bones.
 *
 * @param {{ bare?: number, belly?: number, gaunt?: number, age?: number, child?: number, proportions?: import('./body-proportions.js').BodyProportions }} look
 * @param {boolean | 0 | 1} fem Whether it is a woman's body, which is not made so.
 * @returns {{ muscle: number, bony: number }} 0 and 0 of a body whose skin stays as it was sculpted; no `bony` of one whose limbs alone show any.
 */
function musclesOf({ bare, belly = 0, gaunt = 0, age = 0, child, proportions }, fem) {
  const named = proportions?.muscle,
    full = bare ? (named ?? MIDDLING) : UNDER_CLOTH * (named ?? 0);
  if (!full || fem || child) return { muscle: 0, bony: 0 };
  const lean = 1 - 0.75 * sstep(0.04, 0.2, belly),
    muscle = Math.min(MOST_MUSCLE, full) * lean * (1 - 0.6 * gaunt) * (1 - 0.35 * sstep(0.55, 0.9, age));
  return { muscle, bony: bare ? lean * (Math.min(1, full) + 1.1 * gaunt) : 0 };
}

// 1 from `from` to `to`, and passing to 0 over `soft` beyond them.
const within = (from, to, soft, at) => sstep(from - soft, from, at) * sstep(to + soft, to, at);
// A soft mound at a place of two measures, as large as `wide` by `tall`.
const mound = (u, v, wide, tall) => Math.exp(-((u / wide) ** 2) - (v / tall) ** 2);

const MOST_MUSCLE = PROPORTION_LIMITS.muscle[1],
  LOWEST_PLATE = 1.262, // the height of the line under the breast, by the breastbone
  ROWS = [1.198, 1.142, 1.088], // the heights of the sinews across the belly
  RIBS = [1.262, 0.031], // the height of the first rib seen in the flank, and from one to the next
  NAVEL = 1.068,
  NIPPLE = [0.093, 1.293], // how far out it is, and how high
  WAY = [0.021, 0.0121], // the squares of half the breadth and half the depth of a chest
  FLAT = 0.4; // how much of what stands out before and behind goes to the sides with the skin's own round

// The heights of the line under the breast and of the collarbone, `x` out from the middle.
const underPlate = x => LOWEST_PLATE + 0.07 * sstep(0.1, 0.18, x) ** 1.5;
const collarbone = x => 1.452 + 0.012 * sstep(0.01, 0.11, x) - 0.014 * sstep(0.11, 0.17, x);

function before(x, y, bony) {
  const above = y - underPlate(x),
    plate = sstep(-0.02, 0.035, above) * sstep(1.475, 1.4, y),
    belly = within(0.98, 1.215, 0.03, y),
    column = belly * within(0.012, 0.05, 0.012, x);
  // the breast: flat from the breastbone out and fullest towards the armpit, where it goes over into the shoulder
  let rise = plate * (-0.014 + 0.018 * sstep(0.0, 0.09, x) - 0.006 * sstep(0.11, 0.15, x) * sstep(1.38, 1.33, y));
  rise += 0.011 * bell(y - 1.41, 0.042) * sstep(0.015, 0.06, x); // as full under the collarbones as below
  rise += 0.03 * mound(x - 0.168, y - 1.39, 0.036, 0.045);
  rise += 0.013 * bell(y - 1.222, 0.038) * sstep(0.0, 0.06, x); // the ribs it lies on, so that it does not hang over them
  rise -= 0.002 * bell(above + 0.004, 0.011) * within(0.02, 0.13, 0.02, x) * (0.4 + 0.6 * sstep(0.06, 0.12, x)); // the fold under it, told only at its outer corner
  rise += 0.0022 * mound(x - NIPPLE[0], y - NIPPLE[1], 0.006, 0.006);
  rise -= 0.004 * bell(x, 0.011) * within(1.26, 1.42, 0.03, y); // the breastbone, between the plates
  // the groove between the breast and the shoulder
  rise -= 0.002 * bell(x - 0.142 - 0.16 * (1.43 - y), 0.013) * within(1.38, 1.43, 0.02, y);
  rise += bony * 0.005 * bell(y - collarbone(x), 0.01) * within(0.024, 0.15, 0.015, x);
  rise -= bony * 0.003 * bell(y - collarbone(x) + 0.024, 0.013) * within(0.03, 0.12, 0.02, x);
  // the arch of the ribs, from the end of the breastbone down and out to the flank, and the belly falling in under it
  const arch = 1.236 - 1.25 * Math.max(0, x - 0.012),
    along = within(0.02, 0.105, 0.015, x);
  rise += bony * 0.003 * bell(y - arch, 0.016) * along;
  rise -= bony * 0.003 * bell(y - arch + 0.032, 0.018) * along * sstep(0.045, 0.065, x);
  // the belly: a column on either side of the middle, in rows, and the line where it meets the flank
  rise += 0.003 * column;
  for (const row of ROWS) rise -= 0.0024 * bell(y - row - 0.1 * x, 0.009) * within(0.01, 0.052, 0.01, x);
  rise -= 0.0036 * bell(x, 0.0095) * within(1.0, 1.21, 0.03, y);
  rise -= 0.004 * bell(x - 0.066 - 0.03 * sstep(1.1, 1.2, y) + 0.012 * sstep(1.05, 0.97, y), 0.014) * within(0.98, 1.17, 0.03, y);
  rise -= 0.006 * mound(x, y - NAVEL, 0.009, 0.01);
  // the edge of the hip, down and in to under the belt
  rise -= 0.004 * bell(y - 0.965 - 0.62 * (x - 0.1), 0.016) * within(0.06, 0.15, 0.02, x);
  return rise;
}

// The flank, from the breast round to the back: the ribs, each with its slip of muscle over it, and the broad muscle behind them.
function beside(x, y, z, bony) {
  const down = (RIBS[0] - y - 0.35 * (0.06 - z)) / RIBS[1],
    ribs = Math.cos(2 * Math.PI * down) * within(0.2, 3.6, 0.5, down) * within(0.01, 0.06, 0.016, z) * sstep(0.085, 0.115, x),
    flank = sstep(0.07, 0.12, x);
  return (
    0.0018 * bony * ribs +
    0.015 * within(1.24, 1.33, 0.14, y) * within(-0.06, 0.0, 0.03, z) * flank -
    0.003 * bell(z - 0.012 - 0.12 * (y - 1.2), 0.013) * within(1.14, 1.27, 0.03, y) * flank +
    0.006 * within(1.03, 1.1, 0.06, y) * flank - // the loins of one who carries weight, full to the flank
    0.018 * within(0.85, 0.94, 0.07, y) * sstep(0.03, 0.15, x) // over hips narrower than the ribs
  );
}

function behind(x, y, bony) {
  const blade = 0.062 + 0.02 * sstep(1.3, 1.42, y);
  return (
    -0.005 * bell(x, 0.015) * within(1.0, 1.43, 0.03, y) +
    0.0045 * bell(x - 0.034, 0.02) * within(0.99, 1.2, 0.05, y) - // the two cords beside the spine
    bony * 0.0035 * bell(x - blade, 0.013) * within(1.295, 1.41, 0.02, y) + // the inner edge of the blade, and its foot
    0.005 * mound(x - 0.1, y - 1.345, 0.036, 0.05) +
    0.011 * mound(x - 0.095, 0, 0.045, 1) * within(1.15, 1.25, 0.13, y) - // the broad muscle under the blade, down to the loins
    0.0025 * bell(y - 1.283 + 0.3 * (x - 0.07), 0.013) * within(0.05, 0.13, 0.02, x) +
    0.012 * mound(x - 0.15, y - 1.4, 0.03, 0.04) + // the shoulder's hinder part, where it comes on to the back
    0.004 * mound(x - 0.035, y - 1.41, 0.03, 0.05) -
    0.003 * bell(y - 1.1 - 0.95 * (x - 0.03), 0.016) * within(0.035, 0.115, 0.02, x) // where the broad muscle ends above the loins
  );
}

// The slope from the back of the skull to the shoulder's end, which fills the corner between neck and shoulder: metres to the side.
const slope = (x, y, z) =>
  0.042 * mound(y - 1.498, z + 0.035, y > 1.498 ? 0.03 : 0.042, 0.05) * sstep(0.02, 0.05, x) * sstep(0.17, 0.1, x) * sstep(1.56, 1.53, y);
// The two cords from behind the ears to the notch between the collarbones: metres forward.
const cords = (x, y, z) => 0.005 * bell(x - 0.013 - 0.3 * (y - 1.462), 0.009) * within(1.468, 1.53, 0.02, y) * sstep(0, 0.02, z);

/**
 * How far the skin of a bare man's trunk is moved at a point of the sculpted body.
 *
 * @param {number[]} point Metres across, up and forward.
 * @param {number} strong How much muscle there is, 1 a warrior's.
 * @param {number} bony How much of the bones and ribs shows, 1 a lean man's.
 * @param {number[]} out Written: metres across and forward.
 * @returns {number[]} `out`.
 */
function trunkRelief([x, y, z], strong, bony, out) {
  out[0] = out[1] = 0;
  if (y < 0.79 || y > 1.56) return out;
  const far = Math.abs(x),
    fore = sstep(0.012, 0.06, z),
    back = sstep(-0.012, -0.055, z),
    bones = bony / (strong || 1),
    all = strong * sstep(0.79, 0.88, y) * sstep(1.495, 1.462, y),
    // the way the skin faces there, as an ellipse as broad and as deep as the trunk does
    [nx, nz] = [x / WAY[0], z / WAY[1]],
    l = Math.hypot(nx, nz) || 1,
    side = beside(far, y, z, bones),
    flat = (fore && fore * before(far, y, bones)) + (back && back * behind(far, y, bones));
  // what lies on the breast and the back goes out before and behind, which leaves both flat, and hardly to the sides
  out[0] = (nx / l) * (side + FLAT * flat) * all;
  out[1] = (nz / l) * side * all + Math.sign(z) * Math.hypot(nz / l, (1 - FLAT) * (nx / l)) * flat * all;
  out[0] += Math.sign(x) * slope(far, y, z) * strong;
  out[1] += cords(far, y, z) * bones * strong;
  return out;
}

/**
 * How far forward the skin stands in the folds before and behind the armpit, where the breast and the broad muscle go over into the
 * arm: an arm let down would draw it in there to a pit.
 *
 * @param {number} arm How much of the point is the arm's (body-build.js, armShare).
 * @param {number} y Its height, metres; `z` how far forward it is.
 * @param {number} z
 * @returns {number} Metres, less than 0 behind.
 */
const armpitFold = (arm, y, z) =>
  sstep(0, 0.2, arm) * sstep(0.95, 0.3, arm) * within(1.33, 1.39, 0.04, y) * (0.013 * sstep(-0.01, 0.03, z) - 0.014 * sstep(0, -0.03, z));

/**
 * How far the skin of a bare man's arm stands out from its bone.
 *
 * @param {number} down Metres down the arm from the shoulder's joint.
 * @param {number} round Radians round it: 0 away from the body, a quarter turn to the front, as much back to behind.
 * @param {number} strong How much muscle there is, 1 a warrior's.
 * @returns {number} Metres, less than 0 where it lies in.
 */
function armRelief(down, round, strong) {
  if (down < -0.02 || down > 0.6) return 0;
  const point = 0.168 - 0.06 * Math.min(1.6, Math.abs(round)) ** 1.5, // where the round of the shoulder ends: lowest on the outer side
    shoulder = Math.abs(round) < 2.2 ? sstep(0.012, -0.03, down - point) : 0,
    front = clamp(1 - Math.abs(round - 1.5) / 1.35, 0, 1),
    hind = clamp(1 - Math.abs(round + 1.5) / 1.45, 0, 1);
  let rise = 0.008 * shoulder * sstep(-0.02, 0.05, down) * bell(down - 0.07, 0.085);
  rise -= 0.0018 * bell(down - point - 0.014, 0.016) * sstep(2.1, 1.6, Math.abs(round));
  // the breast before the armpit and the broad muscle behind it, which both go over into the arm
  rise += bell(down - 0.075, 0.05) * (0.017 * bell(round - 2.1, 0.75) + 0.011 * bell(round + 2.2, 0.7));
  rise += 0.0085 * sstep(0, 0.7, front) * bell(down - 0.215, 0.062);
  rise += 0.006 * sstep(0, 0.7, hind) * bell(down - 0.17, 0.08);
  rise -= 0.0025 * (bell(round - 0.12, 0.26) + bell(Math.abs(round) - 3, 0.24)) * within(0.19, 0.28, 0.025, down); // between the two
  rise += 0.0035 * bell(down - 0.33, 0.03) * sstep(0.8, -0.8, Math.abs(round) - 1.2); // the bones of the elbow, on either side of it
  rise += 0.005 * bell(down - 0.42, 0.07) * bell(round - 0.45, 0.85); // the forearm's outer swell, from above the elbow round to the thumb
  rise += 0.004 * bell(down - 0.42, 0.06) * bell(Math.abs(round) - 2.6, 0.7);
  rise -= 0.0025 * bell(down - 0.54, 0.05); // the wrist's sinews
  return rise * strong;
}

/**
 * How far the skin of a bare leg stands out from its middle.
 *
 * @param {number} y The height, metres.
 * @param {number} round Radians round it: 0 away from the other leg, a quarter turn to the front, as much back to behind.
 * @param {number} strong How much muscle there is, 1 a warrior's.
 * @returns {number} Metres, less than 0 where it lies in.
 */
function legRelief(y, round, strong) {
  if (y > 0.93 || y < 0.1) return 0;
  const inner = Math.PI - Math.abs(round);
  return (
    strong *
    sstep(0.93, 0.86, y) *
    (0.005 * bell(y - 0.64, 0.1) * bell(round - 0.8, 0.7) + // the thigh's outer sweep before
      0.007 * mound(round - 2.2, y - 0.555, 0.6, 0.045) + // the drop of muscle over the knee, inside, and the shorter one outside
      0.004 * mound(round - 0.8, y - 0.59, 0.5, 0.05) +
      0.005 * bell(y - 0.68, 0.11) * bell(round + 1.6, 0.8) - // behind the thigh
      0.017 * bell(y - 0.8, 0.13) * bell(round, 0.9) - // no broader at the hip than the ribs are
      0.004 * bell(y - 0.66, 0.13) * bell(round + 0.35, 0.3) - // the line down its side between the two
      0.007 * mound(round - 1.57, y - 0.49, 1.1, 0.045) + // the kneecap, which lies in the knee and is no ball on it
      0.003 * mound(round - 1.57, y - 0.425, 0.45, 0.02) + // and the knob of the shin under it
      0.007 * mound(round + 1.9, y - 0.345, 0.75, 0.06) + // the calf, whose inner half hangs lower
      0.006 * mound(inner, y - 0.32, 0.8, 0.055) -
      0.004 * bell(y - 0.19, 0.06) * sstep(1.2, 2, Math.abs(round + 1.57)) - // the shin's flat sides over the ankle
      0.003 * bell(y - 0.47, 0.03) * bell(round + 1.57, 0.5)) // the hollow behind the knee
  );
}

/**
 * How much of a point of a bare man's skin is his nipple's.
 *
 * @param {number} x Across, metres; `y` up and `z` forward likewise.
 * @param {number} y
 * @param {number} z
 * @returns {number} 0 to 1.
 */
const nippleAt = (x, y, z) => (z > 0 ? sstep(0.0135, 0.0085, Math.hypot(Math.abs(x) - NIPPLE[0], y - NIPPLE[1])) : 0);

export { armRelief, armpitFold, legRelief, musclesOf, nippleAt, trunkRelief };
