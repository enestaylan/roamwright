/**
 * The grassy reservation from the main gate to the lights and the paved one on the eastern boulevard.
 * @module
 */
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
export const EAST_MEDIAN = {
  points: [...down.filter(([, z]) => z >= -1291), [1399.5, -1.5], ...up.filter(([, z]) => z >= -1309.7)],
  surface: 'setts',
  group: 'paving',
  colour: 0x999998,
  wear: 0.56,
  seed: 3,
  kerbColour: 0xcac9c4,
  kerbNose: 0.027,
};
