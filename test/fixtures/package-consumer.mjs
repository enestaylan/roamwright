import assert from 'node:assert/strict';
import { insertPartGroups } from 'roamwright/geometry/meshes/part-ranges.js';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { createDeckSurface } from 'roamwright/motion/solids/deck-surface.js';
import { rectangleCorners, rectanglesOverlap } from 'roamwright/math/plane/rectangles.js';
import { cutBuilderCells } from 'roamwright/geometry/builder/builder-cells.js';
import { createBuilderFrame } from 'roamwright/geometry/builder/builder-frame.js';
import { fillRowBands } from 'roamwright/runtime/workers/grid-rows.js';
import { BufferGeometry, MeshBasicMaterial, Vector3 } from 'three';
import { CueCursor } from 'roamwright/runtime/films/cue-cursor.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { createCameraTrackSampler } from 'roamwright/rendering/camera/camera-track.js';
import { conversationBearings, ensureHeadroom } from 'roamwright/rendering/camera/stage-framing.js';
import { naturalEyelidClosure, solvePostureTransition } from 'roamwright/motion/people/biped-posture.js';
import { formationSlot, marchTiming, meleeOffset } from 'roamwright/motion/troops/formation.js';
import {
  actorNameSeed,
  addFenceRing,
  bindKeyboardOrbit,
  buildFenceRing,
  createCastManager,
  createCanineStrideCast,
  createCarpetFlight,
  createCarpetSwarm,
  createCityFortification,
  createCrowdDresser,
  createCrowdSystem,
  createDaylightSky,
  createHouseKit,
  createHouseKitMaterials,
  createLampSwarmFlight,
  createLivestockCache,
  createMatchedRenderTarget,
  createNameplateGroups,
  createNextTask,
  createOrbitCamera,
  createParticleNoiseTexture,
  createParticleSystem,
  createPipelineWarmup,
  createScriptFoley,
  createSimpleWater,
  createSkyPanorama,
  createSkyTexture,
  createSoundscape,
  createStrideFoley,
  createUnitShapes,
  CARPET_DEFAULTS,
  CARPET_LEVELS,
  DEFAULT_FENCE_STYLE,
  DEFAULT_CROWD_LOOKS,
  DEFAULT_LIVESTOCK_CASTS,
  GeometryBuilder,
  buildHaystacks,
  buildStonePile,
  canineStrideSteps,
  createCropPlacer,
  createTrailMarks,
  meshSprings,
  pickNearestAnchors,
  bridgeSpanPath,
  bridgeSpanPaths,
  planBridgeFrame,
  planRoadBridges,
  planSprings,
  rasterizeTrailMarks,
  planScatterInstances,
  scatterInstances,
  scatterTrees,
  scatterTussocks,
  stillMesh,
  trailMarksGLSL,
  updateNearGroups,
  wrapSubtitle,
  alongRim,
  CITY_GLOW_FALLOFF,
  createCityGlow,
  createCityLamplight,
  createPlantList,
  GARDEN_PLANT_SEEN,
  createPlantBeds,
  CRANE_EDGE,
  HARBOUR_WATERFRONT,
  craneX,
  CRAWLER_PACK_DEFAULTS,
  SPIDER_GAIT,
  spiderBody,
  createCrawlerPack,
  createCrawlerPackMotion,
  createHarbourKit,
  quayDeck,
  createStormWall,
  createStreetLampNight,
  createTownGarden,
  BURNED_RUIN_HEIGHT,
  BURNED_WALL_SHADE,
  CITY_WALL,
  COMPANY_FLIGHT_DEFAULTS,
  STAIN_SKIN_DEFAULTS,
  STONE_STAIR_DEFAULTS,
  TOWN_HOUSE_METRICS,
  bindSceneOnlySet,
  boundsFooting,
  boundsGroundSpan,
  burnHouse,
  createCompanyFlight,
  createSceneOnlyHost,
  kitScorched,
  rectFooting,
  rectGroundSpan,
  rideCameraRows,
  stainSkin,
  stainTowerFaces,
  stainWallFaces,
  stainWallNearPoints,
  stoneStairFlight,
  STORM_WALL_COLORS,
  stormWallArrays,
  stormWallGeometry,
  stormWallNoise,
} from 'roamwright';
import { geometryOf } from 'roamwright/geometry/meshes/geometry-view.js';
import { createScatterTiles } from 'roamwright/geometry/land/scatter-tiles.js';
import { buildEar } from 'roamwright/geometry/people/ear.js';
import { headFn } from 'roamwright/geometry/people/head-shape.js';

const cursor = new CueCursor();
const stop = [1, 'open canopy'];
cursor.advance([stop], 1, cue => assert.equal(cue, stop));
assert.equal(cursor.nextIndex, 1);
const eye = new Vector3(),
  aim = new Vector3();
const sampler = createCameraTrackSampler();
sampler([[0, 1, 2, 3, 5, 6, 7]], 0, new Vector3(10, 0, 0), eye, aim);
assert.deepEqual(eye.toArray(), [11, 2, 3]);
assert.deepEqual(aim.toArray(), [15, 6, 7]);
assert.ok(ensureHeadroom(new Vector3(0, 1.4, 1.4), new Vector3(0, 1.0, 0), 1.9, 50) > 1.2);
assert.equal(conversationBearings({ x: 0, z: 0 }, { x: 0, z: 3 }, { x: 6, z: 1 }).length, 5);
assert.ok(naturalEyelidClosure({}) > 0.2);
assert.ok(solvePostureTransition(-0.25, 0, 0, 0, 0.6, {}).trunkLean > 0.1);
assert.ok(Number.isFinite(formationSlot(0, 12, 4, 1.2, 1.3, 0.3, () => 0.5, {}).slotX));
assert.ok(marchTiming(2, 1, 6, 0.4, 5, 0.3, {}).delay > 0);
assert.ok(Number.isFinite(meleeOffset(4, 1, 0.5, 0.2, 0, 0, 1.1, 2, 0.8, {}).along));

