/**
 * Where two weapons meet, and what the blow does to whoever takes it.
 *
 * @level part
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

const DEFAULT_HIT_STOP_SECONDS = 0.055; // 55 ms steel-on-steel pause window (within 45-65 ms)
const DRIVES = 0.8, // of the whole recoil, what a plain blow drives a body back
  ARM_RISE = 0.05, // seconds until the arms that take a blow are as far back as it drives them,
  TRUNK_RISE = 0.13; // and the trunk: one who is pushed standing has gone furthest after some tenth of a second and more
const HIT_STOP_CREEP = 0.08; // tiny residual creep during blade lock so steel looks loaded rather than frozen

// Normalized height (in defender scale units) and lateral across-line offset for common melee cut trajectories.
const CUT_CONTACT = {
  overhead: { height: 1.44, across: 0.04 },
  diagonal: { height: 1.28, across: 0.12 },
  flat: { height: 1.12, across: 0.17 },
  thrust: { height: 1.18, across: 0.03 },
  lunge: { height: 1.24, across: 0.04 },
  low: { height: 0.96, across: 0.06 },
  butt: { height: 1.4, across: 0.05 },
};

/**
 * Maps linear exchange progress `phase` in `[0, 1]` through a brief steel-on-steel hit-stop compression
 * (~45-65 ms pause right at `contactPhase`), smoothly catching back up across `recoverySpan` so total
 * exchange duration stays unchanged while impact carries crisp physical weight.
 *
 * @param {number} durationSeconds How long the whole exchange takes.
 * @param {number} [pauseSeconds] How long the blow seems to hang.
 * @returns {number} The phase to show, 0 to 1.
 */
export function compressHitStopPhase(
  phase,
  durationSeconds,
  contactPhase = 0.45,
  pauseSeconds = DEFAULT_HIT_STOP_SECONDS,
  recoverySpan = 0.17,
) {
  const u = clamp(phase, 0, 1);
  if (u <= contactPhase || pauseSeconds <= 0 || recoverySpan <= 0) return u;
  const safeDuration = Math.max(0.12, durationSeconds),
    endPhase = Math.min(0.98, contactPhase + recoverySpan),
    windowSpan = endPhase - contactPhase;
  if (windowSpan <= 1e-4) return u;
  const pauseSpan = clamp(pauseSeconds / safeDuration, 0, windowSpan * 0.62);
  if (u >= endPhase) return u;

  const holdEnd = contactPhase + pauseSpan,
    heldPhase = contactPhase + pauseSpan * HIT_STOP_CREEP;
  if (u <= holdEnd) {
    return contactPhase + (u - contactPhase) * HIT_STOP_CREEP;
  }
  const catchup = (u - holdEnd) / Math.max(1e-5, endPhase - holdEnd);
  // Ease out of the blade lock with quadratic acceleration so the rebound snaps crisply.
  const eased = catchup * (0.35 + 0.65 * catchup);
  return lerp(heldPhase, endPhase, clamp(eased, 0, 1));
}

/**
 * Returns the `[0, 1]` inverse-kinematics blend weight that guides attacker and defender weapons
 * to a shared clash point through `contactPhase`, holding full lock across the impact beat before releasing.
 *
 * @param {number} phase The exchange's time, 0 to 1.
 * @param {number} [leadInSpan=0.14] The share before the contact over which it comes in.
 * @param {number} [releaseSpan=0.18] The share after it over which it goes.
 */
export function meleeContactWeight(phase, contactPhase = 0.45, leadInSpan = 0.14, releaseSpan = 0.18) {
  const u = clamp(phase, 0, 1);
  if (u <= contactPhase - leadInSpan || u >= contactPhase + releaseSpan) return 0;
  return sstep(contactPhase - leadInSpan, contactPhase - 0.015, u) * (1 - sstep(contactPhase + 0.045, contactPhase + releaseSpan, u));
}

