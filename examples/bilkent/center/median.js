/**
 * The planted reservation between the main gate and the lights: a strip of short grass with juniper, barberry and silver shrubs in it, and a cypress now and then.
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