const blocks = new GeometryBuilder();
blocks.M = createBuilderFrame().matrix;
blocks.pb = [];
blocks.box(0, 0, 0, 2, 3, 2, [0.3, 0.55, 0.44]);
const geometry = geometryOf(blocks.parts(true));
assert.ok(geometry instanceof BufferGeometry);
assert.equal(geometry.getAttribute('position').count, 36);
geometry.dispose();
assert.equal(cutBuilderCells(blocks, 4)[0].parts.position.length, 108);
const grid = new Uint8Array(3);
await fillRowBands([grid], 3, { bandSize: 2, request: (start, end) => [new Uint8Array(end - start).fill(start + 1)] });
assert.deepEqual([...grid], [1, 1, 3]);

const ear = new GeometryBuilder();
buildEar(ear, headFn(), 1, { height: 1.6, skin: [0.4, 0.25, 0.18], bone: 1 });
assert.ok(ear.parts().position.length > 0);

let accepted = 0;
const cover = createScatterTiles({ rings: [{ cell: 1, side: 2, reach: 2 }], fill: () => accepted++, empty: () => {} });
cover.update(0, 0);
assert.ok(accepted >= 4);

const points = new PointBuckets([{ x: 1, z: -1 }], 4);
assert.equal(points.find(1, -1, 0, () => true).x, 1);
const corners = rectangleCorners(1, -1, 2, 3, 0.4);
assert.ok(rectanglesOverlap(corners, corners));
const floor = createDeckSurface([{ x: 1, z: -1, y: 4, c: 1, s: 0, hx: 2, hz: 1 }], () => 0, { x0: -8, z0: -8, size: 16, cellSize: 4 });
assert.equal(floor(1, -1), 4);

// Observatory walkways have two batches: deck slabs and instrument mounts. A
// separately built section can have an empty batch or share its insertion point.
function walkway() {
  return [new GeometryBuilder(), new GeometryBuilder()];
}
function section(batches, station) {
  batches[0].tg ??= [];
  batches[0].tv = station;
  batches[0].box(station, 0, 0, 1, 0.2, 1, [0.2, 0.4, 0.6]);
  if (station % 2) batches[1].box(station, 0.5, 0, 0.4, 1, 0.4, [0.5, 0.3, 0.1]);
}
const deck = walkway(),
  modules = walkway(),
  serial = walkway();
const offsets = batches => batches.map(batch => batch.count);
const insertAt = [],
  ends = [];
for (const station of [0, 1, 2, 3, 4, 5, 6]) {
  section(serial, station);
  if ([0, 2, 3, 6].includes(station)) {
    insertAt.push(offsets(deck));
    section(modules, station);
    ends.push(offsets(modules));
  } else section(deck, station);
}
for (const padded of [false, true]) {
  const parts = batches => batches.map(batch => batch.parts(true, padded));
  const local = parts(deck),
    added = parts(modules),
    empty = parts(walkway());
  assert.deepEqual(insertPartGroups(local, added, insertAt, ends), parts(serial));
  assert.equal(insertPartGroups([null, local[1]], added, insertAt, ends)[0], null);
  assert.equal(insertPartGroups(local, empty, [], [])[0], local[0]);
  assert.equal(insertPartGroups(empty, added, insertAt, ends)[0], added[0]);
}

import { createEnergyStreamPool } from 'roamwright/rendering/effects/energy-stream.js';
import { revolveProfile } from 'roamwright/geometry/shapes/lathed-vessel.js';
import { buildPlankedFloor } from 'roamwright/geometry/towns/planked-floor.js';
import { hullPeriods } from 'roamwright/motion/ships/hull-hydrostatics.js';
import { solveHullMotion, vesselDeckHeight } from 'roamwright/motion/ships/vessel-motion.js';
import { createShipHanging, pendulumLag } from 'roamwright/motion/ships/ship-hanging.js';
const streams = createEnergyStreamPool({ capacity: 1 });
assert.ok(streams.acquire());
streams.dispose();

const propsBuilder = new GeometryBuilder();
revolveProfile(
  propsBuilder,
  [
    [0, 0],
    [0.08, 0],
    [0.07, 0.16],
  ],
  { wallThickness: 0.01, color: [0.4, 0.3, 0.2] },
);
buildPlankedFloor(propsBuilder, { xMin: -1, xMax: 1, zMin: -1, zMax: 1 }, () => 0, { color: [0.35, 0.27, 0.18] });
assert.ok(propsBuilder.parts().position.length > 200);
const hullP = hullPeriods({ length: 18, beam: 4.4, draught: 1.1, weight: 42 });
const vessel = solveHullMotion(0, 0, 3.5, 0, hullP, { open: 1 }, {});
assert.ok(hullP.rollPeriod > 2 && Number.isFinite(vessel.roll) && Number.isFinite(vesselDeckHeight(1.5, 1.0, -3.0, vessel)));
assert.ok(pendulumLag(1.2, hullP.rollFreq).lag > 0 && typeof createShipHanging === 'function');

