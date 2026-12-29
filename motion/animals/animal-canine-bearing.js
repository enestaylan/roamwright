/**
 * A canine's bearing: what its body does on top of its gait (motion/animals/quadruped.js moves the legs). It crouches before a spring and
 * stretches through it, sits, lies down, lies dead, is thrown on its back; its head goes to what holds its attention; its jaw pants,
 * snarls and bites; its ears, hackles and tail say the rest.
 *
 * ```js
 * const dog = buildCanineAtOnce({ breed: 'wolf', h: 0.7 }, material);
 * const wolf = { rig: dog.rig, group: dog.group, x: 0, y: 0, z: 0, yaw: 0, seed: 0.4, pose: 'sit', fixY: 0, cur: null };
 * caninePose(wolf, dt, seconds, null); // each frame
 * ```
 *
 * @level part
 * @need a dog that sits, lies down, pants, looks at people and springs
 * @module
 */

import { Quaternion, Vector3 } from 'three';
import { sstep, TAU } from '../../math/numbers/scalar.js';
import { HALTED, gazeYaw, hold, restingManner } from './bearing-parts.js';
import { beastPose } from './beast-bearing.js';
import { canineHabit } from './canine-habits.js';
import { setEyes } from './creature-eyes.js';
import { earFlicks, earHears, noseWorks } from './creature-face.js';
import { slideBlades, swellRibs } from './creature-sway.js';
import { setTongue } from './creature-tongue.js';
import { stepRig } from './quadruped.js';
import { BONE, LEGS } from './quadruped-rig.js';
import { headNod } from './quadruped-gaits.js';
import { steadyNeck } from './trunk-sway.js';

const CROUCH = 0, // the channels of a canine's bearing, each eased towards its target
  SIT = 1,
  LIE = 2,
  LIMP = 3,
  REACH = 4,
  SNARL = 5,
  NECK_X = 6,
  NECK_Y = 7,
  JAW = 8,
  TAIL = 9,
  EARS = 10,
  BACK = 11, // thrown on its back, legs in the air
  LEFT = 12, // left to itself, with nothing to do
  HAIL = 13, // greeting who has come up to it
  TONGUE = 14, // hanging out as it pants
  SIDE = 15, // asleep on its side, its legs loose
  CURL = 16, // asleep curled up, its nose at its tail
  CHANNELS = 17,
  PANTS = 15, // radians a second of the quick breath of an animal that is hot
  NO_HABIT = { kind: null, on: 0, beat: 0, lift: 0, side: 1 },
  AT_EAR = { y: 0.96, z: 0.02, out: 0.2, stroke: 0.055, a3: -2.5, a4: -0.7 }, // where a hind foot scratches, in leg lengths, how far each stroke goes, and its hock's and its paw's lean
  NECK = [0.46, 0.31, 0.23], // how a turn of the neck is shared among its three joints
  SWELL = 0.02, // how much wider its ribs are at the top of a breath
  SHUT = 1.1, // how far past its bones' own meeting a sculpted jaw closes: its lips are soft
  SIT_BACK = 0.7, // how far the back tips up when a dog sits, radians,
  SITS_ON = 0.35, // and how far that takes its tail up, to lie along the ground
  // lying upright: how far its forehand stays up and its neck over that, radians, how far it sinks past its elbows and how far ahead the forepaws lie, in
  // leg lengths, how far the tail hangs, and how far it is laid round to a side
  LYING = { pitch: 0.125, neck: -0.25, sinks: 0.07, paws: 0.6, tail: 0.6, round: 0.4 },
  // on its side: how far it is rolled over, how high its root then is against its shoulders' breadth, how far its neck and its tail come down to the
  // ground and its neck is bowed, radians, how far ahead its feet are and how far the upper ones come down, in lengths of the leg
  ASLEEP = { roll: 1.6, high: 1.68, neck: 0.25, bow: 0.1, tail: 0.1, fore: 0.42, hind: 0.2, down: 0.1 },
  // curled up: how far the forehand and the quarters are each bent round, how far it leans over, how far the neck goes round and down, each joint of the tail
  // round, how far that hangs, how high its forepaws are and how far its forelegs are turned under its chin; radians, and leg lengths
  CURLED = { bend: 1.08, roll: -0.05, neck: 1.95, bow: 1.25, tail: 0.6, falls: 0.35, high: 0.13, arms: 0.7 },
  BACK_OVER_ROOT = 0.2, // how far the top of the back is over the body's root, in leg lengths
  NOSE_LIFT = 0.004, // how far the nose goes up as it works, in leg lengths
  EYES_LEAD = 0.55, // how much of what the head has still to turn the eyes are ahead of it
  _eyes = { t: 0, seed: 0, ahead: 0, ease: 0, doze: 0, still: false },
  _want = new Float32Array(CHANNELS),
  _over = new Quaternion(),
  AHEAD = new Vector3(0, 0, 1),
  UP = new Vector3(0, 1, 0),
  _manner = restingManner(),
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null };

