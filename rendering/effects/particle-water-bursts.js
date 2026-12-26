/**
 * What bursts of water and vapour look like in the particle system: the drops and mist of something thrown into a sea or a ford,
 * and breath or steam in the cold. `createParticleBursts` takes both kinds from here.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

// Water and vapour bursts for createParticleBursts (particle-bursts.js): a splash's drops and mist, and breath or steam.
const FALL = -9.8, // metres a second squared
  DROP_FLAG = -1; // e2 of the alpha pool: a drop, which neither swells nor drifts (see `createParticleSystem`)
// Vapour (breath, steam off a lathered horse or a hot spring): a pale near-white (linear albedo, a little cool), lit evenly as the
// dust is, never with smoke's dense dark heart, so by night it reads as pale wisps in the moon and firelight, never as dark balls;
// thin, so a breath shows what stands behind it.
const VAPOUR = [0.78, 0.8, 0.84],
  VAPOUR_THIN = 0.2;

/**
 * The splash and vapour kinds of the particle bursts, put into the same particle pools.
 *
 * @param {object} options
 * @param {object} options.spawn - The particle being filled in (createParticleBursts' `spawn`).
 * @param {(pool: object) => void} options.put - Emits `spawn` into a pool.
 * @param {{ alpha: object }} options.pools - The particle pools; both kinds go to the alpha pool.
 * @param {() => number} [options.random=Math.random] - The random stream.
 * @returns {{ spraySplash: Function, vapourBurst: Function }} Each `(x, y, z, n, size, speed)`.
 */
export function createWaterBursts({ spawn, put, pools, random = Math.random }) {
  const rnd = random;

  // Water thrown up (a wave over the bow, a shallow ford splash, a body or a coin into the sea): no light, but lit drops that arc
  // and fall, streaked by their speed, and a white mist that hangs a moment and thins.
  const SPRAY_DROP = [0.5, 0.56, 0.6], // linear albedo: water lit by the sky
    SPRAY_MIST = [0.72, 0.76, 0.8];
  function spraySplash(x, y, z, n, size, speed) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        out = Math.sqrt(rnd()),
        pace = speed * (0.4 + rnd() * 0.8),
        k = 0.85 + rnd() * 0.3;
      spawn.x = x + Math.cos(a) * out * size * 0.3;
      spawn.y = y;
      spawn.z = z + Math.sin(a) * out * size * 0.3;
      spawn.vx = Math.cos(a) * out * pace * 0.45;
      spawn.vy = pace * (0.6 + 0.5 * (1 - out));
      spawn.vz = Math.sin(a) * out * pace * 0.45;
      spawn.life = 0.5 + rnd() * 0.6;
      spawn.size = Math.max(0.022, size * (0.02 + rnd() * 0.05));
      spawn.r = SPRAY_DROP[0] * k;
      spawn.g = SPRAY_DROP[1] * k;
      spawn.b = SPRAY_DROP[2] * k;
      spawn.drag = 0.6;
      spawn.grav = FALL;
      spawn.e1 = 0.8;
      spawn.e2 = DROP_FLAG;
      put(pools.alpha);
    }
    for (let i = 0; i < n / 3; i++) {
      const a = rnd() * TAU,
        pace = speed * (0.1 + rnd() * 0.25),
        k = 0.9 + rnd() * 0.2;
      spawn.x = x + (rnd() - 0.5) * size * 0.4;
      spawn.y = y + rnd() * size * 0.3;
      spawn.z = z + (rnd() - 0.5) * size * 0.4;
      spawn.vx = Math.cos(a) * pace;
      spawn.vy = pace * 0.8;
      spawn.vz = Math.sin(a) * pace;
      spawn.life = 0.8 + rnd() * 0.9;
      spawn.size = size * (0.2 + rnd() * 0.25);
      spawn.r = SPRAY_MIST[0] * k;
      spawn.g = SPRAY_MIST[1] * k;
      spawn.b = SPRAY_MIST[2] * k;
      spawn.drag = 2;
      spawn.grav = -1.5;
      spawn.e1 = 0.3;
      spawn.e3 = 0.3;
      put(pools.alpha);
    }
  }

  // Vapour breathed or steaming off something warm in cold air: soft pale wisps that leave a body `size` across at `speed`, rise
  // slowly as warm air does, swell, thin and are gone in a few seconds, and lean with the wind. Its opacity is given as a negative
  // e1, which lights it evenly, as dust is lit, and its wind's hold as a negative e3, which keeps it from falling below the system's
  // `vapourFloor` (see `createParticleSystem`): the night's fires light no particle, and its pale white must hold at night.
  function vapourBurst(x, y, z, n, size, speed) {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU,
        pace = speed * (0.4 + rnd() * 0.8),
        k = 0.92 + rnd() * 0.16;
      spawn.x = x + (rnd() - 0.5) * size * 0.5;
      spawn.y = y + rnd() * size * 0.25;
      spawn.z = z + (rnd() - 0.5) * size * 0.5;
      spawn.vx = Math.cos(a) * pace * 0.5;
      spawn.vy = pace * (0.5 + rnd() * 0.5);
      spawn.vz = Math.sin(a) * pace * 0.5;
      spawn.life = 1.6 + rnd() * 1.6;
      spawn.size = size * (0.25 + rnd() * 0.2);
      spawn.r = VAPOUR[0] * k;
      spawn.g = VAPOUR[1] * k;
      spawn.b = VAPOUR[2] * k;
      spawn.drag = 1.4;
      spawn.grav = 0.35; // warm air carries it up
      spawn.e1 = -VAPOUR_THIN * (0.8 + rnd() * 0.5);
      spawn.e2 = 0;
      spawn.e3 = -0.6;
      put(pools.alpha);
    }
  }

  return { spraySplash, vapourBurst };
}
