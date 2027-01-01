/**
 * The offices along the corridors of the rectorate and engineering buildings.
 * The teaching rooms with long pale desks and blue seats are visible in inside-north/43 and 60.
 * The mix of staff, shelves, visitors' chairs and drawer finishes is estimated.
 *
 * @module
 */
import { ROOM_USES } from 'roamwright/geometry/rooms/room-uses.js';

const OAK = 0xb59772,
  BIRCH = 0xd9c7a5,
  IVORY = 0xe5e1d7;

/** Desks and chairs in the office runs of EE, EB and the rectorate. */
export const OFFICE_FINISHES = {
  single: { officeDesk: { color: BIRCH }, shellChair: { shell: 0x35445d } },
  shared: { officeDesk: { color: IVORY }, shellChair: { shell: 0x596264 } },
  wood: { officeDesk: { color: OAK }, shellChair: { shell: 0x734644 } },
};

/** Estimated finishes for the seats with writing arms in the teaching wings. */
export const WRITING_CHAIRS = [0x31425a, 0x39405a, 0x354964];

// EE's north rooms have two banks of desks and a blue pad inside a dark back (inside-north/43, 60).
const [desk, ...teachingWall] = ROOM_USES.deskClassroom;
/** Two banks behind the long desks on the upper floors. */
export const ENGINEERING_DESKS = {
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
