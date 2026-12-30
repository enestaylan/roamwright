/**
 * What a worker does of the estates while the world opens: it plans their houses, makes the form each has from afar, and grows their woods.
 * @module
 */
import { CityFaces } from 'roamwright/geometry/builder/city-surface.js';
import { insideFootprints } from 'roamwright/geometry/ground/point-buckets.js';
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
import { buildMeshFence } from 'roamwright/geometry/towns/mesh-fence.js';
import { buildMappedQuarter } from 'roamwright/geometry/towns/mapped-quarter.js';
import { officeRailings, WALK_WIRE } from '../around/dogramaci.js';
import { fitBoulevardMasts } from '../around/masts.js';
import { bareLand } from '../levels.js';
import { coffeeGrounds } from '../coffee-house/grounds.js';
import { builtAt, outlines } from '../country.js';
import { FAR_ROADS, ROUND_ROADS } from '../outskirts.js';
import { estateGardens } from './gardens.js';
import { estateHouses, shopsOfHouse } from './houses.js';
import { clubHalls } from './club-halls.js';
import { pondDeck, pondReeds } from './pond-deck.js';
import { BROAD, STREETS } from './streets.js';
import { estateHedges, estateThings } from './things.js';
import { estateWalls } from './walls.js';
import { estateTrees } from './wood.js';

const HOUSES = 'estate houses',
  TREES = 'estate trees',
  HEDGES = 'estate hedges',
  WALLS = 'estate walls';

// What the estates' own planting has to keep clear of besides themselves: the roads they open on, the houses round about, and the coffee house in its garden at their gate.
const COFFEE_WAYS = coffeeGrounds.areas.filter(({ line }) => line),
  woods = () =>
    estateTrees({ heightAt: bareLand, roads: [...ROUND_ROADS, ...FAR_ROADS, ...COFFEE_WAYS], outlines: [...outlines, coffeeGrounds.plot] });
function freeGround() {
  const paved = coffeeGrounds.areas.filter(({ points, surface }) => points && surface !== 'grass').map(({ points }) => points),
    onPaving = insideFootprints(paved),
    offRoads = clearGround({ roads: ROUND_ROADS, verge: BROAD }),
    offDrive = clearGround({ roads: COFFEE_WAYS, verge: 0.5 });
  return (x, z) => offRoads(x, z) && offDrive(x, z) && !builtAt(x, z) && !onPaving(x, z);
}

// The club and boulevard use the same weave. Keep the long row of posts in its own mesh for culling.
function wallsAndGrounds(land) {
  const club = clubHalls(),
    posts = new CityFaces(),
    wire = WALK_WIRE.map(form => buildMeshFence(posts, { ...form, heightAt: land.heightAt })),
    masts = fitBoulevardMasts(posts, land.bareAt),
    parts = [estateWalls(), pondDeck(), club, officeRailings(land)];
  return {
    meshes: { posts: posts.parts(), panels: [...club.meshes.panels, ...wire.flatMap(row => row.panels)], nets: club.meshes.nets },
    walls: parts.flatMap(({ walls }) => walls),
    solids: [...parts, ...wire].flatMap(({ solids }) => solids).concat(masts),
  };
}

/** @param {Function} land The laid ground for the walls along the graded boulevard.
 * @returns {Record<string, Function>} The jobs by their names, for `attachWorker`. */
export const estateJobs = land => ({
  [HOUSES]: () =>
    buildMappedQuarter(
      { houses: estateHouses(), streets: STREETS, heightAt: bareLand, things: estateThings(freeGround()) },
      { allFronts: true, shops: shopsOfHouse },
    ),
  [HEDGES]: () => ({ hedges: estateHedges(freeGround()), ...estateGardens(), reeds: pondReeds() }),
  [WALLS]: () => wallsAndGrounds(land()),
  [TREES]: () => woods().map(({ kind, x, z, size }) => ({ kind, x, z, size })),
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
