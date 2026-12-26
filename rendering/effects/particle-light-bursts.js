/**
 * The flash and the sparks of a burst, as particles; no real light is lit.
 *
 * @level part
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';

/** Metres: a burst of light smaller than this is the sparks of a blow, which fall fast and light nothing round them. */
export const SPARK_BURST = 0.15;

const FALL = -9.8; // metres a second squared

/**
 * The bursts that give light, for a particle system such as `createParticleSystem`: a burst of one colour with its bright core,
 * motes and thin haze, and a fireball with its tongues of flame, sparks and smoke. `createParticleBursts` hands these out by
 * kind; each fills the system's `spawn` record and hands it over with `put(pool)`, once per particle.
 *
 * @param {object} options
 * @param {object} options.spawn The particle system's spawn record.
 * @param {(pool: object) => void} options.put Hands the spawn record to a pool.
 * @param {{ alpha: object, additive: object }} options.pools The system's two pools, read at each burst.
 * @param {Record<string, number[]>} options.glows Colours by name; a fireball takes `fire`.
 * @param {() => number} [options.random=Math.random]
 * @returns {{ glow: (color: number[], x: number, y: number, z: number, n: number, size: number, speed: number) => void,
 *   fire: (x: number, y: number, z: number, n: number, size: number, speed: number) => void }}
 */
