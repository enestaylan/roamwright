/**
 * The habits of the hands of people who stand about (crowd-idle.js) for one body: they are set down as an arm's angles, which bring the hands before or
 * behind a slim one. Where a body or what it wears stands out farther, the hands are moved clear of it here, once, when the look is made: the wrist
 * is put off its surface and the arm bent anew to reach it, its elbow kept to the side it was on.
 *
 * ```js
 * const padded = { position: [-0.3, 0.8, 0, 0.3, 0.8, 0], aJoints: [0, 0, 0, 0] }; // a body's points and bones
 * const [left, right] = armsOut(padded, 0.2); // how far out each arm hangs
 * ```
 *
 * @level part
 * @need hands of a stout or heavily dressed person that do not go through the clothes
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { numbersOf } from '../../geometry/meshes/dropped-arrays.js';
import { solveTwoBone } from '../../math/people/two-bone.js';
import { CROWD_CHEST } from '../../geometry/people/crowd-weld.js';
import { minus, cross, dot, moved, unit, joinedTurns } from '../../math/numbers/vectors.js';
import {
  BELT,
  CHEST,
  FOREARM,
  FORE_L,
  FORE_R,
  LEG_L,
  LEG_R,
  PELVIS,
  ROOT,
  SHIN_L,
  SHIN_R,
  SHOULDERS,
  UPPER_ARM,
} from '../../geometry/bodies/figure-bones.js';
import { handSizeOf } from '../../geometry/people/figure-limbs.js';
import { HABITS } from '../people/crowd-idle.js';
import { outerHand, wayOnto } from '../people/hands-meet.js';

const CELL = 0.03, // metres between two places the surface is known at
  FINE = 0.02, // and at most between two points of a triangle that are asked for it
  LOW = 0.72, // the heights and the half breadth it is known over
  HIGH = 1.36,
  HALF = 0.33,
  ACROSS = Math.round((2 * HALF) / CELL),
  UP = Math.round((HIGH - LOW) / CELL),
  HAND = [0, 0.06, 0.12, 0.17], // metres down a hand from the wrist where it is asked whether it is clear
  EDGES = [-0.035, 0, 0.035], // and across it, from its middle to either edge
  SLIM = 0.157, // half the breadth of the shoulders the rows were set down on
  PALM = 0.024, // how far a hand's middle stays off what is worn,
  THICK = 0.034, // and a forearm's at the least
  BESIDE = { low: 0.62, high: 0.9, half: 0.12, room: 0.035, down: 0.68, furthest: 0.34 }, // where a hanging hand is, and its room
  FURTHEST = 0.24, // metres a hand is moved at most
  LONGEST = UPPER_ARM + FOREARM - 0.004, // how far an arm reaches
  ALONG = [0.35, 0.55, 0.75, 0.9], // where a forearm is asked whether it is clear, from the elbow on
  FLANK = 0.8, // how much of a forearm's thickness has to be clear beside a body
  TURNS = 8, // how often two hands that meet are laid on one another anew at the most,
  SETTLED = 0.001, // and by how little one goes, metres, that has settled
  SOFT = 0, // how far it may lie in what is worn
  SWUNG = { by: 0.12, most: 0.75, costs: 0.03 }, // how an elbow is swung out for it, radians, and how many metres off a radian of that is worth,
  PUSHED = { by: 0.01, most: 0.18 }, // and the hand held farther off, metres
  WAYS = waysOut(),
  TRUNK = new Set([ROOT, LEG_L, SHIN_L, LEG_R, SHIN_R, CROWD_CHEST, BELT, PELVIS, CHEST]), // the bones that carry the trunk and the legs, a crowd's and a figure's,
  FOREARMS = new Set([FORE_L, FORE_R]); // and those of the forearms

// The ways an arm is moved out, [elbow, hand]: the smallest first, so that it lies on the body and does not stand off it.
function waysOut() {
  const ways = [];
  for (let push = 0; push <= PUSHED.most + 1e-9; push += PUSHED.by)
    for (let swing = 0; swing <= SWUNG.most; swing += SWUNG.by) ways.push([swing, push]);
  return ways.sort((a, b) => a[0] * SWUNG.costs + a[1] - b[0] * SWUNG.costs - b[1]);
}

/**
 * A crowd's body as `standsOut` takes it.
 * @param {{ position: ArrayLike<number>, aJoints: ArrayLike<number>, index: ArrayLike<number> }} figure Its arrays (geometry/people/crowd-weld.js, `crowdArrays`), which are kept mirrored:
 *   its rig is posed the other way about.
 * @returns {object}
 */
