/**
 * A yes or no for every cell of a grid, one bit to each.
 *
 * ```js
 * const mask = packCellMask(64, 64, index => index % 64 < 20); // yes for the first twenty columns
 * if (cellIsSet(mask, 12, 40)) into.box(12, 0.1, 40, 1, 0.2, 1, [0.2, 0.3, 0.1]);
 * ```
 *
 * @level matter
 * @need to mark the squares of a grid, one bit for each, as where grass may grow
 * @module
 */

/**
 * Pack a grid into one bit per cell. The predicate receives the row-major index
 * `row * width + column`. Transfer the returned `bits.buffer` with the mask when
 * handing it to a worker.
 *
 * @param {number} width - Positive integer column count.
 * @param {number} height - Positive integer row count.
 * @param {(index: number) => boolean} includesIndex - Selects cells to mark.
 * @returns {{ width: number, height: number, bits: Uint8Array }} The mask.
 */
export function packCellMask(width, height, includesIndex) {
  if (!(Number.isSafeInteger(width) && width > 0 && Number.isSafeInteger(height) && height > 0))
    throw new RangeError('Cell mask dimensions must be positive integers');
  const length = width * height;
  const bits = new Uint8Array(Math.ceil(length / 8));
  for (let cellIndex = 0; cellIndex < length; cellIndex++) {
    if (includesIndex(cellIndex)) bits[Math.floor(cellIndex / 8)] |= 1 << (cellIndex & 7);
  }
  return { width, height, bits };
}

/**
 * Read membership at cell coordinates, rounding down within a cell. Coordinates outside the grid return false.
 *
 * @param {{ width: number, height: number, bits: Uint8Array }} mask What {@link packCellMask} gave.
 * @param {number} x The column.
 * @param {number} y The row.
 */
export function cellIsSet(mask, x, y) {
  if (!(x >= 0 && x < mask.width && y >= 0 && y < mask.height)) return false;
  const cellIndex = Math.floor(y) * mask.width + Math.floor(x);
  return (mask.bits[Math.floor(cellIndex / 8)] & (1 << (cellIndex & 7))) !== 0;
}
