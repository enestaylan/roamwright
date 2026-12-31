/**
 * The way out of the buildings of a world one walks into: which of them the visitor is in, by which door they came, and where they stand once they have left it at a key,
 * before that door with the house behind them.
 *
 * ```js
 * const school = {
 *   name: 'School',
 *   at: [0, 0],
 *   outline: [[0, 0], [0, 8], [12, 8], [12, 0]],
 *   storeys: [{ height: 3.4, rooms: { name: 'class', use: 'classroom', doors: [{ at: [6, 8], wide: 1.2 }] } }],
 * };
 * const out = createWayOut([{ plan: school, building: readBuilding(school) }]);
 * out.follow([6, 0, 7]); // each frame: where the visitor's feet are
 * out.isIn(); // true
 * out.spot().z > 8; // true: out of doors, before the door
 * ```
 *
 * @level place
 * @need a key that takes the visitor out of a building
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { doorsOut } from '../../geometry/premises/doors-out.js';
import { storeyAt } from '../../geometry/premises/floor-sketch.js';

const BEFORE = 2.4; // metres from the middle of the door to where the visitor stands: clear of its leaves and of whoever comes in

/**
 * @param {{ plan: object, building: ReturnType<import('../../geometry/premises/building-plan.js').readBuilding> }[]} houses Each as its plan tells it, and as it was read: of one nobody has come near its doors out of doors, storeys and courts are enough, and none that is null yet counts.
 * @param {{ before?: number }} [o] Metres before the door.
 * @returns {{ follow: (feet: number[]) => void, isIn: () => boolean, home: () => object | null, spot: () => { x: number, y: number, z: number, yaw: number } | null }} `home` is the plan of the house they are in, null for one out of doors; `spot` is the place to stand
 *   at, `y` at its sill or on the court steps below, and the way one looks there, away from the house; null for a visitor who is in none.
 */
export function createWayOut(houses, { before = BEFORE } = {}) {
  const plans = houses.map(house => house.plan);
  const known = new Map(); // the doors of each house that lead into the open, read once somebody is in it
  let home = null,
    door = null;
  const standsBefore = ({ x, y, z, nx, nz, court }, { building }) => {
      const px = x + nx * before,
        pz = z + nz * before;
      // The step back can reach the stairs or the lower paving of a court.
      const yard = building.rooms[court];
      if (yard) {
        const dx = px - building.at[0],
          dz = pz - building.at[1],
          cos = Math.cos(building.turn),
          sin = Math.sin(building.turn),
          on = ({ points }) => insidePolygon(points, dx * cos - dz * sin, dx * sin + dz * cos);
        y = building.y + yard.y;
        for (const steps of [yard.court, ...(yard.approaches ?? [])]) {
          const floor = steps?.floors.find(on);
          if (floor) y = building.y + floor.y1;
        }
      }
      return [px, y, pz];
    },
    houseAt = feet => houses.find(({ building }) => building && storeyAt(building, feet) !== null) ?? null;
  const doorsOf = house => {
    if (!known.has(house))
      known.set(
        house,
        doorsOut(house.plan, { courts: true, building: house.building, houses: plans })
          .map(each => ({ ...each, spot: standsBefore(each, house) }))
          .filter(each => !houseAt(each.spot)),
      ); // one may lead into the house beside it
    return known.get(house);
  };
  return {
    follow(feet) {
      const isStill = home && storeyAt(home.building, feet) !== null;
      if (isStill) return;
      home = houseAt(feet);
      if (!home) return;
      const farTo = ({ x, y, z }) => Math.hypot(x - feet[0], z - feet[2]) + 3 * Math.abs(y - feet[1]); // a door on their own storey comes first
      const nearest = doors => doors.reduce((best, each) => (!best || farTo(each) < farTo(best) ? each : best), null);
      door = nearest(doorsOf(home)) ?? nearest(houses.filter(({ building }) => building).flatMap(doorsOf)); // a house within another's walls is left by that one's
    },
    isIn: () => home !== null,
    home: () => home?.plan ?? null,
    spot() {
      if (!home || !door) return null;
      const [x, y, z] = door.spot;
      return { x, y, z, yaw: Math.atan2(-door.nx, -door.nz) };
    },
  };
}
