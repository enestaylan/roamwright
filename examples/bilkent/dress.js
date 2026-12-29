/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { castsFromLife } from 'roamwright/geometry/people/life-casts.js';
import { artSchoolDressing } from 'roamwright/geometry/premises/art-school-dressing.js';
import { DRESSINGS } from 'roamwright/geometry/premises/room-dressing.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { COMMON } from './notices.js';

// what the studios draw after is cast from life
for (const [name, row] of Object.entries(castsFromLife(THINGS))) defineKind('thing', name, row, { replace: true });

const TODAY = DRESSINGS.today,
  ALONG = TODAY.findIndex(({ at }) => at === 'wall');
// What stands and hangs in the corridors of a university besides what every house has: notices, benches of three seats, pictures of the students' own.
const CORRIDORS = [
  { thing: 'noticeBoard', at: 'wall', in: 'ways', every: 11, up: 0.95, told: { wide: 2, texts: COMMON } },
  { thing: 'beamSeats', at: 'wall', in: 'ways', every: 8, lies: true, told: { count: 3 } },
  { thing: 'framedPicture', at: 'wall', in: 'ways', every: 8, joint: 'middle', up: 1.6, chance: 0.7, told: { wide: 0.7, high: 0.95 } },
  { thing: 'framedPicture', at: 'wall', in: ['office', 'meetingRoom'], every: 5, most: 2, joint: 'middle', up: 1.6, chance: 0.6, told: { wide: 0.6, high: 0.45 } }, // prettier-ignore
  { thing: 'pegRail', at: 'corner', in: ['office'], beside: 0.25, up: 1.65, most: 1, told: { wide: 0.6 } },
  { thing: 'pottedPlant', at: 'corner', in: 'ways', lies: true, beside: 0.02, most: 2, chance: 0.5, told: { wide: 0.5 } },
  { thing: 'pottedPlant', at: 'corner', in: ['office', 'meetingRoom', 'seminarRoom'], lies: true, beside: 0.02, most: 1, chance: 0.5, told: { wide: 0.4 } }, // prettier-ignore
];

const STRIP = { peep: [0.14, 0.95, 1.4], kick: 0.26, closer: true };

/** What a house's `style` says so that its rooms have what every room of a university has: switches, sockets, blinds, radiators, plates, detectors, signs. The
 *  plates say in the house's own language what a room is for. */
export const DRESSED = {
  // what is large before what is small, and after what belongs to the doors and windows
  dressing: [...TODAY.slice(0, ALONG), ...CORRIDORS, ...TODAY.slice(ALONG)],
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
    drawingStudio: 'Tasarım Stüdyosu',
    paintingStudio: 'Resim Atölyesi',
    sculptureStudio: 'Heykel Atölyesi',
    printShop: 'Baskı Atölyesi',
    textileStudio: 'Tekstil Atölyesi',
    modelShop: 'Maket Atölyesi',
    pottery: 'Seramik Atölyesi',
    photoStudio: 'Fotoğraf Stüdyosu',
    darkroom: 'Karanlık Oda',
    soundStudio: 'Ses Stüdyosu',
    workshop: 'Atölye',
    supplyRoom: 'Depo',
    gallery: 'Sergi Salonu',
    cafe: 'Kafe',
  },
};

/** The same for the houses of art, design and architecture: their corridors, halls and stairs hung with the students' work. */
export const STUDIOS = { ...DRESSED, dressing: artSchoolDressing({ texts: COMMON }) };

/** And for a house where one only hears lectures: the same without that work. */
export const LECTURES = { ...DRESSED, dressing: artSchoolDressing({ texts: COMMON, work: false }) };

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

/** What a school of art puts under its stairs until the next exhibition: blocks to show things on, boxes, stools. Round a middle, along z when `turn` is 0. */
export const underStairs = ([x, z], turn = 0) =>
  [
    ['plinth', -0.45, -1.15, 0, { high: 1 }],
    ['plinth', 0.05, -1.1, 0.2, { high: 0.7 }],
    ['plinth', -0.2, -0.6, -0.1, { high: 0.45, wide: 0.5 }],
    ['crate', -0.35, 0, 0.1],
    ['crate', 0.3, 0.1, 0.4],
    ['stool', -0.45, 0.6, 0],
    ['stool', 0, 0.7, 1],
    ['highStool', 0.4, 0.62, 2],
    ['bucket', 0.5, -0.4, 0],
    ['trolley', 0, 1.25, 1.5],
  ].map(([thing, u, v, yaw, told]) => ({
    ...{ thing, ...told },
    places: [[x + u * Math.cos(turn) + v * Math.sin(turn), z - u * Math.sin(turn) + v * Math.cos(turn), turn + yaw]],
  }));
