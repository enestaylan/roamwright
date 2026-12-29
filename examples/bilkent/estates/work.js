/**
 * What a worker does of the estates while the world opens: it plans their houses, makes the form each has from afar, and grows their woods.
 * @module
 */
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
import { planMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
import { LEVEL } from 'roamwright/geometry/towns/city-window.js';
import { bareLand } from '../levels.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';
import { estateHouses } from './houses.js';
import { STREETS } from './streets.js';
import { estateHedges, estateThings } from './things.js';
import { estateWalls } from './walls.js';
import { estateTrees } from './wood.js';

const HOUSES = 'estate houses',
  TREES = 'estate trees',
  HEDGES = 'estate hedges',
  WALLS = 'estate walls';

/** @returns {Record<string, Function>} The jobs by their names, for `attachWorker`. */
export const estateJobs = () => ({
  [HOUSES]() {
    const { houses, pieces, fittings } = planMappedQuarter({
      houses: estateHouses(),
      streets: STREETS,
      heightAt: bareLand,
      things: estateThings(),
    });
    // they stand free: each side of one is a front with its balconies, but where two touch
    for (const house of houses) house.sides = house.sides.map(side => (side === 'party' ? side : 'street'));
    return { houses, pieces, fittings, plain: houses.map(house => buildHouse(house, { level: LEVEL.far })) };
  },
  [HEDGES]: () => estateHedges(),
  [WALLS]: () => estateWalls(),
  [TREES]: () =>
    estateTrees({ heightAt: bareLand, roads: [...ROUND_ROADS, ...FAR_ROADS] }).map(({ kind, x, z, size }) => ({ kind, x, z, size })),
});

/**
 * @param {object} pool Workers that do {@link estateJobs}.
 * @returns {Promise<{ houses: object[], plain: object[], pieces: object[], fittings: object }>} The houses as planned, as they are seen from afar, and what stands in their streets.
 */
export const orderHouses = pool => pool.run(HOUSES, {});
/** @param {object} pool @returns {Promise<{ kind: string, x: number, z: number, size: number }[]>} */
export const orderTrees = pool => pool.run(TREES, {});
/** @param {object} pool @returns {Promise<{ x: number, z: number, size: number, turn: number, shade: number }[]>} */
export const orderHedges = pool => pool.run(HEDGES, {});
/** @param {object} pool @returns {ReturnType<typeof estateWalls>} What {@link estateWalls} gives. */
export const orderWalls = pool => pool.run(WALLS, {});
