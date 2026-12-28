/** The streets of the square as those who drive and those who walk know them: lanes, lights, and the ways along the kerbs. @module */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { footWays, mapCrossings } from 'roamwright/geometry/towns/foot-ways.js';
import { planStreets } from 'roamwright/geometry/towns/street-plan.js';
import { defineCityVehicles } from 'roamwright/geometry/vehicles/vehicle-kinds.js';
import { BLOCKS, CROSSINGS, PLAZAS, STREETS } from './map.js';
import { vehicles } from './vehicles.js';

// Even streets run east, odd ones west; the map's lines all run from east to west or the other way about.
const EAST = { '42nd Street': null, '43rd Street': false, '44th Street': true, '45th Street': false, '46th Street': true, '47th Street': false, '48th Street': true }, // prettier-ignore
  REACH = { x0: -290, x1: 290, z0: -300, z1: 290 }, // metres: what is driven on
  // Broadway is for people on foot here; where it lies apart from the avenue it still stops the streets
  ON_FOOT = ['36,-200 28,-128', '13,-116 -5,-42', '-12,48 -36,124', '-46,114 -64,192'],
  PAVEMENT = 2.4,
  CROWDED = { near: 5, side: 1, reach: 235 };

const inside = ([x, z]) => x > REACH.x0 && x < REACH.x1 && z > REACH.z0 && z < REACH.z1;

const lineOf = ({ name, line }) => {
  const points = readMapLine(line).filter(inside),
    isEast = points.at(-1)[0] > points[0][0];
  return EAST[name] === undefined || EAST[name] === null || EAST[name] === isEast ? points : points.reverse();
};
const driven = STREETS.filter(({ name }) => name === 'Seventh Avenue' || name in EAST).map(street => ({
  points: lineOf(street),
  ...(street.name === 'Seventh Avenue'
    ? { kind: 'avenue', oneWay: true, lanes: 4, laneWidth: 3.1, parking: 1.45, aside: 1.1, pavement: PAVEMENT }
    : street.name === '42nd Street'
      ? { kind: 'avenue', lanes: 4, laneWidth: 3.2, parking: 1.6, pavement: PAVEMENT }
      : { kind: 'street', oneWay: true, lanes: 1, laneWidth: 4.2, parking: (street.width - 4.2) / 2, signals: true, pavement: PAVEMENT }),
}));

defineCityVehicles(vehicles);

const groundAt = createOutlineField([...BLOCKS, ...PLAZAS].map(readMapLine)),
  crossings = CROSSINGS.map(readMapLine);

/** What `planStreets` makes of the avenue, the streets over it and Broadway: legs, corners and lights. */
export const plan = planStreets({
  lines: [...driven, ...ON_FOOT.map(line => ({ points: readMapLine(line), kind: 'lane', lanes: 0, pavement: 1 }))],
  cornerRadius: 2,
});
const ids = mapCrossings(plan, crossings);

// The middle of each plaza, for those who walk over it and not along its kerb.
const OVER = [
  { line: '20,-152 14,-120 12,-92', width: 9 },
  { line: '27,-150 33,-118 30,-94 24,-83', width: 12 },
  { line: '57,-114 38,-84', width: 6 },
  { line: '5,-74 0,-44 -8,-18 -12,-12', width: 9 },
  { line: '17,-64 4,-38 -8,-18', width: 9 },
  { line: '2,20 -8,48 -19,76', width: 8 },
  { line: '-6,26 -19,54 -24,72', width: 9 },
  { line: '-27,98 -38,124 -52,144', width: 12 },
  { line: '-44,98 -54,120 -56,142', width: 8 },
  { line: '-62,160 -66,184 -72,214 -76,222', width: 10 },
];

/** @param {number} x Metres. @param {number} z @returns {boolean} Whether it is a pavement or a plaza, not a road. */
export const isOnFoot = (x, z) => groundAt(x, z) >= 0;

/** Where one walks. */
export const ways = [
  ...footWays({
    blocks: [...BLOCKS, PLAZAS[0]].map(readMapLine),
    over: OVER.map(({ line, width }) => ({ line: readMapLine(line), width, crowded: CROWDED.near })),
    ...{ crossings, ids },
    within: { x: -5, z: 10, r: CROWDED.reach },
  }),
];
