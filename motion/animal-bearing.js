import * as THREE from 'three';
import { cycleDelta } from '../math/periodic.js';
import { TAU, sstep } from '../math/scalar.js';
import { solveEquineBearing } from './action-dynamics.js';
import { poseHorseAction } from './horse-action.js';
import { BONE, stepRig } from './quadruped.js';
import { visitSkinnedVertices } from './skin-vertices.js';

// ════════════════════════════════════════════════════════════════════════
//  A horse's bearing on top of its gait (motion/quadruped.js moves the legs): the neck that nods with the walk, leads
//  rein turns and reaches out at a gallop, asynchronous ears that swivel and flick, a multi-joint tail that swishes and
//  streams, a hind leg rested with settled hip weight at a halt; and the moments of its stride as plain geometry, for the
//  hundreds of a troop.
// ════════════════════════════════════════════════════════════════════════
const NECK = 0, // the channels of a horse's bearing, each eased towards its target
  TAIL = 1,
  EARS = 2,
  REST = 3,
  DOWN = 4,
  GRAZE = 5,
  GRAZE_BEND = [1.15, 0.6, -0.6], // how far the neck, its upper half and the head bend to bring a horse's muzzle to the grass (H.grazeBend for another beast)
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null },
  _manner = { dy: 0, dz: 0, pitch: 0, roll: 0, hips: 0, chest: 0, legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, w: 0 })) },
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
  };

/**
 * Poses a horse or another four-legged beast from where it stands.
 * @param {object} H The rig and mesh. `down` and `graze` are optional weights in 0 to 1.
 * @param {number} dt Frame step in seconds.
 * @param {number} t World time in seconds.
 * @param {number} speed Metres per second.
 * @param {object|null} [a] The rider, when the horse is attached to its figure.
 * @param {function(number, number): number|null} [ground] Height in metres under the hooves of a ridden or cued horse.
 * @param {object|null} [action] A scene cue layered over the regular gait.
 * @returns {number} How far the saddle has risen this frame, in metres.
 */
