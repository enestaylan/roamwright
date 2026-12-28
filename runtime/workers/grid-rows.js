/**
 * Rows of baked grids, cut out to be sent from a worker and put back in their place on the page. A grid is a typed array of `rows`
 * rows, with any number of values to a row (a height, three of a normal, four of a cover).
 *
 * ```js
 * const heights = new Float32Array(65 * 65),
 *   band = cutRows([heights], 65, 0, 8); // on the worker
 * pasteRows([heights], 65, 0, band); // on the page
 * ```
 *
 * @level matter
 * @need rows of a grid baked on a worker and put back in their place
 * @module
 */

/**
 * Copy the half-open row interval [startRow, endRow) from each grid.
 *
 * @param {Array<Float32Array>} grids Typed arrays that hold the grid row by row, each with its own numbers to a cell.
 * @param {number} rows Rows of the whole grid.
 * @param {number} startRow The first row to copy.
 * @param {number} endRow The row after the last.
 */
const cutRows = (grids, rows, startRow, endRow) =>
  grids.map(grid => grid.slice((startRow * grid.length) / rows, (endRow * grid.length) / rows));
/**
 * Puts what cutRows cut back into grids of the same shapes, starting at startRow.
 *
 * @param {Array<Float32Array>} grids The arrays to write into.
 * @param {number} rows Rows of the whole grid.
 * @param {number} startRow The first row to write.
 * @param {Array<Float32Array>} bandData What {@link cutRows} gave.
 */
const pasteRows = (grids, rows, startRow, bandData) => grids.forEach((grid, i) => grid.set(bandData[i], (startRow * grid.length) / rows));

function checkBandSize(size) {
  if (!Number.isSafeInteger(size) || size <= 0) throw new RangeError('Band size must be a positive integer');
}

/**
 * Bake a grid locally with one yield after each synchronous band, including the tail.
 *
 * @param {number} rows Rows of the whole grid.
 * @param {number} bandSize Rows worked out before the page gets a turn.
 * @param {(from: number, to: number) => void} bake Works out the rows from `from` up to, not including, `to`.
 * @param {() => Promise<void>} yieldTurn Gives the page its turn (`nextFrame`).
 * @returns {Promise<void>} Kept when the last band is done.
 */
async function bakeRowBands(rows, bandSize, bake, yieldTurn) {
  checkBandSize(bandSize);
  if (!Number.isSafeInteger(rows) || rows < 0) throw new RangeError('Invalid row count');
  for (let from = 0; from < rows; from += bandSize) {
    bake(from, Math.min(rows, from + bandSize));
    await yieldTurn();
  }
}

/**
 * Fill the half-open interval [from, to) in typed destination grids of equal row count.
 * request(start, end) returns one cutRows result or a promise for it. Requests are
 * submitted synchronously in row order. Completed cuts are installed and released
 * immediately. Rejection waits for all outstanding writes before returning ownership.
 *
 * @param {Array<Float32Array>} grids The arrays to fill.
 * @param {number} rows Rows of the whole grid.
 * @param {object} options
 * @param {number} options.bandSize Rows asked for at once.
 */
async function fillRowBands(grids, rows, { bandSize, request, from = 0, to = rows }) {
  checkBandSize(bandSize);
  if (!Number.isSafeInteger(rows) || !Number.isSafeInteger(from) || !Number.isSafeInteger(to) || from < 0 || to < from || to > rows)
    throw new RangeError('Invalid row interval');
  const pending = [];
  async function fill(start, end) {
    const bandData = await request(start, end);
    pasteRows(grids, rows, start, bandData);
  }
  for (let start = from; start < to; start += bandSize) pending.push(fill(start, Math.min(start + bandSize, to)));
  try {
    await Promise.all(pending);
  } catch (error) {
    await Promise.allSettled(pending);
    throw error;
  }
}

/**
 * Has the rows of a country worked out a band at a time, each by whoever is free, and gathers what was made in the rows' order.
 *
 * @template T
 * @param {number} rows Rows in all.
 * @param {number} bandSize Rows asked for at once.
 * @param {(from: number, to: number) => T[] | Promise<T[]>} request Works out the rows from `from` up to, not including, `to`; all are asked at once.
 * @returns {Promise<T[]>}
 */
async function gatherRowBands(rows, bandSize, request) {
  checkBandSize(bandSize);
  const bands = [];
  for (let from = 0; from < rows; from += bandSize) bands.push(request(from, Math.min(rows, from + bandSize)));
  return (await Promise.all(bands)).flat();
}

export { bakeRowBands, cutRows, fillRowBands, gatherRowBands, pasteRows };
