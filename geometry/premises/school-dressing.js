/**
 * The small things of a house where people learn: what `DRESSINGS.today` gives every room, and with it what a school or a university has in its corridors, its stair houses and its
 * lecture halls: notice boards, benches of three seats, pictures, timetables beside the doors, posters, plants, showcases with what is taught there, padded walls round a hall's rows,
 * and here and there a bag, a cup or a coat that somebody has left. A house tells its own words and things; how thickly all this hangs is the same everywhere.
 *
 * ```js
 * import { SCHOOL_DOORS, schoolDressing } from 'roamwright/geometry/premises/school-dressing.js';
 *
 * const dressing = schoolDressing({
 *     notices: ['Choir\nnew voices\nTuesday 18.00', 'Lost\none grey glove'],
 *     posters: ['Spring concert\nFriday 20.00'],
 *     shows: ['globe', 'microscope', 'wonCup'],
 *   }),
 *   style = { dressing, doors: SCHOOL_DOORS }; // for a plan of `readBuilding`
 * console.log(style.dressing.length);
 * ```
 *
 * @level place
 * @need the corridors, stair houses and lecture halls of a school or a university, hung and furnished as those of a house in use
 * @module
 */
import { DRESSINGS } from './room-dressing.js';

const PAPERS = Object.freeze([0xf3f0e6, 0xe9d9a0, 0xcfe0d6, 0xe7c9bd, 0xc9d7e6]), // of posters and handbills
  PACKS = [0x2e3a4c, 0x5a2f33, 0x3f4a3a, 0x23262b, 0x7a6248], // of the bags somebody has left
  NUMBER = 0x5a5148, // of the storey's number on the wall of a stair house
  CLOTH = 0x6b4238; // of a lecture hall's padded panels

const hangings = ({ notices, number, posterOf }) => [
  { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 11, up: 0.95, told: { wide: 2, texts: notices } },
  { thing: 'beamSeats', at: 'wall', in: 'ways', every: 8, lies: true, told: { count: 3 } },
  { thing: 'framedPicture', at: 'wall', in: 'ways', every: 8, joint: 'middle', up: 1.6, chance: 0.7, told: { wide: 0.7, high: 0.95 } },
  { thing: 'framedPicture', at: 'wall', in: ['office', 'meetingRoom'], every: 5, most: 2, joint: 'middle', up: 1.6, chance: 0.6, told: { wide: 0.6, high: 0.45 } }, // prettier-ignore
  { thing: 'coatRail', at: 'corner', in: ['office', 'meetingRoom', 'laboratory', 'classroom', 'seminarRoom'], beside: 0.25, up: 1.7, most: 1, chance: 0.8, joint: 'top', told: { wide: 0.9 } }, // prettier-ignore
  { thing: 'wallSheet', at: 'door', in: 'ways', leads: 'room', up: 1.17, told: { wide: 0.21, high: 0.297, shows: 'timetable' } }, // under the number: who teaches there and when
  { thing: 'umbrellaStand', at: 'door', in: 'ways', leads: 'out', lies: true, beside: 0.2, most: 1 },
  { thing: 'sortingBins', at: 'wall', in: 'ways', every: 22, most: 2, lies: true, chance: 0.8 },
  {
    thing: 'wallSheet',
    at: 'wall',
    in: 'ways',
    every: 7,
    up: 1.15,
    chance: 0.75,
    told: { wide: 0.42, high: 0.594 },
    oneOf: posterOf,
  },
  // the stair houses: the number of the storey as one comes up, pictures that climb with the flights, what hangs where one turns
  {
    thing: 'wallName',
    at: 'wall',
    in: 'stairs',
    up: 1.75,
    most: 1,
    storey: 'letters',
    told: { letters: { high: 0.55, out: 0.012, color: number } },
  },
  { thing: 'framedPicture', at: 'stair', part: 'landing', joint: 'middle', up: 1.65, told: { wide: 1.3, high: 0.9 } },
  {
    thing: 'framedPicture',
    at: 'stair',
    part: 'flight',
    every: 1.35,
    joint: 'middle',
    up: 1.72,
    chance: 0.85,
    told: { wide: 0.5, high: 0.66 },
  },
  { thing: 'noticeBoard', at: 'stair', part: 'landing', up: 1.02, told: { wide: 1.3, texts: notices } },
  {
    thing: 'wallSheet',
    at: 'stair',
    every: 1.2,
    up: 1.3,
    chance: 0.5,
    told: { wide: 0.3, high: 0.42 },
    oneOf: posterOf,
  },
  { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 1, chance: 0.4, told: { wide: 0.5 } },
  { thing: 'rubberPlant', at: 'corner', in: 'ways', lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'bladePlant', at: 'corner', in: 'ways', lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'parlourPalm', at: 'corner', in: 'ways', lies: true, beside: 0.05, most: 1, chance: 0.3 },
  { thing: 'bladePlant', at: 'corner', in: ['office', 'meetingRoom', 'classroom'], lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'pottedPlant', at: 'corner', in: ['office', 'meetingRoom', 'seminarRoom'], lies: true, beside: 0.02, most: 1, chance: 0.5, told: { wide: 0.4 } }, // prettier-ignore
];

