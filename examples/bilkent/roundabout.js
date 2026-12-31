/**
 * The small roundabout on 1598 above the dormitories (south-middle/118): a domed bed of pale pavers with a ring of dry earth round the foot of its mast, a pale kerb, and a yellow ring painted
 * a step out from it.
 *
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { insidePolygon, polygonArea } from 'roamwright/math/plane/polygon.js';

const MIDDLE = [-171.5, 346.4],
  BED = 2.9, // metres from its middle to the kerb
  EARTH = [1.8, 0.78], // the ring of it, from and to
  PAINTED = 3.75, // from its middle to the middle of the yellow ring
  WIDE = 5.6, // as far out as the asphalt is told here: under the roads that run round it
  DOME = { crown: [...MIDDLE, 1, 0, 0, BED, 0.28] },
  PALE = { surface: 'setts', seed: 8, colour: 0xd9d1c4, wear: 0.55, group: 'paving', edge: false, ...DOME },
  RIM = { width: 0.08, rise: 0.02, surface: 'granite', colour: 0xb9b2a8, wear: 0.5 };

const arc = (radius, from, to) =>
  Array.from({ length: 25 }, (_, i) => {
    const turn = from + ((to - from) * i) / 24;
    return [MIDDLE[0] + Math.cos(turn) * radius, MIDDLE[1] + Math.sin(turn) * radius];
  });

/** The asphalt between the ways round it and its kerb, in two halves that reach over each other: the ways of the map leave twice as broad a bed. */
export const ROUNDABOUT_LOTS = [0, Math.PI].map(from => [...arc(WIDE, from, from + 3.3), ...arc(BED, from + 3.3, from)]);

/** @param {number[][]} line A closed kerb of the road sheet, metres. @returns {boolean} Whether it goes round this bed. */
export const isRoundabout = line => polygonArea(line) < 0 && insidePolygon(line, ...MIDDLE);

/** The kerb round it: paler than along the roads. */
export const ROUNDABOUT_KERB = { colour: 0xcdbfb2 };

/** What it is laid with, areas for `layGround`. */
export const ROUNDABOUT_BED = [
  { ...PALE, points: roundOutline(...MIDDLE, BED + 0.1) },
  { surface: 'soil', colour: 0xb08d63, wear: 0.75, points: roundOutline(...MIDDLE, EARTH[0]), edge: RIM, ...DOME },
  { ...PALE, points: roundOutline(...MIDDLE, EARTH[1]), edge: RIM },
];

/**
 * @param {object} paint How a line lies and looks on that asphalt, for `roadMarks`.
 * @returns {object[]} The painted ring.
 */
export const roundaboutRing = paint =>
  roadMarks([{ ...paint, line: [...roundOutline(...MIDDLE, PAINTED), roundOutline(...MIDDLE, PAINTED)[0]], width: 0.28 }]);
