/**
 * What stands along the roads and paths of the campus: the lamps each has, bins, benches, signs, boards with the campus's own words, shelters at the stops. Set out by the engine's rule from
 * each road's class, then the places that street view shows.
 * @module
 */
import { furnishWays } from 'roamwright/geometry/towns/furnished-ways.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { PATHS } from './data/map.js';
import { PRECINCT } from './levels.js';
import { ROUND_ROADS, roadSheet } from './outskirts.js';
import { classOf, roadAt } from './road-looks.js';
import { LOT_LAMPS } from './roads.js';
import { OTHER_STOPS, campusSigns } from './signs.js';

const CONCRETE = 0xa6a29a, // of the masts along the roads
  BLACK = 0x3d4143, // iron as it looks by day
  GREEN = 0x2f5a3c,
  SEEN = 620; // metres from the square within which roads are furnished

const lamp = more => ({ kind: 'roadLamp', colour: CONCRETE, every: 30, side: 1, ...more }),
  bin = more => ({ kind: 'postBin', colour: GREEN, every: 85, loose: 0.35, ...more }),
  TWIN = lamp({ side: 'median', arms: 2, up: 9.6, arm: 1.9, bend: 'straight', every: 32 }),
  KERB_LAMP = lamp({ back: 2.7, up: 9, arm: 2, bend: 'straight' }),
  noStopping = more => ({ kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', ...more }),
  // behind a pavement of the class's breadth
  THINGS = {
    west: [TWIN, bin({ back: 2.6 }), noStopping({ back: 2.5 })],
    southWest: [TWIN, lamp({ back: 2.6, every: 34, up: 7 }), bin({ back: 2.6 })],
    eighth: [TWIN, bin({ back: 2.7, every: 60 }), noStopping({ back: 2.6 }), { kind: 'bench', every: 75, loose: 0.4, back: 3 }],
    ridge: [lamp({ back: 2.2, bend: 'straight', arm: 2 }), bin({ back: 2.2, every: 60, side: -1 }), noStopping({ back: 2.2, every: 60, side: -1 })], // prettier-ignore
    grove: [lamp({ side: -1, back: 2.2, bend: 'straight', arm: 2 }), bin({ side: -1, back: 2.2 }), noStopping({ back: 0.5 })],
    homes: [lamp({ back: 2.4 }), bin({ back: 2.4, side: -1, every: 60 }), noStopping({ back: 2.4, side: -1 })],
    inner: [lamp({ side: -1, back: 0.6 }), bin({ back: 2.2 }), noStopping({ side: -1, back: 0.6 })],
    outer: [lamp({ side: -1, back: 0.6, every: 34 }), bin({ back: 2.2, every: 120 })],
  },
  // the walks: white globes on black posts, two by two on the library's green, low lamps under a dish on the slope east of Marmara
  GLOBE = { kind: 'globe', colour: BLACK, every: 21, side: 0, back: 0.55 },
  SEATS = [{ kind: 'bench', every: 38, side: 0, loose: 0.4, back: 0.75, chance: 0.8 }, { ...bin({ every: 52, side: 0, back: 0.45 }) }],
  WALKS = {
    green: [{ ...GLOBE, globes: 2, up: 3.7 }, ...SEATS],
    slope: [{ kind: 'dishLamp', every: 24, side: 0, back: 0.55 }, bin({ every: 80, side: 0, back: 0.45 })],
    plaza: [{ kind: 'bandLamp', every: 16, side: 0, back: 0.55 }, ...SEATS],
    middle: [GLOBE, ...SEATS],
    homes: [{ ...GLOBE, round: 0.17, globes: 2, up: 3.3, every: 28 }, bin({ every: 90, side: 0, back: 0.45 })],
  };

function walkClass([x, z]) {
  if (x > 60 && x < 125 && z > -215 && z < -125) return 'plaza';
  if (x > 140 && z > -330 && z < 20) return 'slope';
  if (z > -330 && z < -40) return 'green';
  return z < -400 || z > 400 ? 'homes' : 'middle';
}

const isNear = line => line.some(([x, z]) => Math.hypot(x + 30, z - 60) < SEEN);

// Beside the nearest road, `back` metres behind the kerb on the side a place lies on, and looking at the road.
function besideRoad([x, z], back) {
  const here = roadAt(x, z, 14);
  if (!here) return null;
  const { isOnRoad } = roadSheet(),
    hand = (x - here.x) * here.over[0] + (z - here.z) * here.over[1] < 0 ? -1 : 1,
    out = [here.over[0] * hand, here.over[1] * hand];
  let off = here.half - 0.5;
  while (off < here.half + 5 && isOnRoad(here.x + out[0] * off, here.z + out[1] * off)) off += 0.1;
  if (off >= here.half + 5) return null;
  return { x: here.x + out[0] * (off + back), z: here.z + out[1] * (off + back), ax: -out[1], az: out[0] };
}

const FORM = {
  long: 4.2,
  deep: 1.5,
  high: 2.35,
  roof: 'arched',
  cover: [0.72, 0.74, 0.72],
  poster: false,
  paint: [0.012, 0.07, 0.04],
  plate: [0.75, 0.2, 0.015],
};

/**
 * All that stands along roads and paths.
 *
 * @param {object} o
 * @param {{ x: number, z: number }[]} o.standing What stands there already (`things.js`).
 * @param {object[]} o.crossings Where people cross the roads.
 * @param {(x: number, z: number) => boolean} o.isFree Whether a thing may stand there: on grass or earth, outside every house.
 * @returns {object[]} Rows for `buildInSquares`.
 */
export function furniture({ standing, crossings, isFree }) {
  const { isOnRoad } = roadSheet(),
    lots = LOT_LAMPS.map(({ x, z, way: [wx, wz] }) => ({ kind: 'roadLamp', arms: 2, bend: 'straight', up: 8.6, arm: 1.5, colour: 0xa9abaa, x, z, ax: wz, az: -wx, pick: 0.6 })), // prettier-ignore
    stops = OTHER_STOPS.flatMap(at => {
      const spot = besideRoad(at, 3);
      return spot && isFree(spot.x, spot.z) ? [{ kind: 'stop', pick: 0.5, ...FORM, ...spot }] : [];
    }),
    known = campusSigns({ isFree, isOnRoad, crossings }),
    placed = [...lots, ...stops, ...known],
    clear = [...crossings.map(({ x, z }) => ({ x, z, r: 6 })), ...stops.map(({ x, z }) => ({ x, z, r: 5 }))],
    roads = ROUND_ROADS.filter(road => classOf(road) && isNear(road.line)),
    byRoads = furnishWays({
      ways: roads.map(road => ({ ...road, things: THINGS[classOf(road)] })),
      ...{ isOnRoad, isFree, clear, standing: [...standing, ...placed], seed: 31 },
    }),
    // the broad roads have their masts in the island; where there is none they stand behind the pavement
    byKerb = furnishWays({
      ways: roads.filter(road => THINGS[classOf(road)].includes(TWIN)).map(road => ({ ...road, things: [KERB_LAMP] })),
      clear: [...clear, ...byRoads.filter(({ kind }) => kind === 'roadLamp').map(({ x, z }) => ({ x, z, r: 22 }))],
      ...{ isOnRoad, isFree, standing: [...standing, ...placed, ...byRoads], seed: 32 },
    });
  const ways = PATHS.map(({ line, ...row }) => ({ ...row, line: readMapLine(line) }))
    .filter(({ line, width }) => width >= 1.6 && isNear(line) && !line.every(point => insidePolygon(PRECINCT, ...point)))
    .map(way => ({ ...way, things: WALKS[walkClass(way.line[way.line.length >> 1])] }));
  return [
    ...placed,
    ...byRoads,
    ...byKerb,
    ...furnishWays({
      ...{ ways, clear, seed: 57 },
      isFree: (x, z) => !isOnRoad(x, z) && isFree(x, z),
      standing: [...standing, ...placed, ...byRoads, ...byKerb],
    }),
  ];
}
