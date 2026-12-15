// A filled house kit cut into cells of the ground, so a renderer can cull and batch each cell: a cell's arrays per kind, its
// bounding sphere, and whether it holds only small parts. Worker-safe.
import { sphereOf } from './builder.js';
import { cutBuilderCells } from './builder-cells.js';
import { KIT_KEYS } from './house-kit-frame.js';
import { indexParts } from './index-parts.js';

const SMALL = 0.75; // metres, measured on the part's longest axis
/**
 * A kit's parts cut into square cells of the ground, each kind on its own; parts under 0.75 m on their longest axis are set
 * apart as small (but never glass or stains, which always follow their main batch).
 * @param {object} B - A filled kit whose builders were made with part marks (`pb = []` on each kind before filling).
 * @param {number} cs - The cells' side, in metres.
 * @param {boolean} [smallApart=true] - Whether small parts go in cells of their own.
 * @param {boolean} [indexed=false] - Share matching vertex records within each cell, keeping triangle order and bounds.
 * @returns {Array<Array<{small: boolean, parts: object, sphere: object}>>} A list of cells to each of {@link KIT_KEYS}.
 */
export const cutKit = (B, cs, smallApart = true, indexed = false) =>
  KIT_KEYS.map(k => {
    const cells = cutBuilderCells(B[k], cs, smallApart && k !== 'glass' && k !== 'stain' ? SMALL : 0);
    if (indexed) for (const cell of cells) cell.parts = indexParts(cell.parts);
    return cells;
  });
/**
 * Kits already gathered by cells (one kit's arrays to a cell, each in {@link KIT_KEYS}'s order) in {@link cutKit}'s shape, nothing set apart as small.
 * @param {Array<object[]>} kits - Each cell's arrays, a kind to each.
 * @returns {Array<Array<{small: boolean, parts: object, sphere: object}>>}
 */
export const kitsByCell = kits =>
  KIT_KEYS.map((k, kind) =>
    kits
      .map(kit => kit[kind])
      .filter(parts => parts.position.length)
      .map(parts => ({ small: false, parts, sphere: sphereOf(parts.position) })),
  );
