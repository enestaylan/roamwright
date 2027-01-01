/**
 * The ways people rest: on a seat, on the ground or a step, cross-legged, back on the heels, on the back, on the front, leaning at a wall. Of each there are several, for no two
 * who sit side by side sit alike: both feet down, a leg over the other, a foot tucked under, leaning back, the elbows on the knees. The rows from which
 * pastimes.js works out the trunk and the legs of a body. A world changes a way here, or adds one.
 *
 * @level part
 * @module
 */

const FLAT = Math.PI / 2,
  AHEAD = 0.27, // metres before the spot at which the hips of one who sits on the ground are, and of all who rest there
  LYING = 0.115,
  ON_GROUND = 0.12,
  SEATED = 0.45, // the height of the hips on a common seat
  DOWN = 0.085; // the height of an ankle whose foot is flat on the ground

/**
 * @typedef {object} RestLeg
 * @property {number[]} ankle Metres `[out, up, before the hips]`, out from the leg's own hip to its own side.
 * @property {number[]} knee Which way the knee points, `[out, up, ahead]`.
 * @property {number | null} foot How far the sole is turned, radians; null for one flat on the ground.
 *
 * @typedef {object} RestWay
 * @property {number[]} hips Where the hips are, `[metres up, metres before the spot]`.
 * @property {number} lean How far the trunk leans, radians; back is less than 0.
 * @property {number} chest And the chest over that. @property {number} head And the head.
 * @property {string | null} arms What the arms do when nothing is done, a name in `HANDS` (pastime-places.js).
 * @property {RestLeg[]} legs The left one, and the right one.
 * @property {boolean} [lap] Whether a book, a notebook or a laptop lies well in such a lap.
 * @property {boolean | 'only'} [skirt] Whether one in a skirt sits so, or nobody else. @property {boolean} [level] Whether only on level ground, and not on a step.
 */
const leg = (ankle, knee, foot = null) => ({ ankle, knee, foot }),
  UP = [0.06, 1, 0.5],
  seat = { hips: [SEATED, 0.17], lean: 0.02, chest: 0.08, head: 0.06 },
  ground = { hips: [ON_GROUND, AHEAD], lean: 0.02, chest: 0.2, head: 0.02 },
  lie = { hips: [LYING, AHEAD], lean: -FLAT, chest: 0.05, head: 0.3, arms: 'behind' },
  prone = { hips: [LYING, AHEAD], lean: FLAT, chest: -0.82, head: -0.12, arms: 'propped' },
  wall = { hips: [0.895, 0], lean: -0.1, chest: 0.02, head: 0.12, arms: 'folded' },
  table = { hips: [0.935, -0.1], lean: 0.36, chest: 0.2, head: 0.1, arms: 'edge' },
  LOW = [0, -1, 0],
  AHEAD_LOW = [0.14, -0.3, 1],
  heels = { hips: [0.225, 0], lean: 0.04, chest: 0.06, head: 0.08, arms: 'thighs', lap: true, skirt: true, level: true },
  FORWARD = [0.1, 0, 1];

