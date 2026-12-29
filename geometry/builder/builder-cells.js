/**
 * Cuts what a builder holds into squares of the ground, so that each can be left out of the picture by itself.
 *
 * ```js
 * const builder = new GeometryBuilder();
 * builder.pb = []; // it notes where each part begins
 * for (let i = 0; i < 20; i++) builder.box(i * 12, 0.5, 0, 1, 1, 1, [0.4, 0.4, 0.38]);
 * const cells = cutBuilderCells(builder, 60); // a set of arrays for each square of 60 m
 * ```
 *
 * @level matter
 * @need a wide place cut into squares, so that what lies behind the visitor is not drawn
 * @module
 */

import { letGo } from '../../math/numbers/array-room.js';
import { sphereOf } from '../meshes/geometry-view.js';
import { indexParts } from '../meshes/index-parts.js';

/**
 * Set builder.pb = [] before adding unindexed, unskinned geometry. Partition whole
 * parts by their x-z bounds centres, separating parts smaller than smallSize on every
 * axis. Preserve first-encounter order within each cell and among the cells.
 * The result owns compact position, normal, colour and optional scalar tag arrays.
 * With indexed, weld identical records locally after computing each cell's bounds.
 *
 * @param {number} cellSize The side of a square, metres.
 * @returns {object[]} One set of arrays to each cell that holds anything.
 */
export function cutBuilderCells(builder, cellSize, smallSize = 0, indexed = false) {
  if (!Number.isFinite(cellSize) || cellSize <= 0) throw new RangeError('Cell size must be positive and finite');
  if (!builder.pb || builder.indexed || builder.sk) throw new TypeError('Expected marked, unindexed static geometry');
  const starts = builder.pb,
    bounds = builder.bounds,
    cells = new Map(); // key -> { small, runs: [from, to, ...], numbers }
  for (let partIndex = 0; partIndex < starts.length; partIndex++) {
    const start = starts[partIndex],
      end = partIndex + 1 < starts.length ? starts[partIndex + 1] : builder.count;
    if (end <= start) continue;
    const boundsOffset = partIndex * 6,
      small =
        Math.max(
          bounds[boundsOffset + 1] - bounds[boundsOffset],
          bounds[boundsOffset + 3] - bounds[boundsOffset + 2],
          bounds[boundsOffset + 5] - bounds[boundsOffset + 4],
        ) < smallSize,
      key =
        Math.floor((bounds[boundsOffset] + bounds[boundsOffset + 1]) / 2 / cellSize) +
        ':' +
        Math.floor((bounds[boundsOffset + 4] + bounds[boundsOffset + 5]) / 2 / cellSize) +
        (small ? 's' : '');
    let cell = cells.get(key);
    if (!cell) cells.set(key, (cell = { small, runs: [], numbers: 0 }));
    cell.runs.push(start, end);
    cell.numbers += end - start;
  }
  const { positions, normalBytes, colourBytes, tg: tags } = builder;
  return [...cells.values()].map(({ small, runs, numbers }) => {
    const parts = { position: new Float32Array(numbers), normal: new Int8Array(numbers), color: new Uint8Array(numbers) };
    if (tags) parts.aTag = new Float32Array(numbers / 3);
    let at = 0;
    for (let runOffset = 0; runOffset < runs.length; runOffset += 2) {
      const from = runs[runOffset],
        to = runs[runOffset + 1];
      parts.position.set(positions.subarray(from, to), at);
      parts.normal.set(normalBytes.subarray(from, to), at);
      parts.color.set(colourBytes.subarray(from, to), at);
      if (tags) for (let i = from / 3, k = at / 3; i < to / 3; i++) parts.aTag[k++] = tags[i];
      at += to - from;
    }
    const sphere = sphereOf(parts.position);
    if (!indexed) return { small, parts, sphere };
    const welded = indexParts(parts);
    if (welded !== parts) letGo(...Object.values(parts));
    return { small, parts: welded, sphere };
  });
}
