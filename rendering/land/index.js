/** The ground: its material, its rock and ice, its roads, and the marks left on it: what `roamwright` gives of them. @module */

export { createLandMaterial, deepBedMaterial, layShader, sheetTexture } from './land-material.js';
export { LAND_EDGE_GRAIN, landEdgeGeometry, landEdgeMesh, landEdgeSea } from './land-edge-meshes.js';
export { createCrystalMaterial } from './rock-materials.js';
export { columnRockMaterial } from './column-rock-material.js';
export { ICE_SHADER_PARTS, createIceMaterial, createIceSheetTexture } from './ice-material.js';
export { createStrataCliffs } from './strata-cliffs.js';
export { STRATA_ROCK, createStrataRock } from './strata-rock.js';
export { meshTalusStones } from './strata-talus.js';
export { GROUND_DRAPE_FRAGMENT, createGroundDrape, createGroundDrapeMaterial } from './ground-drape.js';
export { layRoads } from './road-ribbons.js';
export { laySteppedStreets } from './stepped-streets.js';
export { landscapeCover } from './landscape-cover.js';
export { groundGritGLSL } from './ground-grit.js';
export { landscapeGrainGLSL, panelAtlasGLSL } from './landscape-grain.js';
export { PAVED_GROUND_LIMITS, createPavedGroundMaterial } from './paved-ground.js';
export { TRAIL_GRAIN, createTrailMarks, trailMarksGLSL } from './land-trail-surface.js';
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
export { farTonesAt, layFarLand } from './far-land.js';
export { createOpenGroundMaterial } from './open-ground.js';
export { createStreetSurfaces } from './street-surfaces.js';
export { BED_THICKNESS, ROCK_RAGGED, ROCK_TONES, bareRockGLSL, rockFootEarthGLSL } from './bare-rock.js';
export { farRockGLSL, groundBumpGLSL, rockLeanGLSL, terrainBedsGLSL, terrainReliefGLSL, terrainRockGLSL } from './terrain-rock.js';
export { FAR_GRAIN_GLSL, GRAIN_MEAN, GRAIN_REACHES, NEAR_GRAIN_GLSL, groundGrainGLSL } from './ground-grain.js';
export { GROUND_WETNESS, SOIL_SHINE, createGroundLight, groundWeatherGLSL } from './ground-light.js';
export {
  bakeGroundMask,
  fieldMapUniforms,
  groundField,
  groundMap,
  groundMapsStep,
  patchGroundMap,
  WINDOWS_ON_GROUND,
} from './ground-maps.js';
export { groundMesh, groundRingsMesh } from './ground-meshes.js';
export { COVER_TONES, LAKE_BED_LIGHT, LAMP_LIGHT, READ_FLECK, READ_GRIT, groundCoverGLSL } from './ground-cover.js';
export { AVENUE_WIDTHS, TOWN_GROUND_TONES, avenueUniforms, gardenGLSL, streetSettsGLSL } from './street-setts.js';
export { CAMP_MARKS, CAMP_TONES, createCampWear } from './camp-ground.js';
export { WORN_EARTH, createSettledGround } from './settled-ground.js';
export {
  FLAGSTONES,
  LANTERN_POOL,
  READ_STREET,
  STREET_FRAMES,
  TRODDEN_TOWN,
  createStreetAtlas,
  nearestTownGLSL,
  streetDeclarations,
  streetPavingGLSL,
} from './town-streets.js';
export { MOUND_FLANKS } from './mound-flanks.js';
export {
  EDGE_LOOK,
  EDGE_TONES,
  SHEET_EDGE_NORMAL,
  borderLook,
  outerCountryGLSL,
  outerIceGLSL,
  sheetEdgeGLSL,
  sheetMapsGLSL,
} from './sheet-edge.js';
export {
  DRY_PANS,
  DRY_PLANTS,
  SHEET_FACES,
  SHEET_MINERALS,
  SHEET_TILT,
  SHEET_TONES,
  WET_BANK,
  WIND_RIPPLES,
  dustVeilGLSL,
  sheetGrainGLSL,
  sheetRockGLSL,
  sheetSoilGLSL,
} from './sheet-surface.js';
export { OUTER_COUNTRY_HEIGHTS, createOuterCountry } from './outer-country.js';
export { LAID_MESH, SHEET_FIELD_READS, createSheetGround } from './sheet-ground.js';
export { createGroundMarks } from './ground-marks.js';
export { createPosedEarth } from './posed-earth.js';
export { createBeddedMesh } from './bedded-mesh.js';
export { horizonHills, paintedLand } from './painted-land.js';
