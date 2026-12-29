/** Where the houses of the hill stand, and where there is room among them for a tree. */
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { roomOf } from 'roamwright/geometry/props/spread.js';
import { planBackYards } from 'roamwright/geometry/towns/back-yards.js';
import { planBeforeDoors, planDoorLanterns } from 'roamwright/geometry/towns/before-doors.js';
import { planMarket } from 'roamwright/geometry/towns/market-rows.js';
import { planOpenFires } from 'roamwright/geometry/towns/open-fires.js';
import { planPoleLanterns } from 'roamwright/geometry/towns/pole-lanterns.js';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';
import { nearestOnLine } from 'roamwright/geometry/ground/path-field.js';
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { TOWER } from '../galata-ground/tower.js';
import { isInTown, outsideWall, shoreAt } from './ground.js';
import { QUAY_LANTERNS } from './quay.js';
import {
  ABOUT,
  BEFORE_DOORS,
  FIRES,
  FOUNTAINS,
  GATEHOUSE,
  GATES,
  HALLS,
  LANES,
  LANTERN,
  MARKET_PLACE,
  POLES,
  seed,
  WALL,
} from './place.js';

/** What stands about, with its breadth and depth. */
export const STANDING_ABOUT = ABOUT.map(([thing, x, z, yaw, words = {}]) => ({ thing, x, z, yaw, words, ...roomOf(THINGS[thing], words) }));

const at =
    reach =>
    ({ at: [x, z] }) => ({ x, z, reach }),
  TAKEN = [
    { x: TOWER.x, z: TOWER.z, reach: 15 },
    ...GATES.map(at(9)),
    ...FOUNTAINS.map(at(3)),
    ...HALLS.map(hall => at(Math.hypot(hall.wide, hall.deep ?? hall.wide) / 2 + 2.5)(hall)),
    ...STANDING_ABOUT.map(({ x, z, wide, deep }) => ({ x, z, reach: Math.hypot(wide, deep) / 2 + 0.6 })),
  ];

/** How far a point is from the middle of the great tower, by which a house is whole or plain: metres. @type {(x: number, z: number) => number} */
export const fromTower = (x, z) => Math.hypot(x - TOWER.x, z - TOWER.z);
const ALL = planCloseRows({
  lanes: LANES,
  within: isInTown,
  keepOff: TAKEN,
  empty: (x, z) => (fromTower(x, z) < 90 ? 0.18 : 0.17),
  keepEmpty: true,
  seed,
});
/** Where each house stands, close along the lanes: `{ x, z, wide, deep, turn }`. */
export const PLOTS = ALL.filter(plot => !plot.isEmpty);
/** What stands before their doors, where one can walk: rows as {@link STANDING_ABOUT} has them. */
export const AT_THE_DOORS = planBeforeDoors({
  plots: PLOTS.filter(({ x, z }) => fromTower(x, z) < 125),
  things: BEFORE_DOORS,
  share: 0.42,
  deep: 0.62,
  but: (x, z) => nearestOnRoads(LANES, x, z).away < 1.2, // where two lanes meet, the way stays free
  seed,
});
// Two within each gate, where the guard sits.
const atTheGates = GATES.flatMap(({ at: [x, z], wide }) => {
  const [ax, az] = nearestOnLine(WALL.line, x, z).aside,
    out = (WALL.thick + GATEHOUSE.deeper) / 2 + LANTERN.out;
  return [-1, 1].map(side => {
    const along = side * (wide / 2 + 0.9);
    return { x: x - ax * out - az * along, z: z - az * out + ax * along, up: 2.5, yaw: Math.atan2(-ax, -az), out: LANTERN.out };
  });
});
/** The market by the small gate: its stalls with what stands at them, and its people. */
export const STALLS = planMarket({
  ...MARKET_PLACE,
  but: (x, z) => PLOTS.some(plot => Math.hypot(plot.x - x, plot.z - z) < Math.max(plot.wide, plot.deep) / 2 + 1.6),
  seed,
});
/** The lanterns at their doors, as far off as one sees a lane from the hill, and those at the gates. */
export const AT_WALLS = [
  ...planDoorLanterns({ ...LANTERN, plots: PLOTS.filter(({ x, z }) => fromTower(x, z) < 170), seed }),
  ...atTheGates,
];
/** And those on poles, where no wall is near. */
export const ON_POLES = [...planPoleLanterns({ points: POLES.points }), ...QUAY_LANTERNS];
/** All that burns after dark, as the world's lamps. */
export const LIGHTS = [...AT_WALLS, ...ON_POLES, ...planOpenFires(FIRES)];
/** The yards behind them, and those on plots nobody has built on. */
export const YARDS = planBackYards({ plots: ALL, lanes: LANES, within: isInTown, keepOff: TAKEN, deep: [2.8, 12] });

/** Whether a tree may stand there: in the yards behind the houses, and outside beyond the ditch. @type {(x: number, z: number) => boolean} */
export function openForTrees(x, z) {
  const out = outsideWall(x, z);
  if (shoreAt(x, z) < 20 || (out > -6 && out < 24)) return false;
  return (
    out > 0 ||
    (nearestOnRoads(LANES, x, z).away > 3.6 &&
      TAKEN.every(one => Math.hypot(one.x - x, one.z - z) > one.reach + 1.5) &&
      [...PLOTS, ...YARDS].every(plot => Math.hypot(plot.x - x, plot.z - z) > Math.hypot(plot.wide, plot.deep) / 2 + 0.8))
  );
}
