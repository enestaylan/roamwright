import { geometryOf } from '../geometry/geometry-view.js';

/**
 * Reserve a batch for one material's cells before a paced upload. The cells
 * must share a vertex layout and be either all indexed or all unindexed.
 */
export function reserveCellBatch(PieceBatch, material, cells) {
  let vertices = 0,
    indices = 0;
  for (const { parts } of cells) {
    vertices += parts.position.length / 3;
    indices += parts.index?.length ?? 0;
  }
  return new PieceBatch(material, vertices, indices);
}

/**
 * Upload a static cutBuilderCells result at load time, using each cell's own
 * sphere for culling in each render pass. Use reserveCellBatch for streaming.
 */
export function batchCells(PieceBatch, material, cells) {
  const batch = reserveCellBatch(PieceBatch, material, cells);
  for (const { parts, sphere } of cells) batch.add(geometryOf(parts, sphere));
  return batch;
}