const silent = createSoundscape({ host: {} });
silent.mute(false);
assert.equal(silent.ready(), false);
assert.equal(typeof createStrideFoley, 'function');
assert.equal(typeof createScriptFoley, 'function');
assert.equal(typeof createDaylightSky, 'function');
assert.equal(typeof createSkyPanorama, 'function');
assert.equal(typeof createSkyTexture, 'function');
assert.equal(typeof createSimpleWater, 'function');
assert.equal(typeof createCrowdSystem, 'function');
defineKind('people', 'scout', { looks: ['fur'] });
assert.equal(
  createCrowdDresser({ looks: DEFAULT_CROWD_LOOKS })
    .dress({ kind: 'scout' })
    .lookOf({}, 0, (_i, _s, a) => a[0]),
  7,
);
assert.ok(DEFAULT_LIVESTOCK_CASTS.ox.length === 1);
const livestockGeo = await createLivestockCache().cattleGeometry(false, 0, 'cow');
assert.ok(livestockGeo instanceof BufferGeometry && livestockGeo.attributes.position.count > 0);
livestockGeo.dispose();
assert.equal(typeof createHouseKitMaterials, 'function');
assert.equal(typeof createOrbitCamera, 'function');
assert.equal(typeof createMatchedRenderTarget, 'function');
assert.equal(typeof createPipelineWarmup, 'function');
assert.equal(typeof createNextTask, 'function');
assert.equal(typeof bindKeyboardOrbit, 'function');
assert.equal(typeof stillMesh, 'function');
assert.equal(typeof planSprings, 'function');
assert.equal(typeof meshSprings, 'function');
assert.equal(typeof rasterizeTrailMarks, 'function');
assert.equal(typeof createTrailMarks, 'function');
assert.equal(typeof trailMarksGLSL, 'function');
assert.equal(typeof createCropPlacer, 'function');
assert.equal(typeof buildHaystacks, 'function');
assert.equal(typeof buildStonePile, 'function');
assert.equal(typeof pickNearestAnchors, 'function');
assert.equal(typeof createLampSwarmFlight, 'function');
assert.equal(typeof createCarpetFlight, 'function');
assert.equal(typeof canineStrideSteps, 'function');
assert.equal(typeof createCanineStrideCast, 'function');
assert.equal(typeof createCarpetSwarm, 'function');
assert.equal(typeof planBridgeFrame, 'function');
assert.equal(typeof planRoadBridges, 'function');
assert.equal(typeof bridgeSpanPath, 'function');
assert.equal(typeof bridgeSpanPaths, 'function');
assert.equal(typeof updateNearGroups, 'function');
assert.equal(CARPET_DEFAULTS.length, 22);
assert.equal(CARPET_LEVELS.length, 4);
assert.equal(typeof createCastManager, 'function');
assert.equal(typeof createNameplateGroups, 'function');
assert.equal(typeof createCityFortification({ houseKit: createHouseKit({ shapes: createUnitShapes() }) }).cityWalls, 'function');
assert.equal(planScatterInstances({ attempts: 4, maxPerBucket: 2, buckets: 1, sample: i => [i, 0] }).total, 2);
assert.equal(typeof scatterInstances, 'function');
const consumerTrees = scatterTrees({ attempts: 4, maxPerSpecies: 1, species: ['conifer'] });
assert.equal(consumerTrees.total, 1);
consumerTrees.dispose();
const consumerTussocks = scatterTussocks({ count: 2, attempts: 2 });
assert.equal(consumerTussocks.count, 2);
consumerTussocks.dispose();
assert.ok(addFenceRing(new GeometryBuilder(), { posts: 6 }).count > 0);
const consumerFence = buildFenceRing({ posts: 6, postHeight: DEFAULT_FENCE_STYLE.postHeight });
assert.ok(consumerFence.geometry.attributes.position.count > 0);
consumerFence.geometry.dispose();
consumerFence.material.dispose();
const consumerNoise = createParticleNoiseTexture({ size: 16 });
assert.equal(consumerNoise.image.width, 16);
consumerNoise.dispose();
assert.equal(typeof createParticleSystem, 'function');
assert.equal(actorNameSeed('scout'), actorNameSeed('scout'));
assert.deepEqual(
  wrapSubtitle('Watch Captain', s => s.length * 10, 480),
  ['Watch Captain', ''],
);
assert.deepEqual(alongRim([0, 10, 0, 4], 12), [10, 2]);
assert.ok(CITY_GLOW_FALLOFF.length > 0 && STORM_WALL_COLORS.lit.length === 3);
assert.equal(typeof createTownGarden, 'function');
assert.equal(typeof burnHouse, 'function');
assert.equal(typeof kitScorched, 'function');
assert.equal(typeof createPlantList, 'function');
assert.equal(GARDEN_PLANT_SEEN.bush, 320);
assert.equal(typeof createPlantBeds, 'function');
assert.equal(typeof createCityGlow, 'function');
assert.equal(typeof createStreetLampNight, 'function');
assert.equal(typeof createCityLamplight, 'function');
assert.equal(typeof createStormWall, 'function');
assert.equal(typeof stormWallNoise, 'function');
assert.equal(typeof createHarbourKit, 'function');
assert.ok(spiderBody({ far: true }).position.length > 0 && SPIDER_GAIT.duty > 0.5);
assert.equal(CRAWLER_PACK_DEFAULTS.places.length, 7);
assert.equal(typeof createCrawlerPackMotion, 'function');
assert.equal(typeof createCrawlerPack, 'function');
assert.equal(CRANE_EDGE, HARBOUR_WATERFRONT.craneEdge);
assert.equal(HARBOUR_WATERFRONT.pileStep, 4.5);
assert.equal(CITY_WALL.height, 8.4);
assert.equal(TOWN_HOUSE_METRICS.storey, 3.05);
assert.equal(BURNED_WALL_SHADE, 0.4);
assert.equal(BURNED_RUIN_HEIGHT, 0.75);
assert.equal(STAIN_SKIN_DEFAULTS.off, 0.03);
assert.equal(STONE_STAIR_DEFAULTS.maxRiser, 0.3);
assert.equal(typeof stainSkin, 'function');
assert.equal(typeof stainWallFaces, 'function');
assert.equal(typeof stainTowerFaces, 'function');
assert.equal(typeof stainWallNearPoints, 'function');
assert.equal(typeof boundsGroundSpan, 'function');
assert.equal(typeof rectGroundSpan, 'function');
assert.equal(typeof boundsFooting, 'function');
assert.equal(typeof rectFooting, 'function');
assert.equal(typeof stoneStairFlight, 'function');
assert.equal(typeof bindSceneOnlySet, 'function');
assert.equal(typeof createSceneOnlyHost, 'function');
assert.equal(COMPANY_FLIGHT_DEFAULTS.speed, 26);
assert.equal(typeof createCompanyFlight, 'function');
assert.equal(typeof rideCameraRows, 'function');
assert.equal(typeof craneX, 'function');
assert.equal(typeof quayDeck, 'function');
assert.ok(stormWallArrays({ layers: 2, along: 4, up: 2 }).position.length > 0);
const stormGeo = stormWallGeometry({ layers: 2, along: 4, up: 2 });
assert.ok(stormGeo instanceof BufferGeometry && stormGeo.attributes.aEdge.count > 0);
stormGeo.dispose();

