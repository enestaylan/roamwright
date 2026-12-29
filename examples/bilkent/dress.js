/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { DRESSINGS } from 'roamwright/geometry/premises/room-dressing.js';
import { COMMON, POSTERS } from './notices.js';

const TODAY = DRESSINGS.today,
  ALONG = TODAY.findIndex(({ at }) => at === 'wall');
const PAPERS = [0xf3f0e6, 0xe9d9a0, 0xcfe0d6, 0xe7c9bd, 0xc9d7e6];
// What stands and hangs in the corridors of a university besides what every house has: notices, benches of three seats, pictures of the students' own.
const corridors = own => [
  { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 11, up: 0.95, told: { wide: 2, texts: [...own, ...COMMON] } },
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
    oneOf: { text: POSTERS, paper: PAPERS },
  },
  // the stair houses: the number of the storey as one comes up, pictures that climb with the flights, what hangs where one turns
  {
    thing: 'wallName',
    at: 'wall',
    in: 'stairs',
    up: 1.75,
    most: 1,
    storey: 'letters',
    told: { letters: { high: 0.55, out: 0.012, color: 0x5a5148 } },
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
  { thing: 'noticeBoard', at: 'stair', part: 'landing', up: 1.02, told: { wide: 1.3, texts: [...own, ...COMMON] } },
  {
    thing: 'wallSheet',
    at: 'stair',
    every: 1.2,
    up: 1.3,
    chance: 0.5,
    told: { wide: 0.3, high: 0.42 },
    oneOf: { text: POSTERS, paper: PAPERS },
  },
  { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 1, chance: 0.4, told: { wide: 0.5 } },
  { thing: 'rubberPlant', at: 'corner', in: 'ways', lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'bladePlant', at: 'corner', in: 'ways', lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'parlourPalm', at: 'corner', in: 'ways', lies: true, beside: 0.05, most: 1, chance: 0.3 },
  { thing: 'bladePlant', at: 'corner', in: ['office', 'meetingRoom', 'classroom'], lies: true, beside: 0.1, most: 1, chance: 0.4 },
  { thing: 'pottedPlant', at: 'corner', in: ['office', 'meetingRoom', 'seminarRoom'], lies: true, beside: 0.02, most: 1, chance: 0.5, told: { wide: 0.4 } }, // prettier-ignore
];

// A lecture hall: padded panels that climb with its rows, so that no word echoes, and over each way out its sign.
const HALLS = [
  { thing: 'exitSign', at: 'door', in: ['lectureRoom'], over: true, up: 0.16 },
  { thing: 'extinguisher', at: 'door', in: ['lectureRoom'], beside: 0.6, most: 1 },
  {
    thing: 'paddedPanel',
    at: 'wall',
    in: ['lectureRoom'],
    every: 1.28,
    up: 1.7,
    told: { wide: 1.18, deep: 1.25, thick: 0.035, cloth: 0x6b4238 },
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
    oneOf: { color: [0x2e3a4c, 0x5a2f33, 0x3f4a3a, 0x23262b, 0x7a6248] },
  },
  { thing: 'clothBag', at: 'seat', of: ['beamSeats'], chance: 0.04 },
  { thing: 'paperCup', at: 'seat', of: ['beamSeats'], chance: 0.05 },
  { thing: 'coatOver', at: 'seat', of: ['shellChair', 'tabletChair', 'swivelChair'], over: true, chance: 0.12 },
  {
    thing: 'dayPack',
    at: 'seat',
    of: ['shellChair', 'tabletChair'],
    chance: 0.05,
    oneOf: { color: [0x2e3a4c, 0x5a2f33, 0x3f4a3a, 0x23262b] },
  },
];

const STRIP = { peep: [0.14, 0.95, 1.4], kick: 0.26, closer: true };

// What a department shows of itself in its halls and corridors: a showcase with its own things.
const shown = holds =>
  holds.length
    ? [{ thing: 'showcase', at: 'wall', in: 'ways', every: 20, most: 1, lies: true, told: { wide: 1.3, deep: 0.42, holds } }]
    : [];