export const crowdBody = ({ position, aJoints, index }) => ({ position, joints: aJoints, each: 2, mirrored: true, index });

/**
 * A figure's body as `standsOut` takes it.
 * @param {{ index: ?object, attributes: object }} geometry Its geometry, in triangles and skinned to figure-bones.js's bones.
 * @returns {object}
 */
export const figureBody = ({ index, attributes: { position, skinIndex } }) => ({
  position: numbersOf(position),
  joints: numbersOf(skinIndex),
  each: 4,
  index: index ? numbersOf(index) : undefined,
});

// How thick a forearm in its sleeve is where it is asked whether it is clear: from its bone to the farthest of its skin or cloth there.
function forearmsOf({ position, joints, each }) {
  const sum = [0, 0],
    points = [];
  for (let i = 0; i < position.length / 3; i++) {
    if (!FOREARMS.has(joints[i * each])) continue;
    const share = (SHOULDERS - UPPER_ARM - position[i * 3 + 1]) / FOREARM;
    if (share < 0 || share > 1) continue;
    points.push([Math.abs(position[i * 3]), position[i * 3 + 2], share]);
    sum[0] += Math.abs(position[i * 3]);
    sum[1] += position[i * 3 + 2];
  }
  const [x, z] = sum.map(v => v / points.length);
  return ALONG.map(at =>
    points.reduce((most, [px, pz, share]) => (Math.abs(share - at) < 0.12 ? Math.max(most, Math.hypot(px - x, pz - z)) : most), THICK),
  );
}

/**
 * How far a body stands out before and behind, as it is dressed: all that {@link habitsClear} asks of it, in a few hundred numbers instead of its
 * tens of thousands. It takes tens of milliseconds: a worker that makes a body takes its measure too.
 *
 * @param {{ position: ArrayLike<number>, joints: ArrayLike<number>, each: number, mirrored?: boolean, index?: ArrayLike<number> }} figure Its points, the
 *   bones they follow, how many of those each point has (the first two are asked), whether it is kept mirrored, and the corners of its triangles, if points are shared.
 * @returns {{ front: Float32Array, back: Float32Array, forearms: number[] }} For each place, across and then up, the farthest point before and
 *   behind; and how thick its forearms are, from the elbow on.
 */
export function standsOut(figure) {
  const { position, joints, each, mirrored, index } = figure,
    way = mirrored ? -1 : 1,
    front = new Float32Array(ACROSS * UP).fill(-Infinity),
    back = new Float32Array(ACROSS * UP).fill(Infinity),
    // (the breast's points by the armpit follow the arm first and the ribs with it)
    ofTrunk = i => TRUNK.has(joints[i * each]) || TRUNK.has(joints[i * each + 1]),
    corners = (index ?? position).length / (index ? 1 : 3);
  for (let k = 0; k < corners; k += 3) {
    const [a, b, c] = index ? [index[k], index[k + 1], index[k + 2]] : [k, k + 1, k + 2];
    if (!ofTrunk(a) || !ofTrunk(b) || !ofTrunk(c)) continue;
    const at = (p, q, axis) => position[a * 3 + axis] * (1 - p - q) + position[b * 3 + axis] * p + position[c * 3 + axis] * q,
      wide = Math.max(...[0, 1].flatMap(axis => [Math.abs(at(1, 0, axis) - at(0, 0, axis)), Math.abs(at(0, 1, axis) - at(0, 0, axis))])),
      steps = Math.max(1, Math.ceil(wide / FINE));
    for (let p = 0; p <= steps; p++)
      for (let q = 0; q <= steps - p; q++) {
        const u = Math.floor((HALF + way * at(p / steps, q / steps, 0)) / CELL),
          v = Math.floor((at(p / steps, q / steps, 1) - LOW) / CELL);
        if (u < 0 || v < 0 || u >= ACROSS || v >= UP) continue;
        const z = at(p / steps, q / steps, 2);
        front[v * ACROSS + u] = Math.max(front[v * ACROSS + u], z);
        back[v * ACROSS + u] = Math.min(back[v * ACROSS + u], z);
      }
  }
  return { front, back, forearms: forearmsOf(figure) };
}

/**
 * A crowd's look with the measure of its body ({@link standsOut}) beside it, and how it holds its hands by habit, for whoever makes looks on a worker:
 * worked out on the page, hands that lie on one another take several milliseconds of the frame in which somebody first folds them.
 * @param {{ far: object, figures?: object[] }} look As `buildCrowdLook` (geometry/people/crowd-look.js) gives it; one that has no figures is left as it is.
 * @param {object} [asked] The look it was made after; without it the habits are left to the page.
 * @returns {{ far: object, figures: object[], stands: ReturnType<typeof standsOut>, habits?: (number[] | null)[][] }}
 */
