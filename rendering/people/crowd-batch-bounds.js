/**
 * A crowd batch's step: emptied, then its bounds grown round each member put into it.
 *
 * @level place
 * @module
 */
/** Empties a crowd batch for a new step: no instances, no shadows, and bounds that hold nothing. */
export function openCrowdBatch(batch) {
  batch.count = 0;
  batch.shadowCount = 0;
  batch.minX = batch.minY = batch.minZ = Infinity;
  batch.maxX = batch.maxY = batch.maxZ = -Infinity;
}

/** Grows a crowd batch's bounds round a member standing at (x, y, z), `radius` about and `tall` high. */
export function boundCrowdBatch(batch, x, y, z, radius, tall) {
  if (x - radius < batch.minX) batch.minX = x - radius;
  if (x + radius > batch.maxX) batch.maxX = x + radius;
  if (y - 0.25 < batch.minY) batch.minY = y - 0.25;
  if (y + tall > batch.maxY) batch.maxY = y + tall;
  if (z - radius < batch.minZ) batch.minZ = z - radius;
  if (z + radius > batch.maxZ) batch.maxZ = z + radius;
}
