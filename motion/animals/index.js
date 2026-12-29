/** How animals move: four legs, two and none, wings and fins, each alone or in a swarm, and what a horse does of its own: what `roamwright` gives of them. @module */

export { horsePose } from './animal-bearing.js';
export { caninePose } from './animal-canine-bearing.js';
export { CRAWLER_PACK_DEFAULTS, WALL_CRAWLER_DEFAULTS, createCrawlerPackMotion, createWallCrawlerMotion } from './crawler-pack.js';
export { createCrawlerScatterMotion } from './crawler-scatter.js';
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
export { limbedPose } from './limbed-pose.js';
export { bindLimbed } from './limbed-binding.js';
export { saurianMoment, saurianPose } from './saurian-pose.js';
export { bindSaurian } from './saurian-binding.js';
export { flightAttitude } from './flight-attitude.js';
export { HorseFall } from './horse-fall.js';
export { bindHockFoot, bindPlantedLimb, createPlantedGait, stepPlantedLimb } from './planted-limb.js';
export { SWIMS, beatsAt, sweepAt, swimFish, swimmerRig } from './fish-swim.js';
export { scorpionGait } from './scorpion-gait.js';
export { BONE, LEGS, MANE_BONES, QUADRUPED_BONES, makeRig, rememberBoneRest, restoreBoneRest, bindRig } from './quadruped-rig.js';
export { stepRig } from './quadruped.js';
export { alongCurve, curveWay, turnsAtMost } from './beast-way.js';
export {
  advanceHorsePath,
  standingAct,
  HORSE_BUCK_SECONDS,
  HORSE_REAR_SECONDS,
  HORSE_SHY_SECONDS,
  HORSE_STAMP_SECONDS,
  HORSE_TOSS_SECONDS,
  SCENE_HORSE_IDLE,
  HORSE_LIE_SECONDS,
  HORSE_RISE_SECONDS,
} from './horse-action.js';
export { createLooseHorses, followLeader, slowsFrom } from './loose-horse.js';
export { ACCELERATION, GALLOP, WHEEL_RATE, exitPlace, exitRise, saddleExit, slideOn } from './saddle-exit.js';
export { blinkAt, setLids } from './creature-eyes.js';
export { earHears } from './creature-face.js';
export { herdFeet, plantFeet, stepFeet } from './herd-feet.js';
export { createBeastFright } from './beast-fright.js';
export { markLegs } from './leg-weights.js';
export { CATTLE_HABITS } from './cattle-habits.js';
export { createSway } from './creature-sway.js';
export { LEG, POSE, poseBird, standPose } from './bird-pose.js';
export { flapPose, glidePose, landPose, mixPoses, peckPose, settlePose, strideOf, walkPose } from './bird-gaits.js';
export { birdActsState, poseBirdDoing } from './bird-acts.js';
export { STEERED_FLIGHT, createSteeredBird } from './steered-bird.js';
export { createBirdFlight } from './bird-flight.js';
export { ROW, ROW_LENGTH, birdRows } from './bird-rows.js';
export { crawlPhase } from './legless-pose.js';
export { setWing } from './wing-beat.js';
export { slopeUnder } from './beast-slope.js';