/**
 * The small things of a house in which something of its own is taught.
 *
 * @param {string[]} own Notices of its own, for its boards.
 * @param {(string | [string, object])[]} [holds] What stands in its showcases.
 * @returns {object[]} A `dressing`: what is large before what is small, and after what belongs to the doors and windows.
 */
const dressingOf = (own, holds = []) => [
  ...TODAY.slice(0, ALONG),
  ...shown(holds),
  ...corridors(own),
  ...HALLS,
  ...TODAY.slice(ALONG),
  ...LEFT_BEHIND,
];

/** What a house's `style` says so that its rooms have what every room of a university has: switches, sockets, blinds, radiators, plates, detectors, signs. The
 *  plates say in the house's own language what a room is for. */
export const DRESSED = {
  dressing: dressingOf([]),
  // by what is behind it: a strip of glass to see whether a class goes on, a plate where shoes push it open, slats where air has to come in
  doors: {
    ...Object.fromEntries(['classroom', 'seminarRoom', 'computerRoom', 'lectureRoom', 'laboratory', 'library'].map(use => [use, STRIP])),
    washroom: { grille: 0.3, closer: true },
    ...Object.fromEntries(['store', 'plant'].map(use => [use, { grille: 0.45, kick: 0.12, closer: true, handle: 'knob' }])),
    ways: { panes: [1, 2], foot: 0.26, kick: 0.24, closer: true, handle: 'pull' },
  },
  called: {
    classroom: 'Derslik',
    seminarRoom: 'Seminer Odası',
    computerRoom: 'Bilgisayar Laboratuvarı',
    laboratory: 'Laboratuvar',
    lectureRoom: 'Amfi',
    office: 'Öğretim Üyesi',
    waitingRoom: 'Bekleme',
    examinationRoom: 'Muayene Odası',
    meetingRoom: 'Toplantı Odası',
    washroom: 'Tuvalet',
    store: 'Depo',
    plant: 'Teknik Servis',
    library: 'Kitaplık',
    kitchen: 'Mutfak',
  },
};

/**
 * The same for a house of one department, with its own notices and what it shows in its cases.
 *
 * @param {string[]} own Notices, their lines parted by `\n`.
 * @param {(string | [string, object])[]} [holds] Things by name.
 * @returns {object} Words for a house's `style`.
 */
export const dressedAs = (own, holds) => ({ ...DRESSED, dressing: dressingOf(own, holds) });

/**
 * Hangs up notice boards with a house's own notices and those of any house. A board's middle is 0.11 m off the middle of its wall.
 *
 * @param {string[]} texts The house's own, their lines parted by `\n`.
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const board = (texts, ...places) => ({ thing: 'noticeBoard', wide: 2.4, y: 0.95, texts: [...texts, ...COMMON], places });
/**
 * Hangs up cabinets with a fire hose, each 0.11 m off the middle of its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const hose = (...places) => ({ thing: 'hoseCabinet', y: 0.1, places });
/**
 * Sets benches of three seats on a beam, for who waits by a door, each 0.34 m off the middle of its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const seats = (...places) => ({ thing: 'beamSeats', count: 3, places });
/**
 * Sets green plants, half a metre wide, into corners where nobody walks.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const pots = (...places) => ({ thing: 'pottedPlant', wide: 0.55, places });
/**
 * Stands boards of notices in a hall, on two posts of steel.
 *
 * @param {string[]} texts The house's own notices.
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const standing = (texts, ...places) => ({
  thing: 'noticeStand',
  wide: 1.9,
  high: 1.1,
  texts: [...texts, ...COMMON],
  places,
});
/**
 * Hangs up tall framed pictures at the height of the eyes, each 0.03 m off its wall.
 *
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const picture = (...places) => ({ thing: 'framedPicture', wide: 0.9, high: 1.2, y: 1.7, places });

/** What the houses have in common of which only the entrance hall is walked into: pale walls over a foot of stone, and a floor of granite. */
export const PLAIN_HOUSE = {
  style: { ...DRESSED, wall: { surface: 'paint', colour: 0xeeece6, wear: 0.08, skirting: { colour: 0x8c8a84, surface: 'granite' } } },
  floor: { surface: 'granite', colour: 0xb1aca2, wear: 0.15 },
};
