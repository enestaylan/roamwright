/** Coming to a place and seeing that it loads: the title, the bar, the dark, parts fetched and built late: what `roamwright` gives of them. @module */

export { createVeiledArrival, stageArrival } from './arrival-stage.js';
export { createArrivalCount } from './arrival-count.js';
export { createCurtain } from './curtain.js';
export { createSpaceKeeper } from './space-keeper.js';
export { runLoadingSteps } from './loading-steps.js';
export { heldIn, heldRest, holdBack, putBack, takeOut } from './held-back.js';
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
export { HELD_FRAME_MS, createWatchedRaise } from './watched-raise.js';
export { createFetchedPart } from './fetched-part.js';
export { FETCHED_PANEL_WORDS, createFetchedPanel } from './fetched-panel.js';
export { createPageFirst } from './page-first.js';
export { extractBuildId, publishedBuild, watchBuildFreshness } from './build-freshness.js';
export { createFirstUse } from './first-use.js';
export { BOOT_STEPS, BOOT_WORDS, bootPage, bootScripts, startFirstWorker } from './page-boot.js';
export { createPageProgress } from './page-progress.js';
export { TITLE_WORDS, layTitle, titleText } from './lay-title.js';
export { TITLE_LANDS_WORDS, createTitleLands } from './title-lands.js';
export { TITLE_LIGHTS, titleLight } from './title-lights.js';
export { TITLE_CSS } from './title-style.js';
export { createTitleWays } from './title-ways.js';
export { arrivalTarget, arriveBy, createWorldStart, SLOW_START } from './world-start.js';
