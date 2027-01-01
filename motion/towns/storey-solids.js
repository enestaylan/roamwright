/**
 * What holds whoever is on one storey of a house: its walls, columns and rails, the holes its stairs climb through, the shafts and high halls it has no floor over, and where one steps onto a stair and off it.
 *
 * ```js
 * const rooms = { name: 'hall', doors: [{ at: [6, 8] }] },
 *   storeys = [
 *     { height: 3, rooms, stairs: [{ area: [1, 1, 3, 6], up: '+z' }] },
 *     { height: 3, rooms: { name: 'attic' } },
 *   ],
 *   building = readBuilding({ name: 'House', outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys }); // prettier-ignore
 * const { solidsOf, comesBy } = createStoreySolids(building, { put: (x, z) => [x, z] });
 * createPrismField(solidsOf(1)); // upstairs: the walls of the attic, the rails round the stair and its hole
 * comesBy(building.stairs[0], 0); // the place before its lowest step
 * ```
 *
 * @level part
 * @need people indoors who come through no wall, over no rail and into no stair well
 * @module
 */
import { buildingSolids } from '../../geometry/premises/building-solids.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { createPrismField } from '../solids/prism-field.js';

const UP_TO = 0.3, // highest step in metres from the gallery onto the top row
  LOW = 0.25, // metres up to which one steps over a thing
  RIM = 0.1, // metres from the corners of a hole in the floor to where it is barred: one may stand at its edge
  BEFORE = 0.45; // metres before the first step of a stair, or past its last, at which one comes from it

const middleOf = points => [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);

// A hole in the floor without its edge.
function wellOf(hole) {
  const [mx, mz] = middleOf(hole);
  return hole.map(([x, z]) => {
    const back = Math.min(0.8, RIM / Math.hypot(mx - x, mz - z));
    return [x + (mx - x) * back, z + (mz - z) * back];
  });
}

// From the first place, metres away from the second.
function awayFrom([x, z], [bx, bz], metres) {
  const share = metres / (Math.hypot(x - bx, z - bz) || 1);
  return [x + (x - bx) * share, z + (z - bz) * share];
}

// Where a gate in the rail of a gallery opens on to the top of the rows of the hall below: a way between the storeys, as a stair is. `at` is its middle and `into` the way into the hall, in plan metres.
function landingsOf(building, solidsOf, tread) {
  const roomOf = id => building.rooms.find(room => room.id === id);
  return building.walls.flatMap(({ kind, falls, gates, a, b }) => {
    if (kind !== 'open' || !falls || !gates?.length) return [];
    const [over, gallery] = roomOf(a)?.over ? [roomOf(a), roomOf(b)] : [roomOf(b), roomOf(a)],
      hall = over && gallery && building.rooms.find(({ storey, name }) => storey === over.storey - 1 && name === over.over);
    if (!hall) return [];
    const rows = solidsOf(hall).filter(({ floor }) => floor),
      top = rows.length ? createPrismField(rows.map(({ points, y1 }) => ({ points, y0: hall.y, y1, floor: true }))) : null;
    return gates.flatMap(([[px, pz], [qx, qz]]) => {
      const at = [(px + qx) / 2, (pz + qz) / 2],
        long = Math.hypot(qx - px, qz - pz) || 1,
        aside = [-(qz - pz) / long, (qx - px) / long],
        into = over.parts.some(part => insidePolygon(part, at[0] + aside[0] * tread, at[1] + aside[1] * tread)) ? aside : [-aside[0], -aside[1]], // prettier-ignore
        high = top?.ground(at[0] + into[0] * tread, at[1] + into[1] * tread, Infinity) ?? -Infinity;
      return Math.abs(high - gallery.y) <= UP_TO ? [{ hall, gallery, at, into }] : [];
    });
  });
}

/**
 * @param {ReturnType<typeof import('../../geometry/premises/building-plan.js').readBuilding>} building
 * @param {{ put: (x: number, z: number) => number[] }} o From plan metres to world metres.
 * @returns {{ gatesTo: (solids: (room: object) => object[], tread: number) => { hall: object, gallery: object, at: number[], into: number[] }[], solidsOf: (storey: number) => { points: number[][], y0: number, y1: number }[], comesBy: (stair: object, storey: number) => number[] }}
 *   `solidsOf` gives the prisms of a storey in the world, for `createPrismField`; `comesBy` where one stands who comes by a stair of the building, `[x, z]` in plan metres: before its first step on the
 *   storey it begins on, past its last on the one it leads to. `gatesTo` finds the gates that open onto the top of a stand within one step of the gallery. Give it the solids of each room and the distance in metres to probe into the aisle.
 */
export function createStoreySolids(building, { put }) {
  const solids = buildingSolids(building).filter(({ floor }) => !floor);
  function solidsOf(storey) {
    const { y, height } = building.storeys[storey],
      floors = building.rooms.filter(room => room.storey === storey).map(({ court }) => court?.floors[0].y1 ?? y),
      [low, high] = [building.y + Math.min(y, ...floors), building.y + y + height],
      // (the door of a lift stands open in its wall: what is behind it holds nobody)
      holes = [
        ...building.stairs.filter(stair => stair.storey === storey - 1).map(({ hole }) => hole),
        ...building.rooms.filter(room => room.storey === storey && room.over).flatMap(({ parts }) => parts),
      ];
    return [
      ...solids.filter(({ y0, y1 }) => y0 < high - LOW && y1 > low + LOW),
      ...holes.map(hole => ({ points: wellOf(hole).map(point => put(...point)), y0: building.y + y - LOW, y1: high })),
    ];
  }
  function comesBy({ flights, round, gate, storey: from }, storey) {
    const isFoot = from === storey;
    if (round) {
      const { at, well, wide, turn, from: begins } = round,
        reach = well + wide / 2,
        by = (BEFORE / reach) * Math.sign(turn) * (isFoot ? -1 : 1),
        angle = begins + (isFoot ? 0 : turn) + by;
      return [at[0] + Math.sin(angle) * reach, at[1] + Math.cos(angle) * reach];
    }
    const lanes = isFoot ? flights.filter(({ y0 }) => y0 === flights[0].y0) : flights.slice(-1),
      [near, far] = isFoot ? ['from', 'to'] : ['to', 'from'],
      ahead = awayFrom(lanes[0][near], lanes[0][far], BEFORE),
      end = isFoot ? middleOf(lanes.map(lane => lane[near])) : middleOf(gate);
    return end.map((v, axis) => v + ahead[axis] - lanes[0][near][axis]);
  }
  return { solidsOf, comesBy, gatesTo: (solids, tread) => landingsOf(building, solids, tread) };
}
