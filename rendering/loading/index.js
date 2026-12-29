/** What a world shows later, made ready before it is shown: shaders, pipelines and buffers: what `roamwright` gives of them. @module */

export { createPipelineWarmup } from './warm-pipelines.js';
export { collectSubtreeTextures, geometryByteSize, textureByteSize } from './pre-show-collect.js';
export { createPreShow } from './pre-show.js';
export { createShadowReveal } from './shadow-reveal.js';
export { createPackedMaterialWarmer } from './settlement-quarter-warm.js';
export { createTableWarmer, drawTableOnce, standInGeometry, standInMaterial } from './stand-ins.js';
export { createNewcomers, LINKED } from './newcomers.js';
export { createSentAhead } from './sent-ahead.js';
export { namesToWarm } from './name-warmup.js';
export { createShaderWarmup } from './shader-warmup.js';
export { drawAhead } from './draw-ahead.js';
export { createFirstDraws } from './unseen-draws.js';
export { createCompilationSchedule } from './compilation-schedule.js';
export { createSceneCompiles } from './scene-compiles.js';
export { createSceneWarmup } from './scene-warmup.js';
