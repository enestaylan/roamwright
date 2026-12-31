/**
 * What hangs on the walls of a house where many live: curtains and radiators at every window, a plate beside each door, notices and extinguishers along the corridors.
 *
 * ```js
 * import { residenceDressing } from 'roamwright/geometry/premises/residence-dressing.js';
 *
 * const style = { dressing: residenceDressing({ curtain: 0x9c2f2a, notices: ['Quiet hours\n23.00 - 07.00'] }) };
 * ```
 *
 * @level place
 * @need the small things of a student residence, a hostel or a boarding house
 * @module
 */
import { DRESSINGS } from './room-dressing.js';

const LEAVES_OUT = new Set([
    'windowBlind',
    'cardReader',
    'wasteBin',
    'hungProjector',
    'airUnit',
    'wireDuct',
    'roundSpeaker',
    'wallSheet',
    'pegRail',
  ]),
  SHARED = ['sharedKitchen', 'eatingRoom', 'laundry', 'studyHall', 'televisionRoom'];

/**
 * @param {object} [o]
 * @param {number} [o.curtain=0xe9e6dd] The cloth of the bedrooms' curtains.
 * @param {string[]} [o.notices=[]] What is written on the sheets along the corridors, lines parted by `\n`; none without.
 * @param {number} [o.every=11] Metres of corridor from one such sheet to the next.
 * @returns {import('./room-dressing.js').Dressing[]} For `style.dressing`.
 */
export const residenceDressing = ({ curtain = 0xe9e6dd, notices = [], every = 11 } = {}) => [
  {
    thing: 'curtain',
    at: 'window',
    in: ['bedroom'],
    fits: 0.98,
    joins: 0.7,
    each: 4.5,
    least: 0.6,
    up: 0.1,
    height: 'long',
    behind: 0.42,
    told: { cloth: curtain },
    varies: { drawn: [0.6, 0.95] },
  },
  { thing: 'windowBlind', at: 'window', in: SHARED, fits: 1.04, each: 2, up: 0.05, varies: { drawn: [0, 0.35] } },
  { thing: 'hoseCabinet', at: 'wall', in: 'ways', every: 26, up: 0.75 },
  ...DRESSINGS.today.filter(({ thing }) => !LEAVES_OUT.has(thing)),
  { thing: 'pegRail', at: 'wall', in: ['bedroom'], bare: 1.4, most: 1, up: 1.6, chance: 0.5, told: { wide: 0.7 } },
  { thing: 'coatOver', at: 'seat', in: ['bedroom'], of: ['swivelChair'], over: true, chance: 0.25 },
  ...(notices.length
    ? [
        {
          thing: 'wallSheet',
          at: 'wall',
          in: 'ways',
          every,
          up: 1.15,
          chance: 0.6,
          told: { wide: 0.42, high: 0.594 },
          oneOf: { text: notices },
        },
      ]
    : []),
];
