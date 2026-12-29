/**
 * A horse's bearing on top of its gait (motion/animals/quadruped.js moves the legs): the neck that nods with the walk, leads rein turns and
 * reaches out at a gallop, asynchronous ears that swivel and flick, a multi-joint tail that swishes and streams, a hind leg rested
 * with settled hip weight at a halt; and the moments of its stride as plain geometry, for the hundreds of a troop.
 *
 * ```js
 * const horse = rigHorseAtOnce(material, { hex: 0x6a4a30, build: 'horse', detail: [1, 0] });
 * horsePose(horse, dt, seconds, 1.4); // each frame, at a walk: metres a second
 * ```
 *
 * @level part
 * @need a horse that nods as it walks, turns its ears, grazes and lies down
 * @module
 */

import * as THREE from 'three';
import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';
import { solveEquineBearing } from '../bodies/action-dynamics.js';
import { setEyes } from './creature-eyes.js';
import { swayCreature, twitchSkin } from './creature-sway.js';
import { spansOf } from './herd-feet.js';
import { hoofedEase } from './hoofed-ease.js';
import { HORSE_LIE_SECONDS, looseLeg, poseHorseAction } from './horse-action.js';
import { stepRig } from './quadruped.js';
import { BONE } from './quadruped-rig.js';
import { DUTY, FALL, headNod } from './quadruped-gaits.js';
import { visitSkinnedVertices } from '../bodies/skin-vertices.js';
import { steadyNeck } from './trunk-sway.js';

const TURN = 32, // steps of the clock between two yields of a cast
  NECK = 0, // the channels of a horse's bearing, each eased towards its target
  TAIL = 1,
  EARS = 2,
  REST = 3,
  DOWN = 4,
  GRAZE = 5,
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null },
  _manner = {
    dy: 0,
    dz: 0,
    pitch: 0,
    roll: 0,
    yaw: 0,
    twist: 0,
    hips: 0,
    chest: 0,
    legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, w: 0 })),
  },
  _now = { dt: 0, time: 0, run: 0, shake: 0, fallen: 0 },
  _eyes = { t: 0, seed: 0, ahead: 0, ease: 0, doze: 0, still: false, bowed: 0 },
  EYES_LEAD = 0.35, // how far the eyes go to a sound before the head has followed the ears there
  DROWSY = 0.22, // how far the lids hang of one that rests a leg,
  DEAD_LIDS = 0.45, // and of a dead one
  _equineParams = {
    timeSeconds: 0,
    seed: 1,
    still: 1,
    brisk: 0,
    run: 0,
    stridePhase: 0,
    yawRate: 0,
    turnLead: 0,
    restWeight: 0,
    restSide: 1,
  },
  NOD = 0.085, // how far the neck goes up and down with each step of a walk, radians, where its kind does not say,
  BOUND = 0.04; // and with each stride of a canter or a gallop

/**
 * A beast's own draws, taken once: a ridden one's come of its rider's, so that a ride, and a fall from it, is the same each time it is
 * played; one that nobody rides draws its own.
 * @param {object} rig Its rig: `seed` is written, and where its stride begins when its maker did not say.
 * @param {object|null} rider Who rides it, with a `seed` of 0 to 1.
 * @returns {number} Its seed, 0 to 100.
 */
function drawOwn(rig, rider) {
  if (rider?.seed === undefined) return (rig.seed = Math.random() * 100);
  if (rig.o.phase === undefined) rig.ph = (rider.seed * 7.39) % 1; // not in step with what else goes by the rider's draw
  return (rig.seed = rider.seed * 100);
}

/**
 * Poses a horse or another four-legged beast from where it stands.
 * @param {object} horse The rig and mesh. `down`, `graze` and `pull` (how
 *   hard it leans into a collar or a yoke as it goes) are optional weights in 0 to 1; `look`, how far its neck is turned to what it watches, to the left above 0.
 * @param {number} dt Frame step in seconds.
 * @param {number} t World time in seconds.
 * @param {number} speed Metres per second.
 * @param {object|null} [a] The rider, when the horse is attached to its figure.
 * @param {function(number, number): number|null} [ground] Height in metres under the hooves of a ridden or cued horse.
 * @param {object|null} [action] A scene cue layered over the regular gait.
 * @returns {number} How far the saddle has risen this frame, in metres.
 */