/** By name, the ways of each. The first of a seat is how one sits at a table. @type {Record<string, RestWay[]>} */
export const REST_WAYS = {
  sit: [
    { ...seat, arms: 'thighs', lap: true, skirt: true, legs: [leg([0, DOWN, 0.45], UP), leg([0.01, DOWN, 0.4], UP)] },
    // a leg over the other
    { ...seat, lean: -0.05, chest: 0.12, arms: 'lap', lap: true, legs: [leg([-0.03, DOWN, 0.43], [-0.1, 1, 0.5]), leg([-0.21, 0.23, 0.6], [-0.45, 1, 0.35], -0.5)] },
    { ...seat, lean: -0.05, chest: 0.12, arms: 'lap', lap: true, legs: [leg([-0.21, 0.23, 0.6], [-0.45, 1, 0.35], -0.5), leg([-0.03, DOWN, 0.43], [-0.1, 1, 0.5])] },
    // back, the ankles crossed before the seat
    { ...seat, hips: [SEATED - 0.01, 0.21], lean: -0.17, chest: 0.13, head: 0.1, arms: 'lap', lap: true, legs: [leg([-0.08, DOWN - 0.01, 0.62], UP, 0.35), leg([-0.11, 0.135, 0.66], UP, 0.3)] },
    // the knees together and the feet to one side, as one sits in a skirt
    { ...seat, lean: -0.02, chest: 0.1, arms: 'lap', lap: true, skirt: 'only', legs: [leg([0.07, DOWN, 0.46], [0.02, 1, 0.5]), leg([-0.12, DOWN, 0.5], [-0.02, 1, 0.5])] },
    // the elbows on the knees
    { ...seat, lean: 0.36, chest: 0.2, head: -0.3, arms: 'clasped', legs: [leg([0.05, DOWN, 0.42], [0.25, 1, 0.5]), leg([0.04, DOWN, 0.46], [0.25, 1, 0.5])] },
    // a foot tucked under the other thigh
    { ...seat, lean: -0.02, chest: 0.1, arms: 'lap', legs: [leg([0, DOWN, 0.42], UP), leg([-0.17, SEATED + 0.03, 0.17], [0.9, 0.15, 0.8], 0.9)] },
  ],
  ground: [
    // the knees half up, the feet well before
    { ...ground, lean: -0.06, chest: 0.18, arms: 'thighs', lap: true, skirt: true, legs: [leg([0, DOWN, 0.63], [0.04, 1, 0.2]), leg([0.02, DOWN, 0.58], [0.04, 1, 0.2])] },
    // the knees drawn up, the hands about them
    { ...ground, arms: 'round', skirt: true, legs: [leg([-0.02, DOWN, 0.42], [0.02, 1, 0.3]), leg([-0.01, DOWN, 0.46], [0.02, 1, 0.3])] },
    { ...ground, lean: 0.08, arms: 'thighs', legs: [leg([0.05, DOWN, 0.44], [0.18, 1, 0.3]), leg([0.03, DOWN, 0.5], [0.12, 1, 0.3])] },
    // one drawn up, the other out before
    { ...ground, lean: -0.24, chest: 0.16, head: 0.1, arms: 'back', level: true, legs: [leg([0.02, DOWN, 0.44], [0.08, 1, 0.3]), leg([0.05, 0.07, 0.82], [0.2, 1, 0], 0.1)] },
    // back on the hands, the legs out
    { ...ground, lean: -0.4, chest: 0.16, head: 0.2, arms: 'back', level: true, skirt: true, legs: [leg([-0.06, 0.07, 0.83], [0.1, 1, 0], 0.2), leg([-0.12, 0.13, 0.82], [0.1, 1, 0], 0.2)] },
  ],
  cross: [
    { ...ground, lean: 0.06, chest: 0.16, head: 0.03, arms: 'knees', lap: true, legs: [leg([-0.13, 0.07, 0.24], [1, 0.25, 0.55], 0.5), leg([-0.1, 0.08, 0.36], [1, 0.3, 0.6], 0.5)] },
    { ...ground, lean: -0.3, chest: 0.16, head: 0.14, arms: 'back', level: true, legs: [leg([-0.1, 0.08, 0.36], [1, 0.3, 0.6], 0.5), leg([-0.13, 0.07, 0.24], [1, 0.25, 0.55], 0.5)] },
    // one leg drawn up, the other folded before it
    { ...ground, lean: 0, arms: 'knee', legs: [leg([-0.12, 0.07, 0.3], [1, 0.2, 0.5], 0.5), leg([0.06, 0.09, 0.4], [0.25, 1, 0.3])] },
    // both to one side, as one sits in a skirt
    { ...ground, lean: 0.02, chest: 0.14, arms: 'lap', lap: true, skirt: 'only', legs: [leg([-0.36, 0.105, 0.24], [-0.7, 0.35, 1], 0.7), leg([0.3, 0.095, -0.02], [0.75, 0.2, 1], 0.8)] },
  ],
  // on the knees, back on the heels: on a carpet or a mat, at prayer, at a low table
  heels: [
    { ...heels, legs: [leg([0.02, 0.07, 0.05], AHEAD_LOW, 1.35), leg([0.02, 0.07, 0.05], AHEAD_LOW, 1.35)] },
    { ...heels, chest: 0.12, head: 0.12, arms: 'lap', legs: [leg([-0.02, 0.07, 0.04], [0.08, -0.3, 1], 1.35), leg([-0.02, 0.07, 0.04], [0.08, -0.3, 1], 1.35)] },
  ],
  lie: [
    { ...lie, legs: [leg([0.04, 0.09, 0.4], [0.1, 1, 0]), leg([0.03, 0.075, 0.82], [0.3, 1, 0], 0.5)] },
    { ...lie, legs: [leg([0.05, 0.09, 0.42], [0.05, 1, 0]), leg([0.03, 0.09, 0.36], [0.05, 1, 0])] },
    { ...lie, skirt: true, legs: [leg([-0.03, 0.07, 0.82], [0.4, 1, 0], 0.6), leg([-0.05, 0.16, 0.82], [0.4, 1, 0], 0.6)] },
  ],
  prone: [
    { ...prone, skirt: true, legs: [leg([0.04, 0.1, -0.83], LOW, 1.2), leg([0.02, 0.1, -0.83], LOW, 1.2)] },
    { ...prone, legs: [leg([0.02, 0.1, -0.83], LOW, 1.2), leg([-0.02, 0.46, -0.52], LOW, 0.6)] },
    { ...prone, legs: [leg([-0.05, 0.44, -0.5], LOW, 0.6), leg([-0.05, 0.47, -0.58], LOW, 0.6)] },
  ],
  // on a mat, of those who stretch: the arms up over the head, and down over the straight legs
  stretch: [
    { ...ground, lean: -0.02, chest: 0.04, head: -0.12, arms: 'raised', legs: [leg([-0.13, 0.07, 0.24], [1, 0.25, 0.55], 0.5), leg([-0.1, 0.08, 0.36], [1, 0.3, 0.6], 0.5)] },
    { ...ground, lean: 0.5, chest: 0.5, head: -0.2, arms: 'shins', legs: [leg([0, 0.07, 0.83], [0.05, 1, 0], 0), leg([0, 0.07, 0.83], [0.05, 1, 0], 0)] },
    { ...ground, lean: -0.02, chest: 0.04, head: -0.12, arms: 'raised', legs: [leg([-0.13, 0.07, 0.24], [1, 0.25, 0.55], 0.5), leg([-0.1, 0.08, 0.36], [1, 0.3, 0.6], 0.5)] },
  ],
  // on hands and knees, on the way down to the front: nobody stays so
  fours: [{ hips: [0.5, -0.12], lean: 1.2, chest: 0.05, head: -0.5, arms: null, skirt: true, legs: [leg([0.02, 0.09, -0.4], FORWARD, 1.1), leg([0.02, 0.09, -0.4], FORWARD, 1.1)] }],
  // what a gathering does on its way from one to the next (rites.js): on their feet, the hands on the knees, the forehead to the ground
  upright: [{ hips: [0.93, 0], lean: 0, chest: 0.02, head: 0.22, arms: 'before', skirt: true, legs: [leg([0.01, DOWN, 0.02], FORWARD), leg([0.01, DOWN, 0.02], FORWARD)] }],
  bow: [{ hips: [0.9, -0.12], lean: 1.25, chest: 0.12, head: -0.1, arms: 'onKnees', skirt: true, legs: [leg([0.01, DOWN, 0.14], FORWARD), leg([0.01, DOWN, 0.14], FORWARD)] }],
  low: [{ hips: [0.49, 0.25], lean: 1.98, chest: 0.12, head: 0.2, arms: 'beside', skirt: true, legs: [leg([0.02, 0.07, -0.2], AHEAD_LOW, 1.35), leg([0.02, 0.07, -0.2], AHEAD_LOW, 1.35)] }],
  lean: [
    { ...wall, skirt: true, legs: [leg([0.02, DOWN, 0.2], FORWARD), leg([-0.12, DOWN, 0.27], FORWARD)] },
    { ...wall, legs: [leg([0, DOWN, 0.2], FORWARD), leg([0.02, 0.42, -0.1], FORWARD, 0.5)] },
  ],
  // on one's feet before a table, over what lies on it
  bend: [
    { ...table, skirt: true, legs: [leg([0.02, DOWN, 0.02], FORWARD), leg([-0.02, DOWN, -0.06], FORWARD)] },
    { ...table, legs: [leg([0, DOWN, -0.12], FORWARD), leg([0, DOWN, 0.06], FORWARD)] },
  ],
}; // prettier-ignore

