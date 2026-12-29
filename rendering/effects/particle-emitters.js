/**
 * What sends particles up without end: mist over the ground, columns of smoke, fires.
 *
 * ```js
 * const emit = createParticleEmitters({ spawn, put });
 * ```
 *
 * @level part
 * @need a camp's fire, a chimney's smoke, mist over a marsh
 * @module
 */

import { TAU, clamp } from '../../math/numbers/scalar.js';

/**
 * Default linear RGB tint and emission colour table for `createParticleEmitters`:
 * `mistTint`, `smokeHighTint`, `smokeLowTint`, `flame`, `flameGreenJitter` (green-channel random spread),
 * `spark`, `halo`, `woodSmokeTint`, and `sootTint`. Values above `1` represent HDR emissive brightness.
 */
export const DEFAULT_EMITTER_COLORS = Object.freeze({
  mistTint: [1, 1, 1],
  smokeHighTint: [1.3, 1.3, 1.3],
  smokeLowTint: [1, 1, 1],
  flame: [1.2, 0.45, 0.08],
  flameGreenJitter: 0.18,
  spark: [4.2, 1.8, 0.42],
  halo: [0.28, 0.1, 0.025],
  woodSmokeTint: [1, 1, 1],
  sootTint: [1, 0.96, 0.92],
});

const BED_BURNS = 0.8; // how far out from the middle of a bed of coals tongues break out, as a share of its half width

/**
 * Recipes for particles that sites send up, for a particle system such as `createParticleSystem`: ground mist, columns of smoke and
 * fires with their sparks, glow and soot. Each fills the system's `spawn` record and hands it over with `put(pool)`, once per
 * particle; nothing is allocated.
 *
 * `spawn` fields written: x, y, z (metres), vx, vy, vz (metres a second), life (seconds), size (metres), r, g, b (linear, may
 * exceed 1 for light), drag, grav, and e1, e2, e3: the shader's opacity, heat and growth for this particle.
 *
 * @param {object} options
 * @param {object} options.spawn The particle system's spawn record.
 * @param {(pool: object) => void} options.put Hands the spawn record to a pool.
 * @param {() => number} [options.random=Math.random]
 * @param {number} [options.hearth=4] Metres: a column of smoke narrower than this is a hearth's or a campfire's (thin, pale, brief),
 *   not a burning building's.
 * @param {Partial<typeof DEFAULT_EMITTER_COLORS>} [options.colors] Linear RGB palettes for flames, sparks, halos, mist, smoke and
 *   soot.
 * @returns {{ mist: Function, smoke: Function, fire: Function }} One function to each kind, called for every particle that is due.
 */
