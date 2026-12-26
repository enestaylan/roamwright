/**
 * How a limbed beast (geometry/animals/limbed-body.js) carries itself. Its feet stay where they are set down (limbed-gait.js) and every limb is solved to its foot
 * (limb-chain.js), so the trunk is free above them: it sways and flexes with its pace, sinks to stalk, rears to strike with one hand and then the other,
 * seizes and holds, clings to a wall, goes over on its side and gets up. No Three.js: only the bones' own turns and the hips' place are written.
 * @module
 */
import { clamp, lerp, sstep, stepTowards, TAU } from '../../math/numbers/scalar.js';
import { fleshBone, limbBones, limbedJoints } from '../../geometry/animals/limbed-landmarks.js';
import { wingBones } from '../../geometry/animals/limbed-wing.js';
import { mixed } from '../../math/numbers/vectors.js';
import { STILL, about, bindLimbChain, carried, turnedAfter } from '../bodies/limb-chain.js';
import { advanceFlight, bindFlight, limbInAir, ridden, setWings } from './limbed-flight.js';
import { createLimbedGait } from './limbed-gait.js';
import { bindLegless, leglessPose } from './legless-pose.js';
import { carryHead, grazeOf, neckOf } from './limbed-neck.js';
import { blowAt } from './saurian-pose.js';

const UPRIGHT = 1.42; // radians a beast on a wall is turned up from the level, unless its manner says how far

/**
 * @typedef {object} LimbedManner How a build moves; angles in radians, lengths in hip heights.
 * @property {number} [stride] Its stride as a share of what its size and pace give (1). @property {number} [first] Its first stride out of standing, as a share of those
 *   after it (1). @property {number} [lift] How high a foot swings (0.12).
 * @property {string[]} [arms] The limbs it strikes and seizes with, by name; the right one of the first seizes.
 * @property {number} [rear] How far it rears up as it strikes (0.45). @property {number} [blow] Seconds to a blow (0.7).
 * @property {number} [sway] How far its trunk winds from side to side as it goes (0.06): a lizard's more, a bear's less.
 * @property {number} [weave] How far its neck winds of itself (0.05): a snake's 0.2.
 * @property {number} [crouch] How far it sinks when it stalks or guards (0.16). @property {number} [follow] How far it leans with a slope, 0 to 1 (0.8).
 * @property {number[]} [hold] Where the hand that has seized something holds it, [out, up, along] from the limb's root in lengths of the limb.
 * @property {number} [cling] How far it is turned up against a wall it climbs (1.42); less for one that stands half upright.
 * @property {import('./legless-pose.js').CrawlManner} [crawl] How it winds, if it has no legs.
 * @property {import('./limbed-flight.js').LimbedWingManner} [wing] How it carries its wings, if it has any.
 * @property {import('./limbed-neck.js').NeckManner} [neck] How a neck of more than two bones is held.
 * @property {{ high: number, roll: number, neck?: number, tilt?: number, drop?: number, grasp?: string }} lie On its side: its hips' height, how far it is rolled, how far its neck turns
 *   over, how far its chest lies higher than its hips, as it does where it is the broader, and how far its neck bends down from there to lay the head on
 *   the ground, in radians; and the limb whose hand (`ArmR`) still closes on what it holds, which then lies along the ground with it.
 */

/**
 * @typedef {import('./limbed-flight.js').LimbedFlight & LimbedActs} LimbedAct
 *
 * @typedef {object} LimbedActs What it does now.
 * @property {boolean} [guard] It crouches, ready. @property {boolean} [strike] @property {boolean} [reach] A hand goes out and closes.
 * @property {boolean} [carry] It holds up what it has seized. @property {boolean} [held] Something has hold of it. @property {boolean} [roar]
 * @property {boolean} [low] It lies along the ground, or slinks. @property {boolean} [maimed] Its left forelimb is held off the ground.
 * @property {boolean | number} [graze] Its mouth goes down to the ground, to crop it or to drink; 0 to 1 for a part of the way.
 * @property {boolean | number} [rest] It lies on its breast with its legs folded under it, its head up.
 * @property {boolean} [limp] It is carried, alive, by the scruff: its limbs hang.
 * @property {boolean} [dead] @property {boolean} [floored] Thrown on its side and fighting to rise.
 * @property {number} [air] 0 on the ground to 1 in the middle of a leap. @property {number} [climb] 0 on the ground to 1 against a wall before it.
 * @property {{ x: number, y?: number, z: number } | null} [watch] What it looks at, in the world;
 *   without a `y`, a point 1.2 m above the ground it stands on.
 */

