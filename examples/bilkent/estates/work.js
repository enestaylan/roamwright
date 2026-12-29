/**
 * What a worker does of the estates while the world opens: it plans their houses, makes the form each has from afar, and grows their woods.
 * @module
 */
import { buildHouse } from 'roamwright/geometry/towns/city-building.js';
import { planMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
import { LEVEL } from 'roamwright/geometry/towns/city-window.js';
import { bareLand } from '../levels.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';
import { estateGardens } from './gardens.js';
import { estateHouses, shopsOfHouse } from './houses.js';
import { clubHalls } from './club-halls.js';
import { pondDeck, pondReeds } from './pond-deck.js';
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
    for (const house of houses) {
      house.sides = house.sides.map(side => (side === 'party' ? side : 'street'));
      house.trades = shopsOfHouse(house);
    }
    return { houses, pieces, fittings, plain: houses.map(house => buildHouse(house, { level: LEVEL.far })) };
  },
  [HEDGES]: () => ({ hedges: estateHedges(), ...estateGardens(), reeds: pondReeds() }),
  [WALLS]() {
    const club = clubHalls(),
      parts = [estateWalls(), pondDeck(), club];
    return { meshes: club.meshes, walls: parts.flatMap(({ walls }) => walls), solids: parts.flatMap(({ solids }) => solids) };
  },
  [TREES]: () =>
    estateTrees({ heightAt: bareLand, roads: [...ROUND_ROADS, ...FAR_ROADS] }).map(({ kind, x, z, size }) => ({ kind, x, z, size })),
});

/**
 * @param {object} pool Workers that do {@link estateJobs}.
 * @returns {Promise<{ houses: object[], plain: object[], pieces: object[], fittings: object }>} The houses as planned, as they are seen from afar, and what stands in their streets.
 */
export const orderHouses = pool => pool.run(HOUSES, {});
/**
 * About sixteen thousand trees with none on a road, a bay or a house: too many to sow while somebody looks.
 * @param {object} pool Workers that do {@link estateJobs}.
 * @returns {Promise<{ kind: string, x: number, z: number, size: number }[]>} For `plantCampus`, which draws them with its own.
 */
export const orderTrees = pool => pool.run(TREES, {});
/**
 * The clipped green behind the pavements, in lengths of about two metres, and what grows at the feet of the houses.
 * @param {object} pool Workers that do {@link estateJobs}.
 * @returns {Promise<{ hedges: ReturnType<typeof estateHedges> } & ReturnType<typeof estateGardens>>} `shade` of a hedge picks its green, 0 to 1.
 */
export const orderGreen = pool => pool.run(HEDGES, {});
/** @param {object} pool Workers that do {@link estateJobs}. @returns {ReturnType<typeof clubHalls>} All of them, built there, as their faces are many. */
export const orderWalls = pool => pool.run(WALLS, {});
