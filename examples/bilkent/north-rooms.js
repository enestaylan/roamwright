/**
 * EE, EB and the rectorate, the teaching rooms along the hall and the office doors off the side corridors.
 * @module
 */
import { ENGINEERING_DESKS, OFFICE_FINISHES, WRITING_CHAIRS } from './data/engineering-rooms.js';
import { STAFF, USES } from './house-uses.js';

// Keep bookcases, guests and plants in each office. In a narrow bay a second desk would close the aisle.
const work = ({ use }, style) => ({ use, serves: 'office', style });

const SINGLE = work(STAFF.office, OFFICE_FINISHES.single),
  SHARED = work(STAFF.sharedOffice, OFFICE_FINISHES.shared),
  WOOD = work(STAFF.office, OFFICE_FINISHES.wood);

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

// EE's north rooms have two banks of desks and a blue pad inside a dark back (inside-north/43, 60).
const [desk, ...teachingWall] = ROOM_USES.deskClassroom;
const desks = {
  use: [
    {
      ...desk,
      told: { ...desk.told, wide: 4.92 },
      rows: [2, 4],
      along: [0.5, 0.55],
      beside: 0.94,
      way: 0.9,
      seats: 'swivelChair',
      many: 7,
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
    ...(use === 'classroom' && ENGINEERING_DESKS),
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
  style: { tabletChair: { shell: WRITING_CHAIRS[i % WRITING_CHAIRS.length] } },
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
