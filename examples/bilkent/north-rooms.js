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

/** Some of the broad bays in the administration have a second desk. */
export const officeAt = (i, wide = false) => (i % 2 === 0 ? SINGLE : wide && i % 4 === 1 ? SHARED : WOOD);

/** The names and the doors follow the numbered bays from the north end of each corridor. */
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
    { ...desk, told: { ...desk.told, wide: 3.32 }, rows: [3, 6], beside: 0.66, way: 0.76, aisle: 0.18, seats: 'swivelChair', many: 5 },
    ...teachingWall,
  ],
  serves: 'classroom',
  style: { tubeTable: { top: { color: IVORY } }, swivelChair: { shell: { shell: 0x343846, pad: 0x1f2b54 } } },
};

/** The teaching spaces of EE keep their posted numbers even where they meet a different corridor. */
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

/** Paired labs or classrooms along the north passage. */
export const eePair = (use, numbers) => ({
  cut: 'x',
  at: [23],
  parts: ['northA', 'northB'].map((name, i) => eeRoom(name, use, 'corridorNorth', `{floor}${numbers[i]}`)),
});

/** Small classrooms in EA and the lecture rooms along EB's aisle have individual writing arms. */
export const lectureRoom = i => ({
  use: 'classroom',
  style: { tabletChair: { shell: [0x31425a, 0x39405a, 0x354964][i % 3] } },
});

/** Numbered rooms along each side of EA's hall. */
export const eaClassroom = (name, sign, corridor, i) => ({
  name,
  ...lectureRoom(i),
  doors: [{ to: corridor, along: 0.12, sign }],
});
