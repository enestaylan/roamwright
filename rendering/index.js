/**
 * Roamwright's public rendering, materials and drawn systems, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Context, math & core geometry ────────────────────────────────────────
export { RENDER_LAYERS, createRenderContext } from './context.js';
export {
  UNSIGNED_HDR_SENTINEL,
  createMatchedRenderTarget,
  createMatchingRenderTarget,
  describeRenderTargetFormat,
  isUnsignedFloatInternalFormat,
} from './target-format.js';
export { createPipelineWarmup } from './warm-pipelines.js';
export { collectSubtreeTextures, createPreShow, geometryByteSize, textureByteSize } from './pre-show.js';
export { createShadowCasterCulling } from './shadow-caster-bounds.js';
export { computeInstancedBox, computeInstancedSphere } from './instanced-bounds.js';
export { createShadowReveal } from './shadow-reveal.js';
export { createDaylightSky, createSkyPanorama, createSkyTexture } from './daylight-sky.js';
export { bindKeyboardOrbit, createOrbitCamera } from './orbit-camera.js';
export { createDayCycle, luminanceOf } from './day-cycle.js';
export { createFogFarClipper, flightFogDensity } from './fog-far.js';
export { DEFAULT_DAY_CYCLE, DEFAULT_SKY_PALETTE } from './day-cycle-defaults.js';
export { createTwilight, DEFAULT_TWILIGHT, TWILIGHT_STAGES } from './twilight.js';
export { createSurfaceMaterialFactory } from './surface-material.js';
export { DEFAULT_SKIN_PATTERN, skinPatternShader } from './skin-pattern.js';
export { createClothMaterial } from './cloth-material.js';
export { createFacadeGlassMaterial, DEFAULT_ROOM_SHADE } from './facade-glass-material.js';
export { createStainMaterial } from './stain-material.js';
export { createLandMaterial, layShader, sheetTexture } from './land-material.js';
export { landMaterialVariant, patchLandMaterial, withoutPointLightShadows } from './land-variants.js';
export { createLeanLit, LEAN_LIT_DEFAULTS, leanLightBlock, leanLitFragment } from './lean-lit.js';
export { diffuseLocalLights, patchGroundPhotographicLight, patchMatteGroundLight, patchMatteSurfaceLight } from './surface-light.js';

// ── Terrain & land baking ────────────────────────────────────────────────
export { LAND_EDGE_GRAIN, landEdgeGeometry, landEdgeMesh, landEdgeSea } from './land-edge-meshes.js';
export { TILE_POINTS, TILE_TRIANGLES, tileGeometry, tiledMesh, tileInstances, tileMeshes } from './frustum-tiles.js';
export {
  STILL_WATER_SHAPE,
  intoEdge,
  intoLake,
  intoSea,
  lakeSheet,
  outOfLake,
  seaShore,
  streamIntoStill,
  streamPastEdge,
} from './still-water.js';
export { bakeSeaPlume } from './sea-plume.js';
export { createSimpleWater } from './water-simple.js';
export {
  WATER_BODY_DEFAULTS,
  sampleLake,
  sampleRectangle,
  sampleRiver,
  sampleSea,
  waterSheetsOf,
  wetGridCells,
} from './planar-water-bodies.js';
export { createCrystalMaterial } from './rock-materials.js';
export { ICE_SHADER_PARTS, createIceMaterial, createIceSheetTexture } from './ice-material.js';
export { createStrataCliffs } from './strata-cliffs.js';
export { meshTalusStones } from './strata-talus.js';
export { MOUND_RUINS_LOD, raiseMoundRuins, registerMoundRuins } from './ruins-mound.js';
export {
  FLAME_DEFAULTS,
  LIGHT_POOL,
  addFlame,
  addLampStand,
  addLightPool,
  addStillPool,
  addWallLantern,
  createLightPoolTexture,
} from './ruins-fittings.js';
export { flatFittingGeometry, glowMesh } from './glow-mesh.js';
export { GROUND_DRAPE_FRAGMENT, createGroundDrape, createGroundDrapeMaterial } from './ground-drape.js';
export { meshStreamBanks } from './stream-banks.js';
export { meshSprings } from './stream-springs.js';
export { layRoads } from './road-ribbons.js';
export { DEFAULT_TRAFFIC_OXEN, OXEN_DRAWING, createRoadTrafficRenderer } from './road-traffic.js';
export { createAvenueHandover, farRoadPavingMaterial, layPavedRoad, layRoadAvenue } from './paved-road.js';
export { landscapeCover } from './landscape-cover.js';
export { landscapeGrainGLSL, panelAtlasGLSL } from './landscape-grain.js';
export { PAVED_GROUND_LIMITS, createPavedGroundMaterial } from './paved-ground.js';
export { TUFT_SHADER, createGrassTuft, createTuftMaterial } from './plant-tuft.js';
export { createTrailMarks, trailMarksGLSL } from './land-trail-surface.js';
export { createIrrigatedFieldSurface, IRRIGATED_FIELD_KIND, IRRIGATED_FIELD_SURFACE } from './irrigated-field-surface.js';
export { scatterInstances, scatterTreeGrove, scatterTrees, scatterTussocks } from './scatter-instances.js';
export { remainsMeshes } from './remains.js';
export { bakeTreeImpostorRow, createTreeImpostorAtlas, treeImpostorAtlasOfRows } from './tree-impostor.js';
export { meshFarmCells, scatterFarmLots } from './farm-cells.js';
export { DEFAULT_LIVESTOCK_CASTS, createLivestockCache } from './farm-livestock.js';
export {
  DEFAULT_OX_COATS,
  DEFAULT_PLOUGHMAN_LOOK,
  PLOUGHMAN_SEEN_DISTANCE,
  PLOUGHMAN_STANCE,
  buildPloughman,
  createPloughTeam,
  posePloughman,
} from './farm-plough.js';

// ── Settlements, houses, fortifications & interiors ──────────────────────
export { batchCells, reserveCellBatch } from './cell-batch.js';
export { createHouseKitMaterials, createHouseKitMeshes } from './house-kit-meshes.js';
export { createPackedMaterialWarmer } from './settlement-quarter-warm.js';
export { createQuarterStream } from './settlement-quarter.js';
export { createTowns } from './settlement-town.js';
export { createSettlementApproach } from './settlement-approach.js';
export { createSettlementSwitch } from './settlement-switch.js';
export { createGardenPlants } from './plant-garden.js';
export { LEAF_CARD_SHADOW, leafCardCutout, leafCardTexture } from './leaf-card-texture.js';
export { CITY_GLOW_FALLOFF, createCityGlow, createStreetLampNight, createStreetLamps } from './street-lamps.js';
export { createLampLightMap } from './lamp-light-map.js';
export { createCityLamplight, createNearestLampMaps, lampMapTexture } from './lamp-maps.js';
export { bakeInteriorLightAsync } from './interior-bake.js';
export { bakeRoomMeshesAsync, bakedLightMeshAsync, meshWithBakedLightAsync } from './room-light.js';
export { createRoomMaterials } from './room-materials.js';
export { finishRoom } from './room-space.js';

// ── Vessels ──────────────────────────────────────────────────────────────
export { createShipMeshes } from './ship-meshes.js';

// ── Figures, animals & fliers ────────────────────────────────────────────
export { POSED_BOUNDS_MARGIN, fitPosedBounds, measureBoneReach } from './posed-bounds.js';
export { FIGURE_HEIGHT, RIDER, createFigureAssembler } from './figure-skeleton.js';
export { createJointedFigure } from './jointed-figure.js';
export { createShields } from './figure-shield.js';
export { compileBoneAtlasAhead, createBoneAtlas } from './bone-atlas.js';
export { createCastStage, createStandIn, uploadCastMeshes, warmFigureShaders } from './cast-stage.js';
export { createStillCast } from './cast-still.js';
export { createNameplateGroups } from './nameplate-groups.js';
export { actorPlateAnchor, createNameplates, renderNameplateCanvas, wrapSubtitle } from './nameplates.js';
export { rigHorse } from './animal-horse-figure.js';
export { buildCattle } from './animal-cattle-figure.js';
export { buildCamel } from './animal-camel-figure.js';
export { buildCanine } from './animal-canine-figure.js';
export { createFlierShapes, createSwarm, FLY_WINGS } from './flier-swarm.js';
export { CARPET_LEVELS, canineStrideSteps, createCanineStrideCast, createCarpetSwarm } from './flier-carpet.js';
export { createCrawlerPack, createGiantSpiderPack, createWallCrawlers } from './crawler-pack.js';
export { createPaddedFrustum } from './cell-lod-frustum.js';
export { updateNearGroups } from './detail-range.js';
export { createInstanceWindow, farFormGeometry } from './instance-window.js';
export { CAMP_PART_DEFAULTS, buildCampFarForms, createCampPart, keepCampEra, stakeInstances, standCampProps } from './camp-parts.js';
export { createPenFlocks, packPenAnimals } from './pen-flocks.js';
export { createRiddenFlierCompany } from './flier-company.js';
export { createCorvidFigure } from './flier-corvid-figure.js';
export { createDragonFigure } from './dragon-figure.js';
export { createWallLizards } from './wall-lizards.js';
export { createToadFigure } from './toad-figure.js';
export { FIGURE_ATTITUDES, gripHoldingMatrix, placePosedFigures, posedFigureGeometry } from './posed-figure.js';
export { bakeStrideFrames, posedSkinGeometry } from './posed-skin.js';
export { createFrameBeasts } from './frame-beasts.js';

// ── Crowds ───────────────────────────────────────────────────────────────
export { createCrowdVisibility } from './crowd-visibility.js';
export { createHerdRenderer, createHerdSkins } from './crowd-herd.js';
export { HERD_RUN_DRAW_DEFAULTS, bindRunLook, createHerdRunRenderer } from './herd-run.js';
export {
  DEFAULT_BEARERS,
  DEFAULT_BY_ROLE,
  DEFAULT_CROWD_HAIR,
  DEFAULT_CROWD_LOOKS,
  DEFAULT_CROWD_SKINS,
  DEFAULT_SOLDIER_BEARER,
  DEFAULT_UNIFORMS,
  bakeCrowdWalks,
  createCrowdBatches,
  createLookPicker,
} from './crowd-batches.js';
export { createCrowdUpdater, registerCrowd, registerCrowdPaced } from './crowd-update.js';
export { createCrowdLifecycle } from './crowd-lifecycle.js';
export { planCrowdRows, planCrowdRowsAppend, rowsAtOnce } from './crowd-rows.js';
export { growCrowdBatch, growCrowdCapacity } from './crowd-skinning.js';
export { createTextureBandUploader } from './textures.js';
export { ContactShadows, createFootShadows } from './contact-shadows.js';
export { createCrowdSystem } from './crowd-system.js';
export { TROOP_HORSE_COATS, TROOP_HORSE_PACES, TROOP_MOUNT_KINDS, createTroopMounts } from './troop-mounts.js';
export {
  STANDARD_BELOW,
  STANDARD_CARRIED,
  STANDARD_CLEAR,
  STANDARD_GRIP_UP,
  STANDARD_LAID_FLAT,
  createTroopStandards,
  poleDroppedMatrix,
  poleInFistMatrix,
} from './troop-standards.js';
export { createTroopVolleys } from './troop-volleys.js';
export { createTroopDirector } from './troop-director.js';

// ── Effects, audio, pacing & runtime ─────────────────────────────────────
export { DEFAULT_PARTICLE_LOOK, createParticleNoiseTexture, createParticleSystem } from './particles.js';
export { FLAME_KINDS, addFireSites, createFireSite, createFlameSources, createSmokeSite } from './flame-sources.js';
export { createFireLightWatch } from './fire-light-watch.js';
export { createEffectsFrame, syncEffectsUniforms } from './effects-frame.js';
export { createRippleRingMaterial, createWaterRises, fishGeometry } from './effects-water-rises.js';
export { STORM_WALL_COLORS, createStormWall, stormWallGeometry, stormWallNoise } from './storm-wall.js';
export { CLOUD_BANK_COLORS, createCloudBank } from './cloud-bank.js';
export {
  DUST_CURTAIN_DEFAULTS,
  FALLING_WATER_DEFAULTS,
  VALUE_NOISE_3D_GLSL,
  createDustCurtain,
  createDustCurtainMaterial,
  createFallingWaterMaterial,
  createFallingWaterSheets,
  dustCurtainGeometry,
} from './curtain-sheets.js';
export { GROUND_CRACK_DEFAULTS, createGroundCrackMaterial, createGroundCracks, groundCrackGeometry } from './ground-cracks.js';
export { createStormSilhouetteMaterial } from './storm-silhouette.js';
export { CALM_DOME_DEFAULTS, createCalmDome } from './calm-dome.js';
export { MOST_SKY_BODIES, STAR_SPHERE_DEFAULTS, createStarSphere, packSkyBodies } from './star-sphere.js';
export { createSkyBodies } from './sky-bodies.js';
export { PORTAL_VEIL_LOOK, PORTAL_WATER_LOOK, createPortalVeil } from './portal-veil.js';
export { MIRROR_GLASS_LOOK, createMirrorGlass } from './mirror-glass.js';
export { HANGING_CHAIN_DEFAULTS, createHangingChain, defaultChainMaterial, defaultLinkGeometry } from './hanging-chain.js';
export { LASHING_CHAINS_DEFAULTS, createLashingChains, lashPhase, lashPoint } from './lashing-chains.js';
export { CRUMBLE, createCrumble } from './crumble.js';
export { TIED_ROPE_DEFAULTS, createTiedRope } from './tied-rope.js';
export { WATCHING_EYES, createWatchingEyes } from './watching-eyes.js';
export { FALLEN_BEAST_DEFAULTS, placeFallenBeasts } from './camp-layout.js';
export { createPracticalFlame, createSceneLights } from './scene-lights.js';
export { createPerfBox } from './perf-box.js';
export { PERF_BOX_DEFAULTS, attachPerfBoxWorker, createPerfBoxRenderer } from './perf-box-worker.js';
export { createFrameBurst } from './frame-burst.js';
export { emptyTotals, formatFrameAverage, frameAverage, totalsSince } from './frame-totals.js';
export { createFrameStalls, hidePageRound, measureFrameStalls, measureVisibleStalls } from './frame-stalls.js';
export { materialPartCuts, shaderCutVariants } from './perf-probe-cuts.js';
export { createDrawWorkMeter, measureNearDraws } from './perf-probe-draws.js';
export { measureNearDensity } from './perf-probe-density.js';
export { measureNearVertexOutputs, vertexOutputCuts } from './perf-probe-vertices.js';
export { measureTriangleDensity, projectTriangleDensity } from './perf-probe-vertices-density.js';
export { measureMeshFamilies, meshFamilies } from './perf-probe-families.js';
export {
  measureMeshKinds,
  measureNearMaterialParts,
  meshGroupName,
  meshWeight,
  nearUninstancedMeshes,
  visibleParts,
} from './perf-probe-meshes.js';
export { runSelfProbe } from './perf-probe.js';
export { flyProbeRoute } from './probe-route.js';

// ── Scene playback, melee, projectiles, beams, props & markers ───────────
export { createBladeBurn } from './blade-burn.js';
export { addFigureWound, WOUNDS } from './figure-wounds.js';
export { createBladeTrailPool } from './blade-trails.js';
export { createProjectilePool } from './scene-projectiles.js';
export { DEFAULT_BEAM_COLORS, DEFAULT_BEAM_STYLE, DEFAULT_BEAM_STYLES, createEnergyBeams } from './scene-beams.js';
export { DEFAULT_POSE_SHOTS, actorHeadTop, createSceneCoverage } from './scene-coverage.js';
export { createSceneShots, gallopTremorLevel, protectMasterHeadroom, trackOrigin } from './scene-shots.js';
export { createSceneProps } from './scene-props.js';
export { createSceneFlash } from './scene-flash.js';
export { createSceneMarkers, createShaftLabel, DEFAULT_MARKER_COLORS, projectWaypoint } from './scene-markers.js';

// ── Map kit ──────────────────────────────────────────────────────────────
export {
  DEFAULT_MAP_FONT,
  MAP_COLORS,
  MAP_GLYPHS,
  drawDune,
  drawMapArch,
  drawMapCompass,
  drawMapDisc,
  drawMapGlyph,
  drawMapLabel,
  drawMapNote,
  drawMapPoly,
  drawMapScaleBar,
  drawPeak,
  drawTree,
} from './map-glyphs.js';
export { createMapLabelSet, spacedCaps, turnAlongLine } from './map-labels.js';
export { paintMapPick, paintMapVisitor } from './map-signs.js';
export { createAtlasRelief, paintSpaceSheet, paintTerrainSheet } from './map-relief.js';
export { bindMapInput, fitMapCanvas } from './map-input.js';
export { lineMissesView, paintLandSheet } from './map-land-sheet.js';
export { harbourDecks, landOverWater, nameMapWorks, paintMapWorks, roadHeadingNear } from './map-works.js';
export {
  bindLegendSwitches,
  drawLegendGlyphs,
  firstNames,
  landSwatches,
  mapLegendRow,
  mapLegendRows,
  markLegendSwitches,
} from './map-legend.js';
export { paintMiniMap } from './map-mini.js';
export { createMapPanel } from './map-panel.js';

// ── Controls, HUD & wayfinding ───────────────────────────────────────────
export {
  DEFAULT_BACKDROP_RANGES,
  DEFAULT_BACKDROP_SKY,
  DEFAULT_BACKDROP_VEIL,
  applyBackdropFinish,
  createCanvasSprite,
  createTitleBackdrop,
  paintCumulusSprite,
  paintMountainRange,
  paintSkyGradient,
  ridgeNoise,
} from './title-backdrop.js';
export { DEFAULT_PLACE_TAG_STYLES, DEFAULT_SMALL_TAG_STYLES, createPlaceNames } from './place-names.js';
export { DEFAULT_PORTRAIT_GROUND, convertPortraitPixels, createPortraitStudio } from './portrait-studio.js';
export { pickScreenActor, pickScreenTag } from './screen-pick.js';
export { createSwingGate } from './swing-gate.js';
export { POOL_PLANE, createBloodPool } from './blood-pool.js';
export { MARKET_HOURS_DEFAULTS, createMarketHours, stallDayRank } from './market-hours.js';
export { createFishFigure, createScorpionFigure } from './swimmer-crawler.js';
