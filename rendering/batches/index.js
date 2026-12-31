/** Many things in few draws: detail by distance, cells, pieces and copies of one mesh, trees as pictures: what `roamwright` gives of them. @module */

export { computeInstancedBox, computeInstancedSphere } from './instanced-bounds.js';
export { TILE_POINTS, TILE_TRIANGLES } from '../../geometry/meshes/triangle-tiles.js';
export { tileGeometry, tiledMesh, tileInstances, tileMeshes, tileMeshesPaced } from './frustum-tiles.js';
export { scatterInstances, scatterTreeGrove, scatterTrees, scatterTussocks } from './scatter-instances.js';
export { createTreeImpostorBatch, createTreeImpostorMaterial } from './tree-impostor.js';
export { bakeTreeImpostorRow } from './tree-impostor-row.js';
export { createTreeImpostorAtlas, treeImpostorAtlasBakedBy, treeImpostorAtlasBy, treeImpostorAtlasOfRows } from './tree-impostor-atlas.js';
export { batchCells, reserveCellBatch } from './cell-batch.js';
export { createSetRaise } from './set-raise.js';
export { createEyeOrigin } from './eye-origin.js';
export { createPaddedFrustum } from './cell-lod-frustum.js';
export { createInstanceWindow, farFormGeometry } from './instance-window.js';
export { createCellLod } from './cell-lod.js';
export {
  commitShade,
  copiesOf,
  copyInstance,
  createNearShade,
  dressCoarseCasters,
  ensureInstancedCapacity,
  flagUpload,
  lightWoodFrom,
  packForMirror,
  packedMesh,
  placedBox,
  shadeFallsIntoView,
  shadeMesh,
} from './instance-pack.js';
export { INDEX_BYTES } from './piece-batch-pack.js';
export { groundBatches } from './ground-batch.js';
export { cellNote, modelViews, nearNote, standCells } from './cells-of-copies.js';
export { standRounds } from './copies-in-rounds.js';
export { raiseNearAndFar } from './near-and-far.js';
