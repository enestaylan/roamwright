/**
 * What a worker does of the estates while the world opens: it plans their houses, makes the form each has from afar, and grows their woods.
 * @module
 */
import { insideFootprints } from 'roamwright/geometry/ground/point-buckets.js';
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
import { mappedQuarterJobs } from 'roamwright/geometry/towns/mapped-quarter-jobs.js';
import { buildRockOutcrop } from 'roamwright/geometry/towns/rock-outcrop.js';
import { LEDGES } from '../around/west-bank.js';
import { LOWER_WALL } from '../around/lower-bank.js';
import { WALK_WIRE } from '../around/boulevard.js';
import { officeRailings } from '../around/dogramaci.js';
import { fitBoulevardMasts } from '../around/masts.js';
import { LOOSE_STONES } from '../data/since-the-map.js';
import { bareLand } from '../levels.js';
import { coffeeGrounds } from '../coffee-house/grounds.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { builtAt, outlines } from '../country.js';
import { PARKING } from '../data/map.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';
import { estateGardens } from './gardens.js';
import { estateHouses, shopsOfHouse } from './houses.js';
import { clubHalls } from './club-halls.js';
import { PATHS } from './paths.js';
import { pondDeck, pondReeds } from './pond-deck.js';
import { BROAD, STREETS } from './streets.js';
import { estateHedges, estateThings } from './things.js';
import { estateWalls } from './walls.js';
import { estateTrees } from './wood.js';

const HOUSES = 'estate houses',
  TREES = 'estate trees',
  HEDGES = 'estate hedges',
  WALLS = 'estate walls';

// What the estates' own planting has to keep clear of besides themselves: the roads they open on, the houses round about, the campus's car parks, and the coffee house in its garden at their gate.
const LOTS = PARKING.map(readMapLine),
  COFFEE_WAYS = coffeeGrounds.areas.filter(({ line }) => line),
  woods = () =>
    estateTrees({
      heightAt: bareLand,
      roads: [...ROUND_ROADS, ...FAR_ROADS, ...COFFEE_WAYS],
      outlines: [...outlines, coffeeGrounds.plot, ...LOTS],
    });
function freeGround() {
  const paved = coffeeGrounds.areas.filter(({ points, surface }) => points && surface !== 'grass').map(({ points }) => points),
    onPaving = insideFootprints(paved),
    offRoads = clearGround({ roads: [...ROUND_ROADS, ...FAR_ROADS, ...STREETS], verge: BROAD + 0.2 }),
    offDrive = clearGround({ roads: [...COFFEE_WAYS, ...PATHS], verge: 0.3, houses: LOTS.map(footprint => ({ footprint })), apart: 0.6 });
  return (x, z) => offRoads(x, z) && offDrive(x, z) && !builtAt(x, z) && !onPaving(x, z);
}

// The opposite banks of the two parking aisles on 1598.
const banks = heightAt => [
  LOWER_WALL.build(),
  buildRockOutcrop({ ...LEDGES, heightAt }),
  buildRockOutcrop({ seams: LOOSE_STONES, heightAt }),
];

// Keep the club and the boulevard on the same weave, with a separate mesh for the metalwork.
const grounds = land => ({
  parts: [estateWalls(), pondDeck(), clubHalls(), officeRailings(land), ...banks(land.heightAt)],
  wire: WALK_WIRE,
  heightAt: land.heightAt,
  fittings: posts => fitBoulevardMasts(posts, land.bareAt),
});

const recipes = {
  names: { houses: HOUSES, green: HEDGES, walls: WALLS, trees: TREES },
  plan: () => ({ houses: estateHouses(), streets: STREETS, heightAt: bareLand, things: estateThings(freeGround()) }),
  fronts: { allFronts: true, shops: shopsOfHouse },
  green: () => ({ hedges: estateHedges(freeGround()), ...estateGardens(), reeds: pondReeds() }),
  trees: woods,
};

/** @param {Function} land The laid ground for the walls along the graded boulevard.
 * @returns {Record<string, Function>} The jobs by their names, for `attachWorker`. */
export const estateJobs = land => mappedQuarterJobs({ ...recipes, grounds: () => grounds(land()) });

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
