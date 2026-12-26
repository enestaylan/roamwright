/**
 * Roamwright's public motion, placement and simulation, grouped by subsystem. Re-exported whole from `roamwright`.
 * @module
 */

// ── Spaces & player motion ───────────────────────────────────────────────
export { createMarkerArrival, sceneMarkersIn } from './marker-arrival.js';
export { floodFloor } from './floor-flood.js';
export { measureRoomAir } from './room-air.js';
export { belongsInAir, createSpaces, isFlyableSpace, resolveFlightCeiling, resolveFlightEnvelope, spaceFlightExtent } from './spaces.js';
export { RELIEF_CELL, createReliefField } from './flight-relief.js';
export { createKeepOut } from './keep-out.js';
export { DOOR_SWING, createDoorSwing } from './door-swing.js';
export { AT_DOORWAY, createRoomExits } from './room-exits.js';
export { createDoorBodies, createDoorHands } from './door-people.js';
export { addRounds, bakeSolidField, createSolidField, solidBox, solidPrism, solidRound } from './solid-field.js';
export { addHouses } from './house-solids.js';
export { bakeSolidShell, createSolidShell } from './solid-shell.js';
export { createTownSolid } from './town-solid.js';
export { createTriangleHeightField } from './triangle-height-field.js';
export { createPassageRoute, createPassageSurface } from './passage-route.js';
export { createPassageTravel } from './passage-travel.js';
export { createPlayer } from './player.js';
export { VISITOR_PACE, WALK_AND_FLY_CSS, createWalkAndFly } from './walk-and-fly.js';
export { createPassageQueue } from './passage-queue.js';
export { bindGangwayPassenger } from './gangway-passenger.js';
export { createViewerRest } from './viewer-rest.js';

// ── Terrain & land baking ────────────────────────────────────────────────
export { createFormationCrossing, formationSlot } from './formation.js';
export { createRoadTraffic, ROAD_TRAFFIC } from './road-traffic.js';

// ── Figures, animals & fliers ────────────────────────────────────────────
export { hangBody } from './hung-body.js';
export { RAIL_CRAWL, createDriftPath, createRailCrawl, driftState } from './drift-path.js';
export { WEIGHTLESS_POSTURES, createWeightless } from './weightless.js';
export { BODY_TERMINAL, GRAVITY, fallSeconds, fallSpeed } from './free-fall.js';
export { FALL_STARTS } from './fall-acting.js';
export { PersonFall } from './person-fall.js';
export { FallObstacles } from './fall-obstacles.js';
export { createFigureFall } from './figure-fall.js';
export { createRidersAboard } from './riders-aboard.js';
export { hangFolds, poseFolds } from './figure-folds.js';
export { bipedCycleStride, createBipedCycle } from './biped-cycle.js';
export { createHumanStride, gaitSpeed, measuredGait } from './human-gait.js';
export { fidgetAt, standingHold, standingWeight } from './standing-weight.js';
export { drawOf, wander } from './wander.js';
export { GAIT_STYLES, GAIT_VARIETY, PLAIN_GAIT, ROBED_GAIT, createGait, resolveGait } from './gait-styles.js';
export { createDismount } from './dismount.js';
export { createFigureContact } from './figure-contact.js';
export { setFigurePose, supportFor } from './figure-support.js';
export { createFigurePose, figureActor } from './figure-pose.js';
export { layOnSide, restOnSide } from './figure-rest.js';
export { growWarpKnobs, KNOBS, WARP, warpFigure } from './figure-warp.js';
export { actorNameSeed, createCastActor, extractFigureParts, normalizeSeat } from './cast-actors.js';
export { bindCastMotion, rememberCastMotion } from './cast-rewind.js';
export { CAST_KINDS, createCastKinds, statureOf } from './cast-kinds.js';
export { createCastManager } from './cast-manager.js';
export { createPoseSpare } from './cast-pose-spare.js';
export { createHeadlessStage } from './cast-stage-headless.js';
export { BODY_SPACING, createBodySpacing } from './body-spacing.js';
export { BODY_ATTENTION, createBodyAttention } from './body-attention.js';
export { STAGE_EVENTS, createStageReactions } from './stage-reactions.js';
export { LIMB_EASE, createLimbEase } from './limb-ease.js';
export { horsePose } from './animal-bearing.js';
export { visitSkinnedVertices } from './skin-vertices.js';
export { caninePose } from './animal-canine-bearing.js';
export { HERD_LAYOUT_DEFAULTS, layHerd, spineGap, spineOf } from './herd-layout.js';
export { bakeHerdRunGround } from './herd-run-ground.js';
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
export { FLIGHTS, createInsectFlight } from './insect-flight.js';
export { createShoal } from './shoal-swim.js';
export { SerpentPath, serpentLie } from './serpent-path.js';
export { legAt, poseLeg } from './crawler-legs.js';
export { createLampSwarmFlight, pickNearestAnchors } from './flier-lamp-swarm.js';
export { createEchelonFlight, createEchelonPatrol } from './flier-flight-echelon.js';
export { createLandAirFlight, fitGridSpots } from './flier-flight-air.js';
export { bindFlockOrbit, bindRoost, createFlockCloud, pickHearthSites } from './flier-flight-roost.js';
export { COMPANY_FLIGHT_DEFAULTS, createCompanyFlight, rideCameraRows } from './company-flight.js';
export { birdBearing } from './bird-bearing.js';
export { toadPose } from './toad-pose.js';
export { bindLimbed, limbedPose } from './limbed-pose.js';
export { bindSaurian, saurianMoment, saurianPose } from './saurian-pose.js';
export { flightAttitude } from './flight-attitude.js';

