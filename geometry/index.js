/**
 * Roamwright's public geometry builders and kits, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Context, math & core geometry ────────────────────────────────────────
export { GB as GeometryBuilder, flatNormals, geometryOf, padParts } from './builder.js';
export { attributeOver, attributeStore, paddedColour, releaseRetainedArrays, retainUploadedArrays } from './geometry-view.js';
export { quadIndices, quadParts } from './quad-parts.js';
export { writeSmoothNormals } from './smooth-normals.js';
export { cardOnly } from './card-only.js';
export { clusterTriangleMesh } from './vertex-cluster.js';
export { stillMesh } from './still-mesh.js';
export { buildLooseGarment } from './loose-garment.js';
export { buildHandProp } from './hand-props.js';
export {
  WATERSKIN_SIZE,
  buildBlanketDecoy,
  buildBoneWhistle,
  buildCarriedChild,
  buildClayBomb,
  buildClayBrick,
  buildConchShell,
  buildFestivalMask,
  buildFoldedCloth,
  buildFuseCoil,
  buildFuseCord,
  buildGlassVial,
  buildGoblet,
  buildHandLantern,
  buildHideBundle,
  buildMunitionsCrate,
  buildOpenBook,
  buildPlainStone,
  buildSeveredHead,
  buildTravelPack,
  buildWaterskin,
} from './scene-props.js';
export { looseHeldGear } from './figure-gear.js';
export { createUnitShapes, createFigureUnitShapes, goredDomeGeometry } from './primitives.js';

// ── Terrain & land baking ────────────────────────────────────────────────
export { buildChunkArrays, buildFineChunkArrays } from './terrain-chunk-arrays.js';
export { createLand } from './land.js';
export { nearestPathPoint, pathBox, pathSections } from './path-field.js';
export { ellipticalCover, firstEllipseAt } from './land-clearings.js';
export { createLandSheet, raisedWaterDepth } from './land-sheet.js';
export {
  GROUND_GRAIN_METRES,
  GROUND_SQUARE_SLICES,
  groundGeometryFromArrays,
  groundSkirtGeometry,
  groundSkirtGeometryAsync,
  groundSquareArrays,
  groundSquareGeometry,
  groundSquareGeometryAsync,
  shadeGroundPoints,
  shapeGroundGeometry,
  shapeGroundGeometryAsync,
  vertexNormalsInSlices,
} from './ground-square.js';
export { cityRingArrays, cityRingGeometry, createCityRing } from './city-ring.js';
export { createFarTerrain, FAR_TERRAIN_KINDS } from './far-terrain.js';
export { createLandWaters, LAND_WATERS_SHAPE } from './land-waters.js';
export { RAGGED_OUTLINE, RAGGED_PATCH, createRaggedPatches, lakeReach, raggedBound, raggedReach } from './ragged-outline.js';
export { riverWalls } from './river-walls.js';
export { createEarthworks } from './land-earthworks.js';
export { createDitchedGround } from './land-ditches.js';
export { createLandSwells, SWELL_DEFAULTS } from './land-swells.js';
export { createMoundFaces } from './land-mound-faces.js';
export { createTownGround } from './land-town-ground.js';
export { CLEFT_SHAPE, createCleft } from './cleft-plan.js';
export { buildCleftHarbour, cleftNet, CLEFT_HARBOUR_DEFAULTS } from './cleft-harbour.js';
export { netSheets } from './cleft-rigging.js';
export { buildShoreCliff, SHORE_CLIFF_DEFAULTS } from './shore-cliff.js';
export { createDryBasin } from './land-dry-basin.js';
export { landEdgeGrid, landEdgeHeightAt } from './land-edge.js';
export { tilePoints, tileTriangles } from './triangle-tiles.js';
export { rockSheet, sampleRockSheet } from './creased-sheet.js';
export { OUTCROP_DUST, OUTCROP_SANDSTONE, buildOutcrop, buildTalusApron, outcropReach } from './rock-sheets.js';
export {
  CAVERN_ROCK_PALETTE,
  CRYSTAL_PALETTE,
  buildCavernCrystal,
  buildCrystalCluster,
  buildRockDome,
  buildRockRoof,
  buildRockWall,
  domeReach,
} from './cavern-rock.js';
export { BEDDED_BUTTE_DEFAULTS, ESCARPMENT_CLIFF_DEFAULTS, createBeddedButte, createEscarpmentCliff } from './cliff-sheets.js';
export { faceAt, faceOpening } from './face-opening.js';
export { QUARRY_FACE_DEFAULTS, buildQuarryFace, defaultQuarryNoise } from './quarry-face.js';
export { buildQuarryBenches } from './quarry-pit.js';
export { buildQuarryDrift, createQuarryDriftRoof } from './quarry-drift.js';
export { createQuarryOre } from './quarry-ore.js';
export { MINE_PROPS_DEFAULTS, createMineProps } from './prop-mine.js';
export {
  ICE_CLIFF_DEFAULTS,
  buildIceCliffSheet,
  buildIceCliffSheetPaced,
  buildIceHollow,
  computeGridNormals,
  createIceCliffField,
  emitGridCell,
  iceFacet,
} from './ice-cliff.js';
export {
  FROZEN_QUADRUPED_PRESETS,
  buildBurstIceBlocks,
  buildFallenIceBlocks,
  buildFrozenFigure,
  buildFrozenFigures,
  buildFrozenHerd,
  buildFrozenQuadruped,
  buildIceBlock,
  buildPressureRidgeBlocks,
  buildPuddleIce,
} from './ice-shards.js';
export { ICE_CREVASSE_DEFAULTS, buildIceCrevasse, crevasseWallSkin } from './ice-crevasse.js';
export {
  FREEZE_SHEET_DEFAULTS,
  ICE_FLOE_DEFAULTS,
  buildFreezingSheet,
  buildIceFloes,
  freezeShareAt,
  planFreezingWater,
  planIceFloes,
} from './ice-floes.js';
export { ROOT_TIP_SHARE, buildRootTube, growRootBranch, rootRadius } from './plant-roots.js';
export { planTalusStones } from './strata-talus.js';
export {
  OUTCROP_SEEDS,
  OUTCROP_SHAPE,
  SCREE_STONE_FORMS,
  WORN_STONE_FOOT,
  WORN_STONE_FORMS,
  beddedOutcrop,
  cragRock,
  createCragLibrary,
  createRockShapes,
  fallenStone,
  flatQuad,
  jointed,
  wornStone,
} from './strata-rocks.js';
export { MESA_CAP, MESA_CLIFF, buildMesaCap, buildMesaCliff } from './strata-mesa.js';
export { drowning } from './earth-drowning.js';
export { EARTH_FORM, bankRows, earthRowArrays, layEarthRows, layPosedRows, rampRows, ridgeRows } from './earth-forms.js';
export { KNOLL, KNOLL_PROFILE, knollRings, layKnoll } from './knoll.js';
export { HILL_RUIN, buildHillRuin } from './ruins-hill.js';
export { buildStandingStones } from './standing-stones.js';
export { INCISED_COLUMN, incisedColumnArrays } from './incised-column.js';
export { MOUND_RUINS, buildMoundRuins, buildMoundSherds, buildMoundWalls, createMoundRuins } from './ruins-mound.js';
export { RUBBLE_HEAP, RUBBLE_SCATTER, buildRubbleHeap, createRubbleStone, scatterRubble } from './ruins-rubble.js';
export { RUIN_WALL, buildRuinWall, coursedWall, tumbleBlock } from './ruins-walls.js';
export {
  ASHLAR_COURSE,
  COLUMN_DRUM,
  MASONRY_METAL,
  buildAshlarWall,
  buildColumnDrum,
  buildFlagstones,
  buildLampStandGeometry,
  buildWallLanternGeometry,
} from './ruins-masonry.js';
export { DEFAULT_SCORCH_PALETTE, addEmberSkin, buildBreachFan, buildRubbleMound } from './ruins-breach.js';
export { CRATER_PALETTE, buildCraterBowl, buildFallenBoulder, craterDip } from './ruins-crater.js';
export {
  GROUND_PATCH_DEFAULTS,
  GROUND_PATCH_KINDS,
  buildDrapePebbleGeometry,
  createGroundPatchData,
  drapeGroundPatch,
  scatterPatchBits,
} from './ground-drape.js';
export { createShapeBatches, placeInstances, splitInstanceVariants } from './instances.js';
export { FAR_FORMS, farFormArrays, farFormMatrix, fitFarForm, fitKitFarForm, placeFarForm } from './far-forms.js';
export { planStreamBanks } from './stream-banks.js';
export { SPRING_COLOURS, SPRING_HEAD, planSpringRocks, planSprings, springFrame, springWetGround } from './stream-springs.js';
export { planShoreReeds } from './shore-reeds.js';
export { roadRibbon } from './road-ribbon.js';
export { bridgeSpanPath, bridgeSpanPaths, planBridgeFrame, planRoadBridges } from './road-bridges.js';
export {
  ARCH_BRIDGE_DEFAULTS,
  SEGMENTAL_BRIDGE_DEFAULTS,
  bridgeAxes,
  buildArchBridge,
  buildSegmentalBridge,
  buildStoneBridge,
} from './bridge-masonry.js';
export { ARCADE_BRIDGE_DEFAULTS, buildArcadeBridge } from './arcade-bridge.js';
export {
  AVENUE_CEDAR,
  PAVED_ROAD,
  avenueBoleRadius,
  buildAvenueCedar,
  buildFarRoadPaving,
  buildRoadArch,
  buildRoadMilestones,
  buildRoadPaving,
  planRoadAvenue,
  roadLine,
} from './paved-road.js';
export { createFieldSurvey, FIELD_SURVEY, FIELD_USE } from './field-survey.js';
export { FIELD_BITS, NO_PATH_DISTANCE, createFieldCoverCache, packFieldBits, packSparsePlain } from './field-map.js';
export {
  DEFAULT_DRIFT_SCALE,
  DEFAULT_FLOWER_DRIFTS,
  DEFAULT_FLOWER_LOOKS,
  FLOWER_KINDS,
  TUFT_SHAPE,
  createFlowerDrift,
  tuftGeometry,
} from './plant-tuft.js';
export { LAND_TRAILS, LAND_TRAIL_MARKS, boundsOverlap, createLandTrails, rasterizeTrailMarks } from './land-trails.js';
export { createIrrigatedFields, IRRIGATED_FIELDS } from './irrigated-fields.js';
export { createWorkedField } from './worked-field.js';
export { DEFAULT_CROP_STANDS, FARM_CROPS, createCropPlacer } from './farm-crops.js';
export { DRYSTONE_WALL, FIELD_STONE, drystoneFarShape, drystoneStone, planDrystoneWall } from './drystone-wall.js';
export { DEFAULT_FENCE_STYLE, addFenceRing, buildFenceRing } from './timber-fence.js';
export { TREE_GROVE, planScatterInstances, planTreeGrove } from './scatter-instances.js';
export { FARM_BOUNDARIES, planFieldBoundaries } from './farm-boundaries.js';
export { planPaddocks } from './paddock-plan.js';
export { planFarmyard } from './farmyard-plan.js';
export { indexRoads } from './road-index.js';
export { DEFAULT_FARM_HERDS, FARM_LIFE, herdPlaces, parcelPlaces, planFarmLife, ploughSite } from './farm-life.js';
export { STOOK, createStook } from './prop-stook.js';
export { buildCornerCobweb } from './corner-cobweb.js';
export { PLOUGH, buildPlough, ploughGear } from './prop-plough.js';
export { buildPoleScaffold, buildTimberScaffold } from './prop-scaffold.js';
export { CRAFT_YARD_COLOURS, createCraftYards } from './craft-yards.js';
export { FARM_BARN_DOORS, FARM_HAYSTACK, FARM_STONE_PILE, buildBarnDoors, buildHaystacks, buildStonePile } from './farm-props.js';

// ── Settlements, houses, fortifications & interiors ──────────────────────
export { createHouseKit } from './house-kit.js';
export { createPooledKit } from './house-kit-pool.js';
export { BUILT_DOME, builtDomeForm } from './house-kit-dome.js';
export { KEEP_LOOK } from './house-kit-keep.js';
export { LONGHOUSE_DEFAULTS, buildLonghouseHearth, createLonghouseForm } from './house-kit-longhouse.js';
export { BEEHIVE_STORE, buildBeehiveStore, buildBeehiveStoreRow } from './beehive-store.js';
export { HAMLET_DEFAULTS, buildRoundHut, isRoughGround, layHamlet, layVillage, wayThrough } from './village-layout.js';
export {
  TOWN_CELL,
  districtAt,
  insideOutline,
  layTown,
  outsideOutline,
  rectFree,
  stampArea,
  stampDisc,
  stampLine,
  keepCanals,
  keepCleft,
  stampRect,
  townPlan,
} from './town-plan.js';
export { townLots } from './town-lots.js';
export { compoundLots, createTownCompounds } from './town-compound.js';
export { paintTown } from './town-ground.js';
export { sandDriftShape, sandStreets, streetDrifts } from './street-sand.js';
export { TOWN_HOUSE_METRICS, createTownHouses } from './town-houses.js';
export { PITCHED_DEFAULTS } from './town-pitched.js';
export { BURNED_DEFAULTS, BURNED_RUIN_HEIGHT, BURNED_WALL_SHADE, burnHouse, kitScorched } from './town-burned.js';
export { ARCADE_BAY, ARCADE_WALK, createTownWorks, townFacing } from './town-works.js';
export { TOWN_CEMETERY_DEFAULTS, createTownCemetery } from './town-cemetery.js';
export { TOWN_FIELDS_DEFAULTS, createTownFields, mudRun } from './town-fields.js';
export { createTownCivic, deckLanding, openGrounds } from './town-civic.js';
export { TOWN_OUTSKIRTS_DEFAULTS, createTownOutskirts } from './town-outskirts.js';
export { createTownQuarter, distantRoofs, ordersOf, partsOf, plotTaken } from './town-quarter.js';
export { createTownLights, distantTownLights } from './town-lights.js';
export { createCourtyardInn } from './town-courtyard-inn.js';
export { createTownPalace } from './town-palace.js';
export { createTownTemple, templeFacing } from './town-temple.js';
export { AMPHITHEATRE_DEFAULTS, buildAmphitheatre } from './amphitheatre.js';
export { MINARET, minaretParts, partsAt, SPIRE_TOWER, spireCap, spireTower, towerParts } from './town-minaret.js';
export { createKitTowers } from './house-kit-towers.js';
export {
  DRESS_LAYOUT,
  DRESS_SHAPE,
  DRESS_SALT,
  dressKey,
  dressRoll,
  DRUM_DRESS_ATTRIBUTE,
  FAR_DRESS_ATTRIBUTES,
  NO_DOOR_FACE,
  packDrumDress,
  packFarDress,
  rollFraction,
  rollUnder,
  SHARE_STEPS,
  shareStep,
  unpackDrumDress,
  unpackFarDress,
  WINDOW_DRESS_GLSL,
  windowDress,
} from './window-dress.js';
export { ROUND_TOWER } from './house-kit-frame.js';
export { BANNER_LINE, bannersAlong, LAMP_BANNER, lampBanner, sagPoints } from './banner-line.js';
export { CANAL, canalRuns, createRoadCanal } from './road-canal.js';
export { CANAL_NETWORK, canalFootprints, canalReachRuns, canalSampleAt, createCanalNetwork } from './canal-network.js';
export { SUBSIDENCE_DEFAULTS, buildSubsidence, settleBuilder, settlePoint, subsidenceRotation } from './subsidence.js';
export { alongRim, createTownGarden } from './town-garden.js';
export { createGardenPlantShapes, createPlantList, GARDEN_PLANT_CARDS, GARDEN_PLANT_LOBES, GARDEN_PLANT_SEEN } from './plant-garden.js';
export { LEAF_CARD_TILES, leafCardAtlas, leafCardCoverage } from './leaf-atlas.js';
export {
  addLeafCards,
  LEAF_CARD_BASE,
  LEAF_CARD_VERTEX_GLSL,
  LEAF_CLUMPS,
  LEAF_TWIG,
  leafCardCode,
  leafCardUv,
  writeLeafCard,
} from './leaf-cards.js';
export { addNeedleSprays, NEEDLE_PLATES, needlePlateAlong } from './needle-sprays.js';
export { DATE_PALM, fallenPalmFrond, palmParts } from './plant-palm.js';
export { createWallRuns } from './wall-runs.js';
export {
  PALISADE_DEFAULTS,
  addBattlement,
  addMerlonRow,
  addPortcullis,
  addRadialMerlons,
  addRampDeck,
  addRoundTower,
  buildLogPalisade,
  planVillagePalisade,
  wallGateFrames,
} from './fort-parts.js';
export { createGreatWalls, greatGateMouth } from './fort-great-walls.js';
export { CITY_WALL, createCityFortification } from './fort-city-walls.js';
export { FOOTING, isFaced, wallFace } from './fort-wall-face.js';
export { STAIN_SKIN_DEFAULTS, stainSkin, stainTowerFaces, stainWallFaces, stainWallNearPoints } from './stone-skin.js';
export { boundsFooting, boundsGroundSpan, rectFooting, rectGroundSpan } from './footing.js';
export { STONE_STAIR_DEFAULTS, stoneStairFlight } from './stone-stairs.js';
export { buildPortalGateway, portalGatewayLights } from './fort-portal.js';
export {
  addCrenelRun,
  addDressedSlit,
  buildArchedKeepDoor,
  buildFlaggedWallWalk,
  buildFlaredRoundTower,
  buildKeepCitadel,
  buildKeepTowers,
} from './fort-keep.js';
export { buildRingCurtain, buildRingFortification, buildRingGate, buildRingTower } from './fort-ring-wall.js';
export { buildPolylineWall, buildWallCulverts } from './fort-polyline.js';
export { buildGateApron, buildGateCauseway } from './fort-gate-approach.js';
export { createSeawall } from './fort-seawall.js';
export { TERRACE_DEFAULTS, createTerraceFrame, planTerrace, wallAt } from './fort-terrace-plan.js';
export { createTerraceWall } from './fort-terrace-wall.js';
export { createTerraceGates } from './fort-terrace-gates.js';
export { createRoomKit } from './room-kit.js';
export { passageAt } from './room-hewn.js';
export { HALL_OLD_STONE_TONE, HALL_STONE_TONE, HALL_WALL_THICKNESS, createStoneHalls } from './room-halls.js';

// ── Vessels ──────────────────────────────────────────────────────────────
export { createQuayMasonry } from './quay-masonry.js';
export { buildGangway } from './harbour-gangway.js';
export { CRANE_EDGE, HARBOUR_WATERFRONT, bollardsAlong, craneX, createHarbourKit, mooringRing, quayDeck } from './harbour-kit.js';
export { createShipKit } from './ship-kit.js';
export { SHIP_PRESETS } from './ship-presets.js';

// ── Figures, animals & fliers ────────────────────────────────────────────
export { createFigureBuilder } from './figure-body.js';
export {
  PLAIN_SKIN_TAG,
  SKIN_PATTERN_MAX,
  SKIN_PATTERN_TAG,
  applySkinPattern,
  isSkinPattern,
  skinPatternTag,
} from './skin-pattern-tags.js';
export { addFaceMask } from './figure-mask.js';
export { chainBones, sweepTube } from './swept-tube.js';
export { boneHelm } from './figure-headwear.js';
export { wallLizardParts } from './wall-lizard.js';
export { wallLizardPerches, WALL_PERCH_STRIDE } from './wall-lizard-perches.js';
export { catBodies, catRig } from './animal-cat-body.js';
export { FLY_LOOK, butterflyShape, flyShape, waspShape } from './flier-shapes.js';
export { addSegmentedTail } from './segmented-tail.js';
export { membrane } from './membrane.js';
export {
  ANT_LOOK,
  BEETLE_LOOK,
  RAT_LOOK,
  SNAKE_LOOK,
  SPIDER_LOOK,
  antGeometry,
  beetleGeometry,
  ratGeometry,
  snakeGeometry,
  spiderGeometry,
} from './crawl-shapes.js';
export { GIANT_SPIDER_GAIT, GIANT_SPIDER_LOOK, giantSpiderMoment, giantSpiderMoments } from './crawler-giant-spider.js';
export { DRAGON, dragonMeasures, dragonWeight } from './dragon-form.js';
export { dragonParts } from './dragon-body.js';
export { dragonWingParts } from './dragon-wing.js';

// ── Crowds ───────────────────────────────────────────────────────────────
export { buildCrowdLook, createCrowdLookBuilder } from './crowd-look.js';
export { farCrowdFigure } from './crowd-far.js';

// ── Effects, audio, pacing & runtime ─────────────────────────────────────
export { STORM_WALL_DEFAULTS, stormWallArrays } from './storm-wall.js';
export { CLOUD_BANK_DEFAULTS, cloudBankPuffs } from './cloud-bank.js';
export { PORTAL_VEIL_DEFAULTS, archHalfWidth, portalVeilArrays } from './portal-veil.js';
export { DUST_CURTAIN_SHAPE, dustCurtainArrays, cascadeArrays } from './curtain-sheets.js';
export { GROUND_CRACK_SHAPE, groundCrackArrays } from './ground-cracks.js';
export { GROUND_FURROW, groundFurrowArrays } from './ground-furrows.js';
export {
  CAMP_DEFAULTS,
  RAMPART_DEFAULTS,
  RING_CAMP_DEFAULTS,
  buildArmyCamp,
  buildCampRampart,
  buildPicketLine,
  buildRingCamp,
  buildScatterCamp,
  buildTentLines,
  buildWagonCamp,
  buildWagonLine,
  campFootprintStrip,
  campWalker,
  createCampGround,
  inCamp,
  routeCampLooks,
} from './camp-layout.js';
export { SIEGE_ENGINE, SIEGE_WORKS, barricade, createSiegeProps, ramHousing, ramLog, siegeLadder } from './prop-siege.js';
export { RIVERSIDE_PALETTE, createRiversideKit } from './riverside-kit.js';
export { colonnade, columnStack, plainColumn } from './portico.js';
export { STEPPE_CAMP, createSteppeCampProps } from './prop-steppe-camp.js';
export { STONE_TREE, createStoneTreeProps } from './prop-stone-trees.js';
export { BURNED_QUAY, burnedPier, quayDebris } from './burned-quay.js';
export { DRY_CONDUIT, conduitRun } from './dry-conduit.js';
export { TOPPLED_TREE, toppledTree } from './toppled-tree.js';
export { FIELD_ARMS, strewArms } from './prop-battlefield.js';
export {
  BONE_TONES,
  FALLEN_FIELD,
  RIB_RACK,
  SEVERED_HEAD,
  ashBoneMound,
  beastSkull,
  charredBoneScatter,
  createRemains,
  emberBoneHeap,
  femur,
  longBone,
  ribRack,
  severedHead,
  skull,
  strewFallen,
} from './remains.js';

// ── Scene playback, melee, projectiles, beams, props & markers ───────────
export { buildArrowGeometry, buildKnifeGeometry, buildQuarrelGeometry } from './projectile-shapes.js';
export { buildTimberBay } from './timber-bay.js';
export { buildLogTrack, buildTimberDeck } from './timber-deck.js';
export { appendCanineHead } from './animal-canine-body.js';
export { fishBody, fishJoints } from './fish-body.js';
export { scorpionBody, scorpionLayout } from './scorpion.js';
export { montaneTree } from './montane-woods.js';
export { createTableland, MELT_LOOK, mountainGround, mountainRockExposure, placeWoodlandSample } from './mountain-climate.js';
export { gradeTrailCells, gradedTrailHeight } from './trail-grade.js';
export { WORN_TRAIL, wornTrailLine, wornTrailWidth } from './worn-trail.js';
export { carvedOutcrop } from './carved-outcrop.js';
export { buildClayKiln } from './clay-kiln.js';
