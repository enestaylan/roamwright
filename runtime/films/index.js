/** A film as it is told: its script, its clock, its player and its captions: what `roamwright` gives of them. @module */

export { hasReached, standsAt } from './story-time.js';
export { applyBurstWear, isSceneSeat, resolveScenePos, resolveSceneY, sceneSeat, stepMounts, stepWalksOn } from './scene-script.js';
export { createSceneFade } from './scene-fade.js';
export { SEEK_STEP, clampSeekTarget, createSceneSeek, formatSceneTime, planSceneSeek } from './scene-seek.js';
export { createSceneDirector } from './scene-director.js';
export {
  CAPTION_PLACES,
  CAPTION_PLACE_CSS,
  CAPTION_PLACE_DEFAULTS,
  captionSlotRect,
  chooseCaptionPlace,
  createCaptionPlacer,
  projectScreenFaces,
} from './caption-place.js';
export { createScenePlayer } from './scene-player.js';
export { createCaptionKeeper } from './caption-keeper.js';
export { createScenePlayerBar } from './scene-player-bar.js';
export { SCENE_PLAYER_CSS } from './scene-player-style.js';
export { SCENE_SCREEN_CSS, sceneScreenHtml } from './scene-screen.js';
export { FILM_LIST_WORDS, createFilmList, scrollToRow } from './film-list.js';
export {
  DEFAULT_ZONE_STRIDE,
  captionIndexAt,
  captionWindows,
  collectSceneZones,
  prepareSceneZones,
  resolveSceneAnchor,
} from './scene-zones.js';