function horsePose(horse, dt, t, speed, a = null, ground = null, action = null) {
  const rig = horse.rig,
    bones = rig.bones,
    state = horse.s,
    manner = _manner,
    frame = _frame,
    elements = horse.mesh.matrixWorld.elements,
    seed = rig.seed ?? drawOwn(rig, a),
    near = !a || !a.hi || a.hi.visible;
  if (horse.mesh.geometry !== (near ? horse.near : horse.far)) horse.mesh.geometry = near ? horse.near : horse.far; // the far skin from a distance, as its rider's
  frame.x = a ? a.x : elements[12];
  frame.y = a ? a.y : elements[13];
  frame.z = a ? a.z : elements[14];
  frame.yaw = a ? a.yaw : Math.atan2(elements[8], elements[10]);
  frame.s = Math.hypot(elements[0], elements[1], elements[2]) || 1;
  frame.ground = (a ? a.fixY === null : action !== null) ? ground : null;
  const u = rig.u,
    brisk = sstep(0.04, 0.5, u),
    run = sstep(1.2, 2.4, u),
    still = 1 - brisk,
    halted = 1 - sstep(0.02, 0.05, u), // its feet stand: however slow it walks, they go by its gait
    down = horse.down || 0,
    wheeling = Math.abs(a ? a.spin || rig.yawRate : rig.yawRate) > 0.35 ? 1 : 0,
    easy = Math.min(1, dt * 4);
  state[NECK] +=
    ((horse.sway ? 0.4 : 0.22) * run - 0.1 * sstep(0.6, 1.1, u) * (1 - run) + 0.1 * still * Math.sin(t * 0.21 + seed) - state[NECK]) * easy;
  state[TAIL] += (0.75 * run + 0.2 * brisk - state[TAIL]) * easy;
  state[EARS] += (0.6 * run - state[EARS]) * easy;
  state[REST] +=
    ((halted === 1 && !wheeling && Math.sin(t * 0.11 + seed * 3) > 0.2 ? 1 : 0) - state[REST]) *
    Math.min(1, dt * (halted === 1 ? 1.5 : 25));
  state[DOWN] += (down - state[DOWN]) * Math.min(1, dt * 6);
  state[GRAZE] += ((horse.graze || 0) * still * (1 - wheeling) - state[GRAZE]) * Math.min(1, dt * 2);

  // Alternate which hind leg rests across slow idle cycles so standing horses shift weight over time.
  const restCycle = Math.floor((t * 0.11 + seed * 3 + Math.PI / 2) / TAU),
    lazy = (restCycle + (seed > 50 ? 1 : 0)) % 2 ? 2 : 3,
    restSide = lazy === 2 ? -1 : 1;

  _equineParams.timeSeconds = t;
  _equineParams.seed = seed;
  _equineParams.still = still;
  _equineParams.brisk = brisk;
  _equineParams.run = run;
  _equineParams.stridePhase = rig.ph;
  _equineParams.yawRate = a ? a.spin || rig.yawRate : rig.yawRate;
  _equineParams.turnLead = a && !Number.isNaN(a.turn) ? cycleDelta(a.yaw, a.turn, TAU) : 0;
  _equineParams.restWeight = state[REST];
  _equineParams.restSide = restSide;
  const bearing = solveEquineBearing(_equineParams);

  const ease = hoofedEase(seed, t, halted * (1 - state[DOWN]), state[GRAZE]),
    pull = (horse.pull || 0) * (0.35 + 0.65 * brisk) * (1 - run) * (1 - state[DOWN]); // it leans on a load that stands too, and at a gallop there is none

  if (horse.look) ease.head = horse.look; // to what it is told to watch, in place of what it hears

  // At a halt a horse rests one hind leg on its toe with settled hip weight; fallen, its legs lie loose.
  manner.dy = -0.02 * rig.leg * state[REST];
  manner.roll = bearing.hipRoll * (1 - state[DOWN]);
  manner.yaw = manner.twist = 0;
  // into its collar: the weight before the forefeet, the breast low, the quarters driving
  manner.dy -= 0.03 * rig.leg * pull;
  manner.dz = 0.06 * rig.leg * pull;
  manner.pitch = 0.055 * pull;
  for (let k = 0; k < 4; k++) {
    const leg = manner.legs[k],
      rigLeg = rig.legs[k];
    leg.w = 0;
    if (k === lazy && state[REST] > 0.01) {
      leg.w = state[REST];
      leg.y = 0.008 * rig.leg;
      leg.z = rigLeg.fz + 0.015 * rig.leg;
      leg.a3 = 0.06;
      leg.a4 = 0.45;
    }
    if (state[DOWN] > 0.01) {
      leg.w = state[DOWN];
      looseLeg(leg, rig, k);
    }
  }
  if (rig.o.graze && state[GRAZE] > 0.01) {
    // cattle reach the grass with one forefoot a step before the other and the forehand let down over them
    const { step, bow } = rig.o.graze,
      low = state[GRAZE] * (1 - state[DOWN]) * halted,
      k = seed % 2 > 1 ? 1 : 0;
    manner.pitch += bow * low;
    for (let i = 0; i < 2; i++) {
      const leg = manner.legs[i],
        ahead = (i === k ? 1 : -0.45) * step * rig.leg;
      if (leg.w > low) continue;
      leg.w = low;
      leg.y = 0;
      leg.z = rig.legs[i].fz + ahead;
      leg.a3 = -ahead / rig.leg;
      leg.a4 = 0.4 * leg.a3;
    }
  }
  const neckCue = action ? poseHorseAction(manner, rig, action, t, still) : 0;
  stepRig(rig, frame, dt, manner);

  // Neck and head: level over the body's rocking, nodding with stride and breath, leading rein turns, reaching out at a gallop.
  const level = -(rig.pitch + bones[BONE.chest].rotation.x) * 0.75,
    nod = brisk * headNod(rig.gait, rig.ph, rig.o.nod ?? NOD, BOUND, rig.o.nodWith),
    low = state[GRAZE],
    awake = 1 - state[DOWN],
    freeHead = (1 - low) * awake,
    neck = (state[NECK] + 0.34 * pull * (horse.sway ? 1 : 0.5)) * (1 - low), // its idle nod would push a lowered muzzle through the ground
    bend = horse.grazeBend,
    share = bones[BONE.neck3] ? 0.5 : 1; // a neck of three bones bends its upper half at two of them
  bones[BONE.neck].rotation.set(
    level * 0.6 + neck * 0.7 + nod + bearing.neckPitch * freeHead + 0.5 * state[DOWN] + bend[0] * low + neckCue,
    (bearing.neckYaw + 0.4 * ease.head) * freeHead + manner.yaw,
    manner.twist * 0.35,
  );
  bones[BONE.neck2].rotation.set(
    (level * 0.4 + neck * 0.3 + nod * 0.5 + bearing.neck2Pitch * freeHead) * share + bend[1] * low,
    (bearing.neck2Yaw * (0.5 + 0.5 * freeHead) + 0.35 * ease.head * awake) * share + manner.yaw * share,
    manner.twist * 0.7 * share,
  );
  steadyNeck(rig, bones[BONE.neck]);
  if (bones[BONE.neck3])
    bones[BONE.neck3].rotation.set(
      (level * 0.4 + neck * 0.3 + nod * 0.5 + bearing.neck2Pitch * freeHead) * share + bend[3] * low,
      (bearing.neck2Yaw * (0.5 + 0.5 * freeHead) + 0.35 * ease.head * awake) * share + manner.yaw * share,
      manner.twist * 0.7 * share,
    );
  bones[BONE.head].rotation.set(
    // at the grass the muzzle is drawn in with each mouthful it tears off
    -neck * (horse.sway ? 0.9 + 0.35 * run : 0.9) -
      nod * 0.8 +
      bearing.headPitch * freeHead +
      (bend[2] + 0.09 * ease.tug) * low +
      0.16 * ease.stamp,
    bearing.headYaw * (0.4 + 0.6 * freeHead) + 0.4 * ease.head * awake + manner.yaw,
    bearing.headRoll * freeHead + manner.twist * 0.5 + 0.12 * ease.side * ease.stamp,
  );
  if (low > 0.6) bones[BONE.jaw].rotation.set(0.02 + 0.12 * ease.jaw * awake, (horse.cud ? 0.08 : 0.05) * ease.grind * awake, 0);
  else if (horse.cud) {
    // a spell of chewing and a spell of none, the lower jaw going round from one side
    const chew = (0.25 + 0.75 * still) * awake * sstep(-0.25, 0.1, Math.sin(t * 0.09 + seed * 2.1)),
      beat = t * 6.6 + seed;
    bones[BONE.jaw].rotation.set(0.02 + chew * 0.05 * (1 + Math.cos(beat)), chew * 0.085 * Math.sin(beat), 0);
  } else bones[BONE.jaw].rotation.set(0.03 + 0.04 * still * sstep(0.7, 1, Math.sin(t * 0.7 + seed)) * (0.5 + 0.5 * Math.sin(t * 6)), 0, 0);

  // Ears: asynchronous listening swivels and independent flicks, both round to a sound, laid back at a gallop and for a fly at the face.
  const heard = 1 - 0.7 * Math.min(1, Math.abs(ease.ears) * 2), // one that listens holds them still
    shy = 0.7 * ease.stamp;
  bones[BONE.earL].rotation.set(-state[EARS] - shy + bearing.earLeftPitch * awake * heard, ease.ears, bearing.earLeftRoll * awake * heard);
  bones[BONE.earR].rotation.set(
    -state[EARS] - shy + bearing.earRightPitch * awake * heard,
    ease.ears,
    bearing.earRightRoll * awake * heard,
  );

  _eyes.t = t;
  _eyes.seed = seed * 0.01;
  _eyes.ahead = EYES_LEAD * ease.ears - 0.5 * ease.head;
  _eyes.ease = state[REST];
  _eyes.still = state[DOWN] > 0.5;
  _eyes.doze = _eyes.still ? DEAD_LIDS : Math.max(DROWSY * state[REST], 0.8 * ease.stamp); // and nearly shut against a fly at the face
  _eyes.bowed =
    rig.pitch + bones[BONE.chest].rotation.x + bones[BONE.neck].rotation.x + bones[BONE.neck2].rotation.x + bones[BONE.head].rotation.x;
  if (bones[BONE.neck3]) _eyes.bowed += bones[BONE.neck3].rotation.x;
  setEyes(rig, _eyes);

  // Tail: carried out behind at speed, phase-lagged wave swishing across its three segments.
  // With the body down on the ground, or reared up over its hocks, the tail lies out behind and swishes little: swept far aside, its tip
  // would go into the ground.
  const laid = horse.sway ? clamp((-rig.y / rig.leg - 0.28) * 4, 0, 1) * awake : 0,
    swish = awake * (1 - 0.75 * laid),
    slap = ease.side * ease.slap * swish; // round to the flank a fly is on
  bones[BONE.tail].rotation.set(state[TAIL] * 0.55, bearing.tailYaw0 * swish, 0.3 * slap);
  bones[BONE.tail + 1].rotation.set(state[TAIL] * 0.4 + 0.05 * run * Math.sin(rig.ph * TAU), bearing.tailYaw1 * swish, 0.4 * slap);
  bones[BONE.tail + 2].rotation.set(state[TAIL] * 0.25, bearing.tailYaw2 * swish, 0.45 * slap);
  if (horse.sway) {
    bones[BONE.tail].rotation.x += 0.35 * laid + 0.7 * Math.max(0, -rig.pitch);
    bones[BONE.tail + 1].rotation.x += 0.6 * laid;
    bones[BONE.tail + 2].rotation.x += 0.35 * laid;
    bones[BONE.tail4].rotation.set(state[TAIL] * 0.1 + 0.1 * laid, bearing.tailYaw2 * 0.8 * swish, 0);
    _now.dt = dt;
    _now.time = t;
    _now.run = run;
    _now.shake = manner.twist;
    _now.fallen = state[DOWN];
    swayCreature(rig, horse, _now);
    twitchSkin(rig, ease);
  }
  return rig.y * frame.s;
}

