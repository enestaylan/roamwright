/**
 * The main library. The two blocks share the axis of the walk under the first-floor bridge.
 * Heights are relative to each entrance, including the difference in their approaches on the hill.
 * @module
 */
import { DRESSINGS } from 'roamwright/geometry/premises/room-dressing.js';
import { SCHOOL_DOORS } from 'roamwright/geometry/premises/school-dressing.js';
import { placesOf } from 'roamwright/motion/towns/chair-parties.js';

const OAK = 0x482f1f;
const CARPET = { surface: 'paint', colour: 0xc9c0a2, wear: 0.22 };

/** The stone landings and the white, low-ceilinged reading halls in both blocks. */
export const libraryPlan = {
  at: [48, -129],
  turn: -0.5128,
  style: {
    // Only the photographed plates give directions in the library.
    dressing: DRESSINGS.today.filter(row => !row.says && row.thing !== 'exitSign'),
    wall: {
      surface: 'paint',
      colour: 0xeeeae0,
      wear: 0.16,
      dado: { surface: 'paint', high: 1.05, colour: 0xc0b892 },
      skirting: { surface: 'granite', colour: 0x827b71 },
    },
    floor: { surface: 'granite', colour: 0xccc2b5, wear: 0.17 },
    lamps: { bounce: 1.7, every: 3.4, power: 0.8 },
    door: { color: OAK, of: 'wood', panes: [1, 2] },
    doors: { ...SCHOOL_DOORS, ways: { color: OAK, of: 'wood', panes: [1, 2] } },
    rail: { hand: OAK, colour: 0x929089 },
  },
  roof: { kind: 'flat', surface: 'metal', colour: 0x929f9e },
};

const put = placesOf(libraryPlan);
/** Seats along the east wall, facing the entrance. */
export const libraryBenches = [-2.3, 6.8].map(z => {
  const [east, south] = put(3.05, z);
  return { x: east, z: south, looks: libraryPlan.turn - Math.PI / 2, area: 'library green' };
});

/** The doors at the ends of the covered walk, with the broad glazed leaves of the study halls. */
export const passage = { wide: 1.8, high: 2.28, leaves: 2, look: { of: 'wood', color: OAK, panes: [1, 3] }, name: 'bridge' };

/**
 * A hall of stacks, work tables and current journals, reached by its glazed doors.
 *
 * @param {string} name The room on this floor.
 * @param {string} to The adjoining room that its double doors open onto.
 * @param {object} [more] Other furnishings, columns or finishes for this hall.
 * @returns {object} The furnished room for a cut in the floor plan.
 */
export const reading = (name, to, more) => ({
  name,
  use: 'readingRoom',
  doors: [{ to, wide: 1.65, leaves: 2, look: passage.look }],
  floor: CARPET,
  ...more,
});
