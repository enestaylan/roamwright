/** Where the houses of the hill stand, and where there is room among them for a tree. */
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { roomOf } from 'roamwright/geometry/props/spread.js';
import { planCloseRows } from 'roamwright/geometry/towns/close-rows.js';
import { nearestOnRoads } from 'roamwright/geometry/towns/home-rows.js';
import { TOWER } from '../galata-ground/tower.js';
import { isInTown, outsideWall, shoreAt } from './ground.js';
import { ABOUT, FOUNTAINS, GATES, HALLS, LANES, seed } from './place.js';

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

/** Metres from the tower. */
export const fromTower = (x, z) => Math.hypot(x - TOWER.x, z - TOWER.z);
/** The plots of its houses. */
export const PLOTS = planCloseRows({
  lanes: LANES,
  within: isInTown,
  keepOff: TAKEN,
  empty: (x, z) => (fromTower(x, z) < 90 ? 0.16 : 0.1),
  seed,
});

/** Whether a tree may stand there: in the yards behind the houses, and outside beyond the ditch. @type {(x: number, z: number) => boolean} */
export function openForTrees(x, z) {
  const out = outsideWall(x, z);
  if (shoreAt(x, z) < 20 || (out > -6 && out < 24)) return false;
  return (
    out > 0 ||
    (nearestOnRoads(LANES, x, z).away > 3.6 &&
      TAKEN.every(one => Math.hypot(one.x - x, one.z - z) > one.reach + 1.5) &&
      PLOTS.every(plot => Math.hypot(plot.x - x, plot.z - z) > Math.hypot(plot.wide, plot.deep) / 2 + 0.8))
  );
}
