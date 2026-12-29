/**
 * Faces that lie under a wide roof: they see less of the sky than faces in the open, so the light on them is that which comes back off what stands round them, warmer and dimmer.
 * Worker-safe.
 *
 * ```js
 * import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
 * import { roofed } from 'roamwright/geometry/builder/roofed-faces.js';
 *
 * const faces = new CityFaces();
 * roofed(faces, 0.4, () => faces.ground([[0, 0, 0], [4, 0, 0], [0, 0, 4], [4, 0, 4]], [[0, 0], [4, 0], [0, 4], [4, 4]]));
 * ```
 *
 * @level part
 * @need a floor, rows of seats, a stage, a market or a platform under a broad roof that are lit as if under it
 * @module
 */

import { SURFACE } from './city-surface.js';

const CORNERS = 4, // to a face
  SKY = 3, // where a corner's kind holds the share of the sky it sees; first it says what it is of
  MIRRORS = new Set([SURFACE.steel, SURFACE.metal]); // metal shows what lies past the roof's edge, and is left as it is

/**
 * @template T
 * @param {import('./city-surface.js').CityFaces} faces What it is laid into.
 * @param {number} share How much of its sky is left to whatever is laid, 0 to 1.
 * @param {() => T} lay Lays it.
 * @returns {T} What `lay` returned.
 */
export function roofed(faces, share, lay) {
  const first = faces.faces,
    made = lay();
  for (let corner = first * CORNERS; corner < faces.faces * CORNERS; corner++)
    if (!MIRRORS.has(faces.kind[corner * CORNERS])) faces.kind[corner * CORNERS + SKY] *= share;
  return made;
}
