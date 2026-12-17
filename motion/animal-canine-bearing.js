import { clamp, sstep, TAU } from '../math/scalar.js';
import { catPose } from './animal-cat-bearing.js';
import { BONE, LEGS, stepRig } from './quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A canine's bearing: what its body does on top of its gait (motion/quadruped.js moves the legs). It crouches before a
//  spring and stretches through it, sits, lies down, lies dead, is thrown on its back; its head goes to what holds its attention; its jaw
//  pants, snarls and bites; its ears, hackles and tail say the rest.
// ════════════════════════════════════════════════════════════════════════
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
  CHANNELS = 12,
  SIT_BACK = 0.78, // how far the back tips up when a dog sits, radians
  BACK_OVER_ROOT = 0.2, // how far the top of the back is over the body's root, in leg lengths
  _want = new Float32Array(CHANNELS),
  _manner = {
    dy: 0,
    dz: 0,
    pitch: 0,
    roll: 0,
    flip: 0,
    hips: 0,
    chest: 0,
    legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, w: 0 })),
  },
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null };

// Takes a foot off the ground towards a place of its own, by weight w; several such claims on one foot are averaged.
function hold(leg, w, y, z, a3, a4) {
  if (w <= 0) return;
  const k = w / (leg.w + w);
  leg.y += (y - leg.y) * k;
  leg.z += (z - leg.z) * k;
  leg.a3 += (a3 - leg.a3) * k;
  leg.a4 += (a4 - leg.a4) * k;
  leg.w = Math.min(1, leg.w + w);
}

// Where the head should turn to, as a turn of the neck to the side: towards the place it watches ({ x, z }), if it is in sight.
function gazeYaw(a, F) {
  if (!F) return null;
  const dx = F.x - a.x,
    dz = F.z - a.z;
  if (dx * dx + dz * dz < 2) return null;
  let dy = Math.atan2(dx, dz) - a.yaw;
  dy -= Math.round(dy / TAU) * TAU;
  return Math.abs(dy) < 1.9 ? clamp(dy, -1, 1) : null;
}

