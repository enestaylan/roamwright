/**
 * Instanced crowd poser: computes full 17-bone pose-texture rows for walking, running, idling,
 * trading, sitting, riding, combat, kneeling, hanging, bearer holds, and directional crowd
 * attention/agitation with zero per-frame allocations.
 * @module
 */

import { clamp, lerp, sstep, TAU } from '../math/scalar.js';
import { createHash } from '../math/random.js';
import { createBipedCycle } from './biped-cycle.js';
import { sampleCrowdAttention } from './crowd-attention.js';
import { CLOAK, HAND_R, HIPS } from './figure-bones.js';
import { gripPosed, holdPose } from './crowd-hold.js';
import { idleLife, idleSway, standsIdle } from './crowd-idle.js';
import { CROWD_BONES, CROWD_CHEST } from '../geometry/crowd-weld.js';
import {
  CROWD_LEG_RIG,
  WELL_ARM,
  WELL_CRANK,
  WELL_STAND,
  crankPose,
  fallenPose,
  fightPose,
  groundPose,
  hangPose,
  kneelPose,
  readyPose,
  ridePose,
  walkBones,
  windlass,
  writhePose,
} from './crowd-poses.js';

export { WELL_ARM, WELL_CRANK, WELL_STAND, windlass };

const CROWD_TINTS = 3;
const CROWD_POSE_WIDTH = CROWD_BONES * 3 + CROWD_TINTS;

const MID_STANCE = 0.3;
const ARM_LAG = 0.04;
const ARM_SWING = 0.34;
const ARM_OUT = 0.18;
const SHOULDER_TURN = 0.075;
const HIP_TURN = 0.05;
const WALK_SWAY = 0.016;

const defaultHash = createHash(42);
const DEFAULT_BUSY = ['hang', 'writhe', 'fight'];
const defaultBearing = (_kind, focus) => (focus === 'ready' ? 'armed' : 'calm');
const defaultBusy = focus => DEFAULT_BUSY.includes(focus);

const sampleWalk = createBipedCycle({
  rig: CROWD_LEG_RIG,
  foot: { heelStrike: 0.25, pushOff: 0.46, flatAt: 0.18, riseAt: 0.59 },
});

/**
 * Allocates a reusable motion input record filled in place per posed crowd member each frame.
 */
export function crowdMotion() {
  return {
    t: 0,
    phase: 0,
    speed: 0,
    ground: 0,
    focus: undefined,
    x: 0,
    z: 0,
    yaw: 0,
    kind: '',
    stage: null,
    alarm: 0,
  };
}

/**
 * Creates a crowd poser bound to a world's seeded hash, kind-to-bearing mapper, busy-focus predicate,
 * and well crank dimensions. Callers pass the target pose-texture buffer directly on each call.
 *
 * @param {object} [options]
 * @param {(x: number, y: number, salt?: number) => number} [options.hash] Seeded 2D hash for combat rhythm variation.
 * @param {(kind: string, focus: string|undefined) => import('./crowd-attention.js').CrowdBearing} [options.bearing] Maps crowd kind + focus to engine bearing.
 * @param {(focus: string|undefined) => boolean} [options.busy] Returns true for focuses that ignore stage/alarm attention.
 * @param {number} [options.wellStand=WELL_STAND] Distance from well crank axle (metres).
 * @param {number} [options.wellArm=WELL_ARM] Well crank arm radius (metres).
 * @param {number} [options.wellCrank=WELL_CRANK] Well crank axle height (metres).
 * @returns {(g: object, variant: object, row: number, motion: ReturnType<typeof crowdMotion>, data: Float32Array) => void}
 */
