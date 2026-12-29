/**
 * The people of the campus: how they are dressed, who is out of doors, and who is in a house of it.
 * @module
 */
import { STUDENT_LOOKS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createCourtGame } from 'roamwright/motion/towns/court-game.js';
import { peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { INDOORS_HERE } from './indoors.js';
import { campusOutdoors } from './outdoors.js';

// (the whole page has one season)
const DRESSED = {
  clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d, 0x55705a, 0xb98a3a, 0x8b8f96, 0xa7b7c9, 0x6b4a6e, 0xc9b7a0],
  createCrowds: dressedPeople({ looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }), city: 'turkish' }),
};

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
  if (!rows) return false;
  // a game is no row of who sits where: `{ game: { court, many, hours } }`, the court in the plan's metres
  const people = rows.filter(({ game }) => !game),
    [cos, sin] = [Math.cos(plan.turn ?? 0), Math.sin(plan.turn ?? 0)],
    [x0, z0] = plan.at,
    gamesOf = () =>
      rows.flatMap(({ game }) => {
        if (!game) return [];
        const { x, z, yaw = 0, y = 0, ...court } = game.court,
          at = { ...court, x: x0 + x * cos + z * sin, z: z0 - x * sin + z * cos, y: (plan.y ?? 0) + y, yaw: yaw + (plan.turn ?? 0) };
        return [{ ...createCourtGame({ ...game, court: at, hour }), seen: 60 }];
      });
  return {
    ...DRESSED,
    movers: () => [
      ...peopleIndoors(readBuilding(plan), people, { seed: 7 }).map(({ seen, ...options }) => ({ ...createPlacePeople({ ...options, hour }), seen })),
      ...gamesOf(),
    ],
  }; // prettier-ignore
}
