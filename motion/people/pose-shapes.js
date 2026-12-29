/**
 * Where a person's head, shoulders and hips come to rest in each pose of figure-pose-table.js, measured on the posed figure
 * (test/pose-shapes.test.js measures them again), for what has to know a body's shape without posing it: a scene's forecast.
 * Metres at full size, for one who faces +Z.
 *
 * ```js
 * const { head, hips } = poseShapeAt({ x: 4, y: 0, z: 2, yaw: 0 }, 'sit');
 * ```
 *
 * @level part
 * @need where the head and the hands of somebody are in a pose, without drawing him
 * @module
 */

const UPRIGHT = [1.52, 0, 0.92, 0];
// [the head's height, how far it is ahead, the hips' height, how far they are ahead, how far up the face looks: the sine of it, 0 when
// left out], of those that differ from one upright
const SHAPES = {
  sittalk: [1.13, 0.11, 0.53, 0.07],
  walk: [1.52, 0.06, 0.92, 0.04],
  point: [1.52, 0.05, 0.92, 0.03],
  guard: [1.48, 0.06, 0.89, 0.04],
  strike: [1.41, 0.2, 0.82, 0.13],
  dead: [0.11, -1.53, 0.1, -0.93],
  kneel: [1.05, 0.3, 0.46, 0.18],
  cower: [1, 0.81, 0.49, 0.49, -0.78],
  reach: [1.5, 0.18, 0.9, 0.11],
  carry: [1.46, -0.04, 0.86, 0.01],
  sit: [1.13, 0.09, 0.53, 0.05],
  aim: [1.5, 0.06, 0.9, 0.04],
  shoot: [1.5, -0.07, 0.91, -0.03],
  write: [1.5, 0.3, 0.91, 0.18, -0.51],
  warm: [1.5, 0.22, 0.9, 0.13],
  embrace: [1.51, 0.18, 0.91, 0.11],
  rest: [0.71, -0.27, 0.11, -0.17],
  crouch: [0.98, 0.62, 0.43, 0.38],
  crawl: [0.65, 1.45, 0.46, 0.88, -0.64],
  swim: [0.21, 1.15, -0.19, 0.7],
  stoop: [0.99, 0.43, 0.67, 0.04, -0.67],
  climb: [1.53, 0.08, 0.93, 0.05],
  lie: [0.11, -1.53, 0.1, -0.93],
  prone: [0.11, 1.53, 0.1, 0.93],
  slump: [1.28, 0.54, 0.71, 0.33, -0.62],
  wounded: [1.28, 0.54, 0.71, 0.33, -0.62],
  suspended: [1.48, -0.36, 0.9, -0.22, 0.51],
  bound: [1.53, 0.09, 0.93, 0.06],
  crucified: [1.53, 0.09, 0.93, 0.06],
  search: [1.4, 0.36, 0.82, 0.22, -0.49],
  restrain: [1.4, 0.27, 0.81, 0.17],
  lean: [1.42, 0.37, 0.84, 0.22],
};
// Where the hands close on what a scene has put in them, [the right's x, y, z, the left's x, y, z], and how the right one is turned: its
// wrist's quaternion. A walk swings them evenly about where one standing has them.
const HANDS = {
  sittalk: [-0.17, 0.67, 0.4, 0.17, 0.67, 0.38, -0.65, 0.1, 0, 0.75],
  idle: [-0.24, 0.82, 0.14, 0.24, 0.82, 0.2, -0.21, 0.15, -0.09, 0.96],
  cast: [-0.01, 1.5, 0.53, 0.17, 1.17, 0.41, 0.89, -0.23, 0, -0.4],
  point: [-0.19, 1.44, 0.68, 0.24, 1.04, 0.41, -0.75, 0.01, -0.03, 0.66],
  guard: [-0.15, 1.11, 0.52, 0.2, 0.87, 0.29, -0.73, 0.07, 0, 0.68],
  strike: [-0.27, 1.17, 0.38, 0.14, 0.8, 0.43, -0.56, -0.1, -0.12, 0.81],
  dead: [-0.45, -0.03, -0.85, 0.56, 0.16, -0.9, -0.68, -0.28, -0.04, 0.67],
  kneel: [-0.15, 0.33, 0.36, 0.14, 0.51, 0.7, -0.16, 0, 0.04, 0.99],
  cower: [-0.11, 0.91, 1.09, 0.01, 1.04, 0.96, 0.9, -0.32, -0.04, -0.3],
  talk: [-0.22, 0.95, 0.29, 0.21, 0.97, 0.33, -0.47, 0.05, -0.02, 0.88],
  reach: [-0.25, 1.37, 0.74, 0.1, 0.95, 0.52, 0.79, -0.06, 0.12, -0.6],
  carry: [-0.13, 1.29, 0.42, 0.15, 1.24, 0.42, 0.85, -0.15, 0, -0.5],
  sit: [-0.17, 0.64, 0.26, 0.18, 0.64, 0.24, -0.47, 0.5, -0.38, 0.62],
  aim: [0.04, 1.49, 0.46, 0.23, 1.42, 0.55, 0.95, -0.2, -0.18, -0.18],
  shoot: [-0.12, 1.53, 0.07, 0.52, 1.52, 0.37, 0.79, 0.12, -0.23, 0.55],
  read: [-0.08, 1.42, 0.42, 0.12, 1.41, 0.42, 0.93, -0.17, -0.06, -0.32],
  write: [-0.12, 1.19, 0.73, 0.08, 1.14, 0.71, -0.78, 0.14, 0.02, 0.61],
  warm: [-0.13, 1.24, 0.76, 0.15, 1.23, 0.77, -0.75, 0.14, -0.03, 0.64],
  fold: [0.08, 1.15, 0.24, -0.07, 1.04, 0.26, 0.72, -0.33, -0.46, -0.4],
  embrace: [0.07, 1.49, 0.57, -0.02, 1.43, 0.59, 0.86, -0.48, 0, -0.17],
  rest: [-0.13, 0.59, 0.32, 0.13, 0.6, 0.32, -0.84, 0.15, -0.02, 0.53],
  crouch: [-0.21, 0.65, 1, 0.24, 0.3, 0.8, -0.79, 0, -0.01, 0.61],
  crawl: [-0.18, 0.03, 1.53, 0.16, 0.02, 1.55, -0.28, -0.02, 0.01, 0.96],
  swim: [0.07, 0.22, 1.57, -0.07, 0.22, 1.57, 0.84, -0.02, -0.28, -0.47],
  stoop: [-0.25, 0.62, -0.17, 0.24, 0.57, -0.16, 0.38, 0.19, 0.01, 0.91],
  climb: [-0.17, 1.92, 0.07, 0.17, 1.93, 0.08, 0.94, -0.02, -0.02, 0.34],
  lie: [-0.32, 0.06, -0.8, -0.08, 0.28, -1, -0.71, -0.2, 0.05, 0.67],
  prone: [-0.42, 0.09, 2.03, 0.48, 0.06, 2.01, -0.68, -0.1, -0.14, 0.71],
  slump: [-0.24, 0.55, 0.61, 0, 0.96, 0.74, -0.2, 0.07, -0.03, 0.98],
  wounded: [-0.24, 0.55, 0.61, 0, 0.96, 0.74, -0.2, 0.07, -0.03, 0.98],
  suspended: [-0.44, 1.7, 0.08, 0.4, 1.69, 0.1, 0.94, 0.11, 0.21, -0.25],
  bound: [-0.78, 1.49, 0.24, 0.78, 1.51, 0.31, -0.07, 0.32, -0.73, 0.6],
  crucified: [-0.78, 1.49, 0.24, 0.78, 1.51, 0.31, -0.07, 0.32, -0.73, 0.6],
  search: [-0.07, 1.3, 0.86, 0.18, 0.89, 0.73, 0.87, -0.21, 0, -0.44],
  restrain: [-0.05, 1.22, 0.81, 0.27, 1.25, 0.8, -0.82, 0.26, 0, 0.51],
  lean: [-0.07, 1.18, 0.76, 0.11, 1.17, 0.77, 0.83, -0.25, -0.06, -0.49],
};
// The same of one who has their own spear, or what stands in for it, upright beside them.
const SPEAR_HANDS = {
  idle: [-0.23, 1.02, 0.36, 0.24, 0.82, 0.2, -0.71, 0, 0, 0.71],
  guard: [0.04, 0.84, 0.2, 0.39, 0.88, 0.39, -0.13, 0.23, 0.15, 0.95],
};
const SEATED = new Set(['sit', 'sittalk']),
  ALONG = new Set(['dead', 'lie', 'prone', 'crawl']), // their feet stay behind, on the ground
  SEAT = 0.45, // metres: the seat the two above were measured on
  CHEST = 0.32, // how far up the trunk from the hips to the head the chest and the shoulders are
  SHOULDERS = 0.84;

