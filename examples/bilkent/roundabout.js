/**
 * The small roundabout on 1598 above the dormitories (south-middle/118): a domed bed of pale pavers with a ring of dry earth round the foot of its mast, a pale kerb, and a yellow ring painted
 * a step out from it.
 *
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { roadMarks } from 'roamwright/geometry/ground/road-marks.js';
import { KERB_STONES } from 'roamwright/geometry/builder/city-surface.js';

const MIDDLE = [-171.5, 346.4],
  BED = 2.9, // metres from its middle to the kerb
  EARTH = [1.8, 0.78], // the ring of it, from and to
  PAINTED = 3.75, // from its middle to the middle of the yellow ring
  WIDE = 5.6, // as far out as the asphalt is told here: under the roads that run round it
  // (it ends within the stone of the kerb, or a slit stays open between them)
  DOME = { crown: [...MIDDLE, 1, 0, 0, BED - 0.19, 0.28] },
  PALE = { surface: 'setts', seed: 8, colour: 0xd4c7b4, wear: 0.55, group: 'paving', ...DOME },
  RIM = { width: 0.08, rise: 0.02, surface: 'granite', colour: 0xb9b2a8, wear: 0.5 };

/** The asphalt under it, for the ways of the map leave a hole twice as broad as the bed. */
export const ROUNDABOUT_LOT = roundOutline(...MIDDLE, WIDE);

/** What it is laid with, areas for `layGround` that come after the asphalt; its kerb is paler than those along the roads. */
export const ROUNDABOUT_BED = [
  {
    ...PALE,
    points: roundOutline(...MIDDLE, BED),
    edge: { width: 0.18, surface: 'granite', colour: 0xe2d5cc, wear: 0.5, seed: KERB_STONES },
  },
  { surface: 'soil', colour: 0xb99a7e, wear: 0.75, points: roundOutline(...MIDDLE, EARTH[0]), edge: RIM, ...DOME },
  { ...PALE, points: roundOutline(...MIDDLE, EARTH[1]), edge: RIM },
];

/**
 * @param {object} paint How a line lies and looks on that asphalt, for `roadMarks`.
 * @returns {object[]} The painted ring.
 */
export const roundaboutRing = paint =>
  roadMarks([{ ...paint, line: [...roundOutline(...MIDDLE, PAINTED), roundOutline(...MIDDLE, PAINTED)[0]], width: 0.28 }]);