/** Those of them that lead from one to another, or that only a rite has: nobody stays so for long. */
export const ON_THE_WAY = new Set(['fours', 'upright', 'bow', 'low']);

const IN_LAP = new Set(['read', 'write', 'type', 'play']);

/**
 * Which way one of them rests so: their own among those that fit.
 *
 * @param {string} rest How they rest, a name in `REST_WAYS`.
 * @param {number} own Their own draw, 0 to 1.
 * @param {{ table?: boolean, perch?: number, footAhead?: number, skirt?: boolean, at?: string | null }} [now] Whether they sit at a table; how many metres lower their feet stand; how far ahead both feet must rest; whether they wear a skirt; what
 *   they are at.
 * @param {boolean} [works=false] Whether something lies in their lap, as they read, write, type or play.
 * @returns {number} Its place in the list.
 */
export function wayOf(rest, own, { table = false, perch = 0, footAhead = 0, skirt = false, at = null } = {}, works = false) {
  const ways = REST_WAYS[rest],
    inLap = works && IN_LAP.has(at),
    fits = way => (!inLap || way.lap) && (skirt ? way.skirt : way.skirt !== 'only') && !(way.level && perch > 0.04);
  // A rail or a narrow tread needs both soles flat. Folding a crossed leg back puts the toe below it.
  if (table || (footAhead && rest === 'sit')) return 0;
  let many = 0;
  for (const way of ways) if (fits(way)) many++;
  let left = Math.floor(own * 97) % many;
  for (let i = 0; i < ways.length; i++) if (fits(ways[i]) && left-- === 0) return i;
  return 0;
}
