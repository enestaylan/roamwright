/**
 * What stands on the open ground of the campus, one list for all: it is drawn from here, and whoever is out of doors goes round it. To set it out takes more than a second, for the ground is
 * asked at every step: a worker that has laid the ground does it (`worker.js`).
 * @module
 */
import { lowDecks, solidsAround } from 'roamwright/geometry/premises/around-house.js';
import { clearOfSigns, treeStems } from 'roamwright/geometry/maps/map-woods.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { PointBuckets } from 'roamwright/geometry/ground/point-buckets.js';
import { plantWays } from 'roamwright/geometry/plants/planted-ways.js';
import { standWoodsAmong } from 'roamwright/geometry/towns/wood-among-houses.js';
import { solidsOfRows } from 'roamwright/geometry/towns/furnished-ways.js';
import { SHRUBS } from 'roamwright/geometry/plants/shrub-kinds.js';
import { blocksOf } from 'roamwright/motion/towns/foot-blocks.js';
import { blocksOfPlants } from 'roamwright/motion/towns/plant-blocks.js';
import { isPlayedOn } from './dorms/sports-ground.js';
import { plans } from './buildings.js';
import { EASTERN_VERGE } from './around/eastern-verge.js';
import { WEST_BANK } from './around/west-bank.js';
import { GATE_WOOD } from './around/boulevard.js';
import { OFFICE_WOOD, WALK_WOOD } from './around/dogramaci.js';
import { LOWER_BANK } from './around/lower-bank.js';
import { EAST_HILL } from './around/east-hill.js';
import { MARKET_BANK } from './around/market-bank.js';
import { BOUGHS, DRUM } from './data/planting.js';
import { BARE_SINCE, BARE_WITHIN } from './data/since-the-map.js';
import { centerGrounds } from './center/grounds.js';
import { lamps as wayLamps } from './mosque/way.js';
import { avenueLamps, junctionPosts } from './center/roadside.js';
import { builtAt, outlines } from './country.js';
import { creepersOnWalls } from './creepers.js';
import { EXTRA_BLOCKS, EXTRA_ROWS, EXTRA_SPOTS } from './extras/index.js';
import { furniture } from './furnished.js';
import { isPlantedHere } from './green/planting.js';
import { doorsOfCampus, everyCrossing, isSoil, thingsByHouses } from './ground.js';
import { isOdeon } from './odeon/figures.js';
import { gardenShrubs, yardPlaces } from './staff-quarter.js';
import { SLOPE_SHEDS } from './lojmans/slope.js';
import { PLAY_CLEAR } from './lojmans/playground.js';
import { RAIL_ROOM, YARD_OUTLINE } from './way-rails.js';
import { quarterPlants } from './lojmans/wood.js';
import { FORMS, plantedPlaces } from './planting-places.js';
import { STOPS } from './stops.js';
import { BENCHES, ROUNDED } from './things.js';

/** The seed of all that grows and stands there. */
export const SEED = 11;

const GROUND_COVER = new Set(['bunchGrass', 'thistle', 'yarrow', 'ivyMat']), // which one walks through
  SIGNS = new Set([
    'roadSign',
    'wayBoard',
    'wordPanel',
    'lotBoard',
    'nameBoard',
    'nameStone',
    'streetPlate',
    'crossingSign',
    'humpSign',
    'noticeBoard',
    'tallSign',
  ]), // no tree hides these
  TRUNK = 0.5, // metres about a tree's middle which nobody walks through
  POST = 0.45,
  LOW_NUMBERS = 8; // of each in a bed's rows

const LAP = 0.9; // metres about the middle of a bench where whoever sits there has their knees and elbows