function horsePose(H, dt, t, speed, a = null, ground = null, action = null) {
  const Q = H.rig,
    B = Q.bones,
    S = H.s,
    M = _manner,
    F = _frame,
    e = H.mesh.matrixWorld.elements,
    seed = Q.seed ?? (Q.seed = Math.random() * 100),
    near = !a || !a.hi || a.hi.visible;
  if (H.mesh.geometry !== (near ? H.near : H.far)) H.mesh.geometry = near ? H.near : H.far; // the far skin from a distance, as its rider's
  F.x = a ? a.x : e[12];
  F.y = a ? a.y : e[13];
  F.z = a ? a.z : e[14];
  F.yaw = a ? a.yaw : Math.atan2(e[8], e[10]);
  F.s = Math.hypot(e[0], e[1], e[2]) || 1;
  F.ground = (a ? a.fixY === null : action !== null) ? ground : null;
  const u = Q.u,
    brisk = sstep(0.04, 0.5, u),
    run = sstep(1.2, 2.4, u),
    still = 1 - brisk,
    down = H.down || 0,
    wheeling = Math.abs(a ? a.spin || Q.yawRate : Q.yawRate) > 0.35 ? 1 : 0,
    easy = Math.min(1, dt * 4);
  S[NECK] += (0.22 * run - 0.1 * sstep(0.6, 1.1, u) * (1 - run) + 0.1 * still * Math.sin(t * 0.21 + seed) - S[NECK]) * easy;
  S[TAIL] += (0.75 * run + 0.2 * brisk - S[TAIL]) * easy;
  S[EARS] += (0.6 * run - S[EARS]) * easy;
  S[REST] += ((still > 0.9 && !wheeling && Math.sin(t * 0.11 + seed * 3) > 0.2 ? 1 : 0) - S[REST]) * Math.min(1, dt * 1.5);
  S[DOWN] += (down - S[DOWN]) * Math.min(1, dt * 6);
  S[GRAZE] += ((H.graze || 0) * still * (1 - wheeling) - S[GRAZE]) * Math.min(1, dt * 2);

  // Alternate which hind leg rests across slow idle cycles so standing horses shift weight over time.
  const restCycle = Math.floor((t * 0.11 + seed * 3 + Math.PI / 2) / TAU),
    lazy = (restCycle + (seed > 50 ? 1 : 0)) % 2 ? 2 : 3,
    restSide = lazy === 2 ? -1 : 1;

  _equineParams.timeSeconds = t;
  _equineParams.seed = seed;
  _equineParams.still = still;
  _equineParams.brisk = brisk;
  _equineParams.run = run;
  _equineParams.stridePhase = Q.ph;
  _equineParams.yawRate = a ? a.spin || Q.yawRate : Q.yawRate;
  _equineParams.turnLead = a && !Number.isNaN(a.turn) ? cycleDelta(a.yaw, a.turn, TAU) : 0;
  _equineParams.restWeight = S[REST];
  _equineParams.restSide = restSide;
  const eq = solveEquineBearing(_equineParams);

  // At a halt a horse rests one hind leg on its toe with settled hip weight; fallen, its legs lie loose.
  const joints = Q.joints;
  M.dy = -0.02 * Q.leg * S[REST];
  M.roll = eq.hipRoll * (1 - S[DOWN]);
  M.dz = M.pitch = 0;
  for (let k = 0; k < 4; k++) {
    const leg = M.legs[k],
      L = Q.legs[k],
      len = L.len[0] + L.len[1] + L.len[2];
    leg.w = 0;
    if (k === lazy && S[REST] > 0.01) {
      leg.w = S[REST];
      leg.y = 0.008 * Q.leg;
      leg.z = L.fz + 0.015 * Q.leg;
      leg.a3 = 0.06;
      leg.a4 = 0.45;
    }
    if (S[DOWN] > 0.01) {
      leg.w = S[DOWN];
      leg.y = joints[L.bone][1] - 0.78 * len;
      leg.z = joints[L.bone][2] + (L.hind ? -0.3 : 0.34) * len + (k % 2 ? 0.1 : -0.06) * len;
      leg.a3 = L.hind ? 0.35 : 0.5;
      leg.a4 = 0.6;
    }
  }
  const neckCue = action ? poseHorseAction(M, Q, action, t, still) : 0;
  stepRig(Q, F, dt, M);

  // Neck and head: level over the body's rocking, nodding with stride and breath, leading rein turns, reaching out at a gallop.
  const level = -(Q.pitch + B[BONE.chest].rotation.x) * 0.75,
    nod =
      brisk *
      (0.045 * (1 - sstep(0.55, 0.75, u)) * Math.sin(Q.ph * TAU * 2 + 0.6) + 0.07 * sstep(1.2, 1.5, u) * Math.sin(Q.ph * TAU + 2.2)),
    low = S[GRAZE],
    awake = 1 - S[DOWN],
    freeHead = (1 - low) * awake,
    bend = H.grazeBend || GRAZE_BEND;
  B[BONE.neck].rotation.set(
    level * 0.6 + S[NECK] * 0.7 + nod + eq.neckPitch * freeHead + 0.5 * S[DOWN] + bend[0] * low + neckCue,
    eq.neckYaw * freeHead,
    0,
  );
  B[BONE.neck2].rotation.set(
    level * 0.4 + S[NECK] * 0.3 + nod * 0.5 + eq.neck2Pitch * freeHead + bend[1] * low,
    eq.neck2Yaw * (0.5 + 0.5 * freeHead),
    0,
  );
  B[BONE.head].rotation.set(
    -S[NECK] * 0.9 - nod * 0.8 + eq.headPitch * freeHead + bend[2] * low,
    eq.headYaw * (0.4 + 0.6 * freeHead),
    eq.headRoll * freeHead,
  );
  B[BONE.jaw].rotation.x = 0.03 + 0.04 * still * sstep(0.7, 1, Math.sin(t * 0.7 + seed)) * (0.5 + 0.5 * Math.sin(t * 6));

  // Ears: asynchronous listening swivels and independent flicks, laid back at a gallop.
  B[BONE.earL].rotation.set(-S[EARS] + eq.earLeftPitch * awake, 0, eq.earLeftRoll * awake);
  B[BONE.earR].rotation.set(-S[EARS] + eq.earRightPitch * awake, 0, eq.earRightRoll * awake);

  // Tail: carried out behind at speed, phase-lagged wave swishing across its three segments.
  B[BONE.tail].rotation.set(S[TAIL] * 0.55, eq.tailYaw0 * awake, 0);
  B[BONE.tail + 1].rotation.set(S[TAIL] * 0.4 + 0.05 * run * Math.sin(Q.ph * TAU), eq.tailYaw1 * awake, 0);
  B[BONE.tail + 2].rotation.set(S[TAIL] * 0.25, eq.tailYaw2 * awake, 0);
  return Q.y * F.s;
}

