/**
 * The people of the campus: how they are dressed, who is out of doors, and who is in a house of it.
 * @module
 */
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { INDOORS_HERE } from './indoors.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { campusOutdoors } from './outdoors.js';

// (the whole page has one season)
const dressedIn = looks => ({
    clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d, 0x55705a, 0xb98a3a, 0x8b8f96, 0xa7b7c9, 0x6b4a6e, 0xc9b7a0],
    createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'warm', city: 'turkish', looks }), city: 'turkish' }),
  }),
  DRESSED = dressedIn(STUDENT_LOOKS),
  // the few headscarves of the campus are out of doors
  IN_THE_HOUSES = dressedIn(STUDENT_LOOKS.filter(({ wears }) => !wears.some(({ cut }) => cut === 'headscarf')));

/**
 * Whoever is about on the campus, for `people` of `createWorld`.
 *
 * @param {number} hour The hour the page begins at.
 * @returns {object}
 */
export const peopleOfCampus = hour => ({
  ...DRESSED,
  movers: ({ groundAt }) => campusOutdoors(groundAt).map(options => createPlacePeople({ ...options, hour })),
});

/**
 * Whoever is in one house, for the same.
 *
 * @param {string} name Its file's name.
 * @param {object} plan Its plan, where it stands.
 * @param {number} hour The hour the page begins at.
 * @param {number} [which=0] Which of a file's plans it is.
 * @returns {object | false} False where nobody is told of yet.
 */
export function peopleOf(name, plan, hour, which = 0) {
  const told = INDOORS_HERE[name],
    rows = Array.isArray(told?.[0]) ? told[which] : told;
  return rows
    ? { ...IN_THE_HOUSES, movers: () => houseMovers({ plan, rows, usual: name in SOUTH_INDOORS ? USUALLY : undefined, hour, seed: 7 }) }
    : false;
}
