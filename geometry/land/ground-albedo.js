/**
 * The colour of the ground under a point wherever the visitor is, for what the ground throws up: a burst's dust, a hoof's, mud from a
 * wheel. It is read off the baked colours of whichever land the visitor stands on, and in a space without one is a loose tone of its own.
 *
 * ```js
 * import { createGroundAlbedo } from 'roamwright/geometry/land/ground-albedo.js';
 *
 * let place = 'valley';
 * const groundAlbedo = createGroundAlbedo({
 *   lands: [{ here: () => place === 'valley', colourAt: (x, z, out) => Object.assign(out, [120, 108, 80]) }],
 *   loose: () => [190, 170, 130],
 * });
 * groundAlbedo(10, 20, [0, 0, 0]); // the valley's ground as linear light
 * ```
 *
 * @level part
 * @need dust and mud thrown up in the colour of the ground they come from
 * @module
 */
import { SRGB2LIN } from '../../math/numbers/color.js';

/**
 * Makes the reader.
 * @param {object} options
 * @param {{ here: () => boolean, colourAt: (x: number, z: number, out: number[]) => unknown }[]} options.lands - The baked lands: whether the visitor stands on one, and what writes its colour at a place in sRGB bytes. The first that is `here` is read.
 * @param {() => ArrayLike<number>} options.loose - The loose ground of any other space, sRGB bytes.
 * @returns {(x: number, z: number, out: number[]) => number[]} Writes the ground's colour at (x, z), in metres of the space the visitor is in, into `out` as linear red, green and blue, 0 to 1, and returns it.
 */
export function createGroundAlbedo({ lands, loose }) {
  const read = [0, 0, 0];
  return function groundAlbedo(x, z, out) {
    let colour = read;
    const land = lands.find(({ here }) => here());
    if (land) land.colourAt(x, z, read);
    else colour = loose();
    for (let c = 0; c < 3; c++) out[c] = SRGB2LIN[colour[c] | 0];
    return out;
  };
}