/**
 * The points of a body in a pose, in the world.
 * @param {{ x: number, y: number, z: number, yaw: number }} at - Where they stand and which way they face, radians.
 * @param {string} pose - The pose that holds the whole body.
 * @param {number} [size=1] - Of full size.
 * @param {number} [breadth=0.2] - From the neck to a shoulder, metres at full size.
 * @param {number | null} [seat=null] - The height of what they sit on over `at.y`, metres.
 * @returns {{ head: number[], chest: number[], hips: number[], left: number[], right: number[], rightHand: number[],
 *   leftHand: number[], feet: number[], gaze: number }}
 *   `[x, y, z]` each; `left` and `right` are the shoulders, the hands are where they close on a thing, `feet` where the figure hangs from (under the ground when it kneels or
 *   sits), and `gaze` the sine of how far up the face looks.
 */
export function poseShapeAt(at, pose, size = 1, breadth = 0.2, seat = null) {
  const [up, on, hipsUp, hipsOn, gaze = 0] = SHAPES[pose] ?? UPRIGHT,
    raised = SEATED.has(pose) && seat !== null ? seat / size - SEAT : 0,
    sin = Math.sin(at.yaw),
    cos = Math.cos(at.yaw);
  const point = (share, aside = 0) => {
    const ahead = (hipsOn + (on - hipsOn) * share) * size;
    return [
      at.x + sin * ahead + cos * aside * size,
      at.y + (hipsUp + (up - hipsUp) * share + raised) * size,
      at.z + cos * ahead - sin * aside * size,
    ];
  };
  const hands = HANDS[pose] ?? HANDS.idle;
  const hand = from => [
    at.x + (sin * hands[from + 2] + cos * hands[from]) * size,
    at.y + (hands[from + 1] + raised) * size,
    at.z + (cos * hands[from + 2] - sin * hands[from]) * size,
  ];
  return {
    head: point(1),
    chest: point(CHEST),
    hips: point(0),
    left: point(SHOULDERS, breadth),
    right: point(SHOULDERS, -breadth),
    rightHand: hand(0),
    leftHand: hand(3),
    feet: [at.x, at.y + (ALONG.has(pose) ? 0.1 : hipsUp + raised - UPRIGHT[2]) * size, at.z],
    gaze,
  };
}

/**
 * How the right hand holds a thing that turns with the wrist (a blade, a pole), for one who faces +Z.
 * @param {string} pose - The pose that holds the whole body.
 * @param {boolean} [spear=false] - Whether it is their own spear, or stands in for it: that stands upright but on guard.
 * @returns {{ turn: number[], at: number[] | null }} `turn` is a quaternion `[x, y, z, w]`; `at` where the hand is then, metres at
 *   full size, when it is not where the pose has it.
 */
export function handHoldOf(pose, spear = false) {
  if (!spear) return { turn: (HANDS[pose] ?? HANDS.idle).slice(6), at: null };
  const own = SPEAR_HANDS[pose] ?? SPEAR_HANDS.idle;
  return { turn: own.slice(6), at: pose in SPEAR_HANDS || !(pose in HANDS) ? own.slice(0, 3) : null };
}