// ── Crowds ───────────────────────────────────────────────────────────────
export { CrowdFigure } from './crowd-figure.js';
export { CROWD_PRESS_DEFAULTS, markCrowdPress } from './crowd-press.js';
export { createCrowdPoser, crowdMotion, crowdPose } from './crowd-pose.js';
export { CROWD_RUN, MARCH_PACE, crowdStride } from './crowd-stride.js';
export { createCrowdCompany, turnToRegard } from './crowd-company.js';
export { nodAt } from './listener-nod.js';
export { nextSpeechStress } from './speech-cadence.js';
export { IDLE, habitAt, idleLife, idleSway, standsIdle, weightAt } from './crowd-idle.js';
export { HALTS, KNOTS, SEATS, gatherKnots, haltPacers, idleStander, seatWaiters, seedAt } from './crowd-gather.js';
export { restLying } from './crowd-herd.js';
export { HERD_GRAZE_DEFAULTS, grazeHerd } from './herd-graze.js';
export { penFlocks, penRound } from './pen-flocks.js';
export { fieldTeamAt, placeFieldCrew } from './field-teams.js';
export { createStreetBeasts, heelBeasts } from './crowd-beasts.js';
export { createCampGrid, planCampWalkers } from './crowd-camp.js';
export { createWalkFit, easeHeading, followRoutine, keptOffStage, routeNear, walkRound } from './crowd-routine.js';
export { PACING } from './crowd-pace.js';
export { COMPANIONS, gatherCompanions, goWith } from './crowd-companions.js';
export { joinTalks, shareTalk, speakerAt } from './crowd-talk.js';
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
export { CARTWAY, cartway, keepOffCartway, walkFootways } from './crowd-cartway.js';
export { movedWalker, pacer, stander, STANDER_SIZE } from './crowd-stander.js';
export { planCrewAtStations, planTownsfolk } from './crowd-town.js';
export { driveToWater, figurePlace, trekToWater, waterNear } from './crowd-water.js';
export {
  TROOP_DUST_DEFAULTS,
  TROOP_EASE,
  TROOP_ENGAGE_MAX_GAP,
  TROOP_ENGAGE_TARGET_GAP,
  TROOP_FALL_TIME,
  TROOP_RANGED_NAME,
  TROOP_SADDLE,
  TROOP_SEEN_FROM,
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
export { TROOP_SPACING, createTroopSpacing } from './troop-spacing.js';
export { TREAD, treadTroop } from './troop-steps.js';
export { TROOP_VOLLEY_DEFAULTS, createVolleyState } from './troop-volleys.js';

// ── Scene playback, melee, projectiles, beams, props & markers ───────────
export {
  DEFAULT_CUTS,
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
export { createStruckDown, isFalling } from './struck-down.js';
export { createMeleeDuels } from './melee-duels.js';
export { createMeleeReactions } from './melee-reactions.js';
export { createMeleeExchanges, flankOf, sideOn } from './melee-exchange.js';
export {
  AT_HORSE_GAP,
  BODY_GAP,
  strikesHeavily,
  weaponReach,
  HORSES_GAP,
  RIDER_GAP,
  duelMeasure,
  horseGap,
  bodiesGap,
  strikeReach,
} from './melee-reach.js';
export { fightFx } from './melee-state.js';
export { addBattleWear, createSceneCombat, resetBattleWear } from './melee-combat.js';
export { sceneImpulse } from './scene-impulse.js';
export { createScenePerformer } from './scene-performer.js';
export { createSceneStage } from './scene-stage.js';
export { FOOTLESS_KINDS, SOUNDING_BURSTS, createSceneFoley, isArmoured } from './scene-foley.js';
export { createFilmVisitor } from './film-visitor.js';
export { createPropContact } from './prop-contact.js';
export { createSetMotion } from './set-motion.js';
export { createScaffoldFall } from './scaffold-fall.js';
export { createTopple, toppling } from './topple.js';
export { BrokenFall } from './broken-fall.js';
export { HorseFall } from './horse-fall.js';
export { createPropRoll } from './prop-roll.js';
export { bindHockFoot, bindPlantedLimb, createPlantedGait, stepPlantedLimb } from './planted-limb.js';
export { SWIMS, beatsAt, sweepAt, swimFish, swimmerRig } from './fish-swim.js';
export { scorpionGait } from './scorpion-gait.js';
export { createImpactPath } from './sky-impact.js';
export { PERSON_FIELDS, checkPeople, planPeople } from './people-rows.js';
export { planRoadWalkers } from './road-walkers.js';

// ── Beasts as the cast of a film ─────────────────────────────────────────
export * from './acting/index.js';
export { heardAt, isRoom, roofOver, stoneUnder } from './space-conditions.js';
export { askBy, createPad } from './walk-keys.js';