export function createParticleEmitters({ spawn, put, random = Math.random, hearth = 4, colors = {} }) {
  const randomValue = random;
  const palette = { ...DEFAULT_EMITTER_COLORS, ...colors };

  /**
   * One wisp of mist lying low over a disc of radius `site.r` about (site.x, site.z): broad pale veils, thickest at night (`day`
   * 0 at night, 1 by day), drifting slowly. `groundAt(x, z)` is the ground's height there. site.size: the wisp's size. Optional:
   * site.tint (its colour, linear RGB: the emitters' mist colour), site.thick (how dense, 1): a dark tint and a thick wisp make the
   * shadows that creep over a haunted ground, a green one a marsh's reek.
   */
  function mist(site, groundAt, day, pool) {
    const angle = randomValue() * TAU,
      radialDistance = Math.sqrt(randomValue()) * site.r,
      x = site.x + Math.cos(angle) * radialDistance,
      z = site.z + Math.sin(angle) * radialDistance,
      brightness = 0.62 + randomValue() * 0.12,
      thick = 0.45 + 0.55 * (1 - day);
    spawn.x = x;
    spawn.y = groundAt(x, z) + 0.25 + randomValue() * 0.6;
    spawn.z = z;
    spawn.vx = (randomValue() - 0.5) * 0.25;
    spawn.vy = 0.02 + randomValue() * 0.04;
    spawn.vz = (randomValue() - 0.5) * 0.25;
    spawn.life = 12 + randomValue() * 8;
    spawn.size = site.size * (0.7 + randomValue() * 0.6);
    const tint = site.tint ?? palette.mistTint;
    spawn.r = brightness * tint[0];
    spawn.g = brightness * tint[1];
    spawn.b = brightness * tint[2];
    spawn.drag = 0.02;
    spawn.grav = 0;
    spawn.e1 = Math.min(1, (0.1 + randomValue() * 0.08) * thick * (site.thick ?? 1));
    spawn.e2 = 0;
    spawn.e3 = 0.12;
    put(pool);
  }

  // Small, near one another and all at one pace, so that they are seen as one thread; what is behind has had the wind for longer.
  function threadOfSmoke(site, pool) {
    const { size } = site,
      brightness = (0.3 + randomValue() * 0.08) * (site.dark ?? 1);
    spawn.x = site.x + (randomValue() - 0.5) * size * 0.05;
    spawn.y = site.y;
    spawn.z = site.z + (randomValue() - 0.5) * size * 0.05;
    spawn.vx = (randomValue() - 0.5) * 0.1;
    spawn.vy = (0.95 + randomValue() * 0.2) * Math.sqrt(size);
    spawn.vz = (randomValue() - 0.5) * 0.1;
    spawn.life = 11 + randomValue() * 6;
    spawn.size = size * (0.2 + randomValue() * 0.07);
    spawn.r = brightness * palette.smokeHighTint[0];
    spawn.g = brightness * palette.smokeHighTint[1];
    spawn.b = brightness * palette.smokeHighTint[2];
    spawn.drag = 0.09;
    spawn.grav = 0;
    spawn.e1 = (0.17 + randomValue() * 0.06) * (site.thin ?? 1);
    spawn.e2 = 0;
    spawn.e3 = 0.5 + randomValue() * 0.12;
    put(pool);
  }

  /**
   * One puff of a column of smoke at (site.x, site.y, site.z), `site.size` metres across: dense dark puffs at the root, and now and
   * then a big slow one that carries it high and downwind. A narrow column (under `hearth`) is paler and briefer, as a cooking
   * fire's is. Optional: site.dark (darkness, 1), site.heat (how it rises, 0.08), site.thin (opacity, 1). With site.thread it is no column of
   * puffs but one thin thread that climbs slowly, leans over and is drawn out by the wind, as from a chimney on a quiet day: some six puffs a second.
   */
  function smoke(site, pool) {
    if (site.thread) return threadOfSmoke(site, pool);
    const size = site.size,
      small = 1 - clamp(size / hearth, 0, 1),
      brightness = (0.1 + randomValue() * 0.17) * (site.dark ?? 1) * (1 + 1.8 * small),
      brief = 1 - 0.6 * small,
      j = size * 0.16,
      heat = site.heat ?? 0.08,
      up = Math.sqrt(size / 8),
      thin = site.thin ?? 1;
    if (randomValue() < 0.24) {
      spawn.x = site.x + (randomValue() - 0.5) * j;
      spawn.y = site.y + size * 0.2;
      spawn.z = site.z + (randomValue() - 0.5) * j;
      spawn.vx = (randomValue() - 0.5) * 0.6;
      spawn.vy = (2.3 + randomValue() * 1.5) * up;
      spawn.vz = (randomValue() - 0.5) * 0.6;
      spawn.life = (14 + randomValue() * 9) * brief;
      spawn.size = size * (0.4 + randomValue() * 0.3);
      spawn.r = brightness * palette.smokeHighTint[0];
      spawn.g = brightness * palette.smokeHighTint[1];
      spawn.b = brightness * palette.smokeHighTint[2];
      spawn.drag = 0.1;
      spawn.grav = 0.1;
      spawn.e1 = (0.34 + randomValue() * 0.2) * thin * brief;
      spawn.e2 = heat * 0.5;
      spawn.e3 = 1.1 + randomValue() * 0.4;
    } else {
      spawn.x = site.x + (randomValue() - 0.5) * j;
      spawn.y = site.y;
      spawn.z = site.z + (randomValue() - 0.5) * j;
      spawn.vx = (randomValue() - 0.5) * 0.9;
      spawn.vy = (2.0 + randomValue() * 1.7) * up;
      spawn.vz = (randomValue() - 0.5) * 0.9;
      spawn.life = 5.5 + randomValue() * 4.5;
      spawn.size = size * (0.22 + randomValue() * 0.2);
      spawn.r = brightness * palette.smokeLowTint[0];
      spawn.g = brightness * palette.smokeLowTint[1];
      spawn.b = brightness * palette.smokeLowTint[2];
      spawn.drag = 0.12;
      spawn.grav = 0.12;
      spawn.e1 = (0.5 + randomValue() * 0.3) * thin;
      spawn.e2 = heat;
      spawn.e3 = 0.9 + randomValue() * 0.6;
    }
    put(pool);
  }

  // A tongue that stands on the coals: its root lies on their heap, wherever over the bed it breaks out, and it licks up and dies there
  // rather than climbing away; the tall ones are in the middle, where the coals are hottest.
  function tongueOnCoals(site) {
    const angle = randomValue() * TAU,
      away = Math.sqrt(randomValue()) * BED_BURNS, // of the bed's half width
      reach = (away * site.bed) / 2;
    spawn.x = site.x + Math.cos(angle) * reach;
    spawn.y = site.y - (site.heap ?? 0) * away * away;
    spawn.z = site.z + Math.sin(angle) * reach;
    spawn.vx = -Math.cos(angle) * away * 0.08; // the draught of the middle leans the outer ones inward
    spawn.vy = 0.05 + randomValue() * 0.1;
    spawn.vz = -Math.sin(angle) * away * 0.08;
    spawn.life = 0.5 + randomValue() * 0.6;
    spawn.size = site.size * (1 - 0.55 * away) * (0.7 + randomValue() * 0.6);
    spawn.drag = 0.6;
    spawn.grav = 0;
  }

  /**
   * One tongue of a fire at (site.x, site.y, site.z), `site.size` metres across, into the additive pool `add`; with it, by chance,
   * a spark (site.sparks, 0.32), a glow in the air above (site.halo, 0.1) and soot into the blended pool `alpha` (site.soot, 0.14):
   * thin pale wisps for a wood fire burning well (site.wood), black soot otherwise. site.hot scales its light (1). A fire on a bed of
   * coals (site.bed, how wide the bed is in metres, and site.heap, how high it is heaped: `fireOnCoals`) keeps each tongue's root there.
   */
  function fire(site, add, alpha) {
    const z = site.size,
      root = Math.sqrt(z),
      hot = site.hot ?? 1;
    if (site.bed) tongueOnCoals(site);
    else {
      spawn.x = site.x + (randomValue() - 0.5) * z * 0.9;
      spawn.y = site.y + randomValue() * 0.12 * z;
      spawn.z = site.z + (randomValue() - 0.5) * z * 0.9;
      spawn.vx = (randomValue() - 0.5) * 0.35;
      spawn.vy = (0.5 + randomValue() * 0.9) * root;
      spawn.vz = (randomValue() - 0.5) * 0.35;
      spawn.life = 0.45 + randomValue() * 0.5;
      spawn.size = z * (0.6 + randomValue() * 0.6);
      spawn.drag = 0.6;
      spawn.grav = 0.8;
    }
    spawn.r = palette.flame[0] * hot;
    spawn.g = (palette.flame[1] + randomValue() * palette.flameGreenJitter) * hot;
    spawn.b = palette.flame[2] * hot;
    spawn.e1 = 1;
    spawn.e2 = 0;
    spawn.e3 = 0.12;
    put(add);
    if (randomValue() < (site.sparks ?? 0.32)) {
      spawn.x = site.x + (randomValue() - 0.5) * z * 0.6;
      spawn.y = site.y + 0.5 * z;
      spawn.z = site.z + (randomValue() - 0.5) * z * 0.6;
      spawn.vx = (randomValue() - 0.5) * 1.6 * root;
      spawn.vy = (1.8 + randomValue() * 2.6) * root;
      spawn.vz = (randomValue() - 0.5) * 1.6 * root;
      spawn.life = 1.4 + randomValue() * 2.6;
      spawn.size = (0.035 + randomValue() * 0.04) * root;
      spawn.r = palette.spark[0];
      spawn.g = palette.spark[1];
      spawn.b = palette.spark[2];
      spawn.drag = 0.35;
      spawn.grav = 0.3;
      spawn.e1 = 2;
      spawn.e2 = 0;
      spawn.e3 = 0.7;
      put(add);
    }
    if (randomValue() < (site.halo ?? 0.1)) {
      spawn.x = site.x;
      spawn.y = site.y + z * 1.7;
      spawn.z = site.z;
      spawn.vx = 0;
      spawn.vy = 0.4;
      spawn.vz = 0;
      spawn.life = 0.5 + randomValue() * 0.5;
      spawn.size = z * 3.2;
      spawn.r = palette.halo[0] * hot;
      spawn.g = palette.halo[1] * hot;
      spawn.b = palette.halo[2] * hot;
      spawn.drag = 0.5;
      spawn.grav = 0;
      put(add);
    }
    if (randomValue() < (site.soot ?? 0.14)) {
      if (site.wood) {
        const brightness = 0.36 + randomValue() * 0.16;
        spawn.x = site.x + (randomValue() - 0.5) * z * 0.4;
        spawn.y = site.y + z * 1.3;
        spawn.z = site.z + (randomValue() - 0.5) * z * 0.4;
        spawn.vx = (randomValue() - 0.5) * 0.3;
        spawn.vy = (1.3 + randomValue() * 0.9) * root;
        spawn.vz = (randomValue() - 0.5) * 0.3;
        spawn.life = (6 + randomValue() * 5) * Math.sqrt(root);
        spawn.size = z * (0.9 + randomValue() * 0.8);
        spawn.r = brightness * palette.woodSmokeTint[0];
        spawn.g = brightness * palette.woodSmokeTint[1];
        spawn.b = brightness * palette.woodSmokeTint[2];
        spawn.drag = 0.15;
        spawn.grav = 0.15;
        spawn.e1 = 0.13 + randomValue() * 0.11;
        spawn.e2 = 0.35;
        spawn.e3 = 1.3;
      } else {
        const brightness = 0.04 + randomValue() * 0.04;
        spawn.x = site.x + (randomValue() - 0.5) * z * 0.5;
        spawn.y = site.y + z * 1.5;
        spawn.z = site.z + (randomValue() - 0.5) * z * 0.5;
        spawn.vx = (randomValue() - 0.5) * 0.4;
        spawn.vy = (1.6 + randomValue() * 1.2) * root;
        spawn.vz = (randomValue() - 0.5) * 0.4;
        spawn.life = (4 + randomValue() * 3.5) * Math.sqrt(root);
        spawn.size = z * (0.8 + randomValue() * 0.7);
        spawn.r = brightness * palette.sootTint[0];
        spawn.g = brightness * palette.sootTint[1];
        spawn.b = brightness * palette.sootTint[2];
        spawn.drag = 0.2;
        spawn.grav = 0.2;
        spawn.e1 = 0.42 + randomValue() * 0.28;
        spawn.e2 = 0.6;
        spawn.e3 = 1.2;
      }
      put(alpha);
    }
  }

  return { mist, smoke, fire };
}

