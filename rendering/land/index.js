/** The ground: its material, its rock and ice, its roads, and the marks left on it: what `roamwright` gives of them. @module */

export { createLandMaterial, layShader, sheetTexture } from './land-material.js';
export { LAND_EDGE_GRAIN, landEdgeGeometry, landEdgeMesh, landEdgeSea } from './land-edge-meshes.js';
export { createCrystalMaterial } from './rock-materials.js';
export { columnRockMaterial } from './column-rock-material.js';
export { ICE_SHADER_PARTS, createIceMaterial, createIceSheetTexture } from './ice-material.js';
export { createStrataCliffs } from './strata-cliffs.js';
export { meshTalusStones } from './strata-talus.js';
export { GROUND_DRAPE_FRAGMENT, createGroundDrape, createGroundDrapeMaterial } from './ground-drape.js';
export { layRoads } from './road-ribbons.js';
export { landscapeCover } from './landscape-cover.js';
export { groundGritGLSL } from './ground-grit.js';
export { landscapeGrainGLSL, panelAtlasGLSL } from './landscape-grain.js';
export { groundMapsStep, groundMapTexture, WINDOWS_ON_GROUND } from './ground-maps.js';
export { PAVED_GROUND_LIMITS, createPavedGroundMaterial } from './paved-ground.js';
export { createTrailMarks, trailMarksGLSL } from './land-trail-surface.js';
export { createWildCountryMap } from './wild-country-map.js';
export {
  wildCountryDrawnGLSL,
  wildCountryGLSL,
  wildCountryMapGLSL,
  wildCountryOverGrainGLSL,
  WILD_FARMS,
  WILD_GRAIN_POINTS,
  WILD_MAP_NEAR,
  WILD_MAP_POINTS,
} from './wild-country-surface.js';
export { createIrrigatedFieldSurface, IRRIGATED_FIELD_KIND, IRRIGATED_FIELD_SURFACE } from './irrigated-field-surface.js';
export { createLaidFloors } from './laid-floors.js';
export { GROUND_CRACK_DEFAULTS, createGroundCrackMaterial, createGroundCracks, groundCrackGeometry } from './ground-cracks.js';
export { createOpenGroundMaterial } from './open-ground.js';
export { createStreetSurfaces } from './street-surfaces.js';