// how much thicker the belly of a muscle is at its hardest
const SWELL = 0.16;
// where a dead limb's palm lies over the ground, in hip heights, and how far the limb is let out, of its length: a limp one is never quite straight
const FLAT = 0.05,
  LIMP = 0.86,
  // where the palm of a leg folded under a beast at rest lies from its root: [out, ahead] in lengths of the limb, and how its hand is turned, radians
  FOLDED = { fore: [0.03, -0.02, 1.5], hind: [0.22, 0.36, -1.25] },
  ON_BREAST = ['hips', 'spine', 'chest'],
  STRAIGHT = 0.985; // but for one the beast lies on, whose elbow has no room to bend
// turning about them nods, turns and rolls
const NOD = [1, 0, 0],
  TURN = [0, 1, 0],
  ROLL = [0, 0, 1],
  // Where a limb goes when it does not bear: [out from the body, up, ahead] of its root, in its own lengths
  // where a palm goes, in lengths of its limb from the root: never so far that the elbow is straight, which would leave the hide of its crook standing out
  AIMS = {
    raised: [0.3, 0.42, 0.52],
    driven: [-0.11, -0.39, 0.79],
    guard: [0.16, -0.42, 0.62],
    reach: [-0.05, -0.11, 0.88],
    hold: [-0.14, -0.16, 0.72],
    folded: [0.16, -0.62, 0.36],
    maimed: [0.02, -0.62, 0.3],
    limp: [0.03, -0.9, 0.12],
    leapFore: [0.04, -0.28, 0.84],
    leapHind: [0.05, -0.62, -0.62],
  },
  sum = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  // a turn part of the way from one to another
  between = (a, b, t) => {
    const way = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1,
      q = a.map((v, i) => v * (1 - t) + b[i] * t * way),
      l = Math.hypot(...q) || 1;
    return q.map(v => v / l);
  },
  turnOf = (pitch, yaw, roll) => turnedAfter(about(TURN, yaw), turnedAfter(about(NOD, pitch), about(ROLL, roll)));

/** The line through a hand's knuckles, on one side: across the way its digits go and the way out of its back. */
function knuckles({ way = [0, 0, 1], up = [0, 1, 0] } = {}, side) {
  const across = [up[1] * way[2] - up[2] * way[1], up[2] * way[0] - up[0] * way[2], up[0] * way[1] - up[1] * way[0]],
    long = Math.hypot(...across),
    mirrored = side === 'L' ? -1 : 1;
  return [across[0] / long, (mirrored * across[1]) / long, (mirrored * across[2]) / long];
}

/** The front of a head's mouth, [x, y, z] from where the skull hangs. */
function mouthOf({ long, slope = 0 }, hip) {
  const size = long * hip,
    [up, along] = [-0.1, 0.92];
  return [0, (up * Math.cos(slope) - along * Math.sin(slope)) * size, (up * Math.sin(slope) + along * Math.cos(slope)) * size];
}

/**
 * The state one beast is moved from. Bind it to its bones as they stand at rest.
 *
 * @param {{ bones: Object<string, object> }} figure Its bones by name.
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers.
 * @param {LimbedManner} manner How it moves.
 * @param {Object<string, { open: number[], closed: number[] }>} [folds] Its wings' turns, spread and shut (rendering/animals/wing-fold.js), if it has wings.
 * @returns {object} The state, which `limbedPose` moves on each frame: what it does now as shares from 0 to 1, its `gait`, and its `limbs`.
 */
