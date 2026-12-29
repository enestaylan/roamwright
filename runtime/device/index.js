/** The device a page is on and the quality that fits it, chosen, kept and moved a step at a time: what `roamwright` gives of them. @module */

export { describeDevice, hasOnlyFingers, readDevice } from './device.js';
export { PICTURE_LIMITS, drawnRatio, pictureLimit } from './picture-limits.js';
export { choosePostPipeline, createDeviceQuality, groundRenderOrder, resolveDevicePresets } from './device-quality.js';
export {
  BY_HAND,
  CHOICES,
  LEVELS,
  askedQuality,
  createQualityStore,
  lowerQualityLevel,
  openedByHand,
  presetOf,
  withAskedQuality,
} from './quality-store.js';
export { createQualityFit } from './quality-fit.js';
export { offerFor } from './quality-offer.js';
export { levelFaults } from './level-faults.js';
export { createLevelFigures, createQualityLadder } from './quality-ladder.js';
export { createQualityLevels } from './quality-levels.js';
export { createWholeLadder } from './whole-ladder.js';
export { watchContextLost } from './context-lost.js';
