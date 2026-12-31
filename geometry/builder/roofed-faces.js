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
  WHOLE = 127, // a normal's length in its bytes
  MIRRORS = new Set([SURFACE.steel, SURFACE.metal]); // metal shows what lies past the roof's edge, and is left as it is

const threeOf = (list, at, one) => [list[at] / one, list[at + 1] / one, list[at + 2] / one];

/**
 * @template T
 * @param {import('./city-surface.js').CityFaces} faces What it is laid into.
 * @param {number} share How much of its sky is left to whatever is laid, 0 to 1.
 * @param {() => T} lay Lays it.
 * @param {(point: number[], normal: number[]) => boolean} [isOut] Tells a corner that looks out from under the roof, as the outer side of its last wall does, and keeps all of its sky; none unless told.
 * @returns {T} What `lay` returned.
 */
export function roofed(faces, share, lay, isOut = null) {
  const first = faces.faces,
    made = lay();
  for (let corner = first * CORNERS; corner < faces.faces * CORNERS; corner++)
    if (
      !MIRRORS.has(faces.kind[corner * CORNERS]) &&
      !isOut?.(threeOf(faces.position, corner * 3, 1), threeOf(faces.normal, corner * 4, WHOLE))
    )
      faces.kind[corner * CORNERS + SKY] *= share;
  return made;
}

/**
 * What of a house weathers or was cut otherwise on one of its sides, though it is laid of the same blocks: a wall greyed by the rain without and tan as from the quarry under a roof.
 *
 * ```js
 * import { CityFaces, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
 * import { repainted } from 'roamwright/geometry/builder/roofed-faces.js';
 *
 * const faces = new CityFaces().use(SURFACE.travertine, [0.79, 0.72, 0.62]);
 * repainted(faces, { surface: SURFACE.travertine, tint: [0.7, 0.64, 0.5] }, () => faces.ground([[0, 0, 0], [4, 0, 0], [0, 0, 4], [4, 0, 4]], [[0, 0], [4, 0], [0, 4], [4, 4]]), ([x]) => x < 5);
 * ```
 *
 * @template T
 * @param {import('./city-surface.js').CityFaces} faces What it is laid into.
 * @param {object} o
 * @param {number} o.surface Only what is of this stuff, one of `SURFACE`.
 * @param {readonly number[]} o.tint What its colour is multiplied by there, linear.
 * @param {() => T} lay Lays it.
 * @param {(point: number[], normal: number[]) => boolean} isThere Tells a corner of that side.
 * @returns {T} What `lay` returned.
 */
export function repainted(faces, { surface, tint }, lay, isThere) {
  const first = faces.faces,
    made = lay();
  for (let corner = first * CORNERS; corner < faces.faces * CORNERS; corner++) {
    if (faces.kind[corner * CORNERS] !== surface) continue;
    if (!isThere(threeOf(faces.position, corner * 3, 1), threeOf(faces.normal, corner * 4, WHOLE))) continue;
    for (let k = 0; k < 3; k++) faces.paint[corner * CORNERS + k] = Math.round(faces.paint[corner * CORNERS + k] * tint[k]);
  }
  return made;
}
