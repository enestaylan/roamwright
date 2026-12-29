/** The Golden Horn's ships: galleys under oars, traders at anchor off the wall, coasters under sail and the skiffs that cross all day. */
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { raiseShips } from 'roamwright/rendering/world/world-harbour.js';
import { CREWS } from './crews.js';
import { OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { HARBOUR, seed } from './place.js';
import { BERTHS, CAUSEWAYS, isLeftFree, LOTS, STAGES } from './quay.js';

// No boat of a row lies where a landing stage of Galata runs out, and none on the beach in the way or among the goods.
const isFree = (x, z, { isNorth, off, ashore }) =>
  !isNorth ||
  off > 30 ||
  (isLeftFree(x, z, 2) &&
    BERTHS.moored.every(([, berthX]) => Math.abs(berthX - x) > (off > 10 ? 9 : 5)) &&
    STAGES.every(stage => Math.abs(stage.x - x) > stage.wide / 2 + (ashore ? 3.4 : 2.2)) &&
    (!ashore || (nearestOnRoads(CAUSEWAYS, x, z).away > 3 && LOTS.every(lot => Math.hypot(lot.x - x, lot.z - z) > lot.wide / 2 + 2.4))));

/** Moors them and sets them on their courses. @type {(world: object) => Promise<(seconds: number) => void>} */
export const raiseHarbour = world =>
  raiseShips({
    world,
    ...HARBOUR,
    moored: [...HARBOUR.moored, ...BERTHS.moored],
    lanterns: {},
    shoreAt,
    out: OUT_ON_THE_HORN,
    clearAt: isFree,
    aboard: CREWS,
    seed,
  });
