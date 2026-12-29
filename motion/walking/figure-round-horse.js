/**
 * A rider on foot goes round their horse, never through it: before its head to the left side it is mounted from, or past whichever end
 * is nearer on the way to somewhere beyond it. What is left of the way waits meanwhile (figure-locomotion.js).
 *
 * ```js
 * const horse = horseByRider({ x: 0, z: 0, yaw: 0 }); // where it stands beside him
 * ```
 *
 * @level part
 * @need a rider on foot who goes round the horse and not through it
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/** Where a rider stands to mount, metres in the horse's frame: out from its middle line to the left, and ahead of the saddle. */
const HALF = 0.42, // metres from the horse's middle line to where its flank is clear of a shoulder
  HEAD = 1.75, // how far before the saddle its nose is, and behind it its rump
  RUMP = -1.35,
  CLEAR = 0.5, // how far off each end is passed
  FLANK = 0.78, // how far out from the middle line its corners are
  PACE = [1.5, 2.2], // metres a second: a stroll, and the brisk walk of one who has less time than the way round takes
  BY_SADDLE = [0.62, 0.12], // where a rider stands to mount: out from the middle line at its left, and before the saddle
  AT_ITS_SIDE = 2; // metres from the horse within which a mark means "at the horse"

/**
 * (x, z) of the world in the horse's own frame: [across, to its left; ahead].
 *
 * @returns {[number, number]} Metres.
 */
function fromHorse(horse, x, z) {
  const cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw),
    dx = x - horse.x,
    dz = z - horse.z;
  return [dx * cy - dz * sy, dx * sy + dz * cy];
}

/**
 * Where the horse of a rider who is on foot stands: at their right hand, so that they are at its left, to mount it.
 * @param {{ x: number, z: number, yaw: number }} rider
 * @returns {{ x: number, z: number, yaw: number }} Metres and radians.
 */
function horseByRider({ x, z, yaw }) {
  const cy = Math.cos(yaw),
    sy = Math.sin(yaw);
  return { x: x - BY_SADDLE[0] * cy - BY_SADDLE[1] * sy, z: z + BY_SADDLE[0] * sy - BY_SADDLE[1] * cy, yaw };
}

/** Whether the straight way from (x0, z0) to (x1, z1) leads through a standing horse. */
function throughHorse(horse, x0, z0, x1, z1) {
  const from = fromHorse(horse, x0, z0),
    to = fromHorse(horse, x1, z1);
  if (from[0] * to[0] >= 0) return false;
  const ahead = from[1] + ((to[1] - from[1]) * from[0]) / (from[0] - to[0]); // where it crosses the middle line
  return ahead > RUMP && ahead < HEAD;
}

/**
 * Sets a figure on its way round a horse.
 * @param {object} a The figure: `rounding` is set until it is there.
 * @param {{ x: number, z: number, yaw: number }} horse
 * @param {number} across Where to, in the horse's frame: metres to its left (less than nothing is its right).
 * @param {number} ahead And metres before its saddle.
 * @param {boolean} [byHead] Round its head even where the rump is nearer, as one who goes to mount does.
 * @param {number} [takes] Seconds there are for it.
 */
function goRoundHorse(a, horse, across, ahead, byHead = false, takes = Infinity) {
  const from = fromHorse(horse, a.x, a.z),
    side = Math.sign(from[0]) || 1,
    here = Math.sign(across) === side, // at that side already: straight there, if from before its head then past its shoulder
    front = byHead || HEAD - from[1] + (HEAD - ahead) <= from[1] - RUMP + (ahead - RUMP),
    past = front ? HEAD + CLEAR : RUMP - CLEAR,
    corner = front ? HEAD - 0.4 : RUMP + 0.3,
    way = here
      ? from[1] > HEAD || from[1] < RUMP
        ? [from, [side * FLANK, from[1] > HEAD ? HEAD - 0.4 : RUMP + 0.3], [across, ahead]]
        : [from, [across, ahead]]
      : [from, [side * FLANK, corner], [side * HALF * 0.6, past], [-side * HALF * 0.6, past], [-side * FLANK, corner], [across, ahead]],
    at = [0];
  for (let i = 1; i < way.length; i++) at.push(at[i - 1] + Math.hypot(way[i][0] - way[i - 1][0], way[i][1] - way[i - 1][1]));
  a.rounding = { horse, way, at, gone: 0, pace: clamp(at[at.length - 1] / takes, ...PACE) };
}

/**
 * Where a rider walks who goes to their horse to mount: a mark at its right side means the stirrup at its left, so that they need not go round twice.
 * @param {{ x: number, z: number, yaw: number }} horse
 * @param {number} x The mark, in the world.
 * @param {number} z
 * @returns {number[]} The place to go to: [x, z].
 */
function sideToMount(horse, x, z) {
  const [across] = fromHorse(horse, x, z);
  if (across >= 0 || Math.hypot(x - horse.x, z - horse.z) > AT_ITS_SIDE) return [x, z];
  const cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw);
  return [horse.x + BY_SADDLE[0] * cy + BY_SADDLE[1] * sy, horse.z - BY_SADDLE[0] * sy + BY_SADDLE[1] * cy];
}

// The place `gone` metres along the way: a curve through its corners.
function placeAt({ way, at }, gone, c) {
  let i = 0;
  while (i < way.length - 2 && gone >= at[i + 1]) i++;
  const t = clamp((gone - at[i]) / (at[i + 1] - at[i] || 1), 0, 1),
    p0 = way[Math.max(0, i - 1)][c],
    p1 = way[i][c],
    p2 = way[i + 1][c],
    p3 = way[Math.min(way.length - 1, i + 2)][c];
  return p1 + 0.5 * t * (p2 - p0 + t * (2 * p0 - 5 * p1 + 4 * p2 - p3 + t * (3 * (p1 - p2) + p3 - p0)));
}

/**
 * One frame of the way round: the figure's place and where it turns to; its legs step as for any ground it covers.
 *
 * @param {object} a The figure.
 * @param {number} dt Seconds.
 * @returns {boolean} Whether it is there.
 */
function stepRound(a, dt) {
  const rounding = a.rounding,
    { horse } = rounding,
    whole = rounding.at[rounding.at.length - 1],
    cy = Math.cos(horse.yaw),
    sy = Math.sin(horse.yaw);
  rounding.gone = Math.min(whole, rounding.gone + rounding.pace * dt);
  const across = placeAt(rounding, rounding.gone, 0),
    ahead = placeAt(rounding, rounding.gone, 1),
    x = horse.x + across * cy + ahead * sy,
    z = horse.z - across * sy + ahead * cy;
  if (Math.hypot(x - a.x, z - a.z) > 1e-4) a.turn = Math.atan2(x - a.x, z - a.z);
  a.x = x;
  a.z = z;
  if (rounding.gone < whole) return false;
  a.rounding = null;
  return true;
}

export { BY_SADDLE, fromHorse, goRoundHorse, horseByRider, sideToMount, stepRound, throughHorse };
