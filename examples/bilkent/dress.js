/**
 * What hangs and stands along the corridors and in the halls of the houses, as rows of a room's `things`: each takes its places, `[x, z, yaw]` in the plan's
 * own metres.
 *
 * @module
 */
import { castsFromLife } from 'roamwright/geometry/people/life-casts.js';
import { artSchoolDressing } from 'roamwright/geometry/premises/art-school-dressing.js';
import { SCHOOL_DOORS, schoolDressing } from 'roamwright/geometry/premises/school-dressing.js';
import { THINGS } from 'roamwright/geometry/props/thing-kinds.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { COMMON, POSTERS } from './notices.js';

// what the studios draw after is cast from life
for (const [name, row] of Object.entries(castsFromLife(THINGS))) defineKind('thing', name, row, { replace: true });

/** What a house's `style` says so that its rooms have what every room of a university has: switches, sockets, blinds, radiators, plates, detectors, signs. The
 *  plates say in the house's own language what a room is for. */
export const DRESSED = {
  dressing: schoolDressing({ notices: COMMON, posters: POSTERS }),
  doors: SCHOOL_DOORS,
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

/** In a raked hall the seats climb past the height of the notice boards. Keep the door and projection fittings. */
export const AUDIENCE = DRESSED.dressing.filter(
  ({ thing, at }) =>
    at === 'seat' || ['lightSwitch', 'exitSign', 'hungProjector', 'wallSocket', 'smokeDetector', 'ceilingGrille'].includes(thing),
);

/** The same for the houses of art, design and architecture: their corridors, halls and stairs hung with the students' work. */
export const STUDIOS = { ...DRESSED, dressing: artSchoolDressing({ texts: COMMON }) };

// In the short bays between studio doors there is room for three students on a bench.
export const STUDIO_PASSAGE = {
  dressing: artSchoolDressing({ texts: COMMON, waiting: { wide: 1.86, cloth: 0x473b36 } }),
  style: { extinguisher: { cabinet: true }, sortingBins: { colors: [0x2f5f9a, 0xc79a2f, 0x3f7a4a] } },
};

/** Numbered rooms and the grey metal and glass doors to the drawing studios in the art school. */
export const GLAZED_STUDIOS = {
  ...STUDIOS,
  called: {},
  doors: { ...STUDIOS.doors, drawingStudio: { color: 0x575958, panes: [1, 1], foot: 0.22, closer: true } },
};

/** The flat classrooms in the art school have blue chairs in pairs behind pale desks. */
export const PAIRED_DESKS = {
  use: 'deskClassroom',
  serves: 'classroom',
  style: { tubeTable: { top: { color: 0xe4ddce } }, shellChair: { shell: 0x283149 } },
};

/** And for a house where one only hears lectures: the same without that work. */
export const LECTURES = { ...DRESSED, dressing: artSchoolDressing({ texts: COMMON, work: false }) };

/**
 * The same for a house of one department, with its own notices and what it shows in its cases.
 *
 * @param {string[]} own Notices, their lines parted by `\n`.
 * @param {(string | [string, object])[]} [holds] Things by name.
 * @returns {object} Words for a house's `style`.
 */
export const dressedAs = (own, holds) => ({
  ...DRESSED,
  dressing: schoolDressing({ notices: [...own, ...COMMON], posters: POSTERS, shows: holds }),
});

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

/**
 * Hangs up posters of students' works, 90 by 120 cm on thin board, each 0.03 m off its wall.
 *
 * @param {string[]} titles What they are called; each poster picks one.
 * @param {...number[]} places Each `[x, z, yaw]`, metres and radians.
 * @returns {object} A row for a room's `things`.
 */
export const posters = (titles, ...places) => ({ thing: 'studyPoster', titles, y: 1.62, places });

/** What the houses have in common of which only the entrance hall is walked into: pale walls over a foot of stone, and a floor of granite. */
export const PLAIN_HOUSE = {
  style: { ...DRESSED, wall: { surface: 'paint', colour: 0xeeece6, wear: 0.08, skirting: { colour: 0x8c8a84, surface: 'granite' } } },
  floor: { surface: 'granite', colour: 0xb1aca2, wear: 0.15 },
};