export function measuredLook(look, asked) {
  if (!look.figures) return look;
  const stands = standsOut(crowdBody(look.figures[0]));
  return { ...look, stands, ...(asked && { habits: [...habitsClear(HABITS, stands, look.far.sx, handSizeOf(asked))] }) };
}

/**
 * How far out from the shoulder either arm hangs for its hand to come down beside what is worn at the hip: a bag.
 *
 * @param {object} figure A crowd body's arrays (`crowdArrays`): `position`, `aJoints`.
 * @param {number} breadth Half the breadth of the shoulders, metres.
 * @returns {number[]} Radians, for the arm at -x and the one at +x.
 */
export function armsOut({ position, aJoints }, breadth) {
  const wide = [0, 0];
  for (let i = 0; i < position.length / 3; i++) {
    const [x, y, z] = [-position[i * 3], position[i * 3 + 1], position[i * 3 + 2]]; // (mirrored, as above)
    if (!TRUNK.has(aJoints[i * 2]) || y < BESIDE.low || y > BESIDE.high || Math.abs(z) > BESIDE.half) continue;
    const side = x < 0 ? 0 : 1;
    wide[side] = Math.max(wide[side], Math.abs(x));
  }
  return wide.map(most => Math.asin(clamp((most + BESIDE.room - breadth) / BESIDE.down, 0, BESIDE.furthest)));
}

// How far a point must go to be clear of the body: before it, or behind.
function missing({ front, back }, [x, y, z], behind, thick = THICK) {
  const across = Math.floor((x + HALF) / CELL),
    up = Math.floor((y - LOW) / CELL);
  if (across < 0 || up < 0 || across >= ACROSS || up >= UP) return 0;
  const k = up * ACROSS + across;
  if (front[k] < back[k]) return 0; // nothing there
  return Math.max(0, behind ? z - (back[k] - thick) : front[k] + thick - z);
}

// How far a forearm must go to be clear of the body, from its elbow to its wrist: its middle before it or behind, and its flank beside it.
const forearmMissing = (body, elbow, way, behind) =>
  ALONG.reduce((most, share, k) => {
    const thick = body.forearms[k],
      at = moved(elbow, way, share),
      inward = at[0] - Math.sign(at[0]) * Math.min(thick * FLANK, Math.abs(at[0]));
    return Math.max(most, missing(body, at, behind, thick), missing(body, [inward, at[1], at[2]], behind, 0));
  }, 0);

// The columns of a turn by x, then y, then z, as a bone's angles are read: into `out`, x's column first.
function turn(x, y, z) {
  const [cx, sx, cy, sy, cz, sz] = [Math.cos(x), Math.sin(x), Math.cos(y), Math.sin(y), Math.cos(z), Math.sin(z)];
  return [
    [cy * cz, cx * sz + sx * sy * cz, sx * sz - cx * sy * cz],
    [-cy * sz, cx * cz - sx * sy * sz, sx * cz + cx * sy * sz],
    [sy, -sx * cy, cx * cy],
  ];
}
// An arm bent to reach `goal`, its elbow out along `pole` (of unit length, across the way there): the upper arm's basis, how far the elbow is
// folded, and where the elbow is.
function reachTo(shoulder, goal, pole) {
  const way = goal.map((v, k) => v - shoulder[k]),
    far = Math.min(Math.hypot(...way), LONGEST),
    ahead = unit(way),
    // in the plane of the arm: the reach straight down in it, the elbow to the one side
    [swing, folded] = solveTwoBone([0, 0], UPPER_ARM, FOREARM, 0, -far, 0.1, LONGEST),
    down = unit(ahead.map((v, k) => v * Math.cos(swing) + pole[k] * Math.sin(-swing))),
    y = down.map(v => -v),
    // the forearm folds toward the arm's own z
    z = unit(ahead.map((v, k) => v - down[k] * dot(ahead, down)));
  return { upper: [cross(y, z), y, z], folded, elbow: moved(shoulder, down, UPPER_ARM) };
}

