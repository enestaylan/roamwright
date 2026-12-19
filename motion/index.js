/**
 * Roamwright's public motion, placement and simulation, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Spaces & player motion ───────────────────────────────────────────────
export { createSpaces, isFlyableSpace, resolveFlightCeiling, resolveFlightEnvelope, spaceFlightExtent } from './spaces.js';
export { RELIEF_CELL, createReliefField } from './flight-relief.js';
export { createTriangleHeightField } from './triangle-height-field.js';
export { createPlayer } from './player.js';
export { createViewerRest } from './viewer-rest.js';

// ── Terrain & land baking ────────────────────────────────────────────────
export { createRoadTraffic, ROAD_TRAFFIC } from './road-traffic.js';

// ── Figures, animals & fliers ────────────────────────────────────────────
export { hangFolds, poseFolds, weightFolds } from './figure-folds.js';
export { createFigurePose, figureActor } from './figure-pose.js';
export { restOnSide } from './figure-rest.js';
export { growWarpKnobs, KNOBS, WARP, warpFigure } from './figure-warp.js';
export { actorNameSeed, createCastActor, extractFigureParts, normalizeSeat } from './cast-actors.js';
export { createCastManager } from './cast-manager.js';
export { createPoseSpare } from './cast-pose-spare.js';
export { createHeadlessStage } from './cast-stage-headless.js';
export { BODY_SPACING, createBodySpacing } from './body-spacing.js';
export { horsePose } from './animal-bearing.js';
export { forgetStillHorses, readyStillHorses, stillHorse } from './animal-horse-still.js';
export { visitSkinnedVertices } from './skin-vertices.js';
export { caninePose } from './animal-canine-bearing.js';
export { catPose } from './animal-cat-bearing.js';
export { herdArrays } from './animal-herd-cast.js';
export { bakeHerdRunGround } from './herd-run-ground.js';
export { cueFrames, runArrays, runFigure } from './animal-run-cast.js';
export {
  HERD_RUN_CUE,
  HERD_RUN_CUE_KINDS,
  HERD_RUN_DEFAULTS,
  HERD_RUN_KIND,
  herdRunAt,
  herdRunState,
  herdRunStill,
  planHerdRun,
} from './herd-run.js';
export { CRAWLER_PACK_DEFAULTS, WALL_CRAWLER_DEFAULTS, createCrawlerPackMotion, createWallCrawlerMotion } from './crawler-pack.js';
export { createCrawlFlight } from './flier-swarm-flight.js';
export { CARPET_DEFAULTS, createCarpetFlight } from './flier-carpet-flight.js';
export { createLampSwarmFlight, pickNearestAnchors } from './flier-lamp-swarm.js';
export { createEchelonFlight, createEchelonPatrol } from './flier-flight-echelon.js';
export { createLandAirFlight, fitGridSpots } from './flier-flight-air.js';
export { bindFlockOrbit, createFlockCloud, pickHearthSites } from './flier-flight-roost.js';
export { COMPANY_FLIGHT_DEFAULTS, createCompanyFlight, rideCameraRows } from './company-flight.js';
export { corvidPose } from './flier-corvid-pose.js';
export { toadPose } from './toad-pose.js';
export { createDragonPose, dragonPose } from './dragon-pose.js';

// ── Crowds ───────────────────────────────────────────────────────────────
export { CrowdFigure } from './crowd-figure.js';
export { CROWD_PRESS_DEFAULTS, markCrowdPress } from './crowd-press.js';
export { createCrowdPoser, crowdMotion, crowdPose } from './crowd-pose.js';
export { IDLE, IDLE_ROLES, habitAt, idleLife, idleSway, standsIdle, weightAt } from './crowd-idle.js';
export { HALTS, KNOTS, gatherKnots, haltPacers, idleStander, seedAt } from './crowd-gather.js';
export { grazeRound } from './crowd-herd.js';
export { fieldTeamAt, placeFieldCrew } from './field-teams.js';
export { createStreetBeasts } from './crowd-beasts.js';
export { createCampGrid, planCampWalkers } from './crowd-camp.js';
export {
  ERRAND_DEFAULTS,
  assignErrand,
  assignGateTravellers,
  assignHarbourPorters,
  createWalkFit,
  easeHeading,
  followRoutine,
  giveSettlementErrands,
  keptOffStage,
  routeNear,
  staffGateTravellers,
  walkRound,
} from './crowd-routine.js';
export { STANDER_SIZE, pacer, stander } from './crowd-stander.js';
export { planCrewAtStations, planTownsfolk } from './crowd-town.js';
export { driveToWater, trekToWater, waterNear } from './crowd-water.js';
export {
  TROOP_ARMED_KINDS,
  TROOP_DUST_DEFAULTS,
  TROOP_EASE,
  TROOP_ENGAGE_MAX_GAP,
  TROOP_ENGAGE_TARGET_GAP,
  TROOP_FALL_TIME,
  TROOP_RANGED_NAME,
  TROOP_SADDLE,
  TROOP_SEEN_FROM,
  TROOP_TEAM,
  TROOP_UNSEEN,
  defaultTroopRole,
  marchPace,
  musterTroop,
  refreshTroopOpponents,
  sendTroopMember,
  standTroop,
  stepTroopMember,
  troopSlot,
} from './troop-director.js';
export { applyTroopCue } from './troop-cues.js';
export { troopMemberLift } from './troop-lift.js';
export { TROOP_VOLLEY_DEFAULTS, createVolleyState } from './troop-volleys.js';

// ── Scene playback, melee, projectiles, beams, props & markers ───────────
export {
  DEFAULT_CUTS,
  DEFAULT_CUT_STYLES,
  DEFAULT_DODGE_STEP,
  MELEE_MEET,
  MELEE_THRU,
  SPEAR_ACROSS,
  SPEAR_PARRY,
  deathOf,
  dodgeBody,
  dodgeOf,
  parryBody,
  pickCut,
  swingBody,
  swingRow,
  woundBody,
  woundDrive,
} from './melee-cuts.js';
export { fellMount, raiseFallenMount, updateFallenMount } from './fallen-mount.js';
export { createMeleeDuels } from './melee-duels.js';
export { createMeleeReactions } from './melee-reactions.js';
export { createMeleeExchanges, flankOf, sideOn } from './melee-exchange.js';
export {
  AT_HORSE_GAP,
  BODY_GAP,
  DEFAULT_WEAPON_LENGTHS,
  HORSES_GAP,
  RIDER_GAP,
  duelMeasure,
  horseGap,
  strikeReach,
} from './melee-reach.js';
export { fightFx } from './melee-state.js';
export { addBattleWear, createSceneCombat, resetBattleWear } from './melee-combat.js';
export { sceneImpulse } from './scene-impulse.js';
export { createPropContact } from './prop-contact.js';
export { createSetMotion } from './set-motion.js';
export { createScaffoldFall } from './scaffold-fall.js';
export { createPropRoll } from './prop-roll.js';
export { bindPlantedLimb, stepPlantedLimb } from './planted-limb.js';
export { swimFish } from './fish-swim.js';
export { scorpionGait } from './scorpion-gait.js';
