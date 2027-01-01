/**
 * What stands along the roads and paths of the campus: the lamps each has, bins, benches, signs, boards with the campus's own words, shelters at the stops. Set out by the engine's rule from
 * each road's class, then the places that street view shows.
 * @module
 */
import { DISHES } from './around/west-bank.js';
import { islandLamps } from './gate-circle-ground.js';
import { groundBearing } from 'roamwright/geometry/towns/feet-on-ground.js';
import { furnishWays } from 'roamwright/geometry/towns/furnished-ways.js';
import { besideWay } from 'roamwright/geometry/towns/way-places.js';
import { signsAstray } from 'roamwright/geometry/towns/stands-right.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { placesAlong } from 'roamwright/math/plane/along-line.js';
import { BUS_STOPS } from './data/mosque-way.js';
import { GUARD_RAIL, WORKS_ENTRIES } from './data/dry-ground.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { SAPLINGS } from './center/library-bed.js';
import { isSoil, isSwept } from './ground.js';
import { RESEARCH_PATHS } from './data/map.js';
import { PRECINCT } from './levels.js';
import { TERRACE_FITTINGS } from './data/food-terrace.js';
import { COURT_FITTINGS } from './data/sports-garden.js';
import { STREET_THINGS } from './lojmans/street-things.js';
import { BY_ROADS, BY_WALKS, LOT_LAMP, MASTS_AT_KERB, NORTH_DRIVES, RESEARCH_FURNITURE, SHELTER } from './data/furniture.js';
import { ROUND_ROADS, roadSheet } from './outskirts.js';
import { classOf, isOfStaff } from './road-looks.js';
import { LOT_LAMPS } from './roads.js';
import { OTHER_STOPS, campusSigns } from './signs.js';
import { STAFF_LAMPS } from './staff-quarter.js';
import { MESCIT } from './stops.js';
import { WALKS } from './walks.js';
import { RAIL_ROOM } from './way-rails.js';

const SEEN = 620, // metres from the square within which roads are furnished
  LIT = 18; // metres round a road's lamp within which no globe stands on the pavement

function walkClass([x, z]) {
  if (x > 60 && x < 125 && z > -215 && z < -125) return 'plaza';
  if (x > 140 && z > -330 && z < 20) return 'slope';
  if (z > -330 && z < -40) return 'green';
  return z < -400 || z > 400 ? 'homes' : 'middle';
}

const isNear = line => line.some(([x, z]) => Math.hypot(x + 30, z - 60) < SEEN || isOfStaff([x, z]));

/**
 * All that stands along roads and paths.
 *
 * @param {object} o
 * @param {{ x: number, z: number }[]} o.standing What stands there already (`things.js`).
 * @param {object[]} o.crossings Where people cross the roads.
 * @param {(x: number, z: number) => boolean} o.isFree Whether a thing may stand there: on grass or earth, outside every house.
 * @param {(x: number, z: number) => string} o.surfaceAt The laid surface, including ramps beside parking bays.
 * @param {((x: number, z: number) => number) | null} [o.heightAt] The ground's height, metres: nothing then stands over the edge of a terrace.
 * @returns {object[]} Rows for `buildInSquares`.
 */
