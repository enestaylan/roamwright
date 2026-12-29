/** The Golden Horn's ships: galleys under oars, traders at anchor off the wall, coasters under sail and the skiffs that cross all day. */
import { raiseShips } from 'roamwright/rendering/world/world-harbour.js';
import { CREWS } from './crews.js';
import { OUT_ON_THE_HORN, shoreAt } from './ground.js';
import { HARBOUR, seed } from './place.js';
import { STAGES } from './quay.js';

// No boat of a row lies where a landing stage of Galata runs out.
const isFree = (x, z, { isNorth, off }) => !isNorth || off > 30 || STAGES.every(stage => Math.abs(stage.x - x) > stage.wide / 2 + 2.2);

/** Moors them and sets them on their courses. @type {(world: object) => Promise<(seconds: number) => void>} */
export const raiseHarbour = world => raiseShips({ world, ...HARBOUR, shoreAt, out: OUT_ON_THE_HORN, clearAt: isFree, aboard: CREWS, seed });