/**
 * A beast's skin as it stands posed now, as plain geometry of its own.
 *
 * @param {object} horse The beast's figure.
 * @param {THREE.BufferGeometry} [src=horse.far] The skin to cast: the far one, or its near one.
 * @returns {THREE.BufferGeometry} The pose as plain geometry.
 */
function castBeast(horse, src = horse.far) {
  const count = src.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Int8Array(count * 3);
  visitSkinnedVertices(horse.mesh, src, (i, x, y, z, nx, ny, nz) => {
    const at = i * 3;
    pos[at] = x;
    pos[at + 1] = y;
    pos[at + 2] = z;
    nor[at] = Math.round(nx * 127);
    nor[at + 1] = Math.round(ny * 127);
    nor[at + 2] = Math.round(nz * 127);
  });
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true));
  geo.setAttribute('color', src.attributes.color);
  for (const name of ['aTag', 'aRest', 'aLeg']) if (src.attributes[name]) geo.setAttribute(name, src.attributes[name]);
  if (src.index) geo.setIndex(src.index);
  return geo;
}

const MOST_STEPS = 2400; // of an animal that never comes to the moment waited for

/**
 * Moves an animal on to a moment of its stride.
 *
 * @param {{ ph: number }} rig Its rig; `ph` is the share of the stride it is at, which wraps at 1.
 * @param {number} share The share of the stride to stop at, 0 to 1.
 * @param {() => void} advance Moves it one step.
 */