function bindLimbed({ bones }, build, manner, folds = null) {
  const { hip } = build,
    joints = limbedJoints(build),
    limbs = [],
    feet = [];
  for (const limb of build.limbs)
    for (const side of limb.single ? [''] : ['L', 'R']) {
      const names = limbBones(limb, side),
        at = names.slice(0, 4).map((name, i) => {
          const [x, y, z] = limb.at[i];
          return [side === 'L' ? -x * hip : x * hip, y * hip, z * hip];
        }),
        chain = bindLimbChain(
          at,
          names.map(name => bones[name]),
        ),
        right = side === 'R',
        parent = joints[limb.on][0];
      if (!limb.hangs)
        feet.push({
          rest: at[3].map(v => v / hip),
          walk: (limb.phase ?? 0) + (right ? 0.5 : 0),
          run: (limb.run ?? limb.phase ?? 0) + (right ? (limb.lag ?? 0.12) : 0),
        });
      limbs.push({
        name: limb.name + side,
        on: limb.on,
        sign: side === 'L' ? -1 : 1,
        out: limb.single ? 0 : side === 'L' ? -1 : 1, // which way is out from the body
        chain,
        flesh: bones[fleshBone(limb, side)],
        hangs: !!limb.hangs,
        arm: (manner.arms ?? []).indexOf(limb.name),
        first: right || !!limb.single,
        foot: limb.hangs ? -1 : feet.length - 1,
        fore: limb.on !== 'hips',
        root: at[0].map((v, i) => v - parent[i]),
        long: chain.reach,
        // how far its palm can be from its root before the body has to give way: what stands on its toes has a long hand below the wrist
        far: Math.max(1.03 * chain.reach, 1.005 * Math.hypot(at[3][0] - at[0][0], at[3][1] + 0.05 * hip - at[0][1], at[3][2] - at[0][2])),
        rest: at[3].map((v, i) => (v - at[0][i]) / chain.reach),
        palm: at[3],
        across: knuckles(limb.digits, side), // what the digits close about
        grasps: manner.lie.grasp === limb.name + side,
        droop: limb.digits?.way ? Math.atan2(-limb.digits.way[1], limb.digits.way[2]) : 0, // how far down they point at rest, radians
        tip: hip * (limb.digits ? limb.digits.long + 0.6 * (limb.digits.claw ?? 0) : 0), // how far its digits reach before the palm
        offset: (limb.phase ?? 0) + (right ? 0.5 : 0),
      });
    }
  const offset = (name, from) => joints[name][0].map((v, i) => v - joints[from][0][i]);
  return {
    bones,
    build,
    manner,
    hip,
    rest: joints.hips[0],
    spineAt: offset('spine', 'hips'),
    chestAt: offset('chest', 'spine'),
    gape: build.head.gape,
    mouth: mouthOf(build.head, hip), // between its lips, metres in the frame of the head's bone
    gait: createLimbedGait(feet, { hip, stride: manner.stride, first: manner.first, lift: manner.lift }),
    limbs,
    tail: build.joints.tail1 ? ['tail1', 'tail2', 'tail3', 'tail4', 'tail5'].map(name => bones[name]) : [],
    neck: neckOf(build).map(name => bones[name]),
    path: bindLegless(bones, build), // where one without legs has been
    grazing: grazeOf(build),
    lies: hip * Math.max(0, Math.min(...build.trunk.filter(row => ON_BREAST.includes(row[7])).map(row => row[0] - row[3])) - 0.03), // how far down it is to the ground
    ...bindFlight(bones, folds, (build.wings ?? []).map(wingBones)),
    fight: 0,
    attack: 0,
    swing: 0,
    low: 0,
    down: 0,
    fell: 1,
    thrash: 0,
    held: 0,
    roar: 0,
    reach: 0,
    hold: 0,
    maimed: 0,
    limp: 0,
    graze: 0,
    rests: 0,
    air: 0,
    climb: 0,
    climbed: 0,
    lookYaw: 0,
    lookPitch: 0,
    drag: 0,
    slope: 0,
    y: null,
    stood: null, // where it was in the last frame
  };
}

