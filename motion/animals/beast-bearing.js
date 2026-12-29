/**
 * The bearing of a cat, a bear, a rat, an ape or a boar: what its body does on top of its gait (motion/animals/quadruped.js moves the legs), as animal-canine-bearing.js is a dog's. A cat
 * carries its head level and still, crouches low to stalk, sits upright on its haunches with its tail about its feet and washes; a bear swings its low head from
 * side to side as it walks and lifts its nose to the wind; a rat is never still, noses at everything, sits up and washes its face.
 *
 * @level part
 * @module
 */
import { clamp, sstep, TAU } from '../../math/numbers/scalar.js';
import { HALTED, gazeYaw, hold, restingManner } from './bearing-parts.js';
import { beastHabit, shakeAt } from './beast-habits.js';
import { setEyes } from './creature-eyes.js';
import { earFlicks, earHears, noseWorks } from './creature-face.js';
import { slideBlades, swellRibs } from './creature-sway.js';
import { NO_GESTURE, apeLimb } from './primate-bearing.js';
import { stepRig } from './quadruped.js';
import { BONE, LEGS } from './quadruped-rig.js';
import { headNod } from './quadruped-gaits.js';
import { steadyNeck } from './trunk-sway.js';

const CROUCH = 0, // the channels of the bearing, each eased towards its target
  SIT = 1,
  LIE = 2,
  LIMP = 3,
  REACH = 4,
  SNARL = 5,
  NECK_X = 6,
  NECK_Y = 7,
  JAW = 8,
  FLAG = 9, // the tail raised
  EARS = 10,
  BACK = 11,
  LEFT = 12,
  REAR = 13, // up on its haunches, its forefeet off the ground
  CHANNELS = 14,
  NO_HABIT = { kind: null, on: 0, side: 1, time: 0 },
  NECK = [0.4, 0.34, 0.26],
  TAILS = [BONE.tail, BONE.tail + 1, BONE.tail + 2, BONE.tail4],
  _want = new Float32Array(CHANNELS),
  _manner = restingManner(),
  _eyes = { t: 0, seed: 0, ahead: 0, ease: 0, doze: 0, still: false },
  NOSE_LIFT = 0.0022, // how far the nose goes up as it works, in leg lengths
  LEADS = 0.55, // how much of what the head has still to turn the eyes are ahead of it
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null };

/**
 * How each kin holds itself. Angles in radians, lengths in leg lengths (its hip's height), times a second for what goes to and fro.
 * - crouch: how far it sinks to stalk; prowl: how far its neck comes down with it; run: at a run
 * - sit: `feet`: how far ahead of the hips the hind feet are, and `apart`; `seat`: how high its hips are over the ground, and `tall` its shoulders; `chest`
 *   and `hips`: how the back bends, the breast up and the rump under
 * - rear: [how upright it is on its haunches, how high its hips are]
 * - lie: how far ahead of the shoulder the forepaws lie, and the hind ones of the hip
 * - sway: [how far the head swings to the side at a walk, how far it nods]
 * - breath: breaths a second at rest, and how much the ribs swell
 * - shut: how far past its bones' own meeting a sculpted jaw closes; quick: how fast it changes what it does
 */