export function furniture({ standing, crossings, isFree, surfaceAt, heightAt = null }) {
  const { isOnRoad } = roadSheet(),
    bearing = heightAt ? groundBearing({ heightAt }) : row => row,
    isWay = (x, z) => isOnRoad(x, z) || !isSoil(surfaceAt(x, z)),
    isGround = (x, z) => !isOnRoad(x, z) && isFree(x, z),
    onGround = rows => rows.map(row => bearing(row, isGround)).filter(Boolean),
    lots = LOT_LAMPS.filter(({ x, z }) => !isSwept(surfaceAt(x, z))).map(({ x, z, way: [wx, wz] }) => ({
      ...LOT_LAMP,
      x,
      z,
      ax: wz,
      az: -wx,
    })),
    // those by the mosque have slabs of their own
    stops = [...OTHER_STOPS.map(at => [at, isFree]), ...readMapLine(BUS_STOPS).map(at => [at, () => true])].flatMap(([at, isRoom]) => {
      const spot = besideWay(ROUND_ROADS, at, { back: 3, isOnRoad });
      return spot && isRoom(spot.x, spot.z) ? [{ kind: 'stop', pick: 0.5, ...SHELTER, ...spot }] : [];
    }),
    known = campusSigns({ isFree, isOnRoad, isWay, crossings }),
    // The short stop by the lawn has a paved base and a twin-arm mast to its right.
    mast = { ...LOT_LAMP, x: 201.6, z: 142.2, ax: MESCIT.ax, az: MESCIT.az, up: 9.6 },
    // One silver three-arm mast at the centre of the small roundabout (south-middle/118).
    island = { ...LOT_LAMP, x: -171.5, z: 346.4, ax: 0.8, az: -0.6, arms: 3, up: 8.25, colour: 0xdadfe2, headColour: 0x353435 },
    placed = [
      island,
      ...islandLamps,
      // The island between the aisles of 1598 is raised above the asphalt (north/33).
      { ...LOT_LAMP, x: 239.57, z: -146.01, ax: 0.866, az: -0.5 },
      { ...LOT_LAMP, x: 260.62, z: -158.16, ax: 0.866, az: -0.5 },
      ...onGround([
        ...DISHES,
        ...lots,
        ...stops,
        MESCIT,
        mast,
        ...known,
        ...STREET_THINGS,
        ...COURT_FITTINGS,
        ...TERRACE_FITTINGS,
        ...NORTH_DRIVES,
        ...RESEARCH_FURNITURE,
      ]),
    ],
    // The adjoining road can put a mast in the same island. Its staked trees stand before any more furniture.
    occupied = [...standing, ...placed, ...SAPLINGS],
    clear = [
      ...RAIL_ROOM,
      ...WORKS_ENTRIES.flatMap(({ points }) => points.map(([x, z]) => ({ x, z, r: 2 }))),
      ...placesAlong(GUARD_RAIL.line, 2).map(({ x, z }) => ({ x, z, r: 1.5 })),
      ...crossings.map(({ x, z }) => ({ x, z, r: 6 })),
      ...[...stops, MESCIT, island].map(({ x, z }) => ({ x, z, r: 5 })),
    ],
    roads = ROUND_ROADS.filter(road => classOf(road) && isNear(road.line)),
    byRoads = furnishWays({
      ways: roads.map(road => ({ ...road, things: BY_ROADS[classOf(road)] })),
      ...{ isOnRoad, isFree, clear, heightAt, standing: occupied, seed: 31 },
    }).filter(row => !signsAstray([row], { isWay }).length),
    // the broad roads have their masts in the island; where there is none they stand behind the pavement
    byKerb = furnishWays({
      ways: roads
        .filter(road => BY_ROADS[classOf(road)].some(({ side }) => side === 'median'))
        .map(road => ({ ...road, things: MASTS_AT_KERB })),
      clear: [...clear, ...byRoads.filter(({ kind }) => kind === 'roadLamp').map(({ x, z }) => ({ x, z, r: 22 }))],
      ...{ isOnRoad, isFree, heightAt, standing: [...occupied, ...byRoads], seed: 32 },
    });
  const masts = [...byRoads, ...byKerb].filter(({ kind }) => kind === 'roadLamp'),
    globes = onGround(
      STAFF_LAMPS.filter(([x, z]) => !masts.some(mast => Math.hypot(mast.x - x, mast.z - z) < LIT)).map(([x, z, ax, az]) => ({
        ...{ kind: 'globe', colour: 0x5d6563, up: 4.4, x, z, ax, az, pick: 0.5 },
      })),
    ),
    ways = WALKS.filter(way => !RESEARCH_PATHS.includes(way))
      .map(({ line, ...row }) => ({ ...row, line: readMapLine(line) }))
      .filter(({ line, width }) => width >= 1.6 && isNear(line) && !line.every(point => insidePolygon(PRECINCT, ...point)))
      .map(way => ({ ...way, things: BY_WALKS[walkClass(way.line[way.line.length >> 1])] }));
  return [
    ...placed,
    ...byRoads,
    ...byKerb,
    ...globes,
    ...furnishWays({
      ...{ ways, clear, heightAt, seed: 57 },
      isFree: isGround,
      standing: [...occupied, ...byRoads, ...byKerb, ...globes],
    }),
  ];
}