export function createCrowdPoser({
  hash = defaultHash,
  bearing = defaultBearing,
  busy = defaultBusy,
  wellStand = WELL_STAND,
  wellArm = WELL_ARM,
  wellCrank = WELL_CRANK,
} = {}) {
  const _world = new Float64Array(CROWD_BONES * 12);
  const _attnIn = {
    x: 0,
    z: 0,
    yaw: 0,
    speed: 0,
    bearing: 'calm',
    busy: false,
    phase: 0,
    timeSeconds: 0,
    stage: null,
    alarmLevel: 0,
  };
  const _attnOut = {
    headYaw: 0,
    headPitch: 0,
    shoulderYaw: 0,
    trunkLean: 0,
    jeer: 0,
    brace: 0,
  };

  function applyCrowdAttention(b, head, g, motion, carrying) {
    const { focus, stage, alarm } = motion;
    if ((!stage?.on && !(alarm > 0.02)) || busy(focus) || focus === 'crank') return;
    _attnIn.x = motion.x;
    _attnIn.z = motion.z;
    _attnIn.yaw = motion.yaw;
    _attnIn.speed = motion.speed;
    _attnIn.bearing = bearing(motion.kind, focus);
    _attnIn.busy = busy(focus);
    _attnIn.phase = g.ph;
    _attnIn.timeSeconds = motion.t;
    _attnIn.stage = stage;
    _attnIn.alarmLevel = alarm;
    sampleCrowdAttention(_attnIn, _attnOut);

    b[CROWD_CHEST].rotation.y += _attnOut.shoulderYaw;
    b[CROWD_CHEST].rotation.x += _attnOut.trunkLean;
    head.rotation.y = clamp(head.rotation.y + _attnOut.headYaw, -0.88, 0.88);
    head.rotation.x = clamp(head.rotation.x + _attnOut.headPitch, -0.35, 0.45);

    if (g.held || focus === 'sit' || focus === 'kneel' || focus === 'ground' || focus === 'ride') return;

    const { jeer, brace } = _attnOut;
    if (jeer > 0.05) {
      const style = (g.ph * 4.73) % 1,
        shake = Math.sin(motion.t * (5.2 + 1.8 * g.vary) + g.ph * 4.1);
      if (style < 0.42) {
        b[4].rotation.x = lerp(b[4].rotation.x, -1.55 - 0.28 * shake, jeer);
        b[4].rotation.z = lerp(b[4].rotation.z, 0.24, jeer);
        b[5].rotation.x = lerp(b[5].rotation.x, -1.08 + 0.22 * shake, jeer);
      } else if (style < 0.78) {
        b[4].rotation.x = lerp(b[4].rotation.x, -1.16 - 0.14 * shake, jeer);
        b[4].rotation.y = lerp(b[4].rotation.y, -0.14, jeer);
        b[5].rotation.x = lerp(b[5].rotation.x, -0.34 - 0.18 * shake, jeer);
      } else if (!carrying) {
        b[2].rotation.x = lerp(b[2].rotation.x, -0.84, jeer);
        b[3].rotation.x = lerp(b[3].rotation.x, -1.32, jeer);
        b[4].rotation.x = lerp(b[4].rotation.x, -0.88 - 0.12 * shake, jeer);
        b[5].rotation.x = lerp(b[5].rotation.x, -1.28, jeer);
      }
    } else if (brace > 0.05 && focus !== 'ready') {
      b[0].position.y -= 0.028 * brace;
      b[2].rotation.x = lerp(b[2].rotation.x, -0.5, brace);
      b[2].rotation.y = lerp(b[2].rotation.y, 0.58, brace);
      b[3].rotation.x = lerp(b[3].rotation.x, -1.1, brace);
      b[4].rotation.x = lerp(b[4].rotation.x, -0.56, brace);
      b[5].rotation.x = lerp(b[5].rotation.x, -0.82, brace);
    }
  }

  return function crowdPose(g, variant, row, motion, data) {
    const { t, phase, speed, ground, focus } = motion,
      { head, lidA, cloak, rig, tall = 1 } = variant,
      b = rig.bones,
      scale = g.s * tall;
    const walking = sstep(0.0, 0.55, speed),
      eased = Math.sin(phase * TAU) * walking,
      over = Math.cos(TAU * (phase - MID_STANCE)) * walking,
      arms = Math.cos(TAU * (phase - ARM_LAG)) * walking;
    const rest = Math.sin(t * 0.87 + g.ph) * (1 - walking),
      shift = Math.sin(t * 0.42 + g.ph);
    const dancing = g.r ? 1 : 0;
    const run = dancing ? 0 : sstep(1.85, 2.8, speed / scale),
      duty = lerp(0.6, 0.42, run),
      transfer = 0.5 - 0.5 * Math.cos(2 * TAU * (phase - MID_STANCE)),
      hip = HIPS - walking * (0.003 + 0.018 * transfer + 0.035 * run * (1 - transfer)),
      stride = g.stride / scale,
      gait = sampleWalk(
        phase,
        stride * sstep(0, 0.12, speed),
        duty,
        walking * (0.035 + 0.025 * sstep(0.3, 1.4, speed) + 0.095 * run),
        ground,
        hip,
        walking,
        0.024 * (1 - walking),
      );
    const hipTurn = HIP_TURN * Math.cos(TAU * phase) * walking;
    // one waiting or talking, or a walker halted on their way, stands at ease (crowd-idle.js); a dancer, one holding a pole or
    // one fallen does not
    const idle = standsIdle(focus, !!(g.legs || g.halt)) && !dancing && !g.held && !g.fall ? 1 - walking : 0;
    const sway = 0.019 * rest - WALK_SWAY * over + idleSway(t, g.ph, idle);
    b[0].position.set(sway, gait.hipHeight - HIPS + dancing * (0.015 + 0.01 * Math.sin(phase * TAU)), 0);
    b[0].rotation.set(0, hipTurn, 0);
    b[CROWD_CHEST].rotation.set(0.035 * walking + 0.09 * run, -hipTurn - SHOULDER_TURN * arms, 0.012 * over);
    const focused = focus === 'sell' || focus === 'buy' || focus === 'well' || focus === 'crank';
    head.rotation.set(
      0.035 + 0.07 * rest + (focused ? 0.13 * (1 - walking) : 0),
      (focused ? 0.12 : 0.21) * shift * (1 - 0.68 * walking) + SHOULDER_TURN * 0.9 * arms + (dancing ? Math.sign(g.w) * 0.22 : 0),
      0.03 * rest - 0.01 * over,
    );
    b[11].rotation.x = -lidA * (1 - Math.max(0, 1 - Math.abs(((t + g.ph) % 4.3) - 3.8) / 0.12));
    const carryBend = variant.carryBend !== undefined ? variant.carryBend : g.look === 3 ? -0.68 : g.look === 4 ? -0.16 : 0;
    const carrying = carryBend !== 0,
      armOut = Math.max(ARM_OUT, variant.clear);
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1,
        arm = b[2 + i * 2],
        fore = b[3 + i * 2],
        wrist = b[13 + i],
        leg = b[6 + i * 2],
        knee = b[7 + i * 2];
      const step = i ? gait.right : gait.left;
      const across = -sway / (gait.hipHeight - step.height);
      leg.rotation.set(step.thigh, 0, across);
      knee.rotation.x = step.knee;
      b[15 + i].rotation.set(step.foot, 0, -across);
      const trade = focused && i === 1 ? (focus === 'well' ? 0.29 : 0.2) * (1 - walking) * (1 + rest) : 0;
      const armSwing = -s * arms * ARM_SWING;
      arm.rotation.set(armSwing - trade - dancing * 0.22, -s * 0.065, s * (armOut + 0.015 * rest - dancing * 0.32));
      fore.rotation.x = -0.12 - 0.08 * walking - Math.max(0, -armSwing) * 0.75 - trade - dancing * (0.45 + s * 0.24 * eased);
      wrist.rotation.set(0.04, 0, 0.025 * rest);
      if (carrying && i === 0) {
        arm.rotation.set(-0.14 + armSwing * 0.23, 0.01, -armOut);
        fore.rotation.x = carryBend;
        wrist.rotation.x = -arm.rotation.x - fore.rotation.x - 0.08;
      }
    }
    if (idle > 0) idleLife(b, head, CROWD_CHEST, g, t, idle, focus === 'talk', !carrying);
    if (cloak) cloak.rotation.set(-0.07 * walking - 0.05 * eased, 0.035 * rest, 0.04 * over);
    if (focus === 'crank' && crankPose(b, head, t, g.ph, wellStand, wellArm, wellCrank, scale) && cloak) cloak.rotation.set(0.15, 0, 0);
    if (focus === 'sit') {
      const lean = 0.16 + 0.03 * rest;
      b[0].position.set(0, -0.47, 0.03);
      b[0].rotation.set(lean, 0.06 * shift, 0);
      head.rotation.set(0.12 + 0.05 * rest, 0.18 * shift, 0.03 * rest);
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1;
        b[6 + i * 2].rotation.set(-Math.PI / 2 - lean + 0.06, 0, s * 0.1);
        b[7 + i * 2].rotation.x = Math.PI / 2 - 0.12 + 0.05 * i;
        b[15 + i].rotation.x = 0.06;
        b[2 + i * 2].rotation.set(-0.62 - 0.04 * i, -s * 0.12, -s * 0.16);
        b[3 + i * 2].rotation.x = -0.95 - 0.08 * rest;
        b[13 + i].rotation.set(-0.2, 0, 0);
      }
      if (cloak) cloak.rotation.set(0.5, 0, 0);
    }
    if (focus === 'guidePlough' || focus === 'pullPlough') {
      const guide = focus === 'guidePlough';
      b[CROWD_CHEST].rotation.y = -hipTurn;
      b[0].rotation.x = guide ? 0.09 : 0.21;
      for (let i = 0; i < 2; i++) {
        b[2 + i * 2].rotation.set(guide ? -0.44 : 0.12, 0, (i ? 1 : -1) * 0.04);
        b[3 + i * 2].rotation.x = guide ? -0.86 : -1.14;
        b[13 + i].rotation.set(-0.09, 0, 0);
      }
    }
    if (focus === 'kneel') kneelPose(b, head, cloak, rest, shift, variant.firewood);
    if (focus === 'ground') groundPose(b, head, cloak, rest, shift);
    if (focus === 'hang') hangPose(b, head);
    else if (focus === 'writhe') writhePose(b, head, t, g.ph);
    else if (focus === 'ride') ridePose(b, head, rest, shift, g.rock);
    else if (focus === 'fight') fightPose(b, head, g, t, walking, hash);
    else if (focus === 'ready') readyPose(b, head, g, t, walking);
    if (Math.abs(g.fall || 0) <= 0.08) applyCrowdAttention(b, head, g, motion, carrying);
    if (t >= g.cheerAt && t < g.cheerEnd && !g.fall && !g.mounted) {
      const elapsed = t - g.cheerAt,
        sway = Math.sin(elapsed * (6 + g.vary * 3) + g.ph),
        lift = sstep(0, 0.28, elapsed) * sstep(0, 0.38, g.cheerEnd - t) * (1 - walking);
      b[2].rotation.x = lerp(b[2].rotation.x, -2.18 - 0.23 * sway, lift);
      b[2].rotation.z = lerp(b[2].rotation.z, -0.28, lift);
      b[3].rotation.x = lerp(b[3].rotation.x, -0.54 + 0.19 * sway, lift);
      head.rotation.x -= 0.13 * lift;
    }
    if (Math.abs(g.fall || 0) > 0.08) fallenPose(b, head, g, sstep(0.08, 0.9, Math.abs(g.fall)));
    if (g.held) holdPose(b, 1 - Math.abs(g.fall || 0));
    walkBones(rig, _world);
    if (g.held) gripPosed(g.held, variant.grip, _world);
    let dst = row * CROWD_POSE_WIDTH * 4;
    const wood = variant.firewood ? (focus === 'kneel' ? 1 : 0) : -1;
    // Every crowd bone has a translation-only bind transform: multiply its bind offset directly into the posed basis.
    for (let i = 0; i < CROWD_BONES; i++) {
      const from = i === CLOAK && wood >= 0 ? HAND_R : i,
        fold = i === CLOAK && wood === 0 ? 0 : 1,
        m = from * 12,
        bind = rig.boneInverses[from].elements;
      for (let axis = 0; axis < 3; axis++) {
        const x = _world[m + axis] * fold,
          y = _world[m + 3 + axis] * fold,
          z = _world[m + 6 + axis] * fold;
        data[dst++] = x;
        data[dst++] = y;
        data[dst++] = z;
        data[dst++] = _world[m + 9 + axis] + bind[12] * x + bind[13] * y + bind[14] * z;
      }
    }
  };
}

/** Default crowd poser using generic bearing and hash defaults. */
export const crowdPose = createCrowdPoser();