function strideTo(rig, share, advance) {
  const ahead = () => (rig.ph - share + 1.5) % 1 >= 0.5;
  for (let step = 0; step < MOST_STEPS && ahead(); step++) advance();
  for (let step = 0; step < MOST_STEPS && !ahead(); step++) advance();
}
/**
 * Makes a row of moments run round without a seam. Ears and tail go by the clock and not by the stride, so a stride later a beast is not
 * quite as it was: what it is off by is shared out over the row.
 *
 * @param {Array<THREE.BufferGeometry | THREE.BufferGeometry[]>} frames The moments, each one skin or several; changed in place.
 * @param {THREE.BufferGeometry | THREE.BufferGeometry[]} again The first moment, one round later.
 */
function closeRound(frames, again) {
  const skins = [again].flat(),
    first = [frames[0]].flat();
  skins.forEach((late, skin) => {
    // a skin drawn at two distances is one geometry
    if (skins.indexOf(late) < skin) return;
    const from = first[skin].attributes.position.array,
      off = late.attributes.position.array.map((at, i) => at - from[i]);
    frames.forEach((frame, k) => {
      const points = [frame].flat()[skin].attributes.position.array;
      for (let i = 0; i < points.length; i++) points[i] -= (off[i] * k) / frames.length;
    });
  });
}

