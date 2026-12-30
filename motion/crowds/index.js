/** The many: who they are, their rounds, halts and talk, how they keep apart, and their poses: what `roamwright` gives of them. @module */

export { BODY_SPACING, createBodySpacing } from './body-spacing.js';
export { CrowdFigure } from './crowd-figure.js';
export { CROWD_PRESS_DEFAULTS, markCrowdPress } from './crowd-press.js';
export { createCrowdPoser, crowdMotion, crowdPose } from './crowd-pose.js';
export { createCrowdCompany, turnToRegard } from './crowd-company.js';
export { HALTS, KNOTS, SEATS, gatherKnots, haltPacers, idleStander, seatWaiters, seedAt } from './crowd-gather.js';
export { createCampGrid, planCampWalkers } from './crowd-camp.js';
export { createWalkFit, easeHeading, followRoutine, keptOffStage, routeNear, walkRound } from './crowd-routine.js';
export { PACING } from './crowd-pace.js';
export { COMPANIONS, gatherCompanions, goWith } from './crowd-companions.js';
export {
  assignErrand,
  assignGateTravellers,
  assignHarbourPorters,
  ERRAND_DEFAULTS,
  giveSettlementErrands,
  staffGateTravellers,
} from './crowd-errands.js';
export { createHoursAway, DEFAULT_ROLE_HOURS } from './crowd-hours.js';
export { DEFAULT_CROWD_BEARER, DEFAULT_CROWD_ROLES, PEOPLES, peopleOf } from './crowd-kinds.js';
export { movedWalker, pacer, stander, STANDER_SIZE } from './crowd-stander.js';
export { THING_GRIPS, THING, THING_SIZES, holdsOf } from './held-things.js';
export { figureBody, habitsClear, armsOut, crowdBody, measuredLook, standsOut } from './habits-clear.js';
export { tapsAt } from './crowd-today-poses.js';
export { blinkNow, blinkOf, crowdFace, crowdFaceAt } from './crowd-face.js';
export { createCrowdAlarms } from './crowd-alarms.js';
export { holdAt, crowdHold } from './crowd-hold.js';
export { streetCrowd } from './street-crowd.js';