// Of the ways an arm can reach `goal`, its elbow swung out from where it was and the hand held farther off by little and little, the first
// whose forearm is clear of the body; or else the one that is least in it.
function clearReach({ shoulder, goal, pole, side, behind }, body) {
  let best = null;
  for (const [swing, push] of WAYS) {
    const to = [goal[0], goal[1], goal[2] + (behind ? -push : push)],
      ahead = unit(to.map((v, k) => v - shoulder[k])),
      square = unit(pole.map((v, k) => v - ahead[k] * dot(pole, ahead))),
      across = cross(ahead, square),
      // the way round that brings the elbow up and out from the side
      round = Math.sign(across[0] * side + across[1]) || 1,
      reach = reachTo(
        shoulder,
        to,
        square.map((v, k) => v * Math.cos(swing) + across[k] * Math.sin(swing) * round),
      ),
      way = to.map((v, k) => v - reach.elbow[k]),
      within = forearmMissing(body, reach.elbow, way, behind);
    if (!best || within < best.within - 1e-3) best = { ...reach, within };
    if (within <= SOFT) return best;
  }
  return best;
}

const AGAINST = 0.35; // radians a hand is turned on its forearm at most
// The angles of forearm and wrist, about the arm, across it and about the hand, that hold a hand as `hand` is, on a forearm not yet turned.
function handHeld(lower, hand, twist) {
  const at = (row, column) => dot(lower[row], hand[column]),
    bent = Math.acos(clamp(at(1, 1), -1, 1));
  if (Math.sin(bent) < 0.05) return [0, twist, Math.atan2(-at(2, 0), at(0, 0)) - twist];
  // of the two ways to the same hand, the one whose forearm is turned less
  const [wrist, turned, laid] = [bent, -bent]
    .map(wrist => {
      const sign = Math.sign(wrist);
      return [wrist, Math.atan2(at(0, 1) * sign, at(2, 1) * sign), Math.atan2(at(1, 0) * sign, -at(1, 2) * sign)];
    })
    .sort((a, b) => Math.abs(a[1] - twist) - Math.abs(b[1] - twist))[0];
  // A hand turns with its forearm: turned against it, the skin between them is wrung. What is over goes to the forearm, and the wrist bends the less.
  const over = laid - clamp(laid, -AGAINST, AGAINST);
  return [wrist * Math.cos(over), turned + over, laid - over];
}

// Three angles, about x, then y, then z, as near as may be to the angles `like`: an arm eased from the one to the other goes the short way there.
// (Any turn has two such threes, half a turn apart in all of them.)
function asLike([x, y, z], like) {
  const [one, other] = [
    [x, y, z],
    [x + Math.PI, Math.PI - y, z + Math.PI],
  ].map(way => way.map((angle, k) => angle - 2 * Math.PI * Math.round((angle - like[k]) / (2 * Math.PI))));
  const off = way => way.reduce((sum, angle, k) => sum + Math.abs(angle - like[k]), 0);
  return off(other) < off(one) ? other : one;
}

// To which side of the way from the shoulder to the wrist the elbow is, of unit length.
function elbowOut(shoulder, elbow, wrist) {
  const ahead = unit(wrist.map((v, k) => v - shoulder[k])),
    upper = elbow.map((v, k) => v - shoulder[k]);
  return unit(upper.map((v, k) => v - ahead[k] * dot(upper, ahead)));
}

// Where an arm in a habit holds its hand, `side` -1 the left: the shoulder, the elbow, to which side that is, the wrist, and the columns of the hand's turn.
function armIn([armX, armY, armZ, bend, wristX, twist = 0, palm = 0], side, breadth, large) {
  const shoulder = [side * breadth, SHOULDERS, 0],
    upper = turn(armX, side * armY, side * armZ),
    elbow = moved(shoulder, upper[1], -UPPER_ARM),
    lower = joinedTurns(upper, turn(bend, side * twist, 0)),
    wrist = moved(elbow, lower[1], -FOREARM);
  return {
    side,
    shoulder,
    elbow,
    out: elbowOut(shoulder, elbow, wrist),
    wrist,
    hand: joinedTurns(lower, turn(wristX, side * palm, 0)),
    behind: wrist[2] < 0,
    large,
  };
}

// The row of an arm that was in a habit and now holds its hand, as it was held, at `goal`, the forearm clear of the body.
function rowAt(goal, habit, { side, shoulder, out, hand, behind }, body) {
  const [armX, armY, armZ, , , twist = 0] = habit,
    reach = clearReach({ shoulder, goal, pole: out, side, behind }, body),
    [x, y, z] = reach.upper,
    [held, turned, laid] = handHeld(joinedTurns(reach.upper, turn(-reach.folded, 0, 0)), hand, side * twist);
  return [
    ...asLike([Math.atan2(-z[1], z[2]), side * Math.asin(clamp(z[0], -1, 1)), side * Math.atan2(-y[0], x[0])], [armX, armY, armZ]),
    -reach.folded,
    held,
    side * turned,
    side * laid,
  ];
}

