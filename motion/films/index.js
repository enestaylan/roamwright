/** A film's cast and stage, and where everyone and everything of a scene will be, reckoned ahead: what `roamwright` gives of them. @module */

export { actorNameSeed, createCastActor, extractFigureParts, normalizeSeat } from './cast-actors.js';
export { bindCastMotion, rememberCastMotion } from './cast-rewind.js';
export { createCastManager } from './cast-manager.js';
export { createPoseSpare } from './cast-pose-spare.js';
export { createHeadlessStage } from './cast-stage-headless.js';
export { createScenePerformer } from './scene-performer.js';
export { createSceneStage } from './scene-stage.js';
export { gazeOf } from './gaze-forecast.js';
export { trunkOnTheWay } from './ground-forecast.js';
export { createSceneForecast } from './scene-forecast.js';
export { createFilmVisitor } from './film-visitor.js';
export { FOOTLESS_KINDS, SOUNDING_BURSTS, createSceneFoley, isArmoured } from './scene-foley.js';