/**
 * Computes a shared world-space parry/clash contact point in `out` (`{ x, y, z }`) between `attacker`
 * and `defender` without allocating, from where they stand and the line of the blow.
 *
 * @param {object} [options]
 * @param {string} [options.cutStyle='diagonal'] The kind of cut.
 * @param {number} [options.side=1] 1 or -1: which side it comes from.
 */
export function solveMeleeContactPoint(out, attacker, defender, { cutStyle = 'diagonal', side = 1 } = {}) {
  const attackerScale = attacker.scale ?? 1,
    defenderScale = defender.scale ?? 1,
    attackerWeapon = attacker.weaponLength ?? 0.9,
    hasShield = !!defender.hasShield,
    dx = defender.x - attacker.x,
    dz = defender.z - attacker.z,
    distance = Math.hypot(dx, dz),
    ux = distance > 1e-5 ? dx / distance : 0,
    uz = distance > 1e-5 ? dz / distance : 1,
    rightX = -uz,
    rightZ = ux;

  const profile = CUT_CONTACT[cutStyle] || CUT_CONTACT.diagonal,
    guardDepth = (hasShield ? 0.42 : 0.46) * defenderScale,
    idealFromAttacker =
      distance > 1e-4
        ? clamp(distance - guardDepth, Math.min(distance * 0.32, 0.35), Math.max(distance * 0.76, 0.4))
        : 0.45 * attackerScale,
    maxAttackerReach = (0.46 + 0.72 * attackerWeapon) * attackerScale,
    along = Math.min(idealFromAttacker, maxAttackerReach),
    shieldBias = hasShield ? -0.06 * (defender.across ?? 1) * defenderScale : 0, // toward the arm that bears it (body-side.js)
    across = profile.across * (side >= 0 ? 1 : -1) * defenderScale + shieldBias,
    baseY = lerp(attacker.y, defender.y, 0.62) + profile.height * defenderScale;

  const geoX = attacker.x + ux * along + rightX * across,
    geoZ = attacker.z + uz * along + rightZ * across;

  out.x = geoX;
  out.y = baseY;
  out.z = geoZ;
  return out;
}

/**
 * Evaluates physical defender recoil and grounded pushback step speed into `out` as a function of
 * `timeSinceImpact` (seconds since weapon contact), reusing `out` with zero allocations. The arms that meet the blow are driven back
 * at once (`jolt`); the trunk behind them, which is many times as heavy, gives a little later (`give`).
 *
 * @param {object} [options]
 * @param {boolean} [options.heavy=false] Whether the weapon is a heavy one.
 * @param {boolean} [options.hasShield=false] Whether a shield took it.
 * @returns {object} `out`.
 */
export function sampleMeleeRecoil(out, timeSinceImpact, { heavy = false, hasShield = false } = {}) {
  if (!(timeSinceImpact >= 0)) {
    out.jolt = 0;
    out.give = 0;
    out.torsoLean = 0;
    out.torsoTwist = 0;
    out.shieldCompression = 0;
    out.pushbackSpeed = 0;
    return out;
  }
  const weightScale = heavy ? 1.32 : 1,
    decayRate = heavy ? 8.2 : 10.6,
    driven = rise =>
      clamp(sstep(0, rise, timeSinceImpact) * Math.exp(-Math.max(0, timeSinceImpact - rise) * decayRate) * weightScale * DRIVES, 0, 1.45),
    jolt = driven(ARM_RISE),
    give = driven(TRUNK_RISE),
    stepWindow = sstep(0, 0.03, timeSinceImpact) * (1 - sstep(0.14, 0.34, timeSinceImpact));

  out.jolt = jolt;
  out.give = give;
  out.torsoLean = -(hasShield ? 0.2 : 0.17) * give;
  out.torsoTwist = -(hasShield ? 0.24 : 0.21) * give;
  out.shieldCompression = (hasShield ? 0.28 : 0.18) * jolt;
  out.pushbackSpeed = (hasShield ? 0.42 + 1.85 * jolt : 0.34 + 1.5 * jolt) * stepWindow;
  return out;
}