/**
 * Poses a canine for this frame, on top of its gait: crouching, springing, sitting, lying, lying dead, its head to what it
 * watches, its jaw, lips, ears, hackles and tail.
 * @param {object} a The animal: its rig (`canineRig`, with `u` its speed against its legs), group, place (x, y, z), yaw, seed,
 *   pose ('prowl', 'guard', 'strike', 'cower', 'sit', 'kneel', 'supine': thrown on its back, its legs pawing the air, or 'dead')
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
  if (a.rig?.isCat) return catPose(a, dt, t, blow, ground, watch);
  const Q = a.rig,
    B = Q.bones,
    joints = Q.joints,
    h = Q.leg,
    S = a.hs || (a.hs = new Float32Array(CHANNELS)),
    W = _want,
    M = _manner,
    pose = a.pose,
    dead = pose === 'dead',
    supine = pose === 'supine',
    wary = pose === 'prowl' || pose === 'guard' || pose === 'strike',
    fx = blow ? blow.w : 0,
    worry = blow ? blow.worry * fx : 0,
    run = sstep(0.9, 1.7, Q.u || 0),
    brisk = sstep(0.05, 0.6, Q.u || 0);
  W[CROUCH] = Math.max(pose === 'prowl' ? 0.35 : pose === 'cower' ? 0.6 : 0, blow ? blow.cr * fx : 0);
  W[SIT] = pose === 'sit' ? 1 : 0;
  W[LIE] = pose === 'kneel' ? 1 : 0;
  W[LIMP] = dead ? 1 : 0;
  W[BACK] = supine ? 1 : 0;
  W[REACH] = blow ? blow.reach * fx : 0;
  W[SNARL] = dead ? 0.3 : Math.max(Q.breed.leer, wary ? 0.8 : 0, blow ? Math.max(blow.cr, blow.jaw) * fx : 0);
  // the head: low and forward on the hunt and at a run, turned to what it watches when it stands
  const look = dead || supine || brisk > 0.5 ? null : gazeYaw(a, watch),
    idle = Math.sin(t * 0.37 + a.seed * 30) * 0.3 * (1 - brisk);
  W[NECK_Y] = look === null ? idle : idle * 0.25 + look * 0.75;
  W[NECK_X] = dead
    ? 0.5
    : supine
      ? -0.5
      : 0.3 * run + (pose === 'prowl' ? 0.45 : 0) + 0.35 * W[CROUCH] - 0.2 * W[REACH] + 0.5 * worry + (pose === 'cower' ? 0.3 : 0);
  const pant = run > 0.3 ? 0.2 + 0.05 * Math.sin(t * 15 + a.seed * 9) : 0;
  W[JAW] = supine
    ? 0.35 + 0.25 * Math.sin(t * 11 + a.seed * 5)
    : dead
      ? 0.3
      : Math.max(pant, W[SNARL] * 0.14, blow ? blow.jaw * fx * 0.85 : 0) * (1 - 0.7 * worry);
  W[TAIL] = dead || supine ? 0 : pose === 'cower' ? -0.6 : 0.85 * run + 0.25 * brisk + (wary ? 0.45 : 0) + 0.5 * W[REACH];
  W[EARS] = dead || supine ? 0.4 : Math.max(W[SNARL], run * 0.8, pose === 'cower' ? 1 : 0);
  const quick = Math.min(1, dt * (blow ? 20 : 5));
  for (let i = 0; i < CHANNELS; i++) S[i] += (W[i] - S[i]) * quick;

  // the body's manner, and the feet it takes off the ground
  const sit = S[SIT],
    lie = S[LIE],
    limp = S[LIMP],
    reach = S[REACH],
    back = S[BACK],
    tip = -SIT_BACK * sit,
    sy = joints[LEGS[0]][1] - joints[0][1], // the shoulders from the root: a sitting dog turns about them
    sz = joints[LEGS[0]][2] - joints[0][2],
    floor = joints[LEGS[0] + 1][1] - 0.06 * h; // how far the chest is from the ground
  M.pitch = tip + 0.1 * S[CROUCH] * (1 - limp) - 0.3 * reach;
  M.dy = -0.26 * h * S[CROUCH] - floor * lie - (sy * Math.cos(tip) - sz * Math.sin(tip) - sy) - (a.cur ? a.cur[6] : 0);
  // on its back: turned over about its root, which comes down to the back's height over its root, so the back lies on the ground
  M.flip = back;
  M.dy -= back * (joints[0][1] - BACK_OVER_ROOT * h);
  M.dz = -(sy * Math.sin(tip) + sz * Math.cos(tip) - sz) + 0.12 * h * reach;
  M.chest = -0.22 * reach + 0.1 * Math.sin(t * 29) * worry;
  M.hips = 0.2 * reach;
  const rootY = joints[0][1] + M.dy,
    rootZ = joints[0][2] + M.dz;
  for (let k = 0; k < 4; k++) {
    const leg = M.legs[k],
      hind = k > 1,
      L = Q.legs[k],
      // the leg's pivot as the body will carry it
      oy = joints[L.bone][1] - joints[0][1],
      oz = joints[L.bone][2] - joints[0][2],
      py = rootY + oy * Math.cos(M.pitch) - oz * Math.sin(M.pitch),
      pz = rootZ + oy * Math.sin(M.pitch) + oz * Math.cos(M.pitch),
      len = L.len[0] + L.len[1] + L.len[2],
      odd = k % 2 ? 1 : -1;
    leg.w = 0;
    // sitting, the hocks rest on the ground just behind the hips with the paws tucked ahead of them; lying, paws stretch further forward
    if (hind) hold(leg, Math.max(sit, lie), 0, pz + (0.3 - 0.18 * sit) * h + odd * 0.02 * h, -1.2, 0);
    else hold(leg, lie, 0, pz + 0.52 * h + odd * 0.03 * h, -1.3, 0);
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
  const F = _frame,
    free = a.fixY === null || a.fixY === undefined;
  F.x = a.x;
  F.y = a.y;
  F.z = a.z;
  F.yaw = a.yaw;
  F.s = a.group.scale.y;
  F.ground = free && !dead && !supine ? ground : null;
  stepRig(Q, F, dt, M);

  // neck and head, kept level over whatever the body does
  const level = -(Q.pitch + B[BONE.chest].rotation.x) * 0.8,
    nx = S[NECK_X],
    ny = S[NECK_Y],
    nod = 0.04 * brisk * (1 - run) * Math.sin(Q.ph * TAU * 2),
    shake = worry ? Math.sin(t * 29) * 0.4 * worry : 0;
  B[BONE.neck].rotation.set(level * 0.6 + nx * 0.6 + nod, ny * 0.35 + shake * 0.3, 0);
  B[BONE.neck2].rotation.set(level * 0.4 + nx * 0.4, ny * 0.35 + shake * 0.3, 0);
  B[BONE.head].rotation.set(-nx * 0.45 - nod * 0.5 + 0.25 * limp, ny * 0.4 + shake * 0.5, shake * 0.3 + ny * 0.12 + Q.breed.tilt);
  B[BONE.jaw].rotation.x = S[JAW];
  // lips lifted off the teeth, ears laid back, hackles up
  const snarl = S[SNARL],
    lip = joints[BONE.lip],
    head = joints[BONE.head],
    crest = joints[BONE.crest],
    chest = joints[BONE.chest];
  B[BONE.lip].position.set(lip[0] - head[0], lip[1] - head[1] + snarl * 0.02 * Q.breed.head * h, lip[2] - head[2]);
  B[BONE.crest].position.set(0, crest[1] - chest[1] + snarl * 0.045 * h, crest[2] - chest[2] + snarl * 0.02 * h);
  const twitch = sstep(0.96, 1, Math.sin(t * 0.9 + a.seed * 40)) * Math.sin(t * 30) * 0.2;
  B[BONE.earL].rotation.set(-0.9 * S[EARS] + twitch, 0, 0.25 * S[EARS]);
  B[BONE.earR].rotation.set(-0.9 * S[EARS], 0, -0.25 * S[EARS]);
  // the tail: streaming behind at a run, up when it threatens, tucked when it cowers; it sways, each joint after the last
  const lift = S[TAIL],
    sway = (0.16 * (1 - run) + 0.08) * (1 - limp),
    beat = t * (1.7 + 2.5 * brisk) + a.seed * 20;
  for (let i = 0; i < 3; i++)
    B[BONE.tail + i].rotation.set(
      lift * (i ? 0.25 : 0.7) + 0.06 * run * Math.sin(Q.ph * TAU - i),
      sway * Math.sin(beat - i * 0.9) * (1 + i * 0.4),
      0,
    );
  return 0;
}

export { caninePose };