import {
  choosePostPipeline,
  createFrameSampler,
  createPerfBox,
  createPerfBoxState,
  createPerfWatch,
  describeDevice,
  formatPerfBoxLines,
  groundRenderOrder,
  resolveDevicePresets,
} from 'roamwright';
const phoneDev = describeDevice({ touch: true, coarsePointer: true, finePointer: false, shortSide: 430 });
assert.equal(groundRenderOrder(phoneDev), 5);
assert.equal(resolveDevicePresets({ medium: { mirror: true } }, phoneDev, { medium: { mirror: false } }).medium.mirror, false);
assert.equal(choosePostPipeline({ preset: { post: true, samples: 0, taa: true }, pixelRatio: 2 }).taa, true);
assert.ok(
  formatPerfBoxLines(createPerfBoxState(), {
    seconds: 0.5,
    frames: 30,
    scriptMs: 60,
    cardMs: 5,
    wide: 1920,
    high: 1080,
    memory: null,
    threads: 2,
  })[0].includes('60 fps'),
);
assert.equal(typeof createPerfBox, 'function');
assert.equal(typeof createPerfWatch, 'function');
assert.equal(typeof createFrameSampler, 'function');

// The tools are CommonJS, required by a world's own tools.
const requireFromHere = (await import('node:module')).createRequire(import.meta.url);
const { parseYaml, stringifyYaml } = requireFromHere('roamwright/tools/yaml.cjs');
assert.deepEqual(parseYaml(stringifyYaml({ view: { clipped: 0.01 } })), { view: { clipped: 0.01 } });
assert.equal(typeof requireFromHere('roamwright/tools/look-stats.cjs').measureLookStats, 'function');
assert.equal(typeof (await requireFromHere('roamwright/tools/shader-renewal.cjs').loadRenewShaders()), 'function');
assert.equal(typeof requireFromHere('roamwright/tools/page-driver.cjs').createPageDriver, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/stills.cjs').sweepLand, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/look-guard.cjs').runLookGuard, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/look-compare.cjs').runAB, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/flight-guard.cjs').flightTrace, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/flight-profile.cjs').summarizeProfile, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/speed-guard.cjs').compareSpeedGuardFiles, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/frame-parts.cjs').measureFrameParts, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/frame-bench.cjs').runPhoneCost, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/cpu-profile.cjs').summarizeCpuProfile, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/program-census.cjs').observePrograms, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/first-draws.cjs').runFirstDraws, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/shader-arrival.cjs').verifyShaderArrival, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/load-audit.cjs').runReady, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/memory-audit.cjs').summarizeSamplingProfile, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-run.cjs').watchScenes, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-batch.cjs').runSceneBatch, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-bench.cjs').runSceneBench, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-audit.cjs').runSceneAudit, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-lint.cjs').lintCatalog, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/scene-lint.cjs').lintMarkers, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/motion-lab.cjs').runMotionLab, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/viewport-check.cjs').runViewportCheck, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/set-cost.cjs').runSetCost, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/travel-free.cjs').runTravelFree, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/service-worker-check.cjs').runServiceWorkerCheck, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/build-freshness.cjs').runFreshnessCheck, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/bake-publish.cjs').runBakePublishCheck, 'function');

const { walkReach, checkedLiteral } = await import('roamwright/scripts/module-graph.mjs');
assert.equal(checkedLiteral({ a: 1 }, 'test'), '{"a":1}');
assert.deepEqual([...walkReach({ a: { imports: [{ path: 'b' }] }, b: { imports: [] } }, ['a'])], ['a', 'b']);
assert.equal(typeof (await import('roamwright/scripts/layers.mjs')).checkLayers, 'function');
assert.equal(typeof (await import('roamwright/scripts/verify-publish.mjs')).verifyPublishedSite, 'function');
assert.equal(typeof (await import('roamwright/scripts/precompress.mjs')).precompressAssets, 'function');
assert.equal(typeof (await import('roamwright/scripts/verify-delivery.mjs')).verifyAssetDelivery, 'function');

import {
  avenueBoleRadius,
  buildHillRuin,
  buildMoundRuins,
  buildRubbleHeap,
  createPavedGroundMaterial,
  createRockShapes,
  layPavedRoad,
  mulberry32,
  roadLine,
  scatterRubble,
} from 'roamwright';
const ruinCheck = new GeometryBuilder();
buildRubbleHeap(ruinCheck, mulberry32(1), { radius: 2, count: 4 });
scatterRubble(ruinCheck, mulberry32(2), { radius: 2, count: 4 });
assert.ok(ruinCheck.count > 0);
const ruinHillKit = { hill: { u: 0, v: 0, r: 16 }, stone: new GeometryBuilder(), rock: new GeometryBuilder(), orders: [] };
buildHillRuin(ruinHillKit, mulberry32(3), { shape: { tumbled: 6, rooms: 1, flank: 6, scree: 10, oldWalls: 4, pools: 1, sinkholes: 1 } });
assert.ok(ruinHillKit.stone.count > 0);
assert.ok(buildMoundRuins({ x: 0, z: 0, r: 30, h: 8 }, 5, true, () => 0).walls.position.length > 0);
assert.equal(createRockShapes().stones.length, 4);
assert.ok(
  roadLine(
    () => 0,
    [
      [0, 0],
      [0, 40],
    ],
  ).length > 35,
);
assert.ok(avenueBoleRadius({ tall: 1, girth: 1 }, 1) > 0);
assert.equal(typeof layPavedRoad, 'function');
assert.equal(createPavedGroundMaterial().customProgramCacheKey(), 'paved-ground');

