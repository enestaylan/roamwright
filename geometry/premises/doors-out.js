/**
 * The doors of a building that lead out onto the land, where they stand in the world, and the ground before them. Worker-safe.
 *
 * ```js
 * import { doorsOut, placeBefore } from 'roamwright/geometry/premises/doors-out.js';
 *
 * // a level place before each door of a plan, among the `grades` of `layGround`
 * const plan = {
 *   ...{ name: 'store', at: [40, 10], y: 2, outline: [[0, 0], [0, 8], [12, 8], [12, 0]] },
 *   storeys: [{ height: 3.4, rooms: { name: 'store', doors: [{ at: [6, 8], wide: 1.8 }] } }],
 * };
 * const grades = doorsOut(plan).map(door => placeBefore(door));
 * ```
 *
 * @level part
 * @need the land made to come up to every door of a house, and paths that begin at its steps
 * @module
 */
import { wayGround } from '../../math/plane/polygon-cut.js';
import { insidePolygon } from '../../math/plane/polygon.js';
import { readBuilding } from './building-plan.js';

const BESIDE = 0.6; // metres past the edge of a bridge that still count as on it

const putBy = ({ at = [0, 0], turn = 0 }) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return ([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos];
  },
  // the other way: a place of the land in a plan's own frame
  within = ({ at = [0, 0], turn = 0 }, [x, z]) => {
    const [cos, sin, dx, dz] = [Math.cos(turn), Math.sin(turn), x - at[0], z - at[1]];
    return [dx * cos - dz * sin, dx * sin + dz * cos];
  };

const opensOut = ({ doors, at, y, turn }) => ({
  ...{ at, y, turn },
  doors: doors.filter(({ isOuter, barred }) => isOuter && !barred),
});

// Of each plan nothing but these doors is kept: to read a great house takes a while, and its doors are asked for by the ground, the people and the way in, each for itself.
const read = new WeakMap();
function outerDoors(plan) {
  if (!read.has(plan)) read.set(plan, opensOut(readBuilding(plan)));
  return read.get(plan);
}

