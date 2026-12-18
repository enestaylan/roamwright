/**
 * Roamwright's public runtime, interface and pacing helpers, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Context, math & core geometry ────────────────────────────────────────
export { createNextTask } from './next-task.js';

// ── Terrain & land baking ────────────────────────────────────────────────
export { createLandBake } from './land-bake.js';

// ── Settlements, houses, fortifications & interiors ──────────────────────
export { createRegionPass } from './region-pass.js';
export { createRegionPasses } from './region-pass-lay.js';

// ── Figures, animals & fliers ────────────────────────────────────────────
export { createBodyOrders } from './figure-orders.js';

// ── Effects, audio, pacing & runtime ─────────────────────────────────────
export { createSiteSchedule, releaseSpaceSites } from './effect-sites.js';
export { createSoundscape } from './soundscape.js';
export { createStrideFoley } from './foley-strides.js';
export { createScriptFoley } from './foley-script.js';
export { createPool } from './pool.js';
export { stageArrival } from './arrival-stage.js';
export {
  bindSceneOnlySet,
  createBreather,
  createLazySets,
  createSceneOnlyHost,
  createSetFrame,
  createSpotFrame,
  RAISE_SLICE_MS,
  raiseSliceMs,
} from './lazy-sets.js';
export { describeDevice, readDevice } from './device.js';
export { choosePostPipeline, createDeviceQuality, groundRenderOrder, resolveDevicePresets } from './device-quality.js';
export { LEVELS, createQualityStore } from './quality-store.js';
export { createQualityFit } from './quality-fit.js';
export { createSteadyFrames } from './steady-frames.js';
export { createFramePacingMonitor } from './frame-pacing.js';
export { createPerfWatch, formatLongFrameAttribution, formatLongFrameMessage } from './perf-watch.js';
export { createPerfBoxState, formatPerfBoxLines } from './perf-box-text.js';
export { HELD_OVER_MS, createFrameSampler, formatFrameStalls, measureScenePlayback, summarizeFrameStalls } from './perf-probe.js';
export { createPageContract, sceneInGroup } from './page-contract.js';

// ── Scene playback, melee, projectiles, beams, props & markers ───────────
export { applyBurstWear, resolveScenePos, resolveSceneY, stepRidesProp, stepWalksOn } from './scene-script.js';
export { createSceneFade } from './scene-fade.js';
export {
  DEFAULT_ZONE_STRIDE,
  captionIndexAt,
  captionWindows,
  collectSceneZones,
  prepareSceneZones,
  resolveSceneAnchor,
} from './scene-zones.js';
export { createSurfaceClassifier } from './foley-surface.js';

// ── Map kit ──────────────────────────────────────────────────────────────
export {
  clampViewCenter,
  clusterMapPoints,
  fitMapDimensions,
  frameMapSheet,
  pickMapHit,
  rectUnionOutline,
  sheetMaxZoom,
  sheetMinZoom,
} from './map-view.js';
export {
  CLUSTER_ZOOM_STEP,
  DEFAULT_WORLD_ZOOM,
  createMapState,
  mapMaxZoom,
  mapMinZoom,
  panMap,
  showMapLayers,
  toggleMapLayer,
  zoomMap,
  zoomToCluster,
} from './map-state.js';
export { COMPASS_WINDS, describeMapSpot, findLandAtAtlas, formatSpotCard, isOnLand, landOffCentre } from './map-spot.js';
export {
  brokenCoast,
  buildAtlasMarks,
  rangePeaks,
  routeLength,
  routeMidpoint,
  scatterReliefMarks,
  shadeTerrainPixel,
} from './map-relief.js';

// ── Controls, HUD & wayfinding ───────────────────────────────────────────
export { createStageFrame } from './stage-frame.js';
export { createWorldControls } from './world-controls.js';
export { COMPASS_POINTS, compassStripHtml, createCompassStrip } from './compass-strip.js';
export { createWayBack } from './way-back.js';
export { createHudFrame, formatDayClock } from './hud-frame.js';
export { createHudRoom } from './hud-room.js';
export {
  ARTICLE_LINK,
  collectArticleLinks,
  createArticleCatalog,
  formatArticleText,
  parseArticle,
  placeArticlePath,
  plainArticleParagraph,
} from './articles.js';
export { createArticlePageRenderer, escapeHtml, renderArticleParagraph } from './article-page.js';
export { createJourneyStore } from './journey.js';
export { SET_DOWN_DEFAULTS, placeSetDown } from './place-set-down.js';
export { createSitePages, pageCard, slugify } from './site-pages.js';
export {
  COMPASS_CARDINALS,
  DEFAULT_PLACE_KINDS,
  bearingOf,
  createWhereabouts,
  distanceText,
  inSentence,
  roundedDistance,
} from './whereabouts.js';
export { createUrlRouter, decodeRouteSegment, defaultSlug, normalizeSlash, parseRoutePath } from './url-router.js';
export { createPanelShell, scrollItemIntoView } from './panel-shell.js';
export { createPageFirst } from './page-first.js';
export { boxesOverlapOBB, placeLinkLabel, renderRelationGraph } from './relation-graph.js';
export { lowerQualityLevel, watchContextLost } from './context-lost.js';
export { extractBuildId, watchBuildFreshness } from './build-freshness.js';
export { findClearExit, stepDoorwayTrigger } from './doorways.js';
export { createGraphLayout, layOutGraph, layOutGraphInSlices } from './graph-layout.js';
export { KnowledgeGraph, createKnowledgeGraph, joinNamesakes, nodeRadius } from './knowledge-graph.js';
export {
  blendGraphCamera,
  createGraphCamera,
  drawKnowledgeGraph,
  frameGraph,
  nodeAtPoint,
  placeGraphLabels,
  screenRadius,
  zoomGraphAt,
} from './knowledge-graph-view.js';
export { createKnowledgeGraphPage } from './knowledge-graph-page.js';
export { KNOWLEDGE_GRAPH_CSS, addKnowledgeGraphStyle, knowledgeGraphLook } from './knowledge-graph-style.js';
export { escapeGraphHtml, graphCardHtml, graphLegendHtml, graphPageHtml, graphResultsHtml } from './knowledge-graph-markup.js';
export { createStallNotes } from './stall-notes.js';