// The shrubs of a bed, those beside a bench cut back until nobody on it sits in them. A bench told since the bed was drawn moves no plant.
function cutBySeats({ names, rows }) {
  const crown = SHRUBS[names[0]]?.crown;
  if (!crown) return { names, rows };
  const reach = (crown[0] + crown[2]) / 2,
    cut = Float32Array.from(rows);
  for (let i = 0; i < cut.length; i += LOW_NUMBERS)
    for (const { x, z } of BENCHES) {
      const [dx, dz] = [cut[i] - x, cut[i + 2] - z];
      if (Math.abs(dx) > 5 || Math.abs(dz) > 5) continue;
      cut[i + 3] = Math.min(cut[i + 3], Math.max(0.2, (Math.hypot(dx, dz) - LAP) / reach));
    }
  return { names, rows: cut };
}

// how far a tree's boughs reach at the height of a sign, by its fifth number; the junipers creep below it
const boughsOf = form => {
  const { name } = FORMS[Math.floor(form * FORMS.length)];
  return BOUGHS[name] ?? (name.endsWith('Juniper') ? 0 : 2);
};

// outlines beside the map's houses in which nothing grows
const BARE = [...SLOPE_SHEDS, ...PLAY_CLEAR, YARD_OUTLINE, ...BARE_SINCE];

// Where the low branches can reach a chair or a table on the terraces of the southern faculties.
// Include space for the person at it. Overhead fittings and upper balconies stay clear by height.
const terraces = () =>
  plans
    .filter(({ at }) => at?.[1] >= 245 && at[1] < 350)
    .flatMap(plan => {
      const things = plan.around?.things ?? [],
        sizes = Object.fromEntries(things.map(({ thing }) => [thing, [1, 1]]));
      return solidsAround(plan, { things }, sizes);
    });

/** @param {number} x @param {number} z @returns {boolean} Whether a place lies in no house: no grass grows in one, and no tree. */
export const isOutside = (x, z) => !builtAt(x, z);

/** @param {number} x @param {number} z @returns {boolean} Whether blades of grass may grow there: in no house, and not on the Odeon's stone. */
export const isGrown = (x, z) => isOutside(x, z) && !isOdeon(x, z) && !isPlayedOn(x, z);

/**
 * @param {object} land The ground as it is laid.
 * @param {(x: number, z: number) => string} land.surfaceAt What it is of.
 * @param {(x: number, z: number) => number} land.groundAt Its height, metres.
 * @param {object[]} roads The roads of `campusGround`, between which the wood of the staff's quarter stands.
 * @returns {{ furnished: object[], trees: Float32Array, pits: object[], low: object[], climbing: object[], solids: object[], blocks: { x: number, z: number, r: number }[] }} `furnished`: rows for `buildInSquares`, and `solids` what of
 *   them bars the way; `trees`, `pits` and `low` as `plantedPlaces` tells them; `climbing`: what grows on the walls, as `low`; `blocks`: all of it as `createPlacePeople` takes it.
 */
