/** Cameras: a film's shots and what keeps their sight clear, and one turned by hand: what `roamwright` gives of them. @module */

export { bindKeyboardOrbit, createOrbitCamera } from './orbit-camera.js';
export { DEFAULT_POSE_SHOTS, actorHeadTop, createSceneCoverage } from './scene-coverage.js';
export { createSceneShots, gallopTremorLevel, trackOrigin } from './scene-shots.js';
export { protectMasterHeadroom } from './master-framing.js';
export { createShotSight } from './shot-sight.js';
export { applyShotAdjustment } from './shot-sight-moves.js';
export { SHOT_SIGHT_BOUNDS, solveShotSight } from './shot-sight-solver.js';
export { createStageTops, stageBoxes } from './stage-tops.js';
export { createCameraTrackSampler } from './camera-track.js';
export { createPropSightline } from './prop-sightline.js';
export { createClearView } from './clear-view.js';
export { openMaster } from './open-master.js';
export { createStageLights } from './stage-lights.js';
