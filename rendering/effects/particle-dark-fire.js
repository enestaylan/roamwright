/**
 * A fire that burns black, for the particle system: tongues and threads of darkness round a body, which give no light and darken
 * what stands behind them. `createParticleBursts` hands it out as its `darkFire` kind.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

// Dark fire: fire that gives no light. Its tongues and threads are lit like smoke (linear albedo, near black with a cold violet
// cast, so the sun or a lamp still shows their shape), never added on as light, and it throws no flash on what is round it.
const TONGUE = [0.018, 0.01, 0.03],
  THREAD = [0.01, 0.006, 0.016],
  THREADS = 2, // threads of the web for each tongue
  DROP_FLAG = -1; // e2 of the alpha pool: a particle that neither swells nor drifts, drawn as a streak along its flight

/**
 * Dark fire, for a particle system such as `createParticleSystem`: a sorcerous fire that burns black. Tongues of dark flame lick
 * up round a body from a shell about it, and fine threads whip round it like a web closing; all of it in the alpha pool, lit as
 * smoke is and never as light, so it darkens what is behind it and lights nothing. `createParticleBursts` hands it out as the
 * `darkFire` kind.
 *
 * @param {object} options
 * @param {object} options.spawn The particle system's spawn record.
 * @param {(pool: object) => void} options.put Hands the spawn record to a pool.
 * @param {{ alpha: object }} options.pools The system's pools, read at each burst; dark fire takes only `alpha`.
 * @param {() => number} [options.random=Math.random]
 * @returns {(x: number, y: number, z: number, n: number, size: number, speed: number) => void} Throws `n` tongues (and twice as
 *   many threads) round (x, y, z), `size` metres across, licking up at about `speed` metres a second.
 */
export function createDarkFire({ spawn, put, pools, random = Math.random }) {
  const rnd = random;
  return function darkFire(x, y, z, n, size, speed) {
    const reach = size * 0.5;
    for (let i = 0; i < n; i++) {
      // a tongue: from a shell round the body, licking up and in, short-lived, thinning as it climbs
      const a = rnd() * TAU,
        ring = reach * (0.45 + 0.55 * rnd()),
        k = 0.8 + rnd() * 0.4;
      spawn.x = x + Math.cos(a) * ring;
      spawn.y = y + (rnd() - 0.5) * size * 0.9;
      spawn.z = z + Math.sin(a) * ring;
      spawn.vx = -Math.cos(a) * speed * 0.15 * rnd();
      spawn.vy = speed * (0.5 + rnd() * 0.7);
      spawn.vz = -Math.sin(a) * speed * 0.15 * rnd();
      spawn.life = 0.6 + rnd() * 0.6;
      spawn.size = size * (0.14 + rnd() * 0.12);
      spawn.r = TONGUE[0] * k;
      spawn.g = TONGUE[1] * k;
      spawn.b = TONGUE[2] * k;
      spawn.drag = 1.6;
      spawn.grav = 1.2; // it rises faster as it goes, as a flame's tip does
      spawn.e1 = 0.7 + rnd() * 0.25;
      spawn.e2 = 0; // no fire's glow beneath it
      spawn.e3 = 0.15;
      put(pools.alpha);
    }
    for (let i = 0; i < n * THREADS; i++) {
      // a thread of the web: whipped round the body about its upright, a little up, gone in a moment
      const a = rnd() * TAU,
        ring = reach * (0.6 + 0.5 * rnd()),
        turn = (rnd() < 0.5 ? -1 : 1) * speed * (1 + rnd());
      spawn.x = x + Math.cos(a) * ring;
      spawn.y = y + (rnd() - 0.5) * size;
      spawn.z = z + Math.sin(a) * ring;
      spawn.vx = -Math.sin(a) * turn;
      spawn.vy = speed * (rnd() - 0.2) * 0.6;
      spawn.vz = Math.cos(a) * turn;
      spawn.life = 0.4 + rnd() * 0.5;
      spawn.size = 0.03 + rnd() * 0.02;
      spawn.r = THREAD[0];
      spawn.g = THREAD[1];
      spawn.b = THREAD[2];
      spawn.drag = 2;
      spawn.grav = 0.5;
      spawn.e1 = 1;
      spawn.e2 = DROP_FLAG;
      spawn.e3 = 0;
      put(pools.alpha);
    }
  };
}