const KIN = {
  cat: {
    ...{
      crouch: 0.3,
      prowl: 0.42,
      run: 0.2,
      sit: { feet: 0.4, apart: 0.05, seat: 0.27, tall: 0.95, chest: 0.12, hips: -0.55 },
      rear: [0.95, 0.35],
      lie: [0.46, 0.34],
      sway: [0.02, 0.012],
    },
    ...{ breath: 0.42, swell: 0.02, shut: 1.13, quick: 5 },
  },
  bear: {
    ...{
      crouch: 0.14,
      prowl: 0.3,
      run: 0.1,
      sit: { feet: 0.72, apart: 0.16, seat: 0.36, tall: 1.0, chest: 0, hips: -0.4 },
      rear: [1.15, 0.4],
      lie: [0.62, 0.5],
      sway: [0.13, 0.045],
    },
    ...{ breath: 0.22, swell: 0.014, shut: 1.1, quick: 3.2 },
  },
  rat: {
    ...{
      crouch: 0.08,
      prowl: 0.15,
      run: -0.05,
      sit: { feet: 0.4, apart: 0.02, seat: 0.7, tall: 1.05, chest: -0.2, hips: -0.3 },
      rear: [0.85, 0.72],
      lie: [0.3, 0.3],
      sway: [0.03, 0.02],
    },
    ...{ breath: 1.7, swell: 0.02, shut: 1, quick: 11 },
  },
  ape: {
    ...{
      crouch: 0.16,
      prowl: 0.25,
      run: 0.05,
      sit: { feet: 0.62, apart: 0.1, seat: 0.26, tall: 1.22, chest: 0.12, hips: -0.3 },
      rear: [1.1, 0.4],
      lie: [0.5, 0.4],
      sway: [0.05, 0.03],
    },
    ...{ breath: 0.3, swell: 0.018, shut: 1.06, quick: 4 },
  },
  swine: {
    ...{
      crouch: 0.06,
      prowl: 0.12,
      run: 0.12,
      sit: { feet: 0.6, apart: 0.04, seat: 0.4, tall: 1.05, chest: 0, hips: -0.35 },
      rear: [0.7, 0.5],
      lie: [0.45, 0.4],
      sway: [0.03, 0.05],
    },
    ...{ breath: 0.35, swell: 0.012, shut: 1.08, quick: 5 },
  },
};

/**
 * How the body lies when it sits, or rises on its haunches: its pitch, and how far its root moves, so that the hips come to `seat` over the ground. Sitting,
 * the shoulders come to `tall` over the forefeet, where they were; rearing, the hips stay where they were over the hind feet. Worked out once for a rig.
 */
function seated({ joints, leg: legLength }, { chest, hips, seat, tall, upright }) {
  const [, y0, z0] = joints[0],
    // a girdle's leg pivot from the root, once the girdle has turned by `bend`
    pivot = (girdle, leg, bend) => {
      const [, gy, gz] = joints[girdle],
        [, ly, lz] = joints[leg],
        c = Math.cos(bend),
        s = Math.sin(bend);
      return [gy - y0 + (ly - gy) * c - (lz - gz) * s, gz - z0 + (ly - gy) * s + (lz - gz) * c];
    },
    [sy, sz] = pivot(BONE.chest, LEGS[0], chest),
    [hy, hz] = pivot(BONE.hips, LEGS[2], hips),
    vy = sy - hy,
    vz = sz - hz,
    long = Math.hypot(vy, vz),
    // the shoulders stand (tall - seat) over the hips: vy cos(p) - vz sin(p)
    pitch = upright ?? Math.atan2(vy, vz) - Math.asin(clamp(((tall - seat) * legLength) / long, -0.95, 0.95)),
    cosPitch = Math.cos(pitch),
    s = Math.sin(pitch),
    dy = seat * legLength - (hy * cosPitch - hz * s) - y0,
    dz = upright === undefined ? joints[LEGS[0]][2] - (sy * s + sz * cosPitch) - z0 : joints[LEGS[2]][2] - (hy * s + hz * cosPitch) - z0;
  return { pitch, dy, dz, chest, hips };
}

// The tail's joints: rot.x lifts it, rot.y turns it aside.
const turnTail = (B, i, lift, aside) => B[TAILS[i]].rotation.set(lift, aside, 0);

/**
 * Poses a cat, a bear or a rat for this frame, on top of its gait. The parameters are `caninePose`'s, which hands it over by its build's `kin`.
 * @param {object} a @param {number} dt @param {number} t
 * @param {{ w: number, cr: number, reach: number, jaw: number, worry: number } | null} blow
 * @param {((x: number, z: number) => number) | null} [ground]
 * @param {{ x: number, z: number } | null} [watch]
 * @returns {number} Nothing: the body rises on its own legs.
 */