const isOnBridge = (plan, place, sill) => {
  const [x, z] = within(plan, place);
  return (plan.around?.bridges ?? []).some(({ from: [ax, az], to: [bx, bz], wide = 2.4, y = 0 }) => {
    if (Math.abs(sill - (plan.y ?? 0) - y) > BESIDE) return false;
    const [ux, uz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    return Math.hypot(x - ax - ux * share, z - az - uz * share) < wide / 2 + BESIDE;
  });
};

/**
 * Whether a door leads on to a bridge or a deck of its own house, or straight into the house beside it, and not to the land.
 *
 * @param {object} plan The door's, as `readBuilding` takes it, with what stands round it as `around`.
 * @param {number[]} before `[x, z]`, a metre before the door, in the plan's frame.
 * @param {object[]} houses The plans of all the houses near.
 * @param {number} [over=0] Height of the sill above the ground floor, so a bridge over the door leaves the way to it free.
 * @returns {boolean}
 */
export function leadsOn(plan, before, houses, over = 0) {
  return (
    (plan.around?.decks ?? []).some(({ outline }) => insidePolygon(outline, ...before)) || joinsHouse(plan, before, houses, over, false)
  );
}

// A door into its own open court is inside the outline, but still leads outdoors.
function joinsHouse(plan, before, houses, over, court) {
  const place = putBy(plan)(before);
  return houses.some(
    other =>
      isOnBridge(other, place, (plan.y ?? 0) + over) ||
      ((!court || other !== plan) && insidePolygon(other.outline, ...within(other, place))),
  );
}

/**
 * @param {object} plan As `readBuilding` takes it, with what stands round it as `around`. It is read once: a house that changes is a new plan.
 * @param {object} [o]
 * @param {number} [o.least=2.4] Metres the way to a door is broad at the least. @param {number} [o.spare=0.8] And how much broader than the door.
 * @param {number[][][]} [o.leaveOut=[]] Outlines in the world: a door that leads into one is left out, as one into a court dug down (`sunk` of `groundAround`), to which the land must not come up.
 * @param {boolean} [o.courts=false] Include doors onto open courts and roof terraces too, for lights and the way out. Their floors need no grade.
 * @param {boolean} [o.onDecks=true] Whether those are told too that lead onto a deck of the house's own.
 * @param {object[]} [o.houses=[]] The plans of the houses near: a door that leads onto a bridge of one of them, or straight into one, is left out.
 * @param {ReturnType<typeof readBuilding>} [o.building] The plan as it was read, if it was: else it is read here, once for each plan.
 * @returns {{ x: number, z: number, y: number, nx: number, nz: number, width: number, wide: number, high: number, court: number | null, leaves: { x: number, z: number, wide: number, high: number }[] }[]} Those that open: the room number of the court or null for the street, their middles, halfway through the wall, and sills in the world, the way out of them, how broad a way to them is, how large the opening in the wall, and in it the leaves that open, each with its own middle: the rest is a glazed front.
 */
export function doorsOut(plan, { least = 2.4, spare = 0.8, leaveOut = [], onDecks = true, houses = [], courts = false, building } = {}) {
  const { doors, at, y, turn } = building ? opensOut(building) : outerDoors(plan),
    [cos, sin] = [Math.cos(turn), Math.sin(turn)],
    toWorld = putBy({ at, turn }),
    decks = onDecks ? [] : (plan.around?.decks ?? []).map(({ outline }) => outline.map(toWorld)),
    closed = [...leaveOut, ...decks];
  return doors
    .filter(({ b }) => b === null || courts)
    .filter(({ b, x, z, nx, nz, y }) => !houses.length || !joinsHouse(plan, [x + nx, z + nz], houses, y, b !== null))
    .map(({ b: court, x: u, z: v, nx, nz, y: over, wide = 1.8, high = 2.3, opening, ways, ax, az }) => {
      const [x, z] = toWorld([u, v]);
      return {
        x,
        z,
        nx: nx * cos + nz * sin,
        nz: nz * cos - nx * sin,
        y: y + over,
        width: Math.max(least, wide + spare),
        wide: opening.wide,
        high: opening.high,
        court,
        leaves: ways.map(({ off, wide: broad }) => {
          const [lx, lz] = toWorld([u + ax * off, v + az * off]);
          return { x: lx, z: lz, wide: Math.min(broad, opening.wide), high: Math.min(high, opening.high) };
        }),
      };
    })
    .filter(({ x, z, nx, nz }) => !closed.some(points => insidePolygon(points, x + nx, z + nz)));
}

/**
 * The main entrance from the street. Among the widest street doors the lowest one wins. A court door may be wider.
 *
 * @param {ReturnType<typeof doorsOut>} doors Of one house.
 * @returns {ReturnType<typeof doorsOut>[number] | null} Null for a house without any.
 */
export function mainDoor(doors) {
  let best = null;
  for (const door of doors) {
    if (door.court !== null) continue;
    if (!best || door.wide > best.wide + 0.1 || (door.wide > best.wide - 0.1 && door.y < best.y)) best = door;
  }
  return best;
}

/**
 * The house that a point of the land lies in, or whose middle lies nearest to it.
 *
 * @param {object[]} plans As `readBuilding` takes them.
 * @param {{ x: number, z: number }} point
 * @param {number} [near=0] Metres off the middle of a house at which it still counts: one round a court has its middle in no room.
 * @returns {object | null} Its plan.
 */
export function planAt(plans, { x, z }, near = 0) {
  const over = plans.find(plan => insidePolygon(plan.outline, ...within(plan, [x, z])));
  if (over) return over;
  const awayOf = plan => {
      const [dx, dz] = within(plan, [x, z]),
        middle = axis => plan.outline.reduce((sum, corner) => sum + corner[axis], 0) / plan.outline.length;
      return Math.hypot(dx - middle(0), dz - middle(1));
    },
    [nearest] = plans.map(plan => ({ plan, away: awayOf(plan) })).sort((a, b) => a.away - b.away);
  return nearest && nearest.away < near ? nearest.plan : null;
}

/**
 * A level place before a door, for the land to come up to it.
 *
 * @param {{ x: number, z: number, y: number, nx: number, nz: number }} door One of `doorsOut`.
 * @param {{ half?: number, deep?: number, blend?: number }} [o] Metres to each side of its middle (1.8), out from the wall (2.6), and over which it passes into the land (5).
 * @returns {{ points: number[][], y: number, blend: number }} A grade for `layGround`.
 */
export const placeBefore = ({ x, z, nx, nz, y }, { half = 1.8, deep = 2.6, blend = 5 } = {}) => ({
  points: [[-half, 0], [half, 0], [half, deep], [-half, deep]].map(([along, out]) => [x + nx * out - nz * along, z + nz * out + nx * along]), // prettier-ignore
  ...{ y, blend },
});

/**
 * What a house lays round itself, as `footOfDoor` takes it for one door: a flight is left at the end that is away from the door.
 *
 * @param {{ areas: object[], flights: object[] }} round What `groundAround` gives.
 * @param {{ x: number, z: number }} door
 * @returns {{ points: number[][], y?: number, width?: number }[]}
 */
export const laidBefore = ({ areas, flights }, { x, z }) => [
  ...areas.filter(({ points }) => points).map(({ points, y }) => ({ points, y })), // not a way, which follows the land
  ...flights.map(({ from, to, y0, y1, width }) => ({
    ...{ points: wayGround([from, to], width).sides.flat(), width },
    y: Math.hypot(from[0] - x, from[1] - z) > Math.hypot(to[0] - x, to[1] - z) ? y0 : y1,
  })),
];
