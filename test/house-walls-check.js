// Whether anybody in a house goes through one of its walls but by a door, or stands where the floor of their own storey is open. For any building of `readBuilding`.
import { insidePolygon } from '../math/plane/polygon.js';
import { indoorsOf } from '../motion/towns/people-indoors.js';
import { layPlaces } from '../motion/towns/place-layout.js';

const EDGE = 0.12, // metres one's middle may be over the edge of an opening one stands at
  JAMB = 0.05,
  TIP = 0.05, // metres from the free end of a wall at which one brushes by it
  WALL = 0.5; // metres from a door, across its wall, at which one is still in it

const sideOf = ([ax, az], [bx, bz], [x, z]) => (bx - ax) * (z - az) - (bz - az) * (x - ax);
// Where the straight way from a to b crosses the line from c to d, or null.
function crossing(a, b, c, d) {
  const [atC, atD, atA, atB] = [sideOf(a, b, c), sideOf(a, b, d), sideOf(c, d, a), sideOf(c, d, b)];
  if (atC * atD >= 0 || atA * atB >= 0) return null;
  const share = atA / (atA - atB);
  return [a[0] + (b[0] - a[0]) * share, a[1] + (b[1] - a[1]) * share];
}
const edgeAway = ([x, z], [[ax, az], [bx, bz]]) => {
  const [dx, dz] = [bx - ax, bz - az],
    share = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(ax + dx * share - x, az + dz * share - z);
};
const isDeepIn = (points, place) =>
  insidePolygon(points, ...place) && points.every((from, i) => edgeAway(place, [from, points[(i + 1) % points.length]]) > EDGE);

/**
 * @param {ReturnType<typeof import('../geometry/premises/building-plan.js').readBuilding>} building
 * @returns {(y: number) => { crosses: (line: number[][]) => string | null, isOverNothing: (place: number[]) => string | null }} For the storey whose floor is `y` metres high, in the world.
 */
export function houseWalls(building) {
  const { at, turn, rooms, storeys } = building,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toPlan = ([x, z]) => [(x - at[0]) * cos - (z - at[1]) * sin, (x - at[0]) * sin + (z - at[1]) * cos],
    nameOf = id => rooms.find(room => room.id === id)?.name ?? 'outside';
  return floor => {
    const storey = storeys.findIndex(({ y }) => Math.abs(building.y + y - floor) < 0.01),
      isHere = each => each.storey === storey,
      walls = building.walls.filter(wall => isHere(wall) && (wall.kind !== 'open' || wall.falls)),
      doors = building.doors.filter(isHere),
      here = rooms.filter(isHere),
      wells = building.stairs.filter(stair => stair.storey === storey - 1).map(({ hole }) => hole);
    const isDoorway = ([x, z]) =>
      doors.some(door => {
        const [dx, dz] = [x - door.x, z - door.z],
          half = Math.max(door.wide, door.opening?.wide ?? 0) / 2 + JAMB;
        return Math.abs(dx * door.nx + dz * door.nz) < WALL && Math.abs(dx * door.ax + dz * door.az) < half;
      });
    return {
      crosses(told) {
        const line = told.map(toPlan);
        for (let i = 1; i < line.length; i++)
          for (const { from, to, a, b } of walls) {
            const place = crossing(line[i - 1], line[i], from, to);
            const isPast = place && [from, to].some(end => Math.hypot(end[0] - place[0], end[1] - place[1]) < TIP);
            if (place && !isPast && !isDoorway(place)) return `${nameOf(a)} to ${nameOf(b)} at ${place.map(v => v.toFixed(1))}`;
          }
        return null;
      },
      isOverNothing(told) {
        const place = toPlan(told),
          room = here.find(({ parts }) => parts.some(part => insidePolygon(part, ...place)));
        if (room?.over && room.parts.some(part => isDeepIn(part, place))) return `over ${room.over}`;
        return wells.some(hole => isDeepIn(hole, place)) ? `in the well of ${room?.name}` : null;
      },
    };
  };
}

/**
 * What is wrong with the ways and the places of those `readIndoors` tells of.
 *
 * @param {ReturnType<typeof import('../geometry/premises/building-plan.js').readBuilding>} building
 * @param {object[]} parts Of `readIndoors`.
 * @returns {string[]}
 */
export function wrongIndoors(building, parts) {
  const wallsOf = houseWalls(building);
  return parts.flatMap(part => {
    const told = indoorsOf(part), // with those who stop on their way along a corridor
      { ways } = told,
      // as told, and as they are laid out: a group too near another is moved to where there is room
      stays = [...told.stays, ...layPlaces(told).stayPlaces.map(place => place.told)],
      { crosses, isOverNothing } = wallsOf(part.floor),
      through = [...ways.map(({ line }) => line), ...stays.flatMap(({ spots, by = [] }) => spots.map(({ x, z }) => [...by, [x, z]]))].map(
        crosses,
      ),
      open = [...ways.flatMap(({ line }) => line), ...stays.flatMap(({ spots }) => spots.map(({ x, z }) => [x, z]))].map(isOverNothing);
    return [...through.filter(Boolean).map(where => `through a wall, ${where}`), ...open.filter(Boolean)];
  });
}
