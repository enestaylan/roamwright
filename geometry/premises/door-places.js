/**
 * A level place before every door that leads out of a house, for the land to come up to it; and which doors need none, for they lead on to a bridge, a deck or
 * straight into the house beside. Worker-safe.
 *
 * ```js
 * import { layCountry } from 'roamwright/geometry/ground/laid-country.js';
 * import { doorPlaces } from 'roamwright/geometry/premises/door-places.js';
 *
 * const hills = (x, z) => 4 * Math.sin(x / 60) * Math.cos(z / 80),
 *   plans = [{ name: 'house', at: [20, 10], outline: [[0, 0], [0, 8], [12, 8], [12, 0]], storeys: [{ height: 3.4, rooms: { name: 'hall', doors: [{ at: [6, 8] }] } }] }]; // prettier-ignore
 * const land = layCountry({ size: 400, cell: 2, heightAt: hills, grades: plans.flatMap(plan => doorPlaces(plan, plans)) });
 * ```
 *
 * @level part
 * @need houses on a hillside with every door on the ground
 * @module
 */
import { insidePolygon } from '../../math/plane/polygon.js';
import { readBuilding } from './building-plan.js';

const BESIDE = 0.6; // metres past the edge of a bridge that still count as on it

const putBy = ({ at, turn = 0 }) => {
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    return (x, z) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos];
  },
  // the other way: a place of the land in a plan's own frame
  within = ({ at, turn = 0 }, [x, z]) => {
    const [cos, sin, dx, dz] = [Math.cos(turn), Math.sin(turn), x - at[0], z - at[1]];
    return [dx * cos - dz * sin, dx * sin + dz * cos];
  };

const isOnBridge = (plan, place) => {
  const [x, z] = within(plan, place);
  return (plan.around?.bridges ?? []).some(({ from: [ax, az], to: [bx, bz], wide = 2.4 }) => {
    const [ux, uz] = [bx - ax, bz - az],
      share = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz)));
    return Math.hypot(x - ax - ux * share, z - az - uz * share) < wide / 2 + BESIDE;
  });
};

/**
 * Whether a door leads on to a bridge or a deck of its own house or straight into the house beside it, and not to the land.
 *
 * @param {object} plan The door's, as `readBuilding` takes it, with what stands round it as `around`.
 * @param {number[]} before `[x, z]`, a metre before the door, in the plan's frame.
 * @param {object[]} plans All the houses near.
 * @returns {boolean}
 */
export function leadsOn(plan, before, plans) {
  const place = putBy(plan)(...before);
  return (
    (plan.around?.decks ?? []).some(({ outline }) => insidePolygon(outline, ...before)) ||
    plans.some(other => isOnBridge(other, place) || insidePolygon(other.outline, ...within(other, place)))
  );
}

/**
 * The places before the doors of one house.
 *
 * @param {object} plan As `readBuilding` takes it, with what stands round it as `around`.
 * @param {object[]} [plans=[]] All the houses near, for {@link leadsOn}.
 * @param {{ sunk?: number[][][], half?: number, deep?: number, blend?: number }} [place] The outlines in the world that are dug down to a door (`sunk` of `groundAround`), before
 *   which the land stays as it is; metres to either side of a door's middle (1.8), out from the wall (2.6), and in which the land
 *   comes up to the place (5).
 * @returns {{ points: number[][], y: number, blend: number }[]} As the `grades` of `layCountry` and `createLaidLand`.
 */
export function doorPlaces(plan, plans = [], { sunk = [], half = 1.8, deep = 2.6, blend = 5 } = {}) {
  const { doors, y } = readBuilding(plan),
    put = putBy(plan);
  return doors
    .filter(({ isOuter, barred, b }) => isOuter && !barred && b === null)
    .filter(
      ({ x, z, nx, nz }) => !leadsOn(plan, [x + nx, z + nz], plans) && !sunk.some(points => insidePolygon(points, ...put(x + nx, z + nz))),
    )
    .map(({ x, z, nx, nz, y: over }) => ({
      points: [[-half, 0], [half, 0], [half, deep], [-half, deep]].map(([along, out]) => put(x + nx * out - nz * along, z + nz * out + nx * along)), // prettier-ignore
      ...{ y: y + over, blend },
    }));
}
