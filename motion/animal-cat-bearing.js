import { clamp, sstep, TAU } from '../math/scalar.js';
import { BONE, LEGS, stepRig } from './quadruped.js';

// ════════════════════════════════════════════════════════════════════════
//  A house cat's bearing on top of its light feline gait (motion/quadruped.js): a head carried level and turned to what it
//  watches, independent flicking ears, a sleek prowl crouch, a neat sit with the tail round the feet and a curled rest, and a
//  tail as long as the body that is raised with a gentle hook when the cat stands, low in a curve when it walks and twitching
//  at its tip on the prowl. Zero per-frame allocations.
// ════════════════════════════════════════════════════════════════════════
const CROUCH = 0,
  SIT = 1,
  LIE = 2,
  LIMP = 3,
  NECK_X = 4,
  NECK_Y = 5,
  EARS = 6,
  CHANNELS = 7,
  SIT_BACK = 0.68,
  _want = new Float32Array(CHANNELS),
  _manner = { dy: 0, dz: 0, pitch: 0, hips: 0, chest: 0, legs: [0, 1, 2, 3].map(() => ({ y: 0, z: 0, a3: 0, a4: 0, w: 0 })) },
  _frame = { x: 0, y: 0, z: 0, yaw: 0, s: 1, ground: null };

function hold(leg, w, y, z, a3, a4) {
  if (w <= 0) return;
  const k = w / (leg.w + w);
  leg.y += (y - leg.y) * k;
  leg.z += (z - leg.z) * k;
  leg.a3 += (a3 - leg.a3) * k;
  leg.a4 += (a4 - leg.a4) * k;
  leg.w = Math.min(1, leg.w + w);
}

function gazeYaw(a, F) {
  if (!F) return null;
  const dx = F.x - a.x,
    dz = F.z - a.z;
  if (dx * dx + dz * dz < 1.5) return null;
  let dy = Math.atan2(dx, dz) - a.yaw;
  dy -= Math.round(dy / TAU) * TAU;
  return Math.abs(dy) < 1.9 ? clamp(dy, -1, 1) : null;
}

/**
 * Poses a house cat for this frame on top of its light feline gait: upright swaying tail, alert head, crouched prowl, neat sit
 * and curled rest.
 * @param {object} a The cat actor (`rig` from `catRig`, `group`, `x`, `y`, `z`, `yaw`, `seed`, `pose`, `fixY`, `lookAt`).
 * @param {number} dt Seconds since the last frame.
 * @param {number} t Seconds of the clock.
 * @param {{ w: number, cr: number } | null} [blow=null] Optional crouch/spring cue.
 * @param {((x: number, z: number) => number) | null} [ground=null] Ground height sampler, or null for flat floor.
 * @param {{ x: number, z: number } | null} [watch=a.lookAt] Optional target the cat watches.
 * @returns {number} Always 0 (the cat rises on its own legs).
 */
