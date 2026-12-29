/**
 * The people of the campus: how they are dressed, who is out of doors, and who is in a house of it.
 * @module
 */
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { INDOORS_HERE } from './indoors.js';
import { campusOutdoors } from './outdoors.js';

// (the whole page has one season)
const dressedUnder = lamps => ({
  clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d, 0x55705a, 0xb98a3a, 0x8b8f96, 0xa7b7c9, 0x6b4a6e, 0xc9b7a0],
  createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }), city: 'turkish', lamps }),
});

/**
 * Whoever is about on the campus, for `people` of `createWorld`.
 *
 * @param {number} hour The hour the page begins at. @param {object} [lamps] The light of the ground they walk on, by night on them too (`dressedPeople`).
 * @returns {object}
 */
export const peopleOfCampus = (hour, lamps) => ({
  ...dressedUnder(lamps),
  movers: ({ groundAt }) => campusOutdoors(groundAt).map(options => createPlacePeople({ ...options, hour })),
});

/**
 * Whoever is in one house, for the same.
 *
 * @param {string} name Its file's name.
 * @param {object} plan Its plan, where it stands.
 * @param {number} hour The hour the page begins at.
 * @returns {object | false} False where nobody is told of yet.
 */
export function peopleOf(name, plan, hour) {
  const rows = INDOORS_HERE[name];
  if (!rows) return false;
  return {
    ...dressedUnder(),
    movers: () => peopleIndoors(readBuilding(plan), rows, { seed: 7 }).map(({ seen, ...options }) => ({ ...createPlacePeople({ ...options, hour }), seen })),
  }; // prettier-ignore
}