// A lecture hall: padded panels that climb with its rows, so that no word echoes, and over each way out its sign.
const lectureHalls = cloth => [
  { thing: 'exitSign', at: 'door', in: ['lectureRoom'], over: true, up: 0.16 },
  { thing: 'extinguisher', at: 'door', in: ['lectureRoom'], beside: 0.6, most: 1 },
  {
    thing: 'paddedPanel',
    at: 'wall',
    in: ['lectureRoom'],
    every: 1.28,
    up: 1.5,
    told: { wide: 1.19, high: 1.5, thick: 0.05, cloth },
  },
  { thing: 'framedPicture', at: 'wall', in: ['lectureRoom'], every: 9, joint: 'middle', up: 1.75, told: { wide: 0.6, high: 0.8 } },
];

// What somebody has put down for a minute, or for good.
const LEFT_BEHIND = [
  {
    thing: 'dayPack',
    at: 'seat',
    of: ['beamSeats', 'tubChair'],
    chance: 0.07,
    oneOf: { color: PACKS },
  },
  { thing: 'clothBag', at: 'seat', of: ['beamSeats'], chance: 0.04 },
  { thing: 'paperCup', at: 'seat', of: ['beamSeats'], chance: 0.05 },
  { thing: 'coatOver', at: 'seat', of: ['shellChair', 'tabletChair', 'swivelChair'], over: true, chance: 0.12 },
  {
    thing: 'dayPack',
    at: 'seat',
    of: ['shellChair', 'tabletChair'],
    chance: 0.05,
    oneOf: { color: PACKS },
  },
];

// What is taught in the house, in a case of glass.
const showcases = (shows, { every, wide, deep }) =>
  shows.length ? [{ thing: 'showcase', at: 'wall', in: 'ways', every, most: 1, lies: true, told: { wide, deep, holds: shows } }] : [];

/**
 * The rules, what is large before what is small, and after what belongs to the doors and windows of any house.
 *
 * @param {object} [o]
 * @param {string[]} [o.notices] What the papers on its boards say, each its lines parted by `\n`.
 * @param {string[]} [o.posters] What the posters on its walls say, one to a sheet; with none they show pictures and plans.
 * @param {number[]} [o.papers] Of what colours those are, 0xrrggbb.
 * @param {(string | [string, object])[]} [o.shows] What stands in its showcases, things by name; none has no showcase.
 * @param {{ every?: number, wide?: number, deep?: number }} [o.cases] Metres from one showcase to the next along a corridor, and how large each is.
 * @param {number} [o.number] The colour of the storey's number in the stair houses.
 * @param {number} [o.cloth] The cloth of the padded panels in the lecture halls.
 * @param {import('./room-dressing.js').Dressing[]} [o.base] What every room of the house has.
 * @returns {import('./room-dressing.js').Dressing[]} For a house's `style.dressing`.
 */
export function schoolDressing({
  notices = [],
  posters = [],
  papers = PAPERS,
  shows = [],
  cases = {},
  number = NUMBER,
  cloth = CLOTH,
  base = DRESSINGS.today,
} = {}) {
  const along = base.findIndex(({ at }) => at === 'wall'),
    first = along < 0 ? base.length : along;
  return [
    ...base.slice(0, first),
    ...showcases(shows, { every: 20, wide: 1.3, deep: 0.42, ...cases }),
    ...hangings({ notices, number, posterOf: { paper: papers, ...(posters.length && { text: posters }) } }),
    ...lectureHalls(cloth),
    ...base.slice(first),
    ...LEFT_BEHIND,
  ];
}

const STRIP = { peep: [0.14, 0.95, 1.4], kick: 0.26, closer: true };

/** The doors of such a house by what is behind them: a strip of glass to see whether a class goes on, a plate where shoes push it open, slats where air has to come in. For `style.doors`. */
export const SCHOOL_DOORS = Object.freeze({
  ...Object.fromEntries(['classroom', 'seminarRoom', 'computerRoom', 'lectureRoom', 'laboratory', 'library'].map(use => [use, STRIP])),
  washroom: { grille: 0.3, closer: true },
  ...Object.fromEntries(['store', 'plant'].map(use => [use, { grille: 0.45, kick: 0.12, closer: true, handle: 'knob' }])),
  ways: { panes: [1, 2], foot: 0.26, kick: 0.24, closer: true, handle: 'pull' },
});
