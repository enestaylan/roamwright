/**
 * Where the people of a crowd look: at whoever passes close, at what is loud, at each other.
 *
 * @level place
 * @module
 */

import { cycleDelta } from '../../math/numbers/periodic.js';
import { TAU, clamp, sstep } from '../../math/numbers/scalar.js';

const BESIDE = 1.45, // radians off to the side from which someone minds the stage less,
  BEHIND = 2.28; // and past which not at all: people do not crane backwards beyond about 130 degrees

const _out = {
  headYaw: 0,
  headPitch: 0,
  shoulderYaw: 0,
  trunkLean: 0,
  jeer: 0,
  brace: 0,
};

/**
 * How a member of a crowd answers what happens near them. A world maps its own kinds of crowd onto these:
 * - `calm`: looks on, and flinches back as an alarm passes.
 * - `unruly`: looks on, then shoves and jeers in rolling bursts as the action or an alarm comes near.
 * - `armed`: braces when the action is before them or an alarm comes.
 * - `cordon`: armed, and holding a line round the action, so braces at its range in any direction.
 * @typedef {'calm' | 'unruly' | 'armed' | 'cordon'} CrowdBearing
 */

/**
 * Computes directional onlooker head/shoulder orientation toward an active focal stage
 * plus localized asynchronous crowd agitation (`jeer` for unruly crowds and `brace` for
 * armed ones) with zero per-frame allocations.
 *
 * @param {object} params
 * @param {number} params.x Crowd member world X.
 * @param {number} params.z Crowd member world Z.
 * @param {number} params.yaw Crowd member facing yaw (radians).
 * @param {number} params.speed Crowd member ground speed (m/s).
 * @param {CrowdBearing} [params.bearing='calm'] How this member answers the action and alarms.
 * @param {boolean} [params.busy=false] Too taken up with something of their own (a struggle, a fall) to look anywhere.
 * @param {number} params.phase Individual phase seed (`g.ph`).
 * @param {number} params.timeSeconds Current clock in seconds.
 * @param {{ on: boolean, x: number, z: number }} params.stage Active scene focal point.
 * @param {number} [params.alarmLevel=0] Outward ripple agitation `[0, 1]` from nearby blasts/kills.
 * @param {object} [out] Pre-allocated output record.
 */
export function sampleCrowdAttention(params, out = _out) {
  out.headYaw = 0;
  out.headPitch = 0;
  out.shoulderYaw = 0;
  out.trunkLean = 0;
  out.jeer = 0;
  out.brace = 0;

  if (params.busy) return out;
  const bearing = params.bearing;

  const alarm = clamp(params.alarmLevel ?? 0, 0, 1),
    walking = sstep(0.15, 1.4, params.speed ?? 0),
    attentive = 1 - 0.65 * walking,
    stage = params.stage;

  let stageProximity = 0,
    cordonProximity = 0;
  if (stage?.on) {
    const dx = stage.x - params.x,
      dz = stage.z - params.z,
      dist = Math.sqrt(dx * dx + dz * dz);
    if (dist > 1.4 && dist < 30) {
      const rangeWeight = sstep(1.4, 2.8, dist) * (1 - sstep(16, 30, dist)),
        relYaw = cycleDelta(params.yaw, Math.atan2(dx, dz), TAU),
        absYaw = Math.abs(relYaw);
      cordonProximity = rangeWeight;
      if (absYaw < BEHIND) {
        const fovWeight = 1 - sstep(BESIDE, BEHIND, absYaw),
          glanceMod = 0.82 + 0.18 * Math.sin(params.timeSeconds * 0.9 + params.phase * 3.1),
          weight = rangeWeight * fovWeight * attentive * glanceMod;
        out.headYaw = clamp(relYaw * 0.72, -0.78, 0.78) * weight;
        out.shoulderYaw = clamp(relYaw * 0.28, -0.32, 0.32) * weight;
        out.headPitch = -0.04 * weight;
        stageProximity = rangeWeight * fovWeight;
      }
    }
  }

  const t = params.timeSeconds,
    phase = params.phase;
  if (bearing === 'unruly') {
    const drive = Math.max(stageProximity * 0.92, alarm) * (1 - walking * 0.7);
    if (drive > 0.04) {
      // Asynchronous bursts so only a rolling fraction of the mob shoves or jeers at any instant.
      const cycle = t * (0.85 + 0.45 * ((phase * 3.7) % 1)) + phase * 2.9,
        pulse = Math.max(0, Math.sin(cycle) - 0.18) / 0.82;
      out.jeer = clamp(drive * (0.28 + 0.72 * pulse * pulse), 0, 1);
      out.trunkLean = 0.14 * out.jeer;
      out.headPitch -= 0.08 * out.jeer;
    }
  } else if (bearing === 'armed' || bearing === 'cordon') {
    // A cordon faces outward from what it guards, so it braces by its distance alone; others brace at what is before them.
    const nearAction = bearing === 'cordon' ? cordonProximity * 0.85 : stageProximity * 0.45,
      threat = Math.max(nearAction, alarm) * (1 - walking * 0.6);
    if (threat > 0.05) {
      const sway = 0.82 + 0.18 * Math.sin(t * 1.4 + phase * 2.1);
      out.brace = clamp(threat * sway, 0, 1);
      out.trunkLean = 0.09 * out.brace;
    }
  } else if (alarm > 0.08) {
    // Calm bystanders caught in an alarm shockwave flinch and lean back as the ripple passes.
    out.trunkLean = -0.15 * alarm * attentive;
    out.headPitch = -0.1 * alarm * attentive;
  }

  return out;
}
