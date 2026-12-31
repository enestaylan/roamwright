/**
 * Ankuva shopping galleries. Metres from the north-west of the building plan.
 * @module
 */

import { bowlingSize } from 'roamwright/geometry/props/bowling-lanes.js';

/** The raised letters on the south wall in around/24 and 79. */
export const LETTERING = { thing: 'wallName', capitals: false, of: 'glow', stroke: 0.2, out: 0.07 };

/** The timber brow and lettering above the first pair of cases in inside/120. */
export const JEWELLER = { dark: 0x301e20, pale: 0xf3e7d2, frontDepth: 0.14, sign: 'BİLKENT KUYUMCULUK' };

/** Estimated division of the north service bay behind the stair on each shopping floor. */
export const LOBBY = {
  wide: 18,
  line: 8.4,
  partition: 89.2,
  doors: [
    { sign: 'Kadın', suffix: 'Women', x: 82 },
    { sign: 'Erkek', suffix: 'Men', x: 95 },
  ],
};

/** Rollhouse, inside/122. Positions inferred from the four lanes between pillars. */
export const BOWLING = {
  back: 9.92,
  height: 4,
  played: [6, 16],
  edge: 34.8,
  groups: [30.4, 38.24, 46.08, 53.92, 61.76, 69.6],
  posts: [34.32, 42.16, 50, 57.84, 65.68],
};

const { deep, wide } = bowlingSize();
/** Centres of the pairs at the foul line, shared by the floor and the players. */
export const PAIRS = BOWLING.groups.flatMap(x => [x - wide / 2, x + wide / 2]),
  FOUL = BOWLING.back + deep;

/** Table types from the venue photographs. The number and order are estimates. */
export const BILLIARDS = {
  first: 29.3,
  pitch: 4.6,
  games: [
    'snookerTable',
    'caromTable',
    'caromTable',
    'poolTable',
    'poolTable',
    'snookerTable',
    'poolTable',
    'caromTable',
    'poolTable',
    'snookerTable',
  ],
};