/**
 * One arm's habit moved clear of a body: the hand, held as it was, and the forearm behind it, whose elbow goes out as far as that takes.
 *
 * @param {number[]} habit Its row (crowd-idle.js, HABITS).
 * @param {number} side -1 for the arm at -x, 1 for the one at +x.
 * @param {{ front: Float32Array, back: Float32Array, large: number }} body `standsOut`'s, and how large the hands are.
 * @param {number} breadth Half the breadth of the shoulders, metres.
 * @returns {number[]} The row, or the same one where the hand is clear already.
 */
function habitClear(habit, side, body, breadth) {
  const { large } = body,
    arm = armIn(habit, side, breadth, large),
    { elbow, wrist, hand, behind } = arm,
    // (hands that meet before or behind a slim body meet there on a broad one too; folded ones, past the middle, come half as far: arms are no longer)
    broader = breadth - SLIM,
    inward = -side * broader * (wrist[0] * side < broader ? 0.5 : 1),
    off = Math.min(
      FURTHEST,
      Math.max(
        ...HAND.flatMap(far =>
          EDGES.map(aside =>
            missing(
              body,
              moved(moved([wrist[0] + inward, wrist[1], wrist[2]], hand[1], -far * large), hand[0], aside * large),
              behind,
              PALM,
            ),
          ),
        ),
      ),
    );
  if (off <= 0 && Math.abs(inward) < 0.01 && forearmMissing(body, elbow, minus(wrist, elbow), behind) <= SOFT) return habit;
  return rowAt([wrist[0] + inward, wrist[1], wrist[2] + (behind ? -off : off)], habit, arm, body);
}

// Both arms of a habit whose hands lie on one another, or each on the other arm: the outer hand laid there, then the inner one, and so on in turn
// until they have settled, since the body may keep either off, and an arm bent anew turns its hand a little.
function laidTogether(rows, body, breadth) {
  if (!rows[0] || !rows[1]) return rows;
  const laid = [...rows],
    arms = rows.map((row, i) => armIn(row, i ? 1 : -1, breadth, body.large)),
    { behind } = arms[0],
    forearm = body.forearms.map((thick, k) => [ALONG[k], thick]);
  const outer = outerHand(arms, behind),
    // lays one arm's hand on the other arm, and again as its wrist turns with it, until it lies there
    lay = (which, along) => {
      for (let turn = 0; turn < TURNS; turn++) {
        const arm = arms[which],
          by = wayOnto(arm, arms[1 - which], forearm, behind, along);
        if (!by || Math.hypot(...by) < SETTLED) return;
        const goal = arm.wrist.map((v, k) => v + by[k]);
        laid[which] = rowAt(goal, laid[which], arm, body);
        // (its elbow stays to the side it was on at first: that of an arm all but straight has none to speak of, and would wander round it)
        arms[which] = { ...armIn(laid[which], arm.side, breadth, body.large), out: arm.out };
      }
    };
  lay(outer);
  // folded arms lie each on the other, the lower one against the body all along; hands behind a back lie on the one against it
  if (!behind) for (const which of [1 - outer, outer]) lay(which, which !== outer);
  return laid;
}

/**
 * All habits moved clear of a body, each worked out when it is first asked for: a list that is copied is worked out whole.
 *
 * @param {(number[] | null)[][]} habits For each, the row of either arm, or null for one that hangs.
 * @param {object} figure The body's points and bones, as `standsOut` takes them, or what `standsOut` gives of them: those of a body are held
 *   until the first of its habits is asked for.
 * @param {number} breadth Half the breadth of its shoulders, metres.
 * @param {number} [large] How much larger than a man's of common build its hands are (geometry/people/figure-limbs.js, handSizeOf).
 * @returns {(number[] | null)[][]}
 */
export function habitsClear(habits, figure, breadth, large = 1) {
  let body = null;
  const measured = figure.front ? figure : null;
  if (measured) figure = null;
  function clear(arms) {
    if (!body) {
      body = { ...(measured ?? standsOut(figure)), large };
      figure = null;
    }
    return laidTogether(
      arms.map((habit, i) => habit && habitClear(habit, i ? 1 : -1, body, breadth)),
      body,
      breadth,
    );
  }
  // each when it is first asked for: all of them together hold a frame for some sixty milliseconds, and nobody who stands and talks has more than two or three
  const rows = new Array(habits.length);
  habits.forEach((arms, n) => {
    const put = value => Object.defineProperty(rows, n, { value, enumerable: true, writable: true, configurable: true });
    Object.defineProperty(rows, n, { get: () => (put(clear(arms)), rows[n]), set: put, enumerable: true, configurable: true });
  });
  return rows;
}