import {
  ASHLAR_COURSE,
  CRATER_PALETTE,
  FIELD_BITS,
  addStillPool,
  addWallLantern,
  buildAshlarWall,
  buildBarnDoors,
  buildBreachFan,
  buildColumnDrum,
  buildCraterBowl,
  buildFallenBoulder,
  buildFlagstones,
  buildMesaCliff,
  buildRubbleMound,
  buildRuinWall,
  cragRock,
  createCragLibrary,
  createCrowdLifecycle,
  createFieldCoverCache,
  createFootShadows,
  createSmallPlants,
  createPloughTeam,
  createShapeBatches,
  fallenStone,
  packFieldBits,
  packSparsePlain,
  posePloughman,
  raiseMoundRuins,
  registerMoundRuins,
  tuftGeometry,
} from 'roamwright';
assert.equal(ASHLAR_COURSE, 0.42);
assert.equal(FIELD_BITS.useShift, 3);
assert.ok(CRATER_PALETTE.char.length === 3);
assert.ok(cragRock(0).attributes.position.count > 0);
assert.ok(fallenStone(0, 3).attributes.position.count > 0);
assert.ok(createCragLibrary().crag(0).attributes.position.count > 0);
assert.ok(tuftGeometry({ seed: 1 }).attributes.position.count > 0);
assert.ok(createSmallPlants().plantGeometry('poppy', 0).attributes.aPlant);
assert.equal(typeof createFieldCoverCache, 'function');
assert.equal(typeof packFieldBits, 'function');
assert.equal(typeof packSparsePlain, 'function');
const barnCheck = new GeometryBuilder();
buildBarnDoors(barnCheck, mulberry32(1));
assert.ok(barnCheck.count > 0);
assert.equal(typeof createFootShadows, 'function');
assert.equal(typeof createPloughTeam, 'function');
assert.equal(typeof posePloughman, 'function');
assert.equal(typeof createCrowdLifecycle, 'function');
assert.ok(buildMesaCliff({ x: 0, z: 0, r: 16 }, () => 0).count > 0);
const wallCheck = new GeometryBuilder();
buildRuinWall(wallCheck, mulberry32(2), { ax: 0, az: 0, bx: 4, bz: 0 });
buildAshlarWall(wallCheck, mulberry32(3), { x0: 0, z0: 0, x1: 4, z1: 0 });
buildFlagstones(wallCheck, { x0: 0, z0: 0, x1: 2, z1: 2 });
buildColumnDrum(wallCheck, mulberry32(4), { x: 0, y: 0, z: 0, radius: 0.3, length: 1.5 });
assert.ok(wallCheck.count > 0);
assert.equal(typeof addWallLantern, 'function');
assert.equal(typeof addStillPool, 'function');
assert.equal(typeof buildRubbleMound, 'function');
assert.equal(typeof buildCraterBowl, 'function');
assert.equal(typeof buildFallenBoulder, 'function');
assert.equal(typeof buildBreachFan, 'function');
assert.equal(typeof raiseMoundRuins, 'function');
assert.equal(typeof registerMoundRuins, 'function');
assert.equal(typeof createShapeBatches, 'function');

import {
  buildQuarrelGeometry,
  collectSceneZones,
  createBladeBurn,
  createBladeTrailPool,
  createEnergyBeams,
  createProjectilePool,
  createPropContact,
  createSceneCombat,
  createSceneCoverage,
  createSceneMarkers,
  createSceneProps,
  createSceneShots,
  createSurfaceClassifier,
  DEFAULT_MARKER_COLORS,
  pickCut,
  projectWaypoint,
  resolveSceneAnchor,
  resolveScenePos,
} from 'roamwright';
assert.equal(typeof createBladeBurn, 'function');
assert.equal(typeof createBladeTrailPool, 'function');
assert.equal(typeof createSceneCombat, 'function');
assert.ok(['overhead', 'diagonal', 'flat', 'thrust'].includes(pickCut({ seed: 0.2 }, 0)));
const boltGeo = buildQuarrelGeometry();
assert.ok(boltGeo instanceof BufferGeometry && boltGeo.attributes.position.count > 0);
boltGeo.dispose();
assert.equal(typeof createProjectilePool, 'function');
assert.equal(typeof createEnergyBeams, 'function');
assert.equal(typeof resolveScenePos, 'function');
assert.equal(typeof collectSceneZones, 'function');
assert.equal(typeof resolveSceneAnchor, 'function');
assert.equal(typeof createSurfaceClassifier, 'function');
assert.equal(typeof createPropContact, 'function');
assert.equal(typeof createSceneCoverage, 'function');
assert.equal(typeof createSceneShots, 'function');
assert.equal(typeof createSceneProps, 'function');
assert.equal(typeof createSceneMarkers, 'function');
assert.equal(typeof projectWaypoint, 'function');
assert.ok(DEFAULT_MARKER_COLORS.pending.isColor);