/**
 * A camera's shake as a tremor that rolls through the ground: a few slow, smooth waves (two to three a second) that die away, never
 * a new random offset every frame (which makes the whole picture jitter). Writes the offset into `out` ({ set(x, y, z) }, such as
 * a Vector3) for a shake of `strength` with `left` of its `duration` seconds remaining; `reach` is the metres moved per unit of
 * strength.
 */
export function shakeOffset(out, strength, left, duration, reach = 0.18) {
  const amplitude = strength * reach * Math.max(0, left / duration) ** 1.5,
    u = left;
  return out.set(
    amplitude * (Math.sin(u * 13.1) * 0.6 + Math.sin(u * 19.7 + 1.3) * 0.4),
    amplitude * (Math.sin(u * 11.3 + 2.1) * 0.6 + Math.sin(u * 21.9) * 0.4) * 0.7,
    amplitude * (Math.sin(u * 15.5 + 0.7) * 0.6 + Math.sin(u * 9.7 + 2.9) * 0.4),
  );
}

/**
 * Shakes a camera for a frame, if a shake is running: a few smooth waves that die away (`shakeOffset`). The shake is a record a
 * world's scripts set off: `shake` its strength in metres (spent, it is set to 0, so the next one is as strong as it is, not as the
 * strongest before it), `shakeT` its seconds left, `shakeDur` its length in seconds, and `off` a vector the offset is written in.
 *
 * @param {{ shake: number, shakeT: number, shakeDur: number, off: THREE.Vector3 }} shake
 * @param {THREE.Vector3} position The camera's position, moved by the offset.
 * @param {number} dt Seconds since the last frame.
 * @param {number} [reach=0.18] How far a shake moves the camera, as a share of its strength.
 */
export function shakeCamera(shake, position, dt, reach = 0.18) {
  if (!(shake.shakeT > 0)) return;
  shake.shakeT -= dt;
  position.add(shakeOffset(shake.off, shake.shake, shake.shakeT, shake.shakeDur, reach));
  if (shake.shakeT <= 0) shake.shake = 0;
}
