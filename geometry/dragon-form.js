/**
 * A dragon's proportions as plain numbers, and what its builders and its pose derive from them. No Three.js and no page: a
 * worker can load it.
 * @module
 */

/**
 * The kit's dragon: long of body, with a short neck carrying a wedge-shaped head, four short legs and two wings of four long
 * fingers. Metres, at full size. A point along the body is told by `z` (its head towards +z, its tail towards -z), its height
 * by `y`.
 */
export const DRAGON = Object.freeze({
  height: 4.5, // how high a standing dragon of full size reaches, its horns included
  // the body's profile: [where along it, half its breadth, half its depth, how high its middle lies], from the tail's tip to
  // the head's root
  body: [
    [-17, 0.06, 0.06, -1.2],
    [-15, 0.22, 0.22, -1.1],
    [-13, 0.42, 0.4, -1.0],
    [-11, 0.62, 0.57, -0.9],
    [-9, 0.85, 0.75, -0.8],
    [-7, 1.1, 0.95, -0.62],
    [-5, 1.35, 1.15, -0.45],
    [-2.2, 1.85, 1.5, -0.1],
    [0.4, 2.0, 1.65, 0.05],
    [2.4, 1.65, 1.45, 0.4],
    [3.3, 1.32, 1.2, 0.75],
    [4.2, 1.05, 1.0, 1.15],
    [5.1, 0.9, 0.88, 1.58],
    [5.9, 0.78, 0.78, 1.95],
    [6.7, 0.7, 0.7, 2.25],
    [7.4, 0.66, 0.66, 2.5],
    [8.6, 0.62, 0.6, 2.72],
  ],
  neck: [2.4, 5.0, 7.4], // where the three bones of its neck stand out along the body
  tail: [-2.2, -6, -10, -13.5], // and the four of its tail back along it
  head: {
    at: [0, 2.75, 8.9], // where its middle lies
    horns: true, // paired horns above the brow
    fangedJaw: false, // a separate lower jaw on a hinge, with two rows of teeth
    snout: [0.75, 0.62, 0.8, 1.5], // its shape: half its breadth, half its height, half its length, and how much longer its muzzle is drawn
  },
  backPlates: true,
  legs: {
    lengths: [1.2, 1.05, 0.6], // the thigh, the shin and the foot
    sole: 0.14, // from the toes' joint down to the sole
    hipHeight: -0.5, // how far its hips lie under the middle of its body
    // where each hip sits: [to the side, along the body, hind (1 a hind leg, 0 a foreleg)], the two forelegs first
    hips: [
      [-1.3, 2.0, 0],
      [1.3, 2.0, 0],
      [-1.25, -2.4, 1],
      [1.25, -2.4, 1],
    ],
    // how each joint is turned about the body's cross axis ([hip, knee, ankle, toes] in radians, a positive turn swings the part
    // back): standing, tucked back along the belly in flight, and thrown forward to strike; the forelegs first, then the hind
    stand: [
      [0.55, -0.75, -0.25, 0.45],
      [-0.6, 1.35, -1.05, 0.3],
    ],
    tuck: [
      [0.95, 0.55, -0.2, 1.1],
      [1.05, 0.45, -0.1, 1.1],
    ],
    reach: [
      [-0.9, -0.3, 0.5, -0.2],
      [-1.1, 0.7, -0.3, -0.2],
    ],
    landRun: 14, // within this many metres of its standing height (at full size) the legs come down to land
  },
  wings: {
    root: [1.3, 0.9, 0.6], // where a wing's shoulder stands, on the right side (the left mirrors it in x)
    elbow: [3.0, 0.8, 1.6], // its elbow, from that shoulder
    wrist: [6.0, 1.3, 2.6], // and its wrist
    // the tips of its long fingers, each from the wrist: one wing's skin for every two of them, and one to the flank
    tips: [
      [13.6, 0.7, 2.9],
      [13.8, 0.25, -1.3],
      [10.8, 0, -4.9],
      [7.0, -0.1, -6.5],
    ],
    flank: [0.3, 0.15, 0.9], // where its skin leaves the shoulder
    hip: [0.3, -0.1, -3.6], // and where its trailing edge joins the flank
    front: [0.2, 0.2, 1.7], // where the skin before the arm leaves the neck
    droop: 0.4, // metres the long fingers bow down between knuckle and tip
    scallop: 0.17, // how deep the trailing edge between two fingertips is drawn in towards the wrist, as a share of its reach
    billow: 0.07, // how far the skin between two bones bellies up under the air, as a share of the width between them
    membrane: { along: 7, across: 6 }, // rows and columns of a panel of skin between two fingers
  },
});

