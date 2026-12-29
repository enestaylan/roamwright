/** Water: seas, shores, streams, falls and the wakes on them: what `roamwright` gives of them. @module */

export { STONES_GLSL } from './shore-shaders.js';
export { createBasinMirror } from './basin-mirror.js';
export {
  STILL_WATER_SHAPE,
  intoEdge,
  intoLake,
  intoSea,
  lakeSheet,
  outOfLake,
  seaShore,
  streamIntoStill,
  streamDying,
  riverRibbon,
} from './still-water.js';
export { createRippleRingMaterial } from './ripple-ring.js';
export { addStillPool } from './still-pool.js';
export { stirredWater } from './stirred-water.js';
export { createWaterVeil, VEIL_SHEETS } from './water-veil.js';
export { setSeaPlume } from './sea-plume.js';
export { createSimpleWater } from './water-simple.js';
export { meshStreamBanks } from './stream-banks.js';
export { meshSprings } from './stream-springs.js';
export { createThrownWater } from './thrown-water.js';
export { createWakes } from './wakes.js';
export { createHullWater } from './hull-water.js';
export {
  FALLING_WATER_DEFAULTS,
  createFallingWaterMaterial,
  createFallingWaterSheets,
  createFallMaterials,
  createFallMistMaterial,
  createWaterfalls,
  createWetRockMaterial,
} from './falling-water.js';
export { createRiverFalls } from './river-falls.js';
export { lightInWater, lightWaters } from './water-light.js';
export { FOAM_GLSL, SHORE_GLSL, SWELL_GLSL, seaParameters, shoreBed } from './sea-shaders.js';
export {
  REFLECTION_SMEAR,
  createWaterMaterials,
  partSheet,
  reflectionBendAt,
  setPileRow,
  sheetDepths,
  waterPlane,
} from './water-material.js';
export { landWater, rippledStream, tintedWater } from './water-variants.js';
export { waterShape } from './water-shape.js';
export { createOpenPools } from './open-pools.js';
export { THROWN_DROPS, createThrownDrops } from './thrown-drops.js';
export { createWaterJets } from './water-jets.js';
export { createBasinWater } from './basin-water.js';
export { WATER_LAYER, WATER_ORDER, waterMesh } from './water-meshes.js';
export { createReefSurf } from './reef-surf.js';
export { createSurgeFront } from './surge-front.js';
