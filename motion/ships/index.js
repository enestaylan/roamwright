/** Ships and boats: how a hull lies and rolls on the water, how she sails, what hangs aboard: what `roamwright` gives of them. @module */

export { hullPeriods, hullDimensions } from './hull-hydrostatics.js';
export { createWaterRide } from './water-ride.js';
export { solveHullMotion } from './vessel-motion.js';
export { createShipHanging } from './ship-hanging.js';
export { boatsOnLine, createFerryRun } from './ferry-run.js';