/**
 * What a herd has to know of its kind's walk to set each foot down by itself (motion/animals/herd-feet.js), in the units of its skeleton.
 *
 * @param {object} rig The beast's rig, at its cast walk.
 * @param {number[][]} places How far forward each foot is at each moment of the stride.
 * @returns {import('./herd-feet.js').HerdWalk}
 */
function feetOf(rig, places) {
  const { gait, legs } = rig;
  const walk = {
    high: rig.leg,
    home: legs.map(foot => [foot.fx, foot.fz]),
    falls: Array.from(gait.now.subarray(FALL, FALL + 4)),
    duty: Array.from(gait.now.subarray(DUTY, DUTY + 2)),
    places: legs.map((_, k) => places.map(moment => moment[k])),
  };
  return { ...walk, spans: spansOf(walk) };
}

/**
 * A horse's stride at `speed` (metres a second) caught at `n` even moments, each a plain geometry, with how far one stride carries
 * it: for a marching troop, which draws hundreds of horses from a handful of such moments (animal-troop-cast.js). At speed 0, one
 * geometry of the horse standing; with `down`, one of it fallen. cast(H): what is kept of each moment (its far skin, castBeast).
 * With each moment, what its rider sits: how far the back has risen (metres), how far it has pitched (radians) and the stride's
 * phase there (0 to 1), as a ridden horse gives them. `round`: the last moment is made to lead into the first (`closeRound`), for a stride
 * played over and over. `feet`: where its feet are in it (`feetOf`). This and the two below are generators, done in steps (runtime/frames/in-steps.js).
 */
