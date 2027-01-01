/**
 * The offices along the corridors of the rectorate and engineering buildings.
 * The teaching rooms with long pale desks and blue seats are visible in inside-north/43 and 60.
 * The mix of staff, shelves, visitors' chairs and drawer finishes is estimated.
 *
 * @module
 */
import { ROOM_USES } from 'roamwright/geometry/rooms/room-uses.js';
import { STAFF, USES } from './house-uses.js';

const OAK = 0xb59772,
  BIRCH = 0xd9c7a5,
  IVORY = 0xe5e1d7;

// Keep bookcases, guests and plants in the plan of each office. In a narrow bay a second desk would close the aisle.
const work = ({ use }, top, shell) => ({
  use,
  serves: 'office',
  style: { officeDesk: { color: top }, shellChair: { shell } },
});

const SINGLE = work(STAFF.office, BIRCH, 0x35445d),
  SHARED = work(STAFF.sharedOffice, IVORY, 0x596264),
  WOOD = work(STAFF.office, OAK, 0x734644);

/**
 * Some of the broad bays in the administration have a second desk.
 *
 * @param {number} i Bay index from zero.
 * @param {boolean} [wide=false] Whether the run has space for shared offices.
 * @returns {object} The room's use and finishes.
 */
export const officeAt = (i, wide = false) => (i % 2 === 0 ? SINGLE : wide && i % 4 === 1 ? SHARED : WOOD);

/**
 * The names and the doors follow the numbered bays from the north end of each corridor.
 *
 * @param {string} name Prefix of each numbered office.
 * @param {string} corridor Passage to which the doors lead.
 * @param {number} into Number of bays.
 * @returns {object} A partition along the passage.
 */
export const offices = (name, corridor, into) => ({
  cut: 'z',
  into,
  parts: Array.from({ length: into }, (_, i) => ({
    name: `${name}${i + 1}`,
    ...officeAt(i, into >= 6),
    doors: [corridor],
  })),
});

// EE's north rooms have banks of five behind each desk and a blue pad inside a dark back (inside-north/43, 60).
const [desk, ...teachingWall] = ROOM_USES.deskClassroom;
const desks = {
  use: [
    {
      ...desk,
      told: { ...desk.told, wide: 3.44 },
      rows: [3, 4],
      along: [0.5, 0.55],
      beside: 0.64,
      way: 0.65,
      seats: 'swivelChair',
      many: 5,
      tuck: 0.08, // the front of each seat slides eight centimetres under the top
    },
    ...teachingWall,
  ],
  serves: 'classroom',
  style: { tubeTable: { top: { color: IVORY } }, swivelChair: { shell: { shell: 0x343846, pad: 0x1f2b54 } } },
};

/**
 * The teaching spaces of EE keep their posted numbers even where they meet a different corridor.
 *
 * @param {string} name Room name in the plan.
 * @param {string | object[]} use Room use or list of fittings.
 * @param {string} to Name of the space beyond its door.
 * @param {string} number Door number after the building code.
 * @param {object} [more] Further room details.
 * @returns {object} A numbered room with a door.
 */
export const eeRoom = (name, use, to, number, more) => {
  const { along = 0.2, sign: _, ...words } = USES[use] ?? { use };
  return {
    name,
    ...words,
    ...(use === 'classroom' && desks),
    ...more,
    doors: [{ to, along, sign: `EE-${number}` }],
  };
};

/**
 * Paired labs or classrooms along the north passage of EE.
 *
 * @param {string} use What both rooms are for.
 * @param {Array<string | number>} numbers Two door numbers without the floor prefix.
 * @returns {object} A partition into two numbered rooms.
 */
export const northPair = (use, numbers) => ({
  cut: 'x',
  at: [23],
  parts: ['northA', 'northB'].map((name, i) => eeRoom(name, use, 'corridorNorth', `{floor}${numbers[i]}`)),
});

/**
 * Small classrooms in EA and the lecture rooms along EB's aisle have individual writing arms.
 *
 * @param {number} i Seat finish index.
 * @returns {object} The room's use and the finish of its chairs.
 */
export const lectureRoom = i => ({
  use: 'classroom',
  style: { tabletChair: { shell: [0x31425a, 0x39405a, 0x354964][i % 3] } },
});

/**
 * Numbered rooms along each side of EA's hall.
 *
 * @param {string} name Room name in the plan.
 * @param {string} sign Posted room number.
 * @param {string} corridor Passage beyond the door.
 * @param {number} i Seat finish index.
 * @returns {object} The classroom plan with its numbered door.
 */
export const eaClassroom = (name, sign, corridor, i) => ({
  name,
  ...lectureRoom(i),
  doors: [{ to: corridor, along: 0.12, sign }],
});
