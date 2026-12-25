/**
 * The noise a builder shades and roughens with where its world gives none of its own. One for all of them, made when it is first
 * asked for (its table takes a moment). The shapes they stand in are `defaultUnitShapes` of `primitives.js`.
 *
 * @level matter
 * @module
 */
import { createNoise } from '../../math/numbers/noise.js';

let sharedNoise = null;

/**
 * The noise itself, of the engine's own seed.
 *
 * @returns {ReturnType<typeof createNoise>} The same one at every call.
 */
const defaultNoise = () => (sharedNoise ??= createNoise());

/**
 * Its smooth noise of one size.
 *
 * @returns {(x: number, z: number, seed: number) => number} Reads it at a place, 0 to 1.
 */
export const defaultValueNoise = () => defaultNoise().vnoise;

/**
 * Its fractal noise, sizes summed.
 *
 * @returns {(x: number, z: number, octaves: number, seed: number) => number} Reads it at a place, 0 to 1.
 */
export const defaultFractalNoise = () => defaultNoise().fbm;