/**
 * Moves one for a frame: eases it towards what it is to do, and turns its bones. The group itself is moved by the caller, and turned about y alone.
 *
 * @param {ReturnType<typeof bindLimbed>} state The beast's own state, changed in place.
 * @param {{ x: number, y?: number, z: number, yaw?: number, seed?: number }} at Where it stands in the world, in metres, and which way it faces, in
 *   radians. `seed`, 0 to 1, sets it out of step with the others.
 * @param {LimbedAct} act What it does now.
 * @param {object} frame
 * @param {number} frame.dt Seconds since the last frame.
 * @param {number} frame.t Seconds on the world's clock.
 * @param {number} [frame.scale=1] The group's scale.
 * @param {((x: number, z: number) => number) | null} [frame.ground=null] The ground's height at a place, for the feet to follow; without it they stand
 *   level with the group.
 */
function limbedPose(state, at, act, { dt, t, scale = 1, ground = null }) {
  const ease = Math.min(1, dt * 8),
    slow = Math.min(1, dt * 4),
    felled = !!(act.dead || act.floored),
    to = (name, on, by = ease) => (state[name] = lerp(state[name], on ? (on === true ? 1 : on) : 0, by)),
    yaw = at.yaw ?? 0,
    { gait, hip } = state,
    size = hip * scale,
    fresh = gait.x === null,
    before = gait.yaw;
  const from = state.stood,
    here = [at.x, at.y ?? 0, at.z],
    anew = !from || Math.hypot(...here.map((v, i) => v - from[i])) > 4 * size;
  state.stood = here;
  advanceFlight(state, act, { dt, t, seed: at.seed ?? 0.5, anew });
  gait.advance(at, dt, scale, ground);
  // in the air its feet have no place on the ground: they come down where it lands
  if (state.fly > 0.7) gait.settle();
  let turning = fresh && !(state.fly > 0.5) ? 0 : yaw - before;
  turning -= Math.round(turning / TAU) * TAU;
  state.drag = clamp((state.drag + turning) * Math.exp(-3 * dt), -0.9, 0.9);
  const rise = state.y === null ? 0 : (at.y ?? 0) - state.y;
  state.y = at.y ?? 0;
  if (state.down < 0.02) state.fell = (at.seed ?? 0) > 0.5 ? -1 : 1;
  to('fight', !felled && !!(act.strike || act.guard || act.held));
  to('attack', !felled && !!act.strike);
  to('held', !!act.held && !felled);
  to('roar', !!act.roar && !felled, slow);
  to('low', !!act.low && !felled, slow);
  to('thrash', !!act.floored);
  to('maimed', !!act.maimed && !felled, slow);
  to('limp', !!act.limp && !felled, slow);
  to('rests', !felled && act.rest, Math.min(1, dt * 1.3));
  to('graze', !felled && act.graze, Math.min(1, dt * 1.6));
  to('climb', felled ? 0 : (act.climb ?? 0), Math.min(1, dt * 5));
  to('air', felled ? 0 : (act.air ?? 0), Math.min(1, dt * 9));
  state.climbed += rise / size;
  state.reach = stepTowards(state.reach, act.reach || act.carry ? 1 : 0, dt / 0.55);
  state.hold = stepTowards(state.hold, act.carry ? 1 : 0, dt / 0.55);
  if (state.attack < 0.002) state.swing = (at.seed ?? 0) > 0.5 ? 1 : 0;
  else state.swing = (state.swing + dt / (state.manner.blow ?? 0.7)) % 2;
  state.down = clamp(state.down + (felled ? dt * 1.2 * (1 - state.fly) : -dt * 0.75), 0, 1);
  if (ground && state.fly < 0.5) {
    const reach = 0.7 * size,
      dx = Math.sin(yaw) * reach,
      dz = Math.cos(yaw) * reach;
    state.slope = lerp(
      state.slope,
      clamp(Math.atan2(ground(at.x + dx, at.z + dz) - ground(at.x - dx, at.z - dz), 2 * reach), -0.6, 0.6),
      slow,
    );
  } else state.slope = lerp(state.slope, 0, slow);
  let lookYaw = 0,
    lookPitch = 0;
  if (act.watch && !act.dead) {
    const dx = act.watch.x - at.x,
      dz = act.watch.z - at.z;
    let off = Math.atan2(dx, dz) - yaw;
    off -= Math.round(off / TAU) * TAU;
    lookYaw = Math.abs(off) < 2.4 ? clamp(off, -1.2, 1.2) : 0;
    lookPitch = clamp(
      Math.atan2((at.y ?? 0) + state.build.joints.poll[0] * size - (act.watch.y ?? (at.y ?? 0) + 1.2), Math.max(1, Math.hypot(dx, dz))),
      -0.6,
      0.7,
    );
  }
  state.lookYaw = lerp(state.lookYaw, lookYaw, slow);
  state.lookPitch = lerp(state.lookPitch, lookPitch, slow);
  if (!state.path) set(state, t, at.seed ?? 0.5);
  else {
    const ahead = from ? (at.x - from[0]) * Math.sin(yaw) + (at.z - from[2]) * Math.cos(yaw) : 0;
    leglessPose(state, at, { dt, t, scale, gone: anew ? 0 : ahead, turning, anew: anew || fresh, ground });
  }
}