export function standingOn({ surfaceAt, groundAt }, roads) {
  const known = [...ROUNDED, ...avenueLamps(() => 0), ...centerGrounds.lamps, ...wayLamps, ...junctionPosts(() => 0)], // where they stand: how high nobody asks here
    isSoft = (x, z) => !isOdeon(x, z) && isSoil(surfaceAt(x, z)),
    barred = [...plans.flatMap(plan => lowDecks(plan, groundAt)), ...BARE_WITHIN],
    isOpen = (x, z) =>
      isOutside(x, z) &&
      !barred.some(points => insidePolygon(points, x, z)) &&
      !isPlayedOn(x, z) &&
      isSoft(x, z) &&
      !isPlantedHere(x, z) &&
      Math.hypot(x - DRUM.x, z - DRUM.z) > DRUM.r,
    crossed = everyCrossing(),
    placed = [...known, ...EXTRA_BLOCKS],
    byWays = furniture({ standing: [...placed, ...yardPlaces], crossings: crossed, isFree: isOpen, surfaceAt, heightAt: groundAt }),
    furnished = [...byWays, ...EXTRA_ROWS],
    clear = [
      ...[...furnished, ...placed, ...EXTRA_SPOTS].map(({ x, z }) => ({ x, z, r: 2 })),
      ...STOPS.filter(({ flag }) => flag).map(({ flag: { x, z } }) => ({ x, z, r: 3 })),
      ...blocksOf(terraces(), { heightAt: groundAt, room: 1.8 }),
      ...BENCHES.map(({ x, z }) => ({ x, z, r: 2.3 })), // no bough in the lap of who sits there
      ...crossed.map(({ x, z }) => ({ x, z, r: 7 })),
      ...doorsOfCampus().map(({ x, z, nx, nz }) => ({ x: x + nx * 2.2, z: z + nz * 2.2, r: 3.6 })),
      ...thingsByHouses(),
      ...yardPlaces,
      ...RAIL_ROOM,
    ],
    place = { isSoft, roads, houses: [...outlines, ...BARE], things: clear },
    more = quarterPlants(place),
    fillSlopes = (stems, beds) =>
      [MARKET_BANK, EAST_HILL, GATE_WOOD, OFFICE_WOOD, WALK_WOOD, LOWER_BANK, WEST_BANK, EASTERN_VERGE].map(
        ({ rect, tracks = [], ways, ...stand }) => {
          const hedges = beds.filter(({ x, z }) => x >= rect.x0 && x <= rect.x1 && z >= rect.z0 && z <= rect.z1);
          const wood = standWoodsAmong({
            ...place,
            ...stand,
            boughs: BOUGHS,
            roads: [...roads, ...tracks],
            things: [...clear, ...treeStems(stems, { rect, r: 2.6 }), ...hedges.map(({ x, z }) => ({ x, z, r: 1.3 }))],
          });
          // Keep each hedge with its wood so planting another hillside cannot change its colours.
          if (ways) wood.shrubs.push(...plantWays({ ways, isFree: isOpen, clear, seed: SEED }));
          return wood;
        },
      ),
    {
      trees: grown,
      pits,
      low: planted,
    } = plantedPlaces({ surfaceAt, heightAt: groundAt }, { isOpen, seed: SEED, clear, more, fillSlopes }),
    trees = clearOfSigns(grown, furnished.filter(({ kind }) => SIGNS.has(kind)), boughsOf), // prettier-ignore
    low = [...planted, ...gardenShrubs(groundAt, isOpen)].map(cutBySeats),
    solids = solidsOfRows(furnished, { heightAt: groundAt }),
    bedBlocks = ({ names: [name], rows }) =>
      blocksOfPlants(
        Array.from({ length: rows.length / LOW_NUMBERS }, (_, i) => {
          const [x, , z, size, turn] = rows.subarray(i * LOW_NUMBERS);
          return { name, x, z, size, turn };
        }),
      );
  return {
    ...{ furnished, trees, pits, low, solids },
    climbing: creepersOnWalls(groundAt, SEED),
    blocks: [
      ...treeStems(trees, { r: TRUNK }),
      ...known.slice(ROUNDED.length).map(({ x, z }) => ({ x, z, r: POST })),
      ...low.filter(({ names: [plant] }) => !GROUND_COVER.has(plant)).flatMap(bedBlocks),
      ...blocksOf(solidsOfRows(byWays, { heightAt: groundAt }), { heightAt: groundAt }),
      ...EXTRA_BLOCKS, // (which keep the banners and tents of a stand free too)
    ],
  };
}

/**
 * Where nobody is set down in a house or a tree. It is made on the page, of the trees a worker has set out.
 * @param {Float32Array} trees As `standingOn` tells them.
 * @returns {(x: number, z: number, room: number) => boolean} Whether a point is in no house and has no tree within `room` metres.
 */
export function clearOfTrees(trees) {
  const stems = new PointBuckets(treeStems(trees), 8);
  // (the map's outline of the Odeon reaches over its front steps: what stands there is told by its own solids)
  return (x, z, room) => (isOutside(x, z) || isOdeon(x, z)) && !stems.some(x, z, room, stem => Math.hypot(stem.x - x, stem.z - z) < room);
}