// Map kit, wayfinding, controls, HUD, panels, and UI runtime exports.
const {
  bearingOf,
  boxesOverlap,
  buildAtlasMarks,
  compassStripHtml,
  createPlaceNames,
  createPortraitStudio,
  describeMapSpot,
  extractBuildId,
  findClearExit,
  formatDayClock,
  frameMapSheet,
  lowerQualityLevel,
  parseRoutePath,
  pickScreenActor,
  rectUnionOutline,
} = await import('roamwright');
assert.equal(bearingOf(10, 0), 90);
assert.equal(formatDayClock(0.5), '12:00');
assert.equal(lowerQualityLevel('high'), 'medium');
assert.equal(extractBuildId('https://example.com/app-deadbeef/main.js'), 'deadbeef');
assert.equal(parseRoutePath('location/harbour').kind, 'location');
assert.equal(boxesOverlap({ x: 0, y: 0, w: 5, h: 5 }, { x: 3, y: 0, w: 5, h: 5 }), true);
assert.ok(compassStripHtml().includes('>N<'));
assert.equal(rectUnionOutline([{ x: 0, y: 0, side: 10 }]).length, 16);
assert.equal(
  describeMapSpot({ land: { id: 'a', name: 'A', size: 100 }, x: 0, z: -20, namedPlaces: [{ name: 'P', x: 0, z: 0 }] }).where,
  'north of P',
);
assert.ok(
  buildAtlasMarks({
    lands: [
      {
        poly: [
          [0, 0],
          [40, 0],
          [40, 40],
          [0, 40],
        ],
      },
    ],
    seed: 5,
  }).coasts.length === 1,
);
const framed = {};
frameMapSheet(framed, {
  cx: 0,
  cz: 0,
  zoom: 1,
  originX: 0,
  originZ: 0,
  sheetWidth: 100,
  sheetHeight: 100,
  canvasWidth: 200,
  canvasHeight: 200,
});
assert.equal(framed.k, 2);
assert.equal(typeof createPlaceNames, 'function');
assert.equal(typeof createPortraitStudio, 'function');
assert.equal(typeof pickScreenActor, 'function');
assert.equal(
  findClearExit(
    0,
    0,
    () => false,
    () => 0,
  ).y,
  1.7,
);

// Stone halls, tiled tree groves, ground drape, set frames, rubble stone, crater dip, and flower drift.
const {
  GROUND_DRAPE_FRAGMENT,
  GROUND_PATCH_DEFAULTS,
  GROUND_PATCH_KINDS,
  HALL_OLD_STONE_TONE,
  HALL_STONE_TONE,
  HALL_WALL_THICKNESS,
  HERB_DRIFTS,
  TREE_GROVE,
  craterDip,
  createDrifts,
  createGroundDrape,
  createGroundDrapeMaterial,
  createGroundPatchData,
  createRubbleStone,
  createSetFrame,
  createStoneHalls,
  drapeGroundPatch,
  gravelStone,
  planTreeGrove,
  scatterPatchBits,
  scatterTreeGrove,
} = await import('roamwright');
const { craterDip: profileCraterDip } = await import('roamwright/geometry/land/crater-profile.js');
assert.equal(HALL_WALL_THICKNESS, 0.8);
assert.equal(typeof HALL_STONE_TONE, 'number');
assert.equal(typeof HALL_OLD_STONE_TONE, 'number');
const hallKit = createStoneHalls();
const hallBuf = { B: { stone: new GeometryBuilder() }, solid: [], O: { x: 0, z: 0 } };
hallKit.wall(hallBuf, [0, 0], [4, 0], 0, 3);
assert.ok(hallBuf.B.stone.p.length > 0 && hallBuf.solid.length === 1);
assert.equal(TREE_GROVE.squareSize, 80);
assert.ok(planTreeGrove({ rx: 30, rz: 30, count: 8 }).total === 8);
assert.equal(typeof scatterTreeGrove, 'function');
assert.equal(GROUND_PATCH_KINDS.trodden, 0);
assert.ok(GROUND_PATCH_DEFAULTS.bitsMost > 0);
assert.ok(GROUND_DRAPE_FRAGMENT.includes('crustCracks'));
assert.equal(typeof drapeGroundPatch, 'function');
assert.equal(typeof scatterPatchBits, 'function');
assert.equal(typeof createGroundDrape, 'function');
assert.equal(typeof createGroundDrapeMaterial, 'function');
assert.equal(createGroundPatchData().bits.length, 0);
assert.ok(gravelStone().attributes.position.count > 0);
assert.equal(typeof createSetFrame, 'function');
assert.ok(createRubbleStone().attributes.position.count > 0);
assert.equal(craterDip, profileCraterDip);
assert.ok(craterDip({ x: 0, z: 0, r: 5, deep: 1.5 }, 0, 0) < -1);
assert.ok(HERB_DRIFTS.poppy.share > 0);
assert.equal(typeof createDrifts().pick, 'function');

// Scene flash, HUD room, articles, journey, site pages, and title backdrop exports.
const {
  createHudRoom,
  createJourneyStore,
  createSceneFlash,
  createSitePages,
  createTitleBackdrop,
  createWikiCatalog,
  createWikiParts,
  parseArticle,
  ridgeNoise,
  slugify,
} = await import('roamwright');
const flashRenderer = { toneMappingExposure: 1 };
const flashCtrl = createSceneFlash({ renderer: flashRenderer });
flashCtrl.trigger(0xffcc88, 0.5, { x: 0, y: 0, z: 0 });
assert.ok(flashRenderer.toneMappingExposure > 1);
flashCtrl.clear();
assert.equal(flashRenderer.toneMappingExposure, 1);
assert.equal(createHudRoom().room.count, 0);
assert.equal(parseArticle('## Intro\nHello.')[0].title, 'Intro');
const portWiki = createWikiCatalog({
  kinds: [{ id: 'port', name: 'Port' }],
  articles: [{ name: 'Old Port', kind: 'port', lede: 'Deep water.' }],
});
assert.ok(createWikiParts({ catalog: portWiki }).text('See [[Old Port]].').includes('data-open="wiki/port/old-port"'));
assert.equal(createJourneyStore({ getStorage: () => null }).take('valley', 0, 0), null);
assert.equal(slugify("Harbour's Gate"), 'harbours-gate');
assert.equal(typeof createSitePages, 'function');
assert.equal(ridgeNoise(8, mulberry32(3)).length, 9);
assert.equal(typeof createTitleBackdrop, 'function');