function set(state, t, seed) {
  const { bones, manner, gait, hip } = state,
    { lie } = manner,
    down = state.down < 1 ? state.down * state.down * (2.2 - 1.2 * state.down) : 1,
    up = 1 - down,
    { climb, air, fly } = state,
    { gallop } = gait,
    walk = gait.walk * up * (1 - climb) * (1 - fly),
    phase = gait.phase * TAU,
    bound = gallop * walk,
    step = Math.sin(phase) * walk * (1 - 0.7 * gallop),
    fight = state.fight * up,
    calm = (1 - fight) * up * (1 - state.roar) * (1 - 0.7 * walk),
    kick = state.thrash * down,
    // a small beast breathes faster than a great one, and either more when it fights
    quick = hip ** -0.25,
    breath = Math.sin(t * quick * lerp(1.5, 3.4, Math.max(fight, bound, state.thrash)) + seed * 8) * (up + state.thrash * down),
    left = blowAt(state.swing) * state.attack * up,
    right = blowAt(state.swing - 1) * state.attack * up,
    cut = Math.max(0, -left, -right),
    held = state.held * up,
    totter = Math.sin(t * 5.1 + seed * 5) * held,
    grab = sstep(0, 1, state.reach) * up,
    hold = sstep(0, 1, state.hold) * up,
    rear = (manner.rear ?? 0.45) * clamp(state.attack * up + 0.55 * state.roar * up + 0.5 * held + 0.35 * hold, 0, 1),
    crouch = (manner.crouch ?? 0.16) * clamp(fight * (1 - 0.8 * state.attack) + 1.5 * state.low * up, 0, 1.7),
    sway = manner.sway ?? 0.06,
    flex = Math.sin(phase + 0.6) * bound,
    lean = -(manner.follow ?? 0.8) * state.slope * up * (1 - climb),
    // against a wall the whole beast is turned up about its hips
    cling = (manner.cling ?? UPRIGHT) * climb,
    pitch = lean - cling - rear + 0.07 * crouch + 0.09 * flex - 0.5 * air * (0.5 - air) + 0.02 * breath * fight + fly * state.pitch,
    roll =
      state.fell * lie.roll * down +
      0.04 * step -
      0.16 * clamp(gait.turn, -1.6, 1.6) * bound +
      0.06 * kick * Math.sin(t * 6) +
      fly * state.bank,
    place = [
      state.rest[0],
      lerp(
        state.rest[1] -
          hip *
            (crouch +
              0.035 * walk * (0.5 - 0.5 * Math.cos(2 * phase)) +
              0.02 * walk -
              0.004 * breath -
              0.05 * bound * Math.sin(phase * 1 - 0.7) +
              0.1 * rear),
        hip * lie.high,
        down,
      ) -
        state.lies * state.rests * up +
        hip * ridden(state),
      state.rest[2] - hip * 0.16 * rear,
    ],
    qHips = turnedAfter(
      about(TURN, 0.05 * totter - 0.5 * sway * step),
      turnedAfter(about(NOD, -(lie.tilt ?? 0) * down), turnedAfter(about(ROLL, roll), about(NOD, pitch))),
    ),
    qSpine = turnOf(
      0.2 * state.limp * up + 0.16 * flex + 0.014 * breath - 0.25 * rear + 0.1 * crouch + 0.06 * kick * Math.sin(t * 5),
      1.1 * sway * step + 0.1 * (left - right) + 0.1 * totter + 0.18 * clamp(gait.turn, -1.2, 1.2) * walk,
      0.05 * totter,
    ),
    qChest = turnOf(
      0.1 * flex + 0.012 * breath - 0.12 * rear + 0.3 * grab * (1 - hold) * 0.4,
      -1.2 * sway * step + 0.2 * (left - right) + 0.12 * clamp(gait.turn, -1.2, 1.2) * walk + 0.14 * grab * (1 - hold),
      -0.04 * totter + 0.12 * (left - right) * 0.5,
    ),
    write = (bone, q) => bone.quaternion.set(...q);
  const frames = {};
  const lay = () => {
    frames.hips = { at: place, q: qHips };
    const q1 = turnedAfter(qHips, qSpine),
      spineAt = sum(place, carried(qHips, state.spineAt)),
      q2 = turnedAfter(q1, qChest);
    frames.spine = { at: spineAt, q: q1 };
    frames.chest = { at: sum(spineAt, carried(q1, state.chestAt)), q: q2 };
  };
  lay();
  const now = { t, seed, up, down, walk, phase, bound, breath, left, right, held, grab, hold, kick, climb, air, fly, fight, crouch, state },
    wanted = state.limbs.map(limb => limbTarget(limb, frames, now));
  // the hips give way as far as a foot that is down would else be lifted
  let sink = 0;
  for (const [i, limb] of state.limbs.entries()) {
    const { palm, weight } = wanted[i];
    if (weight > 0.5 || limb.foot < 0 || gait.feet[limb.foot].swing >= 0) continue;
    const { at, q } = frames[limb.on],
      root = sum(at, carried(q, limb.root)),
      over = Math.hypot(palm[0] - root[0], palm[1] + 0.05 * hip - root[1], palm[2] - root[2]) - limb.far;
    sink = Math.max(sink, over);
  }
  if (sink > 0 && climb < 0.1) {
    place[1] -= Math.min(sink * 1.25, 0.3 * hip) * up;
    lay();
  }
  bones.hips.position.set(...place);
  write(bones.hips, qHips);
  write(bones.spine, qSpine);
  write(bones.chest, qChest);
  const swell = 1 + 0.02 * breath;
  bones.ribs.scale.set(swell, 1 + 0.012 * breath, 1);
  for (const [i, limb] of state.limbs.entries()) {
    const { at, q } = frames[limb.on],
      { palm, hand, digits } = wanted[i];
    const shut = limb.chain.solve(sum(at, carried(q, limb.root)), q, palm, hand, digits),
      // a muscle stands out as it draws a limb in, flattens as the limb is stretched, and is hard under the beast's weight
      borne = limb.foot >= 0 && gait.feet[limb.foot].swing < 0 ? 0.25 * walk + 0.3 * fight : 0;
    limb.flesh.scale.setScalar(1 + SWELL * clamp(2.2 * shut + borne, -0.6, 1) * up);
  }
  setWings(state, now);
  carryHead(state, now, { pitch, rear, flex, lean, cling, step, cut, calm, totter });
}

