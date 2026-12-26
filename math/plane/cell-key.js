/**
 * One key for a cell of a grid, for a Map of what stands in each cell (colliders, buckets of points).
 *
 * @level matter
 * @module
 */

/**
 * Keep common cells as small numeric keys. A row outside the packed range uses a separate key so two distant places can never share a
 * collider bucket.
 *
 * @param {number} column The cell's whole-numbered column.
 * @param {number} row Its row.
 * @returns {number | string} A number for rows from -2048 to 2047, which is quick to look up; text for any farther away.
 */
export function cellKey(column, row) {
  if (row >= -2048 && row < 2048 && Math.abs(column) < 2 ** 39) return (column + 2048) * 4096 + row + 2048;
  return column + ',' + row;
}
