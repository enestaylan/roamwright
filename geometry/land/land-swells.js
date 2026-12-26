/**
 * Rolling swells of a land's open country: broad, low rises and hollows that grow from nothing at the shore to their full
 * height toward the hills, as a prairie or a farmed plain lifts to a range's foothills. Held level where the caller asks
 * (under towns, fords and farmsteads), and zero on average, so a land's sea level, shore and settlements stay where they are.
 * Pure arithmetic over a noise function the land passes in: worker-safe, free of Three.js.
 *
 * ```js
 * const swell = createLandSwells({ noise: createNoise(7).fbm, swells: true });
 * ```
 *
 * @level matter
 * @need a plain that rolls, and is level under its towns
 * @module
 */

import { clamp, sstep } from '../../math/numbers/scalar.js';

/** The swells a land gets when it names only that it has them. */
export const SWELL_DEFAULTS = Object.freeze({
  wavelength: 900, // metres from one swell's crest to the next, roughly
  height: 3, // metres from a swell's mean to its crest just in from the shore
  rise: 3, // how many times higher they stand at `to`
  from: 150, // metres inland where they begin
  to: 4000, // and where they reach their full height
  octaves: 3,
  seed: 611,
});

/**
 * Makes a land's swell height function.
 * @param {object} o
 * @param {(x: number, z: number, octaves: number, seed: number) => number} o.noise - Fractal noise in [0, 1], about 0.5 on
 * average (the land's own `fbm`), read at (x, z) in wavelengths.
 * @param {Partial<typeof SWELL_DEFAULTS>} [o.swells] - The land's swells ({@link SWELL_DEFAULTS} filling what it leaves out).
 * @returns {(x: number, z: number, inland: number, held?: number) => number} `swellAt(x, z, inland, held)`: metres to add to
 * the ground at (x, z), `inland` metres from the shore; `held` (0 to 1) is how far the place is kept level.
 */
export function createLandSwells({ noise, swells = {} }) {
  if (typeof noise !== 'function') throw new Error('createLandSwells: a noise function is required');
  const { wavelength, height, rise, from, to, octaves, seed } = { ...SWELL_DEFAULTS, ...swells };
  const scale = 1 / wavelength;
  return function swellAt(x, z, inland, held = 0) {
    if (inland <= 0 || held >= 1) return 0;
    const grown = sstep(from, to, inland);
    const amplitude = height * (1 + (rise - 1) * grown) * sstep(0, from, inland);
    const wave = 2 * (noise(x * scale, z * scale, octaves, seed) - 0.5);
    return wave * amplitude * (1 - clamp(held, 0, 1));
  };
}

/**
 * A land's swells held level about the places people built: metres about each kind of place kept wholly level, and past them the
 * swells coming back. So a yard, a ford's approach or a hamlet never stands on a slope the swells made.
 * @param {object} options
 * @param {(x: number, z: number, octaves: number, seed: number) => number} options.noise - As {@link createLandSwells} takes it.
 * @param {Partial<typeof SWELL_DEFAULTS> | null} options.swells - The land's swells; a land that names none has none.
 * @param {[{ x: number, z: number }[] | undefined, number][]} options.holds - The kinds of places, each its places and the metres about them kept level.
 * @param {number} [options.fade=160] - Metres past those over which the swells return.
 * @returns {((x: number, z: number, inland: number, held?: number) => number) | null} As {@link createLandSwells} returns it, `held` what else keeps
 * the place level; null without swells.
 */
export function createHeldSwells({ noise, swells, holds, fade = 160 }) {
  if (!swells) return null;
  const swellAt = createLandSwells({ noise, swells }),
    places = holds.flatMap(([list = [], metres]) => list.map(({ x, z }) => [x, z, metres])),
    reach = Math.max(0, ...holds.map(([, metres]) => metres)) + fade;
  return function heldSwellAt(x, z, inland, held = 0) {
    let most = held;
    for (let i = 0; i < places.length && most < 1; i++) {
      const [atX, atZ, metres] = places[i],
        dx = x - atX,
        dz = z - atZ;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      most = Math.max(most, sstep(metres + fade, metres, Math.hypot(dx, dz)));
    }
    return swellAt(x, z, inland, most);
  };
}