function catPose(a, dt, t, blow = null, ground = null, watch = a.lookAt) {
  const Q = a.rig,
    B = Q.bones,
    joints = Q.joints,
    h = Q.leg,
    S = a.hs && a.hs.length >= CHANNELS ? a.hs : (a.hs = new Float32Array(CHANNELS)),
    W = _want,
    M = _manner,
    pose = a.pose,
    dead = pose === 'dead',
    prowl = pose === 'prowl' || pose === 'guard' || pose === 'strike',
    fx = blow ? blow.w : 0,
    run = sstep(0.95, 1.8, Q.u || 0),
    brisk = sstep(0.05, 0.55, Q.u || 0);
  W[CROUCH] = Math.max(prowl ? 0.42 : pose === 'cower' ? 0.55 : 0, blow ? (blow.cr || 0) * fx : 0);
  W[SIT] = pose === 'sit' ? 1 : 0;
  W[LIE] = pose === 'kneel' ? 1 : 0;
  W[LIMP] = dead ? 1 : 0;
  const look = dead || brisk > 0.5 ? null : gazeYaw(a, watch),
    idle = Math.sin(t * 0.31 + a.seed * 27) * 0.28 * (1 - brisk);
  W[NECK_Y] = look === null ? idle : idle * 0.25 + look * 0.75;
  W[NECK_X] = dead ? 0.45 : 0.16 * run + 0.3 * W[CROUCH] + (pose === 'cower' ? 0.25 : 0);
  W[EARS] = dead ? 0.35 : pose === 'cower' ? 0.85 : prowl ? 0.35 : 0;
  const quick = Math.min(1, dt * (blow ? 16 : 5));
  for (let i = 0; i < CHANNELS; i++) S[i] += (W[i] - S[i]) * quick;

  const sit = S[SIT],
    lie = S[LIE],
    limp = S[LIMP],
    tip = -SIT_BACK * sit,
    sy = joints[LEGS[0]][1] - joints[0][1],
    sz = joints[LEGS[0]][2] - joints[0][2],
    floor = joints[LEGS[0] + 1][1] - 0.08 * h;
  M.pitch = tip + 0.08 * S[CROUCH] * (1 - limp);
  M.dy = -0.24 * h * S[CROUCH] - floor * lie - (sy * Math.cos(tip) - sz * Math.sin(tip) - sy) - (a.cur ? a.cur[6] : 0);
  M.dz = -(sy * Math.sin(tip) + sz * Math.cos(tip) - sz);
  M.chest = 0.06 * sit - 0.06 * S[CROUCH];
  M.hips = -0.05 * sit;
  const rootY = joints[0][1] + M.dy,
    rootZ = joints[0][2] + M.dz;
  for (let k = 0; k < 4; k++) {
    const leg = M.legs[k],
      hind = k > 1,
      L = Q.legs[k],
      oy = joints[L.bone][1] - joints[0][1],
      oz = joints[L.bone][2] - joints[0][2],
      py = rootY + oy * Math.cos(M.pitch) - oz * Math.sin(M.pitch),
      pz = rootZ + oy * Math.sin(M.pitch) + oz * Math.cos(M.pitch),
      len = L.len[0] + L.len[1] + L.len[2],
      odd = k % 2 ? 1 : -1;
    leg.w = 0;
    if (hind) hold(leg, Math.max(sit, lie), 0, pz + 0.28 * h + odd * 0.02 * h, -1.2, 0);
    else hold(leg, lie, 0, pz + 0.42 * h + odd * 0.025 * h, -1.25, 0);
    if (hind) hold(leg, limp, py - 0.8 * len, pz - (0.22 + odd * 0.1) * len, 0.25, 0.5);
    else hold(leg, limp, py - 0.78 * len, pz + (0.26 + odd * 0.12) * len, 0.2, 0.55);
  }
  const F = _frame,
    free = a.fixY === null || a.fixY === undefined;
  F.x = a.x;
  F.y = a.y;
  F.z = a.z;
  F.yaw = a.yaw;
  F.s = a.group.scale.y;
  F.ground = free && !dead ? ground : null;
  stepRig(Q, F, dt, M);

  // Poised feline head: smooth, steady carry with minimal walk bob and a closed mouth at rest.
  const level = -(Q.pitch + B[BONE.chest].rotation.x) * 0.85,
    nx = S[NECK_X],
    ny = S[NECK_Y],
    nod = 0.018 * brisk * (1 - run) * Math.sin(Q.ph * TAU * 2);
  B[BONE.neck].rotation.set(level * 0.55 + nx * 0.55 + nod, ny * 0.35, 0);
  B[BONE.neck2].rotation.set(level * 0.45 + nx * 0.45, ny * 0.35, 0);
  B[BONE.head].rotation.set(-nx * 0.5 - nod * 0.5 + 0.2 * limp, ny * 0.42, ny * 0.08 + (Q.breed?.tilt || 0));
  B[BONE.jaw].rotation.x = 0;

  // Alert upright ears with occasional subtle flicks.
  const twitch = sstep(0.95, 1, Math.sin(t * 0.85 + a.seed * 37)) * Math.sin(t * 26) * 0.16;
  B[BONE.earL].rotation.set(-0.55 * S[EARS] + twitch, 0, 0.2 * S[EARS]);
  B[BONE.earR].rotation.set(-0.55 * S[EARS], 0, -0.2 * S[EARS]);

  // The tail, as long as the body, at rest streaming back with a slight droop. Standing still it is raised with a gentle hook at
  // the tip and a slow sway; walking, it is low in a curve with the tip lifted; prowling, low with its tip twitching; at a run it
  // streams behind; sitting, it comes down and curls round the feet; lying, it curls beside the body.
  const beat = t * (1.2 + 1.6 * brisk) + a.seed * 19,
    rest = Math.max(sit, lie),
    limpTail = limp,
    crouch = S[CROUCH],
    lift = Math.max(0, (1 - brisk * 0.75) * (1 - run) * (1 - rest) * (1 - limpTail) * (1 - crouch * 2)),
    curlSide = rest * 0.72,
    sway = (0.1 + 0.08 * brisk) * (1 - limpTail) * (1 - rest * 0.6) * Math.sin(beat),
    tipTwitch = 0.25 * crouch * Math.max(0, Math.sin(beat * 3.1));
  const walk = brisk * (1 - run) * (1 - rest); // walking: the tail hangs back and down, its tip lifted a little
  B[BONE.tail].rotation.set(0.75 * lift - 0.35 * crouch - 0.25 * walk - 1.0 * rest + 0.05 * run, curlSide + sway * 0.5, 0);
  B[BONE.tail + 1].rotation.set(0.6 * lift - 0.1 * crouch - 0.15 * walk - 0.3 * rest - 0.1 * run, curlSide * 0.8 + sway, 0);
  B[BONE.tail + 2].rotation.set(
    -0.7 * lift + 0.35 * (1 - lift) * (1 - rest) + 0.25 * walk + 0.5 * crouch + 0.3 * run + tipTwitch,
    curlSide * 0.6 + sway * 1.3,
    0,
  );
  return 0;
}

export { catPose };