function* strideFrames(horse, speed, n, { down = false, cast = castBeast, round = false } = {}) {
  const STEP = 1 / 240,
    rig = horse.rig,
    mesh = horse.mesh,
    frames = [],
    rises = [],
    pitches = [],
    phases = [],
    feet = [];
  let z = 0,
    t = 0,
    rise = 0;
  const advance = () => {
    z += speed * STEP;
    t += STEP;
    mesh.position.set(0, 0, z);
    mesh.updateMatrixWorld(true);
    rise = horsePose(horse, STEP, t, speed);
  };
  const catchMoment = () => {
    frames.push(cast(horse));
    rises.push(rise);
    pitches.push(rig.pitch);
    phases.push(rig.ph);
    feet.push(rig.legs.map(leg => leg.z));
  };
  horse.down = down ? 1 : 0;
  rig.px = null;
  // long enough to settle into the gait
  for (let i = 0; i < 720; i++) {
    if (i % TURN === 0) yield;
    advance();
  }
  if (!speed) catchMoment();
  else {
    for (let k = 0; k < n; k++) {
      strideTo(rig, k / n, advance);
      catchMoment();
      yield;
    }
    if (round) {
      strideTo(rig, 0, advance);
      closeRound(frames, cast(horse));
    }
  }
  horse.down = 0;
  mesh.position.set(0, 0, 0);
  return { frames, rises, pitches, phases, stride: rig.stride, feet: speed ? feetOf(rig, feet) : null };
}

/**
 * A beast's geometries for a crowd's herd (animal-herd-cast.js): standing with its head at `steps` + 1 even heights from up to down at
 * the grass, and the moments of its walk at `speed` (metres a second), cast as strideFrames says.
 *
 * @param {object} horse The beast's figure.
 * @returns {Generator<void, { heads: object[], walk: object }>} Its value at the end: the poses.
 */
function* herdFrames(horse, speed, moments, steps = 4, cast = castBeast) {
  const state = horse.s,
    heads = [],
    shut = new Map();
  horse.graze = 1;
  horse.rig.px = null;
  horse.mesh.position.set(0, 0, 0);
  horse.mesh.updateMatrixWorld(true);
  let t = 0;
  for (let i = 0; i < 400; i++) horsePose(horse, 1 / 60, (t += 1 / 60), 0); // settled at graze: its weight off a hind leg
  for (let k = 0; k <= steps; k++) {
    state[GRAZE] = k / steps;
    yield;
    horsePose(horse, 0, t, 0); // no time passes: only the head goes down
    heads.push(cast(horse));
    if (cast.shut && (k === 0 || k === steps)) shut.set(k, cast.shut());
  }
  horse.graze = 0;
  state[GRAZE] = 0;
  const walk = yield* strideFrames(horse, speed, moments, { cast, round: true });
  return { heads: Object.assign(heads, { shut }), walk };
}

/**
 * A horse, or one of the cattle, going down to lie with its legs folded under it, in `steps` even moments from standing, for a crowd's
 * herd.
 *
 * @param {object} horse The beast's figure.
 * @param {Function} [cast=castBeast] Casts it as it stands posed.
 * @returns {Generator<void, object[]>} Its value at the end: the poses, from standing to lying.
 */
function* lyingFrames(horse, steps, cast = castBeast) {
  horse.rig.px = null;
  horse.mesh.position.set(0, 0, 0);
  horse.mesh.updateMatrixWorld(true);
  const frames = [],
    action = { kind: 'lie', time: 0 };
  let t = 0;
  for (let i = 0; i < 120; i++) horsePose(horse, 1 / 60, (t += 1 / 60), 0);
  for (let k = 0; k <= steps; k++) {
    yield;
    action.time = (HORSE_LIE_SECONDS * k) / steps;
    horsePose(horse, 0, t, 0, null, null, action);
    frames.push(cast(horse));
  }
  if (cast.shut) frames.shut = new Map([[steps, cast.shut()]]);
  horse.rig.px = null;
  return frames;
}

export { castBeast, closeRound, feetOf, herdFrames, lyingFrames, horsePose, strideFrames, strideTo };
