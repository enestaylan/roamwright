/**
 * Old scars across the back of a hand: thin raised seams that lie on the skin as it is in the hand's pose, and go where the skin goes.
 * @level matter
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';
import { mulberry32 } from '../../math/numbers/random.js';

const WITHIN = { down: [-0.67, -0.715], across: 0.022 }, // where the middle of one lies, in the arm's frame (hand-bones.js)
  LONG = [0.014, 0.034],
  HALF = [0.0008, 0.0015], // half its breadth
  RISES = 0.0004, // how far its middle stands over the skin, and its edges lie under it
  BOW = 0.12, // how far it is bent, as a share of its length
  STEPS = 8,
  TRIES = 6, // before one that would go over the hand's edge is left out
  PALE = { to: [0.62, 0.42, 0.36], share: 0.42 }; // what a healed scar's colour leans to (linear), and how far

// The place on the back of a hand that is at (v, z) as it was sculpted: the corners of the triangle there and their shares.
function onBack({ rest, facing, index }, v, z) {
  for (let t = 0; t < index.length; t += 3) {
    const [a, b, c] = [index[t], index[t + 1], index[t + 2]];
    if (facing[a * 3] + facing[b * 3] + facing[c * 3] > -0.6) continue;
    const [v0, z0] = [rest[a * 3 + 1], rest[a * 3 + 2]],
      [v1, z1] = [rest[b * 3 + 1] - v0, rest[b * 3 + 2] - z0],
      [v2, z2] = [rest[c * 3 + 1] - v0, rest[c * 3 + 2] - z0],
      whole = v1 * z2 - v2 * z1,
      second = ((v - v0) * z2 - v2 * (z - z0)) / whole,
      third = (v1 * (z - z0) - (v - v0) * z1) / whole;
    if (second >= 0 && third >= 0 && second + third <= 1) return { corners: [a, b, c], shares: [1 - second - third, second, third] };
  }
  return null;
}

// One scar's points, three across at each step along it, or null where it leaves the hand.
function seam(hand, { down, across, turn, long, half, bow }) {
  const at = [],
    normal = [],
    bones = [],
    [c, s] = [Math.cos(turn), Math.sin(turn)];
  for (let i = 0; i <= STEPS; i++) {
    const along = i / STEPS - 0.5,
      thin = Math.sqrt(Math.max(0, 1 - (2 * along) ** 4));
    for (const side of [-1, 0, 1]) {
      const [x, y] = [along * long, side * half * thin + bow * long * (0.25 - along * along)],
        place = onBack(hand, down + x * c - y * s, across + x * s + y * c);
      if (!place) return null;
      const mean = list => [0, 1, 2].map(k => place.corners.reduce((sum, corner, n) => sum + list[corner * 3 + k] * place.shares[n], 0)),
        out = mean(hand.normal),
        size = Math.hypot(...out),
        lifts = side ? -RISES : RISES * thin;
      mean(hand.at).forEach((value, k) => at.push(value + (out[k] / size) * lifts));
      normal.push(...out.map(value => value / size));
      bones.push(hand.bones[place.corners[place.shares.indexOf(Math.max(...place.shares))]]);
    }
  }
  return { at, normal, bones };
}

/**
 * The scars of a hand.
 * @param {object} hand - Its skin (hand-skin.js, handSkin).
 * @param {number} count - How many.
 * @param {number} seed - Where they lie, and how long they are.
 * @returns {Array<{ at: number[], normal: number[], bones: number[][], index: number[] }>} Each in the frame of the hand's skin.
 */
function handScars(hand, count, seed) {
  const random = mulberry32(seed),
    out = [];
  for (let n = 0; n < count; n++)
    for (let tries = 0; tries < TRIES; tries++) {
      const made = seam(hand, {
        down: lerp(...WITHIN.down, random()),
        across: lerp(-WITHIN.across, WITHIN.across, random()),
        turn: random() * Math.PI,
        long: lerp(...LONG, random()),
        half: lerp(...HALF, random()),
        bow: lerp(-BOW, BOW, random()),
      });
      if (!made) continue;
      const index = [];
      for (let i = 0; i < STEPS; i++)
        for (const side of [0, 1]) {
          const a = i * 3 + side;
          index.push(a, a + 3, a + 1, a + 1, a + 3, a + 4);
        }
      out.push({ ...made, index });
      break;
    }
  return out;
}

/**
 * The colour of a healed scar in a skin.
 * @param {number[]} skin - Linear.
 * @returns {number[]} Linear.
 */
const scarColour = skin => skin.map((value, k) => lerp(value, PALE.to[k], PALE.share));

export { handScars, scarColour };