// Troop director, mounts, herds, wagons and carried standards.
import {
  STANDARD_CARRIED,
  TROOP_HORSE_PACES,
  TROOP_SADDLE,
  TROOP_SPACING,
  applyTroopCue,
  createTroopDirector,
  createTroopMounts,
  createTroopSpacing,
  createTroopStandards,
  createTroopVolleys,
  createVolleyState,
  marchPace,
  musterTroop,
  poleDroppedMatrix,
  poleInFistMatrix,
  refreshTroopOpponents,
  standTroop,
  stepTroopMember,
} from 'roamwright';
assert.equal(TROOP_SADDLE, 1.2);
assert.equal(TROOP_SPACING.footGap, 0.58);
assert.equal(typeof createTroopSpacing, 'function');
assert.equal(STANDARD_CARRIED.h, 4.4);
assert.equal(TROOP_HORSE_PACES.length, 3);
assert.equal(musterTroop({ n: 4, wide: 2 }, mulberry32(3)).list.length, 4);
assert.equal(marchPace(0.5, { at: 0, rate: 0 }).at, 0.5);
assert.equal(typeof applyTroopCue, 'function');
assert.equal(typeof refreshTroopOpponents, 'function');
assert.equal(typeof standTroop, 'function');
assert.equal(typeof stepTroopMember, 'function');
assert.equal(typeof createVolleyState, 'function');
assert.equal(typeof createTroopVolleys, 'function');
assert.equal(typeof createTroopDirector, 'function');
assert.equal(typeof createTroopMounts, 'function');
assert.equal(typeof createTroopStandards, 'function');
assert.equal(typeof poleInFistMatrix, 'function');
assert.equal(typeof poleDroppedMatrix, 'function');

// Set pieces: rock/cliff sheets, cavern rock, ice cliff/material, roots, curtains, camp layout, flame, angleDiff.
const {
  addFireSites,
  addFlame,
  angleDiff,
  buildCavernCrystal,
  buildOutcrop,
  buildTentLines,
  buildWagonLine,
  createBeddedButte,
  createCrystalMaterial,
  createDustCurtain,
  createEscarpmentCliff,
  createFallingWaterSheets,
  createIceCliffField,
  createIceMaterial,
  createSpotFrame,
  growRootBranch,
  outcropReach,
  placeFallenBeasts,
  placeInstances,
  sampleRockSheet,
} = await import('roamwright');
assert.ok(Math.abs(angleDiff(Math.PI * 0.9, -Math.PI * 0.9) + Math.PI * 0.2) < 1e-12);
assert.ok(outcropReach(7, 1) > 0);
assert.equal(typeof buildOutcrop, 'function');
assert.equal(typeof sampleRockSheet, 'function');
assert.equal(typeof buildCavernCrystal, 'function');
assert.equal(typeof createCrystalMaterial, 'function');
assert.equal(typeof createBeddedButte, 'function');
assert.equal(typeof createEscarpmentCliff, 'function');
assert.equal(typeof createIceCliffField, 'function');
assert.equal(typeof createIceMaterial, 'function');
assert.equal(typeof growRootBranch, 'function');
assert.equal(typeof createDustCurtain, 'function');
assert.equal(typeof createFallingWaterSheets, 'function');
assert.equal(typeof addFireSites, 'function');
assert.equal(typeof addFlame, 'function');
assert.equal(typeof placeInstances, 'function');
assert.equal(typeof createSpotFrame, 'function');
assert.equal(typeof buildTentLines, 'function');
assert.equal(typeof buildWagonLine, 'function');
assert.equal(typeof placeFallenBeasts, 'function');

// Arched stone bridge masonry, wall-dashing crawlers, and road convoy rendering.
import {
  ARCH_BRIDGE_DEFAULTS,
  DEFAULT_TRAFFIC_OXEN,
  SEGMENTAL_BRIDGE_DEFAULTS,
  WALL_CRAWLER_DEFAULTS,
  buildArchBridge,
  buildSegmentalBridge,
  buildStoneBridge,
  createRoadTrafficRenderer,
  createWallCrawlerMotion,
  createWallCrawlers,
} from 'roamwright';
assert.equal(ARCH_BRIDGE_DEFAULTS.archRadius, 11.6);
assert.equal(SEGMENTAL_BRIDGE_DEFAULTS.rise, 2.3);
assert.equal(WALL_CRAWLER_DEFAULTS.count, 16);
assert.equal(DEFAULT_TRAFFIC_OXEN.length, 5);
assert.ok(buildArchBridge(new GeometryBuilder(), { x: 0, z: 0, y: 12, len: 46, rot: 0 }).count > 0);
assert.ok(buildSegmentalBridge(new GeometryBuilder(), { x: 0, z: 0, y: 6, len: 16, w: 3, river: 6, rot: 0 }).count > 0);
assert.ok(buildStoneBridge(new GeometryBuilder(), { x: 0, z: 0, y: 6, len: 16, w: 3, river: 6, rot: 0 }).count > 0);
const wallMotion = createWallCrawlerMotion({ count: 4, random: mulberry32(5) });
wallMotion.step(1.2);
assert.equal(wallMotion.runs.length, 4);
const wallSpiders = createWallCrawlers({
  bodies: { near: spiderBody({ far: true }) },
  gait: SPIDER_GAIT,
  material: () => new MeshBasicMaterial(),
  eye: { x: 0, y: 0, z: 0 },
  size: 0.05,
  count: 4,
  random: mulberry32(5),
});
wallSpiders.crawl(1.2);
assert.equal(wallSpiders.mesh.children[0].count, 4);
wallSpiders.dispose();
assert.equal(typeof createRoadTrafficRenderer, 'function');

