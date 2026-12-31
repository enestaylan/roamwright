/**
 * The grassy reservation from the main gate to the lights and the paved one on the eastern boulevard.
 * @module
 */
import { plantTreePits } from 'roamwright/geometry/plants/planted-ways.js';
import { nearestOnLine, placesAlong } from 'roamwright/math/plane/along-line.js';
import { MEDIAN_BED, MEDIAN_LOW } from '../data/planting.js';
import { ROUND_ROADS } from '../outskirts.js';

const [out, back] = ['out', 'back'].map(leg =>
  placesAlong(ROUND_ROADS.find(road => road.leg === leg).line, 2)
    .filter(({ x }) => x > MEDIAN_BED.from && x < MEDIAN_BED.to)
    .map(({ x, z }) => [x, z]),
);

/** Its ground, laid under both carriageways, whose kerbs hold it. */
export const medianBed = { surface: 'grass', group: 'paving', colour: MEDIAN_BED.colour, wear: 0.5, seed: 4, points: [...out, ...back] };

/** Its middle and what grows low along it, a way for `plantWays`. */
export const medianWay = {
  line: out.map(([x, z]) => {
    const other = nearestOnLine(back, x, z);
    return [(x + other.x) / 2, (z + other.z) / 2];
  }),
  width: 0,
  plants: MEDIAN_LOW,
};

// Between the turn for 1600. Cadde and the east gate the reservation is paved. Stop on the cross street,
// under its asphalt, so that its kerb and those of the two turns at the hotel cut the two island noses.
const down = ROUND_ROADS.find(road => road.leg === 'south').line,
  up = ROUND_ROADS.find(road => road.leg === 'north').line;
/** Grey pavers inside the pale precast kerbs, under the crossings of flags. */
export const EAST_MEDIAN = {
  points: [...down.filter(([, z]) => z >= -1291), [1399.5, -1.5], ...up.filter(([, z]) => z >= -1309.7)],
  surface: 'setts',
  group: 'paving',
  colour: 0x98948c,
  wear: 0.56,
  seed: 3,
  kerbColour: 0xcac9c4,
  kerbNose: 0.027,
};

// prettier-ignore
const PLANTED = {
  plane: [
    [1242.4,-949,0.57],[1247.25,-813,0.49],[1251.75,-788,0.44],[1270.21,-707,0.69],[1274.79,-687,0.66],
    [1280.51,-662,0.6],[1283.48,-649,0.45],[1288.52,-627,0.44],[1304.58,-553,0.43],[1321.52,-472,0.5],
    [1328.42,-439,0.36],[1345.67,-367,0.39],[1364.71,-289,0.47],[1377.05,-237,0.43],[1395.46,-159,0.41],
  ],
  poplar: [
    [1253.96,-778,1.02],[1263.12,-738,0.88],[1264.95,-730,0.62],
  ],
  silverPoplar: [
    [1261.29,-746,1.08],[1266.78,-722,0.49],
  ],
  ash: [
    [1248.69,-805,0.38],[1256.71,-766,0.5],[1272.04,-699,0.53],[1290.58,-618,0.44],[1301.86,-566,0.41],
    [1308.14,-536,0.37],[1313.15,-512,0.38],[1319.43,-482,0.33],[1326.33,-449,0.41],[1331.02,-427,0.45],
    [1339.08,-394,0.39],[1347.87,-358,0.44],[1353.48,-335,0.54],[1362.76,-297,0.34],[1367.13,-279,0.41],
    [1373.74,-251,0.36],[1386.49,-197,0.43],[1392.39,-172,0.38],[1401.43,-122,0.37],
  ],
};

/** The plane by the shelter, the older poplars opposite the ivy and the younger trees on the climb.
 * Species, sizes and the intervals between the photographed groups are estimates. */
export const MEDIAN_TREES = plantTreePits(PLANTED, size => (size > 0.7 ? 0.59 : 0.42));
