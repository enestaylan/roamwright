/**
 * Seat people on furniture in a room or on a terrace. Use `placesOf` for the same turn and translation on nearby obstacles.
 * For fitted rooms, `seatParties` groups neighbours and `seatedAt` places each group in the world.
 *
 * ```js
 * const stays = atChairs([{ places: [[0, 0, 0], [0, 1.5, Math.PI]] }], { table: 0.75 });
 * ```
 *
 * @level place
 * @need people sitting together at tables or standing in groups by a display
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { MOST_SEATS_APART, SEAT_HEIGHT } from './seat-measures.js';

const SEAT_BACK = 0.1, // metres behind the middle of a seat that somebody is put, for the hips to be on it (walking/body-poses.js)
  TABLE = 0.75, // metres ahead of a seat to the middle of its table,
  SAME_SPOT = 0.62; // and how near one another the spots two look at are, at one table

// Whether two sit together: across a table or round its corner, for both look at the same spot of it; or side by side in a row. Never back to back.
function areTogether(one, other, seated) {
  const ahead = ({ x, z, yaw }) => [x + Math.sin(yaw) * TABLE, z + Math.cos(yaw) * TABLE],
    [[ax, az], [bx, bz]] = [ahead(one), ahead(other)],
    apart = Math.hypot(one.x - other.x, one.z - other.z);
  // A shared point ahead means a table for diners, but a shelf between two shoppers.
  const acrossTable = seated && Math.hypot(ax - bx, az - bz) < SAME_SPOT;
  return acrossTable || (apart < MOST_SEATS_APART && Math.cos(one.yaw - other.yaw) > 0.3);
}

/**
 * Group neighbours in ones, twos and threes.
 *
 * @param {object[]} seats Positions with x, z and yaw in radians.
 * @param {() => number} random Draws from zero up to, but excluding, one.
 * @param {boolean} seated Allow companions facing each other across a table.
 * @param {boolean} [isAlone] Keep each person apart.
 * @returns {object[][]} Each position belongs to exactly one party.
 */
export function seatParties(seats, random, seated, isAlone) {
  if (isAlone) return seats.map(seat => [seat]);
  const left = [...seats],
    found = [];
  while (left.length) {
    const party = [left.shift()],
      wanted = 1 + Math.floor(random() * 3);
    while (party.length < wanted) {
      const beside = left.filter(seat => party.some(other => areTogether(seat, other, seated)));
      if (!beside.length) break;
      const next = beside[Math.floor(random() * beside.length)];
      left.splice(left.indexOf(next), 1);
      party.push(next);
    }
    found.push(party);
  }
  return found;
}

/**
 * Positions on a plan in the same frame as the crowd, for posts, furniture and the obstacles people walk around.
 *
 * @param {{ at?: number[], turn?: number }} plan Origin and turn in radians.
 * @returns {(x: number, z: number) => number[]} From the plan's metres to world [x, z].
 */
export function placesOf({ at: [bx, bz] = [0, 0], turn = 0 }) {
  const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return (x, z) => [bx + x * cos + z * sin, bz - x * sin + z * cos];
}

/**
 * Locate a party in the world, allowing for the heights of the seats, tables and footrests.
 *
 * @param {object[]} party Seats or standing stations in a building's coordinates.
 * @param {(x: number, z: number) => number[]} put The transform from `placesOf`.
 * @param {{y?: number, turn?: number}} plan Elevation in metres and turn in radians.
 * @param {number} floor Floor height in the building.
 * @returns {object[]} World spots for a stay.
 */
export function seatedAt(party, put, plan, floor) {
  const { y: base = 0, turn = 0 } = plan;
  return party.map(seat => {
    if (seat.isStation) {
      const [x, z] = put(seat.x, seat.z);
      return { x, z, y: base + seat.y, yaw: seat.yaw + turn };
    }
    const { support } = seat,
      perch = (support?.drop ?? seat.y - floor) - SEAT_HEIGHT,
      [x, z] = put(seat.x - Math.sin(seat.yaw) * SEAT_BACK, seat.z - Math.cos(seat.yaw) * SEAT_BACK);
    return { x, z, y: base + seat.y - SEAT_HEIGHT, yaw: seat.yaw + turn, ...(support && { footAhead: SEAT_BACK + support.ahead, perch }), ...(seat.desk && { perch, table: seat.desk + SEAT_HEIGHT - (seat.y - floor), aside: 0.45 }) };
  }); // prettier-ignore
}

/**
 * Puts parties on chairs already laid out around a house, without building a second copy of the furniture.
 * Each row is one group of chairs, as returned by `seatedRound`. Heights are metres above that row's floor.
 *
 * @param {object[]} rows Chair rows with `places` as [x, z, yaw] and optional floor `y`.
 * @param {object} [options]
 * @param {{ at?: number[], y?: number, turn?: number }} [options.plan] The house's frame. Without it, places are in the world.
 * @param {number} [options.height=0.45] Height of the seat.
 * @param {number} [options.table] Height of the tabletop, where there is one.
 * @param {number} [options.seed=0] For who sits together.
 * @param {object} [options.stay] What they do, how often and when, as for `createPlacePeople`.
 * @returns {object[]} The outdoor crowd's `stays`, in the world.
 */
export function atChairs(rows, { plan = {}, height = SEAT_HEIGHT, table, seed = 0, stay } = {}) {
  const put = placesOf(plan),
    random = mulberry32(seed);
  return rows.flatMap(({ places, y = 0 }) => {
    const seats = places.map(([x, z, yaw = 0]) => ({ x, z, yaw, y: y + height, desk: table }));
    return seatParties(seats, random, true).map(party => ({ rest: 'sit', ...stay, spots: seatedAt(party, put, plan, y) }));
  });
}