/**
 * How far a leg reaches down from its hip when it stands in `pose` ([hip, knee, ankle, toes], radians), in metres.
 * @param {number[]} pose
 * @param {number[]} lengths - The thigh's, the shin's and the foot's lengths, in metres.
 * @param {number} sole - From the toes' joint down to the sole, in metres.
 * @returns {number}
 */
function legDrop(pose, lengths, sole) {
  let turn = 0,
    drop = sole;
  for (let j = 0; j < 3; j++) {
    turn += pose[j];
    drop += lengths[j] * Math.cos(turn);
  }
  return drop;
}

/**
 * What a dragon's builders and its pose derive from its form: its chain of bones, the size of its hind legs, how high it stands,
 * and the fan of its wing's fingers. Pure arithmetic, so two callers with one form measure the same.
 * @param {typeof DRAGON} [form=DRAGON]
 * @returns {object}
 */
export function dragonMeasures(form = DRAGON) {
  const { body, neck, tail, head, legs, wings, height } = form,
    neckCount = neck.length,
    headBone = neckCount, // the bones: 0 the root, 1.. the neck's out to the head's root, then the tail's, then four to a leg
    tailBone = headBone + 1,
    legBone = tailBone + tail.length,
    // the chain a point along the body follows, from the tail's tip in: [bone, where it stands along the body]
    chain = [];
  for (let i = tail.length - 1; i >= 0; i--) chain.push([tailBone + i, tail[i]]);
  chain.push([0, 0]);
  for (let i = 0; i < neckCount; i++) chain.push([1 + i, neck[i]]);
  const foreDrop = legDrop(legs.stand[0], legs.lengths, legs.sole),
    hindSize = foreDrop / legDrop(legs.stand[1], legs.lengths, legs.sole), // the hind legs are the heavier: sized so all four feet stand on one level
    { wrist, tips } = wings,
    first = Math.atan2(tips[0][2] - wrist[2], tips[0][0] - wrist[0]);
  return {
    body,
    neck,
    tail,
    head,
    headBone,
    tailBone,
    legBone,
    chain,
    hindSize,
    stand: foreDrop - legs.hipHeight, // how high a standing dragon carries the middle of its body
    landRun: legs.landRun,
    legLengths: legs.lengths,
    sole: legs.sole,
    hips: legs.hips.map(([side, along, hind]) => [side, legs.hipHeight, along, hind]),
    legPose: { stand: legs.stand, tuck: legs.tuck, reach: legs.reach },
    // each finger's turn about the wrist (in the wing's plane) from the leading finger's: closing the hand turns them back to it
    fingerFan: tips.map(t => Math.atan2(t[2] - wrist[2], t[0] - wrist[0]) - first),
    height,
  };
}

/**
 * The two bones a point of a dragon's body follows, and how much of the first: its skin bends where one bone gives way to the
 * next along the chain.
 * @param {number} along - Where the point stands along the body (z, in metres).
 * @param {number[][]} chain - `dragonMeasures`' chain.
 * @returns {[number, number, number]} [the first bone, the second, the first one's share]
 */
export function dragonWeight(along, chain) {
  if (along <= chain[0][1]) return [chain[0][0], chain[0][0], 1];
  for (let i = 0; i < chain.length - 1; i++) {
    const a = chain[i],
      b = chain[i + 1];
    if (along <= b[1]) {
      const t = (along - a[1]) / (b[1] - a[1]);
      return [a[0], b[0], 1 - t];
    }
  }
  const last = chain[chain.length - 1];
  return [last[0], last[0], 1];
}