/**
 * Poses a canine for this frame, on top of its gait: crouching, springing, sitting, lying, lying dead, its head to what it
 * watches, its jaw, lips, ears, hackles and tail.
 * @param {object} a The animal: its rig (`canineRig`, with `u` its speed against its legs), group, place (x, y, z), yaw, seed,
 *   pose ('prowl', 'guard', 'strike', 'cower', 'sit', 'kneel': lying upright with its head up, 'side': asleep on
 *   its side, 'curl': asleep curled up, 'supine': thrown on its back, its legs pawing the air, or 'dead')
 *   and fixY (null while its feet follow the ground).
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Seconds of the clock.
 * @param {{ w: number, cr: number, reach: number, jaw: number, worry: number } | null} blow A blow being struck, by weight w: cr a
 *   crouch, reach a spring's stretch, jaw a bite, worry the shaking of what it has caught.
 * @param {((x: number, z: number) => number) | null} [ground] The ground's height, for feet that follow it; null to stand on y.
 * @param {{ x: number, z: number } | null} [watch] What it looks at. Defaults to `a.lookAt`.
 * @returns {number} How far its group should rise: nothing, since the body rises on its own legs.
 */
function caninePose(a, dt, t, blow, ground = null, watch = a.lookAt) {
  if (a.rig.breed.kin !== 'canine') return beastPose(a, dt, t, blow, ground, watch);
  const rig = a.rig,
    bones = rig.bones,
    joints = rig.joints,
    legLength = rig.leg,
    state = a.hs || (a.hs = new Float32Array(CHANNELS)),
    wanted = _want,
    manner = _manner,
    pose = a.pose,
    dead = pose === 'dead',
    supine = pose === 'supine',
    sleeps = pose === 'side' || pose === 'curl',
    wary = pose === 'prowl' || pose === 'guard' || pose === 'strike',
    fx = blow ? blow.w : 0,
    worry = blow ? blow.worry * fx : 0,
    run = sstep(0.9, 1.7, rig.u || 0),
    brisk = sstep(0.05, 0.6, rig.u || 0),
    ease = rig.breed.ease ?? 0,
    calm = !dead && !blow && pose === 'idle' && !((rig.u || 0) > HALTED);
  wanted[CROUCH] = Math.max(pose === 'prowl' ? 0.35 : pose === 'cower' ? 0.6 : 0, blow ? blow.cr * fx : 0);
  const look = dead || supine || sleeps || brisk > 0.5 ? null : gazeYaw(a, watch),
    off = look === null ? Infinity : Math.hypot(watch.x - a.x, watch.z - a.z),
    glad = ease > 0 && brisk < 0.6 && !blow && pose !== 'cower' ? ease * sstep(9, 4, off) : 0, // it knows who has come
    left = calm && look === null && ground !== null,
    habit = left || state[LEFT] > 0.02 ? canineHabit(a.seed, t, ease > 0) : NO_HABIT,
    at = kind => (habit.kind === kind ? habit.on * state[LEFT] : 0),
    shaking = at('shake'),
    sniffing = at('sniff'),
    looking = at('look'),
    panting = at('pant'),
    scratching = at('scratch') * habit.lift, // with one hind foot, once it has sat down
    settled = Math.max(at('sit'), at('scratch')),
    stretching = at('stretch');
  wanted[LEFT] = left ? 1 : 0;
  wanted[SIT] = pose === 'sit' ? 1 : settled;
  wanted[SIDE] = pose === 'side' ? 1 : 0;
  wanted[CURL] = pose === 'curl' ? 1 : 0;
  wanted[LIE] = pose === 'kneel' || sleeps ? 1 : 0;
  wanted[LIMP] = dead ? 1 : 0;
  wanted[BACK] = supine ? 1 : 0;
  wanted[REACH] = blow ? blow.reach * fx : 0;
  wanted[SNARL] = dead
    ? 0.3
    : Math.max(rig.breed.leer, pose === 'prowl' ? 0.25 : wary ? 0.8 : 0, blow ? Math.max(blow.cr, blow.jaw) * fx : 0);
  // the head: low and forward on the hunt and at a run, turned to what it watches when it stands
  const idle = sleeps ? 0 : Math.sin(t * 0.37 + a.seed * 30) * 0.3 * (1 - brisk);
  wanted[NECK_Y] = look === null ? idle : idle * 0.25 + look * 0.75;
  wanted[HAIL] = calm ? glad * sstep(3.6, 2, off) : 0;
  wanted[NECK_X] = dead
    ? 0.5
    : supine
      ? -0.5
      : 0.3 * run +
        (pose === 'prowl' ? 0.45 : 0) +
        0.35 * wanted[CROUCH] +
        LYING.neck * (pose === 'kneel' ? 1 : 0) +
        ASLEEP.bow * wanted[SIDE] +
        CURLED.bow * wanted[CURL] -
        0.2 * wanted[REACH] +
        0.5 * worry +
        (pose === 'cower' ? 0.3 : 0);
  // it trots and stalks with its mouth shut: only a gallop opens it, or the heat when it rests
  const pant = Math.max(
    sstep(1.9, 2.5, rig.u || 0) * (0.2 + 0.05 * Math.sin(t * PANTS + a.seed * 9)),
    panting * (0.33 + 0.05 * Math.sin(t * PANTS)),
  );
  wanted[TONGUE] = dead || supine || blow ? 0 : Math.max(panting, 0.6 * sstep(2, 2.6, rig.u || 0));
  wanted[JAW] = supine
    ? 0.35 + 0.25 * Math.sin(t * 11 + a.seed * 5)
    : dead
      ? 0.3
      : Math.max(pant, (wary && !rig.breed.leer ? 0.04 : 0.14) * wanted[SNARL], blow ? blow.jaw * fx * 0.85 : 0) * (1 - 0.7 * worry);
  // A high-set tail already streams behind the animal. Raise a low brush further to meet it.
  const carry = 1 - 1.8 * rig.breed.tail[1];
  wanted[TAIL] =
    dead || supine
      ? 0
      : pose === 'cower'
        ? -0.6
        : carry * (0.95 * run + 0.15 * brisk) +
          (wary ? 0.45 : 0) +
          0.5 * wanted[REACH] -
          LYING.tail * wanted[LIE] -
          CURLED.falls * wanted[CURL] +
          SITS_ON * wanted[SIT];
  wanted[EARS] =
    dead || supine || sleeps
      ? 0.4
      : looking
        ? -0.25 * looking
        : Math.max(wanted[SNARL], run * 0.8, pose === 'cower' ? 1 : 0, 0.5 * wanted[HAIL]);
  const quick = Math.min(1, dt * (blow ? 20 : 5));
  for (let i = 0; i < CHANNELS; i++) state[i] += (wanted[i] - state[i]) * quick;

  // the body's manner, and the feet it takes off the ground
  const sit = state[SIT],
    lie = state[LIE],
    limp = state[LIMP],
    reach = state[REACH],
    back = state[BACK],
    laid = state[SIDE],
    curl = state[CURL],
    over = a.seed > 0.5 ? 1 : -1, // to which side it lies: 1 with its left flank down
    tip = -SIT_BACK * sit,
    sy = joints[LEGS[0]][1] - joints[0][1], // the shoulders from the root: a sitting dog turns about them
    sz = joints[LEGS[0]][2] - joints[0][2],
    floor = joints[LEGS[0] + 1][1] - 0.06 * legLength; // how far the chest is from the ground
  manner.pitch = tip + 0.1 * state[CROUCH] * (1 - limp) - 0.3 * reach - LYING.pitch * lie * (1 - laid);
  manner.dy =
    -0.26 * legLength * state[CROUCH] -
    (floor + LYING.sinks * legLength) * lie -
    (sy * Math.cos(tip) - sz * Math.sin(tip) - sy) -
    (a.cur ? a.cur[6] : 0);
  // on its back: turned over about its root, which comes down to the back's height over its root, so the back lies on the ground
  manner.flip = back;
  manner.dy -= back * (joints[0][1] - BACK_OVER_ROOT * legLength);
  manner.dz = -(sy * Math.sin(tip) + sz * Math.cos(tip) - sz) + 0.12 * legLength * reach;
  const breath = (1 - brisk) * (1 - limp) * Math.sin(t * 2.1 + a.seed * 11),
    shift = (1 - brisk) * (1 - limp) * (1 - sit) * (1 - lie); // its weight goes over from one side to the other as it stands
  manner.roll = 0.014 * shift * Math.sin(t * 0.43 + a.seed * 17) + 0.05 * shaking * Math.sin(t * TAU * 4.6 - 1);
  // greeting, it rocks with its tail, its forehand low, its nose up at the hand
  const hail = state[HAIL] * (1 - sit) * (1 - lie),
    wag = Math.sin(t * 13);
  manner.roll += 0.045 * hail * wag;
  manner.pitch += 0.07 * hail;
  manner.dy -= 0.03 * legLength * hail;
  manner.pitch += 0.36 * stretching + 0.16 * sniffing;
  manner.dy -= (0.1 * stretching + 0.1 * sniffing) * legLength;
  manner.dz -= 0.1 * legLength * stretching;
  manner.chest = -0.22 * reach + 0.1 * Math.sin(t * 29) * worry - 0.006 * breath + 0.1 * stretching;
  manner.hips = 0.2 * reach;
  manner.roll += over * CURLED.roll * curl;
  const rootY = joints[0][1] + manner.dy,
    rootZ = joints[0][2] + manner.dz;
  for (let k = 0; k < 4; k++) {
    const leg = manner.legs[k],
      hind = k > 1,
      rigLeg = rig.legs[k],
      // the leg's pivot as the body will carry it
      oy = joints[rigLeg.bone][1] - joints[0][1],
      oz = joints[rigLeg.bone][2] - joints[0][2],
      py = rootY + oy * Math.cos(manner.pitch) - oz * Math.sin(manner.pitch),
      pz = rootZ + oy * Math.sin(manner.pitch) + oz * Math.cos(manner.pitch),
      len = rigLeg.len[0] + rigLeg.len[1] + rigLeg.len[2],
      odd = k % 2 ? 1 : -1;
    leg.w = leg.out = 0;
    // sitting, the hocks rest on the ground just behind the hips with the paws tucked ahead of them; lying, paws stretch further forward
    const up = hind && k === (habit.side > 0 ? 3 : 2) ? scratching : 0,
      stroke = AT_EAR.stroke * habit.beat;
    if (hind)
      hold(
        leg,
        Math.max(sit, lie * (1 - laid)) * (1 - up),
        0,
        pz + (0.19 + 0.12 * sit) * legLength + odd * 0.02 * legLength,
        -1.3,
        0,
        (0.1 + 0.03 * sit) * legLength,
      );
    else hold(leg, lie * (1 - laid), CURLED.high * curl * legLength, pz + LYING.paws * legLength + odd * 0.03 * legLength, -1.3, 0);
    // asleep on its side: every leg loose ahead of the belly, the two upper ones hanging down over the others
    hold(
      leg,
      laid,
      py - (hind ? 0.84 : 0.8) * len,
      pz + ((hind ? ASLEEP.hind : ASLEEP.fore) + odd * over * 0.07) * len,
      0.25,
      0.7,
      odd === over ? -ASLEEP.down * len : 0,
    );
    if (up > 0)
      hold(
        leg,
        up,
        (AT_EAR.y + stroke) * legLength,
        joints[LEGS[0]][2] + (AT_EAR.z + stroke) * legLength,
        AT_EAR.a3,
        AT_EAR.a4,
        AT_EAR.out * legLength * sstep(0.6, 1, up),
      );
    // stretching, the forepaws slide out along the ground
    if (!hind) hold(leg, stretching, 0, rigLeg.fz + 0.34 * legLength + odd * 0.02 * legLength, -0.5, 0);
    // a spring: the forelegs thrown forward, the hind legs trailing
    if (hind) hold(leg, reach, py - 0.5 * len, pz - 0.82 * len, 0.5, 0.9);
    else hold(leg, reach, py - 0.42 * len, pz + 0.78 * len + odd * 0.05 * len, -0.25, 0.3);
    // on its back: the legs folded and pawing at the air over it, the forelegs at what pins it
    const paw = Math.sin(t * 9 + k * 1.9 + a.seed * 7);
    if (hind) hold(leg, back, py - (0.5 + 0.1 * paw) * len, pz - 0.1 * len, -0.9, 1.1);
    else hold(leg, back, py - (0.45 + 0.12 * paw) * len, pz + (0.2 + 0.08 * paw) * len, -0.6, 1.0);
    // dead on its side: the legs lie loose
    if (hind) hold(leg, limp, py - 0.82 * len, pz - (0.25 + odd * 0.12) * len, 0.3, 0.6);
    else hold(leg, limp, py - 0.8 * len, pz + (0.3 + odd * 0.14) * len, 0.25, 0.7);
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
  if (curl > 0) {
    // bent round to a side: the forehand and the quarters each turned under it, and their legs with them
    bones[BONE.chest].quaternion.premultiply(_over.setFromAxisAngle(UP, over * CURLED.bend * curl));
    bones[BONE.hips].quaternion.premultiply(_over.setFromAxisAngle(UP, -over * CURLED.bend * curl));
    for (const k of [0, 1]) bones[LEGS[k]].quaternion.premultiply(_over.setFromAxisAngle(UP, over * CURLED.arms * curl));
  }
  if (laid > 0) {
    // it goes over about its own length, which comes to lie half its breadth over the ground
    const [root] = bones;
    root.position.y += (ASLEEP.high * Math.abs(rig.legs[0].px) - root.position.y) * laid;
    root.quaternion.premultiply(_over.setFromAxisAngle(AHEAD, over * ASLEEP.roll * laid));
  }

  // neck and head, kept level over whatever the body does
  const level = -(rig.pitch + bones[BONE.chest].rotation.x) * 0.8,
    nx = state[NECK_X],
    ny = state[NECK_Y],
    nod = brisk * headNod(rig.gait, rig.ph, 0.03, 0.04) + 0.012 * breath,
    shake = worry ? Math.sin(t * 29) * 0.4 * worry : 0;
  const nosing = hail * Math.sin(t * TAU * 1.3) * Math.sin(t * 1.9),
    bow =
      nx + 0.45 * hail + 0.1 * nosing + 0.3 * scratching + 1.2 * sniffing + 0.2 * sniffing * habit.beat - 0.5 * stretching + 0.35 * shaking,
    turn = ny * (1 - scratching) - over * ASLEEP.neck * laid + over * CURLED.neck * curl + habit.side * (0.85 * looking + 0.9 * scratching),
    twist = 0.4 * shaking * habit.beat - habit.side * 0.5 * scratching;
  if (bones[BONE.neck3])
    for (let i = 0; i < 3; i++)
      bones[i > 1 ? BONE.neck3 : BONE.neck + i].rotation.set(
        (level + bow) * NECK[i] + (i ? 0 : nod),
        turn * 0.24 + shake * 0.2,
        twist * 0.35,
      );
  else {
    bones[BONE.neck].rotation.set(level * 0.6 + nx * 0.6 + nod, ny * 0.35 + shake * 0.3, 0);
    bones[BONE.neck2].rotation.set(level * 0.4 + nx * 0.4, ny * 0.35 + shake * 0.3, 0);
  }
  steadyNeck(rig, bones[BONE.neck]);
  bones[BONE.head].rotation.set(
    -nx * 0.45 - 0.6 * hail - nod * 0.5 + 0.25 * limp - 0.45 * sniffing + 0.12 * sniffing * habit.beat - 0.3 * stretching,
    turn * 0.4 + shake * 0.5,
    shake * 0.3 + ny * 0.12 + rig.breed.tilt + twist * 0.6 + habit.side * 0.2 * looking,
  );
  const yawn = stretching * sstep(0.6, 1, stretching);
  const open = Math.max(state[JAW], 0.75 * yawn);
  bones[BONE.jaw].rotation.x = open - (rig.gape ?? 0) * SHUT;
  setTongue(rig, state[TONGUE], open, Math.sin(t * PANTS));
  // lips lifted off the teeth, ears laid back, hackles up
  const snarl = state[SNARL],
    lip = joints[BONE.lip],
    head = joints[BONE.head],
    crest = joints[BONE.crest],
    chest = joints[BONE.chest];
  bones[BONE.lip].position.set(
    lip[0] - head[0],
    lip[1] - head[1] + (snarl * 0.02 + (dead ? 0 : NOSE_LIFT * Math.max(sniffing, noseWorks(t, a.seed)))) * rig.breed.head * legLength,
    lip[2] - head[2],
  );
  bones[BONE.crest].position.set(0, crest[1] - chest[1] + snarl * 0.045 * legLength, crest[2] - chest[2] + snarl * 0.02 * legLength);
  const flop = 0.5 * shaking * Math.sin(t * TAU * 4.6 - 0.8); // the ears follow the head as it shakes
  for (const side of [0, 1]) {
    // each turns by itself to what it hears; a hanging one hardly does
    const out = side ? -1 : 1,
      hears = dead ? 0 : Math.max(0, 1 - Math.abs(state[EARS])) * 0.3 * earHears(t, a.seed, side),
      flick = dead ? 0 : 0.2 * earFlicks(t, a.seed, side);
    bones[side ? BONE.earR : BONE.earL].rotation.set(-0.9 * state[EARS] + flick, -out * hears, out * 0.25 * state[EARS] + flop);
  }
  _eyes.t = t;
  _eyes.seed = a.seed;
  _eyes.ahead = look === null ? 0 : EYES_LEAD * (look - state[NECK_Y]);
  _eyes.ease = calm && ease > 0 ? 1 : 0;
  _eyes.doze = dead ? 0.45 : Math.max(0.8 * yawn, 0.7 * shaking, laid, curl, 0.3 * lie * (calm ? 1 : 0));
  _eyes.still = dead;
  setEyes(rig, _eyes);
  // the tail: streaming behind at a run, up when it threatens, tucked when it cowers; it sways, each joint after the last
  const lift = state[TAIL] + 0.35 * stretching + 0.25 * glad,
    sway = (0.16 * (1 - run) + 0.08) * (1 - limp),
    beat = t * 1.7 + a.seed * 20,
    joints4 = bones[BONE.tail4] ? 4 : 3;
  for (let i = 0; i < joints4; i++)
    bones[i > 2 ? BONE.tail4 : BONE.tail + i].rotation.set(
      lift * (i ? 0.25 : 0.7) + 0.06 * run * Math.sin(rig.ph * TAU - i),
      sway * ((1 - brisk) * Math.sin(beat - i * 0.9) + brisk * Math.sin(rig.ph * TAU - i * 0.7)) * (1 + i * 0.4) +
        0.3 * glad * Math.sin(t * 13 - i * 0.7) * (1 + 0.3 * i) +
        over * (LYING.round * lie * (1 - laid) * (1 - curl) + ASLEEP.tail * laid - CURLED.tail * curl),
      0.15 * shaking * habit.beat,
    );
  if (!bones[BONE.neck3]) return 0;
  slideBlades(rig);
  const hard = Math.max(run, panting);
  swellRibs(rig, SWELL * (1 - limp) * ((1 - hard) * breath + 0.8 * run * Math.sin(rig.ph * TAU) + 0.7 * panting * Math.sin(t * PANTS)));
  return 0;
}

export { caninePose };