function beastPose(a, dt, t, blow, ground = null, watch = a.lookAt) {
  const rig = a.rig,
    kin = rig.breed.kin,
    habits = KIN[kin],
    bones = rig.bones,
    joints = rig.joints,
    legLength = rig.leg,
    state = a.hs || (a.hs = new Float32Array(CHANNELS)),
    wanted = _want,
    manner = _manner,
    { pose, seed } = a,
    gesture = a.gesture ?? NO_GESTURE,
    dead = pose === 'dead',
    supine = pose === 'supine',
    wary = pose === 'prowl' || pose === 'guard' || pose === 'strike',
    fx = blow ? blow.w : 0,
    worry = blow ? (blow.worry || 0) * fx : 0,
    run = sstep(1, 1.9, rig.u || 0),
    brisk = sstep(0.05, 0.5, rig.u || 0),
    eased = rig.breed.ease > 0,
    calm = !dead && !blow && !gesture.prone && pose === 'idle' && !((rig.u || 0) > HALTED),
    look = dead || supine || brisk > 0.5 ? null : gazeYaw(a, watch),
    left = calm && look === null && ground !== null,
    habit = left || state[LEFT] > 0.02 ? beastHabit(kin, seed, t, eased) : NO_HABIT,
    kind = habit.kind,
    on = habit.on * state[LEFT],
    looking = kind === 'look' ? on : 0,
    sniffing = kind === 'sniff' ? on : 0,
    winding = kind === 'wind' ? on : 0, // its nose up to the wind
    shaking = kind === 'shake' ? on : 0,
    stretching = kind === 'stretch' ? on : 0,
    yawning = kind === 'yawn' ? on * sstep(0.35, 1, on) : stretching * sstep(0.5, 1, stretching),
    washing = kind === 'wash' ? on : 0,
    rat = kin === 'rat',
    ape = kin === 'ape',
    cat = kin === 'cat';
  wanted[LEFT] = left ? 1 : 0;
  wanted[CROUCH] = Math.max(pose === 'prowl' ? 1 : pose === 'cower' ? 1.2 : pose === 'guard' ? 0.35 : 0, blow ? blow.cr * fx * 1.3 : 0);
  wanted[SIT] =
    pose === 'sit' ||
    (!rat && kind === 'wash' && left) ||
    ((kind === 'sit' || kind === 'scratch' || kind === 'eat') && left && habit.on > 0.5)
      ? 1
      : 0;
  wanted[SIT] *= 1 - gesture.prone;
  wanted[REAR] = rat && left && (kind === 'rear' || kind === 'wash') && habit.on > 0.3 ? 1 : 0;
  wanted[LIE] = pose === 'kneel' ? 1 : 0;
  wanted[LIMP] = dead ? 1 : 0;
  wanted[BACK] = supine ? 1 : 0;
  wanted[REACH] = blow ? (blow.reach || 0) * fx : 0;
  wanted[SNARL] = dead
    ? 0.2
    : Math.max(wary && !cat ? 0.5 : 0, pose === 'guard' ? 0.7 : 0, blow ? Math.max(blow.cr || 0, blow.jaw || 0) * fx : 0);
  const idle = rat
    ? 0.25 * Math.sign(Math.sin(t * 1.9 + seed * 30)) * (Math.sin(t * 0.83 + seed * 9) > 0 ? 1 : 0)
    : Math.sin(t * 0.31 + seed * 30) * 0.26;
  wanted[NECK_Y] = look === null ? idle * (1 - brisk) : idle * 0.2 + look * 0.8;
  wanted[NECK_X] = dead
    ? 0.4
    : supine
      ? -0.4
      : habits.run * run + habits.prowl * Math.min(1, wanted[CROUCH]) - 0.15 * wanted[REACH] + 0.4 * worry;
  wanted[JAW] = supine ? 0.3 : dead ? 0.22 : Math.max(wanted[SNARL] * 0.16, blow ? (blow.jaw || 0) * fx * 0.85 : 0) * (1 - 0.6 * worry);
  const friendly = cat && eased && (seed * 7.3) % 1 > 0.45; // some cats walk about with their tails up
  wanted[FLAG] = dead || supine || wary || blow || pose === 'cower' ? 0 : friendly ? (brisk > 0.1 || look !== null ? 1 : 0) * (1 - run) : 0;
  wanted[EARS] = dead || supine ? 0.4 : Math.max(wanted[SNARL], pose === 'cower' ? 1 : 0, 0.5 * run) - 0.2 * looking;
  const quick = Math.min(1, dt * (blow ? 18 : habits.quick));
  for (let i = 0; i < CHANNELS; i++) state[i] += (wanted[i] - state[i]) * quick;

  // the body: it turns about its shoulders to sit, about its hips to rise on its haunches
  const sit = state[SIT],
    rear = state[REAR],
    lie = state[LIE],
    limp = state[LIMP],
    reach = state[REACH],
    back = state[BACK],
    root = joints[0],
    down = (rig.seat ??= seated(rig, habits.sit)),
    up = (rig.haunch ??= seated(rig, { chest: rat ? 0.2 : -0.1, hips: -0.25, seat: habits.rear[1], tall: 0, upright: -habits.rear[0] })),
    floor = rig.belly - 0.02 * legLength, // how far the belly is from the ground
    still = (1 - brisk) * (1 - limp),
    breath = still * Math.sin(t * TAU * habits.breath + seed * 11),
    shift = still * (1 - sit) * (1 - lie),
    roll = shaking * 0.09;
  manner.pitch =
    down.pitch * sit +
    up.pitch * rear +
    0.05 * state[CROUCH] * (1 - limp) -
    0.26 * reach -
    0.03 * lie +
    0.3 * stretching +
    0.13 * gesture.prone;
  manner.dy =
    down.dy * sit +
    up.dy * rear -
    habits.crouch * legLength * state[CROUCH] -
    floor * (lie + 0.96 * gesture.prone) -
    0.12 * legLength * stretching -
    (a.cur ? a.cur[6] : 0);
  manner.dz = down.dz * sit + up.dz * rear + 0.12 * legLength * reach - 0.08 * legLength * stretching;
  manner.flip = back;
  manner.dy -= back * (root[1] - 0.2 * legLength);
  manner.roll = 0.012 * shift * Math.sin(t * 0.39 + seed * 17) + roll * shakeAt(habit.time, 0.12);
  manner.chest = -0.18 * reach + 0.1 * Math.sin(t * 27) * worry + down.chest * sit + up.chest * rear;
  manner.hips = 0.18 * reach + down.hips * sit + up.hips * rear;
  const rootY = root[1] + manner.dy,
    rootZ = root[2] + manner.dz,
    lick = Math.sin(habit.time * TAU * (rat ? 4.2 : 1.15));
  for (let k = 0; k < 4; k++) {
    const leg = manner.legs[k],
      hind = k > 1,
      rigLeg = rig.legs[k],
      oy = joints[rigLeg.bone][1] - root[1],
      oz = joints[rigLeg.bone][2] - root[2],
      py = rootY + oy * Math.cos(manner.pitch) - oz * Math.sin(manner.pitch), // the leg's pivot as the body will carry it
      pz = rootZ + oy * Math.sin(manner.pitch) + oz * Math.cos(manner.pitch), // (its girdle's own bend is small beside the leg)
      len = rigLeg.len[0] + rigLeg.len[1] + rigLeg.len[2],
      odd = k % 2 ? 1 : -1,
      flat = kin === 'cat' ? -1.25 : 0; // a cat's hind foot lies along the ground when it sits; the others' always do
    leg.w = leg.out = 0;
    if (ape) apeLimb(leg, k, { sit, py, pz, len, h: legLength, habit, on, seed, time: t, gesture: gesture });
    if (hind) {
      hold(leg, Math.max(sit, rear), 0, pz + (habits.sit.feet + 0.02 * odd) * legLength, flat, 0, habits.sit.apart * legLength);
      hold(leg, lie, 0, pz + (habits.lie[1] + 0.03 * odd) * legLength, flat, 0, 0.08 * legLength);
      hold(leg, reach, py - 0.5 * len, pz - 0.8 * len, 0.5, 0.8);
      hold(leg, back, py - 0.5 * len, pz - 0.1 * len, -0.8, 0.9);
      hold(leg, limp, py - 0.82 * len, pz - (0.25 + odd * 0.12) * len, 0.3, 0.5);
    } else {
      hold(leg, lie, 0, pz + (habits.lie[0] + 0.05 * odd) * legLength, -1.3, 0);
      hold(leg, stretching, 0, rigLeg.fz + (0.36 + 0.02 * odd) * legLength, -0.5, 0);
      // sitting up, a rat's hands hang before its breast; washing, both go over its face, and a cat lifts one paw to its tongue
      if (rat) {
        const wash = kind === 'wash' ? on : 0;
        hold(leg, rear, py - 0.42 * len + 0.3 * len * wash * (0.7 + 0.4 * lick), pz + (0.52 + 0.2 * wash) * len, -0.6, 1.5);
      } else if (washing && k === (habit.side > 0 ? 1 : 0))
        hold(leg, washing * sit, py - (0.16 - 0.06 * lick) * len, pz + 0.5 * len, -1.5, 1.7, -0.14 * legLength);
      hold(leg, reach, py - 0.4 * len, pz + (0.8 + 0.05 * odd) * len, -0.25, 0.3);
      hold(leg, back, py - (0.45 + 0.1 * Math.sin(t * 7 + k * 1.9 + seed * 7)) * len, pz + 0.25 * len, -0.6, 0.9);
      hold(leg, limp, py - 0.8 * len, pz + (0.3 + odd * 0.14) * len, 0.25, 0.6);
    }
  }
  const frame = _frame,
    free = a.fixY === null || a.fixY === undefined;
  frame.x = a.x;
  frame.y = a.y;
  frame.z = a.z;
  frame.yaw = a.yaw;
  frame.s = a.group.scale.y;
  frame.ground = free && !dead && !supine ? ground : null;
  stepRig(rig, frame, dt, manner);

  // neck and head, held level over whatever the body does
  const level = -(rig.pitch + bones[BONE.chest].rotation.x) * 0.9,
    walk = brisk * (1 - run),
    nod = brisk * headNod(rig.gait, rig.ph, habits.sway[1], habits.sway[1]) + 0.01 * breath,
    swing = habits.sway[0] * walk * Math.sin(rig.ph * TAU + 0.4),
    quiver =
      rat && !dead
        ? 0.02 * (1 - 0.6 * brisk) * Math.sin(t * TAU * 7.5 + seed * 7) * (0.4 + 0.6 * Math.max(0, Math.sin(t * 2.1 + seed * 13)))
        : 0,
    scent = Math.sin(habit.time * TAU * (rat ? 5 : 1.2)),
    bow =
      state[NECK_X] +
      (rat ? 0.4 : 1.05) * sniffing +
      0.09 * sniffing * scent -
      0.55 * winding -
      0.3 * stretching -
      0.15 * yawning +
      (cat ? 0.5 * washing + 0.12 * washing * lick : 0) -
      (rat ? 0.15 * rear : 0) -
      0.55 * gesture.roar -
      0.35 * gesture.prone,
    turn =
      state[NECK_Y] +
      1.4 * gesture.turn +
      swing +
      habit.side * (0.9 * looking + 0.35 * winding * Math.sin(habit.time * 0.9)) +
      (rat ? 0.4 * sniffing * Math.sin(habit.time * 5.3) : 0.25 * sniffing * Math.sin(habit.time * 1.1)),
    shake = worry ? Math.sin(t * 27) * 0.4 * worry : 0,
    twist = shaking * shakeAt(habit.time, 0) * 0.45;
  for (let i = 0; i < 3; i++)
    bones[i > 1 ? BONE.neck3 : BONE.neck + i].rotation.set((level + bow) * NECK[i] + (i ? 0 : nod), turn * 0.24 + shake * 0.2, twist * 0.3);
  steadyNeck(rig, bones[BONE.neck]);
  bones[BONE.head].rotation.set(
    -state[NECK_X] * 0.8 -
      nod -
      0.4 * sniffing +
      (0.05 + quiver) * scent * sniffing -
      0.12 * winding -
      0.35 * yawning +
      0.2 * limp +
      (cat ? 0.25 * washing + 0.15 * washing * lick : 0) +
      quiver +
      (rat ? 0.3 * rear : 0),
    turn * 0.34 + shake * 0.4,
    turn * 0.05 + rig.breed.tilt + twist * 0.6 + 0.12 * habit.side * looking,
  );
  bones[BONE.jaw].rotation.x = Math.max(state[JAW], 0.95 * yawning, 0.85 * gesture.roar) - (rig.gape ?? 0) * habits.shut;
  const snarl = state[SNARL],
    lip = joints[BONE.lip],
    head = joints[BONE.head];
  bones[BONE.lip].position.set(
    lip[0] - head[0],
    lip[1] - head[1] + (snarl * 0.012 + (dead ? 0 : NOSE_LIFT * noseWorks(t, seed))) * legLength,
    lip[2] - head[2],
  );
  // the ears turn one by one to what they hear, and lie back
  for (const side of [0, 1]) {
    const flick = dead ? 0 : 0.18 * earFlicks(t, seed, side),
      hear = dead ? 0 : (1 - state[EARS]) * 0.25 * earHears(t, seed, side),
      out = side ? -1 : 1;
    bones[side ? BONE.earR : BONE.earL].rotation.set(
      -0.8 * state[EARS] + flick,
      -out * (hear + 0.5 * state[EARS]),
      out * 0.3 * state[EARS] + twist * 0.4,
    );
  }
  const eyes = _eyes,
    restful = Math.max(0.5 * lie, 0.28 * sit) * (1 - Math.max(state[SNARL], 1 - still));
  eyes.t = t;
  eyes.seed = seed;
  eyes.ahead = look === null ? 0 : LEADS * (look - state[NECK_Y]);
  eyes.ease = calm && !wary ? 1 : 0;
  eyes.doze = dead ? 0.45 : Math.max(yawning, 0.7 * washing, cat ? restful : 0);
  eyes.still = dead;
  setEyes(rig, eyes);
  tailOf(rig, state, {
    t,
    seed,
    brisk,
    run,
    walk,
    cat,
    rat,
    prowl: Math.min(1, state[CROUCH]),
    limp,
    great: rig.breed.great,
    shaken: shaking * shakeAt(habit.time, 0.3),
  });
  slideBlades(rig);
  swellRibs(rig, habits.swell * (1 - limp) * ((1 - run) * breath + 0.8 * run * Math.sin(rig.ph * TAU)));
  return 0;
}

