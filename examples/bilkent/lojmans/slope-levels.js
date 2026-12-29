/**
 * How high the slope between the staff's houses and the eastern boulevard lies: the great car park twelve metres under the lane of the last houses and eighteen under
 * the boulevard, the yard by the glasshouse six metres over it. Read from photographs, good to about a metre.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';

/** What `holdHeights` takes: lines level or evenly falling, metres over the square. */
export const SLOPE_LEVELS = [
  { line: '277,-621 278,-524', y: [-63.4, -62.4] }, // the great car park, its two sides and its middle
  { line: '314,-618 312,-524', y: [-63.2, -62.2] },
  { line: '296,-620 296,-524', y: [-63.4, -62.4] },
  { line: '292,-520 292,-470', y: [-62.2, -60.6] }, // the smaller one at its south
  { line: '312,-516 310,-476', y: [-62.1, -60.4] },
  { line: '279,-520 280,-492 281,-463', y: [-62.2, -57.4] }, // the road up past the kindergarten
  { line: '281,-463 278,-440 282,-386', y: [-57.4, -55.3] },
  { line: '313,-441 306,-386', y: [-56.2, -55.6] }, // the far side of the yard
  { line: '270,-622 270,-528', y: [-61.6, -60.6] }, // the wooded bank up to the lane of the houses, from its foot
  { line: '259,-624 259,-528', y: [-56, -55] },
  { line: '248,-650 246,-526', y: [-50.8, -49.8] },
  { line: '268,-512 268,-462', y: [-59.4, -57.2] }, // the kindergarten's two long sides
  { line: '250,-512 250,-462', y: [-57.4, -55.4] },
  { line: '240,-512 240,-462', y: [-49, -44.5] },
  { line: '263,-442 262,-398', y: [-55, -54] }, // behind the glasshouse, and the orchard over it
  { line: '252,-442 250,-398', y: [-49, -47.4] },
  { line: '240,-442 240,-398', y: [-41.6, -41] },
  { line: '326,-618 324,-470', y: [-59.4, -56] }, // the foot of the dry hill
  { line: '393,-690 393,-640 397,-579', y: [-53.6, -44.4] }, // the boulevard
  { line: '397,-579 384,-530 354,-454', y: [-44.4, -46.3] },
  { line: '354,-454 329,-388', y: [-46.3, -51] },
].map(({ line, y }) => ({ line: readMapLine(line), y }));