export function createLightBursts({ spawn, put, pools, glows, random = Math.random }) {
  const rnd = random;

  // A burst of light, or the sparks of a blow: a bright core, small and gone in a blink, motes thrown out that hang and drift down, and a
  // thin haze of the colour; the light it throws on what is near is the flash's. A few large additive puffs a burst's size
  // across, as it was, whited the picture out at a few metres.
  const SPARKS = SPARK_BURST, // metres: a burst smaller than this is the sparks of a blow, which fall fast and light nothing round them
    CORE = { puffs: 2, size: 0.38, glow: 0.3, life: 0.16, longer: 0.14 }, // the core's glows: a share of the burst's size and of its colour; seconds
    MOTE = { least: 0.025, more: 0.035, life: 0.7, longer: 1.2, sparkLife: 0.25, sparkLonger: 0.45 }, // metres; seconds
    HAZE = { per: 7, least: 8, size: 0.56, albedo: 0.11, life: 0.8, longer: 0.8 }, // a wisp of residue for every `per` motes, from `least` motes
    FIRE_LAYERS = 12; // a fireball of more flames than this dims each, so their overlap glows orange and does not add up to white
  function glow(colour, x, y, z, n, size, speed) {
    const spark = size < SPARKS,
      big = Math.min(size, 3);
    for (let i = 0; i < CORE.puffs; i++) {
      const k = CORE.glow * (0.8 + rnd() * 0.4);
      spawn.x = x;
      spawn.y = y;
      spawn.z = z;
      spawn.vx = spawn.vy = spawn.vz = 0;
      spawn.life = CORE.life + rnd() * CORE.longer;
      spawn.size = size * CORE.size * (0.7 + rnd() * 0.6);
      spawn.r = colour[0] * k;
      spawn.g = colour[1] * k;
      spawn.b = colour[2] * k;
      spawn.drag = 0;
      spawn.grav = 0;
      spawn.e2 = 1; // near-lens glare reduction for burst particles
      put(pools.additive);
    }
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1,
        round = rnd() * TAU,
        ring = Math.sqrt(1 - u * u),
        pace = speed * (0.25 + rnd() * 0.9),
        r = size * 0.15 * rnd(),
        k = 0.9 + rnd() * 0.8;
      spawn.x = x + ring * Math.cos(round) * r;
      spawn.y = y + u * r;
      spawn.z = z + ring * Math.sin(round) * r;
      spawn.vx = ring * Math.cos(round) * pace;
      spawn.vy = u * pace;
      spawn.vz = ring * Math.sin(round) * pace;
      spawn.life = spark ? MOTE.sparkLife + rnd() * MOTE.sparkLonger : MOTE.life + rnd() * MOTE.longer;
      spawn.size = (MOTE.least + rnd() * MOTE.more) * (spark ? 0.6 : 0.7 + 0.3 * big);
      spawn.r = colour[0] * k;
      spawn.g = colour[1] * k;
      spawn.b = colour[2] * k;
      spawn.drag = spark ? 1.2 : 1.8;
      spawn.grav = spark ? FALL * 0.6 : -0.4;
      spawn.e1 = 2; // an ember: a mote that twinkles and never shrinks below a pixel or two
      spawn.e2 = 1;
      put(pools.additive);
    }
    if (n < HAZE.least) return;
    for (let i = 0; i < n / HAZE.per; i++) {
      const a = rnd() * TAU,
        u = rnd() * 0.6 - 0.2,
        pace = speed * (0.08 + rnd() * 0.14),
        k = HAZE.albedo * (0.7 + rnd() * 0.6);
      spawn.x = x;
      spawn.y = y;
      spawn.z = z;
      spawn.vx = Math.cos(a) * pace;
      spawn.vy = u * pace;
      spawn.vz = Math.sin(a) * pace;
      spawn.life = HAZE.life + rnd() * HAZE.longer;
      spawn.size = size * HAZE.size * (0.8 + rnd() * 0.5);
      spawn.r = colour[0] * k;
      spawn.g = colour[1] * k;
      spawn.b = colour[2] * k;
      spawn.drag = 1.5;
      spawn.grav = 0.2;
      spawn.e1 = 0.18;
      put(pools.alpha); // a translucent, coloured residue absorbs light between the sparks
    }
  }

  // A fireball: glowing puffs, tongues of flame, sparks, and the smoke it leaves.
  function fire(x, y, z, n, size, speed) {
    const colour = glows.fire,
      dim = Math.sqrt(FIRE_LAYERS / Math.max(FIRE_LAYERS, n / 3));
    for (let i = 0; i < n; i++) {
      const u = rnd() * 2 - 1,
        round = rnd() * TAU,
        ring = Math.sqrt(1 - u * u),
        pace = speed * (0.25 + rnd() * 0.9),
        k = 0.6 + rnd() * 0.7,
        brightness = k * dim; // the flames' and the glows' brightness, the sparks' left whole
      if (i % 3 === 0) {
        spawn.x = x + ring * Math.cos(round) * size * 0.5;
        spawn.y = y;
        spawn.z = z + ring * Math.sin(round) * size * 0.5;
        spawn.vx = ring * Math.cos(round) * pace * 0.5;
        spawn.vy = Math.abs(u) * pace * 0.6 + speed * 0.45;
        spawn.vz = ring * Math.sin(round) * pace * 0.5;
        spawn.life = 0.5 + rnd() * 0.7;
        spawn.size = size * (0.7 + rnd() * 0.9);
        spawn.r = colour[0] * brightness;
        spawn.g = colour[1] * brightness;
        spawn.b = colour[2] * brightness;
        spawn.drag = 1.6;
        spawn.grav = 2.0;
        spawn.e1 = 1;
        spawn.e2 = 1;
        put(pools.additive);
      }
      // a fireball is tongues of flame as well as sparks
      else if (i % 3 === 1) {
        spawn.x = x;
        spawn.y = y;
        spawn.z = z;
        spawn.vx = ring * Math.cos(round) * pace * 1.4;
        spawn.vy = u * pace * 1.4 + speed * 0.6;
        spawn.vz = ring * Math.sin(round) * pace * 1.4;
        spawn.life = 0.9 + rnd() * 1.6;
        spawn.size = 0.06 + rnd() * 0.07;
        spawn.r = colour[0] * 1.3;
        spawn.g = colour[1] * 1.4;
        spawn.b = colour[2] * 1.6;
        spawn.drag = 1.4;
        spawn.grav = -3.0;
        spawn.e1 = 2;
        spawn.e3 = 0.5;
        spawn.e2 = 1;
        put(pools.additive);
      } else {
        spawn.x = x;
        spawn.y = y;
        spawn.z = z;
        spawn.vx = ring * Math.cos(round) * pace;
        spawn.vy = u * pace + speed * 0.5;
        spawn.vz = ring * Math.sin(round) * pace;
        spawn.life = 0.5 + rnd() * 1.1;
        spawn.size = size * (0.4 + rnd() * 0.9);
        spawn.r = colour[0] * brightness;
        spawn.g = colour[1] * brightness;
        spawn.b = colour[2] * brightness;
        spawn.drag = 2.2;
        spawn.grav = 2.5;
        spawn.e2 = 1;
        put(pools.additive);
      }
    }
    for (let i = 0; i < n / 6; i++) {
      const a = rnd() * TAU;
      spawn.x = x;
      spawn.y = y + 1;
      spawn.z = z;
      spawn.vx = Math.cos(a) * speed * 0.3;
      spawn.vy = 1.5 + rnd() * 2;
      spawn.vz = Math.sin(a) * speed * 0.3;
      spawn.life = 3 + rnd() * 3;
      spawn.size = size * (1.0 + rnd() * 1.3);
      spawn.r = 0.07;
      spawn.g = 0.065;
      spawn.b = 0.06;
      spawn.drag = 0.4;
      spawn.grav = 0.4;
      spawn.e1 = 0.5 + rnd() * 0.2;
      spawn.e2 = 0.7;
      spawn.e3 = 0.6;
      put(pools.alpha);
    }
  }

  return { glow, fire };
}