// A beast's skin as it stands posed now, as plain geometry of its own.
function castBeast(H, src = H.far) {
  const count = src.attributes.position.count;
  const pos = new Float32Array(count * 3);
  const nor = new Int8Array(count * 3);
  visitSkinnedVertices(H.mesh, src, (i, x, y, z, nx, ny, nz) => {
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
  if (src.attributes.aTag) geo.setAttribute('aTag', src.attributes.aTag);
  if (src.index) geo.setIndex(src.index);
  return geo;
}

// A horse's stride at `speed` (metres a second) caught at `n` even moments, each a plain geometry, with how far one stride carries
// it: for a marching troop, which draws hundreds of horses from a handful of such moments (animal-troop-cast.js). At speed 0, one
// geometry of the horse standing; with `down`, one of it fallen. cast(H): what is kept of each moment (its far skin, castBeast).
// With each moment, what its rider sits: how far the back has risen (metres), how far it has pitched (radians) and the stride's
// phase there (0 to 1), as a ridden horse gives them.
function strideFrames(H, speed, n, down = false, cast = castBeast) {
  const STEP = 1 / 240,
    Q = H.rig,
    mesh = H.mesh,
    frames = [],
    rises = [],
    pitches = [],
    phases = [];
  let z = 0,
    t = 0,
    rise = 0;
  const advance = () => {
    z += speed * STEP;
    t += STEP;
    mesh.position.set(0, 0, z);
    mesh.updateMatrixWorld(true);
    rise = horsePose(H, STEP, t, speed);
  };
  const catchMoment = () => {
    frames.push(cast(H));
    rises.push(rise);
    pitches.push(Q.pitch);
    phases.push(Q.ph);
  };
  H.down = down ? 1 : 0;
  Q.px = null;
  for (let i = 0; i < 720; i++) advance(); // long enough to settle into the gait
  if (!speed) catchMoment();
  else
    for (let k = 0; k < n; k++) {
      // on to the moment the stride's phase reaches k / n (the phase wraps at 1)
      const ahead = () => (Q.ph - k / n + 1.5) % 1 >= 0.5;
      for (let guard = 0; guard < 2400 && ahead(); guard++) advance();
      for (let guard = 0; guard < 2400 && !ahead(); guard++) advance();
      catchMoment();
    }
  H.down = 0;
  mesh.position.set(0, 0, 0);
  return { frames, rises, pitches, phases, stride: (Q.gait.travel * Q.leg) / Q.gait.duty };
}

// A beast's geometries for a crowd's herd (animal-herd-cast.js): standing with its head at `steps` + 1 even heights from up to down at the
// grass, and the moments of its walk at `speed` (metres a second); cast as strideFrames says.
function herdFrames(H, speed, moments, steps = 4, cast = castBeast) {
  const S = H.s,
    heads = [];
  H.graze = 1;
  H.rig.px = null;
  H.mesh.position.set(0, 0, 0);
  H.mesh.updateMatrixWorld(true);
  let t = 0;
  for (let i = 0; i < 400; i++) horsePose(H, 1 / 60, (t += 1 / 60), 0); // settled at graze: its weight off a hind leg
  for (let k = 0; k <= steps; k++) {
    S[GRAZE] = k / steps;
    horsePose(H, 0, t, 0); // no time passes: only the head goes down
    heads.push(cast(H));
  }
  H.graze = 0;
  S[GRAZE] = 0;
  return { heads, walk: strideFrames(H, speed, moments, false, cast) };
}

export { castBeast, herdFrames, horsePose, strideFrames };