// Remaining set pieces: quarry face, ground cracks, storm silhouette, calm dome, hanging chain, quay wall and mine works.
const {
  CALM_DOME_DEFAULTS,
  GROUND_CRACK_DEFAULTS,
  GROUND_CRACK_SHAPE,
  HANGING_CHAIN_DEFAULTS,
  MINE_PROPS_DEFAULTS,
  QUARRY_FACE_DEFAULTS,
  buildQuarryFace,
  createCalmDome,
  createGroundCrackMaterial,
  createGroundCracks,
  createHangingChain,
  createMineProps,
  createStormSilhouetteMaterial,
  defaultChainMaterial,
  defaultLinkGeometry,
  groundCrackArrays,
  groundCrackGeometry,
} = await import('roamwright');
assert.equal(QUARRY_FACE_DEFAULTS.block, 6.5);
assert.equal(typeof buildQuarryFace, 'function');
assert.equal(GROUND_CRACK_SHAPE.cracks, 16);
assert.equal(GROUND_CRACK_DEFAULTS.cacheKey, 'ground-cracks');
assert.ok(groundCrackArrays({ cracks: 2 }).position.length > 0);
const consumerCrackGeo = groundCrackGeometry({ cracks: 2 });
assert.ok(consumerCrackGeo instanceof BufferGeometry && consumerCrackGeo.attributes.aCrack.count > 0);
consumerCrackGeo.dispose();
assert.equal(typeof createGroundCrackMaterial, 'function');
assert.equal(typeof createGroundCracks, 'function');
assert.equal(typeof createStormSilhouetteMaterial, 'function');
assert.equal(CALM_DOME_DEFAULTS.radius, 13);
const consumerDome = createCalmDome({ radius: 4 });
assert.equal(consumerDome.visible, false);
consumerDome.geometry.dispose();
consumerDome.material.dispose();
assert.equal(HANGING_CHAIN_DEFAULTS.links, 16);
assert.ok(defaultLinkGeometry() instanceof BufferGeometry);
assert.equal(typeof defaultChainMaterial, 'function');
const consumerChain = createHangingChain({ spans: 1 });
consumerChain.dispose();
assert.equal(typeof createHarbourKit().quayWall, 'function');
assert.equal(MINE_PROPS_DEFAULTS.tower.height, 7.5);
assert.equal(typeof createMineProps().propWatchTower, 'function');

const {
  CAMP_PART_DEFAULTS,
  ERRAND_DEFAULTS,
  HAMLET_DEFAULTS,
  RING_CAMP_DEFAULTS,
  assignErrand,
  assignGateTravellers,
  assignHarbourPorters,
  buildArmyCamp,
  buildCampFarForms,
  buildPicketLine,
  buildRingCamp,
  buildRoundHut,
  buildScatterCamp,
  buildWagonCamp,
  campFootprintStrip,
  campWalker,
  createCampGround,
  createCampPart,
  giveSettlementErrands,
  inCamp,
  isRoughGround,
  keepCampEra,
  layHamlet,
  routeCampLooks,
  staffGateTravellers,
  stakeInstances,
  standCampProps,
  wayThrough,
  CAPTION_PLACES,
  CAPTION_PLACE_DEFAULTS,
  SHOT_SIGHT_BOUNDS,
  applyShotAdjustment,
  captionSlotRect,
  chooseCaptionPlace,
  createCaptionPlacer,
  createShotSight,
  projectScreenFaces,
  solveShotSight,
} = await import('roamwright');
assert.equal(HAMLET_DEFAULTS.roadClear, 11);
assert.equal(RING_CAMP_DEFAULTS.horses, 14);
assert.equal(ERRAND_DEFAULTS.body, 0.48);
assert.equal(CAMP_PART_DEFAULTS.nearSeen, 300);
assert.equal(CAPTION_PLACES.length, 4);
assert.equal(CAPTION_PLACE_DEFAULTS.holdSeconds, 1);
assert.equal(typeof captionSlotRect, 'function');
assert.equal(typeof chooseCaptionPlace, 'function');
assert.equal(typeof createCaptionPlacer, 'function');
assert.equal(typeof projectScreenFaces, 'function');
assert.equal(SHOT_SIGHT_BOUNDS.lift, 1.5);
assert.equal(typeof applyShotAdjustment, 'function');
assert.equal(typeof createShotSight, 'function');
assert.equal(typeof solveShotSight, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/lens-clear.cjs').createLensJudge, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/lens-sample.cjs').createLensSampler, 'function');
assert.equal(typeof requireFromHere('roamwright/tools/lens-scan.cjs').runLensScan, 'function');
for (const fn of [
  assignErrand,
  assignGateTravellers,
  assignHarbourPorters,
  buildArmyCamp,
  buildCampFarForms,
  buildPicketLine,
  buildRingCamp,
  buildRoundHut,
  buildScatterCamp,
  buildWagonCamp,
  campFootprintStrip,
  campWalker,
  createCampGround,
  createCampPart,
  giveSettlementErrands,
  inCamp,
  isRoughGround,
  keepCampEra,
  layHamlet,
  routeCampLooks,
  staffGateTravellers,
  stakeInstances,
  standCampProps,
  wayThrough,
])
  assert.equal(typeof fn, 'function');

// Generic world search index, non-repeating spot picker, stand-off solver, and floating search box.
const {
  WORLD_SEARCH_CSS,
  addWorldSearchStyle,
  allowedEdits,
  createSpotPicker,
  createWorldSearchBox,
  createWorldSearchIndex,
  editDistance,
  findStandSpot,
  normalizeSearchWords,
} = await import('roamwright');
assert.ok(WORLD_SEARCH_CSS.includes('.ws-box'));
assert.deepEqual(normalizeSearchWords("O'Brien Bay"), ['obrien', 'bay']);
assert.equal(editDistance('harbor', 'harbour', 2), 1);
assert.equal(allowedEdits(5), 1);
assert.equal(
  createWorldSearchIndex([{ id: 'p', name: 'Harbour', kind: 'place', spots: [{ x: 0, z: 0 }] }]).search('harbor').matches[0].id,
  'p',
);
assert.equal(createSpotPicker().pick('a', 1).index, 0);
assert.equal(typeof findStandSpot, 'function');
assert.equal(typeof addWorldSearchStyle, 'function');
assert.equal(typeof createWorldSearchBox, 'function');
