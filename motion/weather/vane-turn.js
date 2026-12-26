/**
 * A weathervane that swings with the wind: it eases round to it the shorter way, and trembles a little at its end.
 *
 * ```js
 * import { vaneInWind } from 'roamwright/motion/weather/vane-turn.js';
 *
 * const vane = { rotation: { y: 0 } }, // a mesh, its head along +z
 *   turn = vaneInWind(vane);
 * turn({ x: 3, y: 1 }, 12.5, 1 / 60); // each frame: the wind along x and z, the seconds so far, this frame's own
 * ```
 *
 * @level part
 * @need a weathervane, a flag's staff or a sign that turns with the wind
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';

/**
 * Lets a thing turn about its height with the wind.
 *
 * @param {{ rotation: { y: number } }} vane What turns.
 * @param {object} [told]
 * @param {number} [told.pace=1.6] The share of the way left that it turns in a second.
 * @param {number} [told.tremble=0.12] Radians it trembles by.
 * @returns {(wind: { x: number, y: number }, seconds: number, dt: number) => void} To be called each frame; `wind.y` is the wind along z.
 */
export function vaneInWind(vane, { pace = 1.6, tremble = 0.12 } = {}) {
  let heading = 0;
  return (wind, seconds, dt) => {
    const off = Math.atan2(wind.x, wind.y) + tremble * Math.sin(seconds * 1.7) * Math.sin(seconds * 0.43) - heading;
    heading += (off - Math.round(off / TAU) * TAU) * Math.min(1, dt * pace);
    vane.rotation.y = heading;
  };
}