// The tail as each kin carries it. A cat's hangs low with its tip lifted, streams level at a run, stands up when it greets, and is laid about its feet when it
// sits; its tip twitches as it stalks. A rat's keeps to the ground whatever its body does. A bear's is hardly there.
function tailOf({ bones: bones, ph: phase, pitch }, state, { t, seed, brisk, run, walk, cat, rat, prowl, limp, great, shaken }) {
  const hips = pitch + bones[BONE.hips].rotation.x,
    rest = clamp(state[SIT] + state[LIE], 0, 1),
    alive = 1 - limp;
  if (rat) {
    for (let i = 0; i < 4; i++)
      turnTail(
        bones,
        i,
        i ? 0.05 * run : -hips * 0.95 + 0.12 * run,
        alive * (0.07 + 0.1 * brisk) * Math.sin((brisk > 0.1 ? phase * TAU : t * 0.7 + seed * 9) - i * 0.9) * (1 + 0.4 * i),
      );
    return;
  }
  if (!cat) {
    for (let i = 0; i < 4; i++) turnTail(bones, i, i ? 0 : -0.2 * hips, 0.2 * shaken);
    return;
  }
  const flag = state[FLAG] * (1 - great) * (1 - rest),
    lazy = t * (0.9 + 0.4 * seed) + seed * 19,
    lash = Math.max(prowl, state[SNARL]),
    side = seed > 0.5 ? 1 : -1;
  for (let i = 0; i < 4; i++) {
    const tip = i / 3,
      sway =
        alive * (0.05 + 0.1 * tip) * ((1 - brisk) * Math.sin(lazy - i * 0.9) + walk * Math.sin(phase * TAU - i * 0.8)) * (1 - 0.7 * flag),
      twitch = lash * tip * tip * 0.55 * Math.sin(t * 5.2 + seed * 5) * Math.max(0, Math.sin(t * 1.3 + seed * 3)),
      // up: straight from the root with a hook at the tip; at rest: down along the ground and round
      raise = flag * [1.75, 0.55, 0.2, -0.55][i] + run * [0.55, 0.3, -0.05, -0.2][i] + (1 - run) * lash * [0.1, 0.1, 0, 0][i],
      laid = rest * [-hips * 0.9 - 0.25, 0.55, 0.42, 0.02][i] + state[LIE] * [0.1, 0.2, 0, 0][i];
    turnTail(
      bones,
      i,
      raise + laid - (1 - rest) * (i ? 0 : 0.4 * hips),
      sway + twitch + rest * side * [0.35, 0.75, 0.85, 0.8][i] + 0.25 * shaken,
    );
  }
}

export { beastPose };
