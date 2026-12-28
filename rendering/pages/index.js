/** Pictures for a page: the sky behind a title, portraits: what `roamwright` gives of them. @module */

export {
  DEFAULT_BACKDROP_VEIL,
  applyBackdropFinish,
  createCanvasSprite,
  paintCumulusSprite,
  paintMountainRange,
  paintSkyGradient,
  ridgeNoise,
} from './title-backdrop-sprites.js';
export { openTitle } from './open-title.js';
export { createTitleBackdrop } from './title-backdrop.js';
export { paintBoat } from './title-boats.js';
export { TITLE_BUILDINGS } from './title-buildings.js';
export { TITLE_CITY_LAYERS } from './title-city-layers.js';
export { TITLE_LAYERS } from './title-layers.js';
export {
  drawWingedBeast,
  paintDuneShore,
  paintDustColumn,
  paintFarShip,
  paintFloatingMountain,
  wingBeat,
} from './title-backdrop-figures.js';
export { createPortraitGallery, framePortrait } from './portrait-gallery.js';
export { DEFAULT_PORTRAIT_GROUND, convertPortraitPixels, createPortraitStudio } from './portrait-studio.js';