/** Where a limb's palm goes in this frame, how its hand and its digits are turned, and how far it is off the ground (`weight`). */
function limbTarget(limb, frames, now) {
  const { t, seed, up, down, walk, phase, bound, breath, held, grab, hold, kick, climb, air, fight, state } = now,
    { hip, gait } = state,
    { at, q: body } = frames[limb.on],
    root = sum(at, carried(body, limb.root)),
    arm = limb.arm >= 0,
    // the arms strike one after the other, a second pair half a blow behind the first
    blow = arm ? (limb.first ? now.right : now.left) * (limb.arm ? 0.85 : 1) : 0,
    seizes = limb.arm === 0 && limb.first,
    claw = arm ? held * (0.5 + 0.5 * Math.sin(t * 6.1 + limb.sign * 1.8 + limb.arm)) : 0,
    maimed = limb.arm === 0 && limb.sign < 0 ? state.maimed * up : 0;
  let aim = limb.rest,
    weight = limb.hangs ? 1 : 0,
    pitch = 0,
    curl = limb.hangs ? 0.18 + 0.04 * breath : 0;
  const go = (to, share, tilt = 0, close = 0) => {
    if (share <= 0) return;
    aim = mixed(aim, [to[0] * limb.out, to[1], to[2]], share);
    weight = Math.max(weight, Math.min(1, share * 1.6));
    pitch = lerp(pitch, tilt, share);
    curl = lerp(curl, close, share);
  };
  if (limb.hangs) {
    const swing = Math.sin(phase + (limb.sign > 0 ? 0 : Math.PI)) * walk * (1 + 0.5 * bound);
    aim = [
      aim[0] + 0.02 * limb.sign * breath,
      aim[1] + 0.05 * Math.abs(swing),
      aim[2] + 0.26 * swing + 0.015 * Math.sin(t * 0.9 + seed * 6),
    ];
    if (arm) go(AIMS.guard, fight * 0.8, -0.35, 0.35);
  }
  go(AIMS.maimed, maimed, 0.5, 0.5);
  if (arm) {
    go(AIMS.raised, Math.max(0, blow), -0.7, -0.25);
    go(AIMS.driven, Math.max(0, -blow), 0.55, 0.4);
    go(AIMS.raised, 0.8 * claw, -0.2, 0.7 * claw);
    if (seizes) {
      const shut = sstep(0.72, 1, state.reach);
      go(AIMS.reach, grab * (1 - hold), -0.1, lerp(-0.35, 0.95, shut));
      go(state.manner.hold ?? AIMS.hold, hold, -0.35, 0.95);
    }
  }
  go(limb.fore ? AIMS.leapFore : AIMS.leapHind, air, limb.fore ? -0.25 : 0.9, limb.fore ? -0.2 : 0.3);
  limbInAir(state, limb.fore, go, Math.sin(t * 1.3 + limb.offset * 7 + limb.sign));
  go([AIMS.limp[0], AIMS.limp[1] - 0.04 * limb.offset, AIMS.limp[2] * Math.sin(t * 2.1 + limb.offset * 9)], state.limp * up, 0.75, 0.4);
  if (down > 0) {
    const beat = 0.2 * kick * Math.sin(t * 7.3 + limb.sign * 1.6 + limb.offset * TAU);
    // the limb it lies on is drawn in under it, the upper one falls across
    const under = limb.sign === -state.fell;
    go(
      [under ? -0.45 : 0.04, under ? -0.45 : AIMS.folded[1], (limb.fore ? 1 : -0.35) * AIMS.folded[2] + beat],
      sstep(0.05, 0.7, down),
      limb.fore ? 0.6 : 0.4,
      0.45,
    );
  }
  let free = sum(
    root,
    carried(
      body,
      aim.map(v => v * limb.long),
    ),
  );
  let palm = free,
    hand = turnedAfter(body, about(NOD, pitch)),
    digits = about(limb.across, curl);
  if (down > 0) {
    free[1] = Math.max(free[1], 0.05 * hip + 0.35 * limb.tip * down);
    // no strength is left to hold it up: it lies on the ground on the belly's side, the hand flat
    const lies = sstep(0.4, 1, down) * (1 - state.thrash);
    if (lies > 0) {
      const flat = FLAT * hip,
        [x, , z] = carried(body, [0, -1, 0]),
        level = Math.hypot(x, z) || 1,
        under = limb.sign === -state.fell,
        far = Math.sqrt(Math.max(((under ? STRAIGHT : LIMP) * limb.long) ** 2 - (root[1] - flat) ** 2, (0.4 * limb.long) ** 2)),
        slant = (limb.fore ? 0.45 : -0.3) + (under ? 0.3 : -0.1), // the under one lies ahead of the upper, not beneath it
        way = Math.atan2(x / level, z / level + slant);
      palm = mixed(free, [root[0] + Math.sin(way) * far, flat, root[2] + Math.cos(way) * far], lies);
      hand = between(
        hand,
        turnedAfter(about(TURN, way * 0.8), limb.grasps ? about(ROLL, limb.out * limb.droop) : about(NOD, -limb.droop)),
        lies,
      );
      digits = about(limb.across, lerp(curl, limb.grasps ? 0.6 : 0.12, lies));
    }
  }
  const folds = sstep(0, 0.8, state.rests) * up;
  if (folds > 0 && !limb.hangs) {
    // the forelegs bent at the wrist and drawn back under the breast, the hind ones along the belly with the hock on the ground
    const [across, ahead, turn] = limb.fore ? FOLDED.fore : FOLDED.hind,
      level = [limb.out * across * limb.long, 0, ahead * limb.long],
      to = sum(root, level);
    to[1] = lerp(palm[1], 1.5 * FLAT * hip, folds);
    palm = mixed(palm, to, folds);
    hand = between(hand, turnedAfter(body, about(NOD, turn)), folds);
    digits = about(limb.across, 0.3 * folds);
    free = palm;
    weight = Math.max(weight, folds);
  }
  if (limb.foot >= 0 && weight < 1) {
    const foot = gait.feet[limb.foot],
      planted = foot.at.map(v => v * hip),
      swing = foot.swing >= 0 ? Math.sin(Math.PI * foot.swing) : 0,
      behind = clamp((foot.rest[2] - foot.at[2]) * 0.75, -0.18, 0.75),
      rock = behind * walk + 0.75 * swing * (limb.fore ? 1.1 : 0.8),
      tilt = clamp(-state.slope, -0.5, 0.5) * up;
    // the digits hang as the foot is lifted, and clear the ground
    planted[1] += Math.max(0, Math.sin(0.75 * swing)) * limb.tip * 0.9;
    let set = planted,
      turn = about(NOD, rock + tilt),
      toes = about(NOD, foot.swing >= 0 ? 0.35 * swing : -rock);
    if (climb > 0.001) {
      // hand over hand up what is before it
      const cycle = state.climbed * 0.9 + limb.offset,
        c = cycle - Math.floor(cycle),
        off = c < 0.7 ? 0.35 - c : lerp(-0.35, 0.35, sstep(0.7, 1, c)),
        lifted = c < 0.7 ? 0 : 0.09 * Math.sin((Math.PI * (c - 0.7)) / 0.3),
        wall = limb.palm.map((v, i) => v - state.rest[i]);
      wall[1] += lifted * hip;
      wall[2] += 0.55 * off * hip;
      const wallTurn = about(NOD, -UPRIGHT);
      set = mixed(set, sum(state.rest, carried(wallTurn, wall)), climb);
      turn = between(turn, wallTurn, climb);
      toes = between(toes, STILL, climb);
    }
    palm = mixed(set, free, weight);
    hand = between(turn, hand, weight);
    digits = between(toes, digits, weight);
  }
  return { palm, hand, digits, weight };
}

export { bindLimbed, limbedPose };
