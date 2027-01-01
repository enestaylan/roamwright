/** People: one person, a figure held still, crowds and troops: what `roamwright` gives of them. @module */

export { FIGURE_HEIGHT, RIDER } from '../../geometry/bodies/figure-bones.js';
export { createFigureAssembler } from './figure-skeleton.js';
export { createShields } from './figure-shield.js';
export { createStillCast } from './cast-still.js';
export {
  FIGURE_ATTITUDES,
  gripHoldingMatrix,
  placePosedFigures,
  posedFigureGeometry,
  posedFigureStandIn,
  posedFigureWork,
} from './posed-figure.js';
export { createRower } from './rower.js';
export { AFLOAT, boatCrew } from './boat-crew.js';
export { createCrowdVisibility } from './crowd-visibility.js';
export { createCrowdBatches } from './crowd-batches.js';
export { bakeCrowdWalks } from './crowd-walks.js';
export { createFarCrowdMaterial } from './crowd-far-material.js';
export { crowdQuality } from './crowd-quality.js';
export { createCrowdUpdater } from './crowd-update.js';
export { registerCrowd, registerCrowdPaced } from './crowd-register.js';
export { createCrowdLifecycle } from './crowd-lifecycle.js';
export { planCrowdRows, planCrowdRowsAppend } from './crowd-rows.js';
export { growCrowdBatch, growCrowdCapacity } from './crowd-skinning.js';
export { createCrowdSystem } from './crowd-system.js';
export { TROOP_HORSE_COATS, TROOP_HORSE_PACES, TROOP_MOUNT_KINDS, createTroopMounts } from './troop-mounts.js';
export {
  STANDARD_BELOW,
  STANDARD_CARRIED,
  STANDARD_CLEAR,
  STANDARD_GRIP_UP,
  STANDARD_LAID_FLAT,
  createTroopStandards,
  poleDroppedMatrix,
  poleInFistMatrix,
} from './troop-standards.js';
export { createTroopVolleys } from './troop-volleys.js';
export { createTroopDirector } from './troop-director.js';
export { TIED_ROPE_DEFAULTS, createTiedRope } from './tied-rope.js';
export { WATCHING_EYES, createWatchingEyes } from './watching-eyes.js';
export { createFigureMaker } from './figure-maker.js';
export { dropNearSkins, giveNearSkins, nearGeometry } from './figure-near-skins.js';
export { placeWornProp } from './worn-props.js';
