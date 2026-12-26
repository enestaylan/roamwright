/**
 * One leg of a four-legged body, solved from its foot up to its shoulder or hip (motion/animals/quadruped.js): four bones, whose slopes are found in the
 * upright plane through the leg.
 *
 * @level matter
 * @module
 */
import { Quaternion, Vector3 } from 'three';
import { TAU, clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** From the middle of a foot to its toe and to its heel, in leg lengths, where its kind does not say (`sole` of its habits). */
export const SOLE = 0.045;
const COS_OPEN = Math.cos((150 * Math.PI) / 180), // how far an elbow opens in walking horses, sheep and dogs (tools/beast-gaits.cjs)
  FOLDS = 0.7, // how much shorter than its strut an elbow alone makes a foreleg, against the upper arm's length
  SLING = 0.16, // the most a shoulder comes down the ribs, against the whole leg's length,
  HIP = 0.12, // and a hip with the pelvis, against the reach of a hind leg,
  STRETCH = 0.96, // of which this much is its own;
  SOFT = 0.06, // how gently that begins, against the most of it
  FOLDED = 0.12, // radians over which a wrist comes to fold as far as its leg's height asks
  UNDER = 0.18, // how far under its top joint a carried foot stays, in leg lengths
  ROUND = 0.07, // radians over which a thigh comes to rest at the end of its way forward
  LANDS = 0.13, // how far its toe is up as it lands on its heel, radians (`lands`),
  BREAKS = 0.14, // and how far a wrist gives as its heel leaves the ground, before the foot does (`breaks`)
  _back = new Quaternion(),
  _lean = new Quaternion(),
  _swing = new Quaternion(),
  _down = new Vector3();

/**
 * The angle of a limb segment in the body's upright plane.
 *
 * @param {number} y0 The height of its upper end, metres.
 * @param {number} z0 How far forward that is.
 * @param {number} y1 The height of its lower end.
 * @param {number} z1 How far forward that is.
 * @returns {number} Radians: 0 hanging straight down, positive with its lower end to the rear.
 */
export const slope = (y0, z0, y1, z1) => Math.atan2(z0 - z1, y0 - y1);

/** As Math.hypot, which is many times slower for lengths that cannot overflow. */
const hypot = (a, b) => Math.sqrt(a * a + b * b);

// The bones' lengths below are read by index: `[l1, l2] = leg.len` goes through an iterator, for every leg in every frame.

/** The corner between two sides `a` and `b` of a triangle, opposite `c`. */
const corner = (a, b, c) => Math.acos(clamp((a * a + b * b - c * c) / (2 * a * b), -1, 1));

/** The greater of two, going over from one to the other without a corner. */
const softMost = (a, b, round) => (a + b + Math.sqrt((a - b) * (a - b) + round * round)) / 2;

/**
 * Turns the bones of a leg so that its foot is where `leg` has it. The foot's own tilt puts its upper joint; the three bones above close the gap
 * to the pivot. The leg works in an upright plane through its pivot, tipped sideways to pass through the foot. On the ground the foot rolls on over
 * its heel and off over its toe: whichever it is on stands still.
 *
 * @param {object[]} bones
 * @param {object} leg Where its foot is; `fold`: how far the gait folds its wrist or hind foot, radians.
 * @param {{ pivot: Vector3, girdle: Quaternion, high: number, quickest: number }} hung Its top joint in the body's frame and how its
 *   chest or haunch is turned there; `high`, the leg's length, which the size of a foot goes by; `quickest`, the radians its bones turn
 *   by at the most since they were last posed (Infinity for as far as they must): a foot whose place changed at once (a pace broken off,
 *   a blow, a landing) is brought there over the next frames.
 * @param {object | null} held A place of its own the foot is taken to.
 */
export function solveLeg(bones, leg, hung, held) {
  const { pivot, girdle, high, quickest } = hung,
    { x: px, z: pz } = pivot,
    { habit, fold } = leg,
    { 0: upper, 1: middle, 2: lower, 3: foot } = leg.len,
    up = leg.up,
    folded = fold * up * (0.4 + 0.6 * up), // soon folded, and straight again well before it lands
    flicked = fold * leg.flick * (1 - 0.6 * leg.heel), // a heel that is up has turned the foot back already
    { heel, load } = leg,
    hold = held ? held.w : 0,
    loose = Math.max(up, hold), // how far off the ground it is
    outward = Math.sign(leg.fx),
    rolls = habit.heel4 * heel - (habit.lands ?? LANDS) * leg.toe,
    sole = (habit.sole ?? SOLE) * high * (1 - loose), // aloft it turns about its middle again
    fz = (hold ? lerp(leg.z, held.z, hold) : leg.z) + Math.sign(rolls) * sole * (1 - Math.cos(rolls)),
    footY = (hold ? lerp(leg.y, held.y, hold) : leg.y) + sole * Math.sin(Math.abs(rolls)),
    side = leg.x - px + (held?.out ? held.out * hold * outward : 0),
    // the plane's lean to the side; a leg folded high under a broad body goes round it (a foot over its own hip is reached from the outside too)
    // a foot in its stride stays under its hip, however low that is
    below = Math.max(pivot.y - footY, hold ? -Infinity : UNDER * high),
    lean = (below < -0.05 ? -Math.atan2(side, -below) : Math.atan2(side, Math.max(0.05, below))) + (habit.spread ?? 0) * folded * outward,
    fy = pivot.y - hypot(below, side) * Math.sign(below || 1); // the foot's depth below the pivot, in that plane
  let footAngle = leg.rest[3] + rolls + habit.fold4 * flicked - habit.sink * load,
    py = pivot.y;
  if (hold) footAngle = lerp(footAngle, leg.rest[3] + held.a4, hold);
  const ty = fy + foot * Math.cos(footAngle),
    tz = fz + foot * Math.sin(footAngle);
  leg.gives = 0;
  let lowerAngle = !leg.hind
    ? cannonOf(leg, py, pz, ty, tz, folded + (habit.breaks ?? BREAKS) * heel - (habit.give ?? 0) * load)
    : habit.paired
      ? pairedCannon(leg, py, pz, ty, tz, folded, heel)
      : leg.rest[2] + habit.follow * (slope(py, pz, ty, tz) - leg.line) + habit.heel3 * heel + habit.fold3 * folded;
  if (hold) lowerAngle = lerp(lowerAngle, leg.rest[2] + held.a3, hold);
  leg.gives *= 1 - hold;
  py -= leg.gives;
  const wy = ty + lower * Math.cos(lowerAngle),
    wz = tz + lower * Math.sin(lowerAngle),
    d = clamp(hypot(wy - py, wz - pz), Math.abs(upper - middle) + 1e-4, upper + middle - 1e-4),
    bend = corner(upper, d, middle),
    a1 = slope(py, pz, wy, wz) + (leg.hind ? -bend : bend), // the elbow bends back, the stifle forward
    a2 = slope(py - upper * Math.cos(a1), pz - upper * Math.sin(a1), wy, wz);
  const { now } = leg;
  if (quickest < Infinity) {
    now[0] = turned(now[0], a1, quickest);
    now[1] = turned(now[1], a2, quickest);
    now[2] = turned(now[2], lowerAngle, quickest);
    now[3] = turned(now[3], footAngle, quickest);
  } else {
    now[0] = a1;
    now[1] = a2;
    now[2] = lowerAngle;
    now[3] = footAngle;
  }
  setLeg(bones, leg, girdle, lean, loose, now[0], now[1], now[2], now[3]);
}

/** A slope on its way to another, the short way round, by `most` radians at the most. */
function turned(from, to, most) {
  const way = to - from - TAU * Math.round((to - from) / TAU);
  return Math.abs(way) > most ? from + Math.sign(way) * most : to;
}

// How far a leg's top joint comes down for its foot to bear, where the fetlock is `below` it and `along` from it: next to nothing within the leg's
// reach (`long`, squared), then as much as is missing, and past half of `most` ever less.
function givesWay(leg, below, along, long, most) {
  const drop = below - Math.sqrt(Math.max(0, long - along * along)),
    soft = SOFT * most,
    gives = drop < -6 * soft ? 0 : drop > 6 * soft ? drop : soft * Math.log1p(Math.exp(drop / soft)),
    half = most / 2;
  leg.gives = gives <= half ? gives : half + half * (1 - Math.exp(1 - gives / half));
  return leg.gives;
}

// The slope of a foreleg's cannon. Under weight the wrist is locked straight and the leg from the elbow down is one strut, so what the stride asks
// of the leg's length is given by the elbow, and by the shoulder blade over it; in the air the wrist is folded, by `bent` radians from its rest.
// The shoulder comes down for its foot to bear (`leg.gives`): the forehand hangs between the shoulder blades in a sling of muscle, so a leg at the
// ends of its way is given length by its blade sliding down the ribs before its elbow is pulled straight.
function cannonOf(leg, py, pz, ty, tz, bent) {
  const { 0: upper, 1: middle, 2: lower, 3: foot } = leg.len,
    own = leg.rest[2] - leg.rest[1] + bent,
    // squared: the longest strut the elbow can fold over its foot; one set high under the shoulder folds the wrist as far as that takes
    most = (hypot(py - ty, pz - tz) + FOLDS * upper) ** 2 - middle * middle - lower * lower,
    bend = softMost(own, Math.acos(clamp(most / (2 * middle * lower), -0.9, 1)), FOLDED),
    ry = middle + lower * Math.cos(bend), // the strut as if the forearm hung straight down
    rz = lower * Math.sin(bend),
    radius = hypot(ry, rz),
    long = upper * upper + radius * radius - 2 * upper * radius * COS_OPEN, // squared: its reach with the elbow open as far as a living one goes
    y = py - givesWay(leg, py - ty, tz - pz, long, SLING * (upper + middle + lower + foot)),
    d = Math.max(eased(hypot(y - ty, pz - tz), upper + radius, leg.habit.ease), Math.abs(upper - radius) + 1e-4),
    a1 = slope(y, pz, ty, tz) + corner(upper, d, radius),
    strut = slope(y - upper * Math.cos(a1), pz - upper * Math.sin(a1), ty, tz);
  return strut - Math.atan2(rz, ry) + bend;
}

// The slope of the cannon of a hoofed or a pawed hind leg (habit.paired): its stifle and hock are tied by tendons (the reciprocal apparatus), so they
// bend and straighten together and the cannon stays about parallel to the thigh. The thigh and cannon then turn about the hip as one pair, and the
// gaskin closes the gap from the stifle down and back to the hock: the hock never rides forward under the belly. The thigh swings no further forward
// than habit.thigh past its rest, so the stifle stays under the hip, and the hock folds the more. (ty, tz): the fetlock, which the foot's tilt put; in
// the air the cannon folds a little more under the thigh (fold3), and it opens with the heel as the foot leaves the ground (heel3), the hock
// straightening to push off.
function pairedCannon(leg, py, pz, ty, tz, folded, heel) {
  const { 0: upper, 1: middle, 2: lower } = leg.len,
    pair = leg.rest[2] - leg.rest[0] + leg.habit.fold3 * folded + leg.habit.heel3 * heel, // the cannon's angle from the thigh
    ry = upper + lower * Math.cos(pair), // the pair as one arm from the hip, as if the thigh hung straight down
    rz = lower * Math.sin(pair),
    radius = hypot(ry, rz),
    far = STRETCH * (radius + middle),
    y = py - givesWay(leg, py - ty, tz - pz, far * far, HIP * (radius + middle)), // the croup sinks over a leg stretched out behind it
    d = Math.max(eased(hypot(y - ty, pz - tz), radius + middle, leg.habit.ease), Math.abs(radius - middle) + 1e-4),
    a1 = softMost(slope(y, pz, ty, tz) - Math.atan2(rz, ry) - corner(radius, d, middle), leg.rest[0] - leg.habit.thigh, ROUND),
    sy = y - upper * Math.cos(a1), // the stifle
    sz = pz - upper * Math.sin(a1),
    reach = clamp(hypot(sy - ty, sz - tz), Math.abs(middle - lower) + 1e-4, middle + lower - 1e-4),
    a2 = slope(sy, sz, ty, tz) + corner(middle, reach, lower);
  return slope(sy - middle * Math.cos(a2), sz - middle * Math.sin(a2), ty, tz);
}

// A reach d eased as it nears the most a chain can stretch: near straight, a little more reach turns its joints a long way, and
// a leg pushing off or landing would snap; past a fraction of full extension it comes in ever slower, and never quite gets there.
function eased(d, most, ease = 0.92) {
  const over = d / most - ease;
  return over <= 0 ? d : most * (ease + (1 - ease) * (1 - Math.exp(-over / (1 - ease))));
}

// Turns a leg's bones to the slopes found for them.
function setLeg(bones, leg, girdle, lean, loose, upperAngle, middleAngle, lowerAngle, footAngle) {
  const { 0: upperRest, 1: middleRest, 2: lowerRest, 3: footRest } = leg.rest,
    upper = bones[leg.bone],
    lower = bones[leg.bone + 1],
    upperTurn = upperAngle - upperRest,
    middleTurn = middleAngle - middleRest,
    lowerTurn = lowerAngle - lowerRest,
    outward = Math.sign(leg.fx);
  // the upper bone: out of its girdle's turn, into the leaning plane (about z), then its own swing (about x)
  _back.copy(girdle).conjugate();
  _lean.set(0, 0, Math.sin(lean / 2), Math.cos(lean / 2));
  _swing.set(Math.sin(upperTurn / 2), 0, 0, Math.cos(upperTurn / 2));
  upper.quaternion.copy(_back).multiply(_lean).multiply(_swing);
  // its top joint comes down in the leg's own plane, so that the foot stays where it is; and folded far in the air, the limb's own flesh stands out from the body
  // it lies against
  _down.set(leg.gives * Math.sin(lean), -leg.gives * Math.cos(lean), 0).applyQuaternion(_back);
  const clear = leg.habit.clear ? leg.habit.clear * loose * sstep(0.55, 1.15, Math.abs(upperTurn)) : 0;
  upper.position.x = leg.px + _down.x + outward * clear;
  upper.position.y = leg.py + _down.y;
  upper.position.z += _down.z;
  // and its lower half from the upper, which it is folded against
  if (leg.habit.apart) lower.position.x = outward * leg.habit.apart * loose * sstep(0.6, 1.4, Math.abs(middleTurn - upperTurn));
  lower.rotation.x = middleTurn - upperTurn;
  bones[leg.bone + 2].rotation.x = lowerTurn - middleTurn;
  bones[leg.bone + 3].rotation.x = footAngle - footRest - lowerTurn;
}
