/**
 * A filled house kit cut into cells of the ground, so a renderer can cull and batch each cell: a cell's arrays per kind, its bounding
 * sphere, and whether it holds only small parts. Worker-safe.
 *
 * ```js
 * const houses = createHouseKit({ shapes: createUnitShapes() }),
 *   kit = houses.kitNew();
 * for (const kind of KIT_KEYS) kit[kind].pb = []; // each part's start is noted, so that the kit can be cut
 * kitWear(kit, 3, 2);
 * const cells = cutKit(kit, 16); // squares of sixteen metres: a list to each kind
 * ```
 *
 * @level matter
 * @need a town's houses cut into squares of the ground, for each to be drawn by itself
 * @module
 */

import { sphereOf } from '../meshes/geometry-view.js';
import { cutBuilderCells } from '../builder/builder-cells.js';
import { EDGED_KEYS, KIT_KEYS } from '../builder/house-kit-palette.js';
import { wornParts } from '../meshes/worn-parts.js';

const SMALL = 0.75; // metres, measured on the part's longest axis
const wornCell = (kind, cell) => (EDGED_KEYS.includes(kind) ? { ...cell, parts: wornParts(cell.parts) } : cell);

/**
 * A kit's parts cut into square cells of the ground, each kind on its own; parts under 0.75 m on their longest axis are set
 * apart as small (but never glass or stains, which always follow their main batch).
 * @param {object} B - A filled kit whose builders were made with part marks (`pb = []` on each kind before filling).
 * @param {number} cs - The cells' side, in metres.
 * @param {boolean} [smallApart=true] - Whether small parts go in cells of their own.
 * @param {boolean} [indexed=false] - Share, in the kinds that have no worn edges (`EDGED_KEYS`: those always do), matching vertex records within each cell, keeping triangle order and bounds.
 * @returns {Array<Array<{small: boolean, parts: object, sphere: object}>>} A list of cells to each of {@link geometry/builder/house-kit-palette!KIT_KEYS | KIT_KEYS}.
 */
export const cutKit = (B, cs, smallApart = true, indexed = false) =>
  KIT_KEYS.map(k =>
    cutBuilderCells(B[k], cs, smallApart && k !== 'glass' && k !== 'stain' ? SMALL : 0, indexed).map(cell => wornCell(k, cell)),
  );
/**
 * Kits already gathered by cells (one kit's arrays to a cell, each in {@link geometry/builder/house-kit-palette!KIT_KEYS | KIT_KEYS}'s order) in {@link cutKit}'s shape, nothing set apart as small.
 * @param {Array<object[]>} kits - Each cell's arrays, a kind to each.
 * @returns {Array<Array<{small: boolean, parts: object, sphere: object}>>}
 */
export const kitsByCell = kits =>
  KIT_KEYS.map((k, kind) =>
    kits
      .map(kit => kit[kind])
      .filter(parts => parts.position.length)
      .map(parts => wornCell(k, { small: false, parts, sphere: sphereOf(parts.position) })),
  );
