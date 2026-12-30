/** Measuring the ground plan: how far a way, a shore or an outline is, what stands near, and what one can stand on: what `roamwright` gives of them. @module */

export { measureOutline, traceZero } from './outline-measure.js';
export { lineDistance, nearestPathPoint, pathBox, pathSections } from './path-field.js';
export { boundsFooting, boundsGroundSpan, rectFooting, rectGroundSpan } from './footing.js';
export { addRampDeck } from './ramp-deck.js';
export { packCellMask } from './cell-mask.js';
export { bentLanes, toLane } from './bent-lanes.js';
export { buildStoneCap } from './stone-cap.js';
export { layGround, GROUND_FIELDS } from './laid-ground.js';
export { layLandingRails } from './landing-rails.js';
export { flightsAlong, guardFlight, layFlight } from './outdoor-flight.js';
export { createLaidCover, LAID_TURF } from './laid-cover.js';
export { basinArea, roundOutline } from './basin.js';
export { gradeBeside, risingLawn, heldHeights, workedHeights } from './ground-heights.js';
export { gradeWays } from './graded-ways.js';
export { pavedSquare, pavedWays, WAY_MAKES, WAY_PARTS } from './paved-ways.js';
export { ROAD_MARK, roadMarks } from './road-marks.js';
export { junctionKerbs, trafficIslands } from './junction-kerbs.js';
export { roadMends } from './road-mends.js';
export { kerbBays, kerbPlaces } from './kerb-rows.js';
export { parkingStrip } from './car-park.js';
export { kerbOpenings } from './beside-roads.js';
