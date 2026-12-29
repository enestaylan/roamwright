/**
 * The people of the campus: how they are dressed, who is out of doors, who is in a house of it, and its shuttle.
 * @module
 */
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS, STUDENT_SECONDS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
import { housePosts } from 'roamwright/motion/towns/house-people.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';
import { guestsOutside } from '../coffee-house/people.js';
import { STANDS } from '../data/coffee-house.js';
import { INDOORS_HERE, STAFF_HERE } from './indoors.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { campusOutdoors } from './outdoors.js';
import { showShuttle, startShuttle } from './shuttle.js';
import { BEASTS, HOUSES_READ, OUTDOOR_POSTS } from './staff.js';

// mostly white, black, grey, navy and denim, as students are; a strong colour is on one of three
const CLOTHES = [
  ...[0xe2dfd6, 0xd8d4c8, 0xcfd2d4, 0x23262e, 0x1f2023, 0x2c2e33, 0x8b8f96, 0x5d6168, 0xa9abab, 0x26344d, 0x2f4a6d, 0x31405a],
  ...[0x6f8aa8, 0xa7b7c9, 0xc9b7a0, 0xb5a78f, 0x7d2f34, 0x55705a, 0x4a5240, 0xb98a3a, 0x7a4b38, 0x5b4a63, 0xc99a9c, 0x3c7078],
];
// (the whole page has one season)
const wearsHeadscarf = ({ wears }) => wears.some(({ cut }) => cut === 'headscarf');
// most are fair and many of them blond; hardly anybody is dark
const PEOPLES = { blond: 38, fair: 46, olive: 14, eastern: 0.6, brown: 0.7, black: 0.7 };
const DRESS = {
  // the few headscarves of the campus are out of doors
  looks: wardrobeOf({
    ...{ season: 'warm', city: 'turkish' },
    looks: STUDENT_LOOKS.map(look => (wearsHeadscarf(look) ? { ...look, onlyOutside: true } : look)),
  }),
  ...{ characters: STAFF_LOOKS, city: PEOPLES, seconds: STUDENT_SECONDS },
};

// Who is before a house that has its own gardens, on its page alone: the plan's `[0, 0]` in the middle, its ground floor at 0.
const OUTSIDE = { 'coffee-house': () => guestsOutside(() => STANDS.level, { onMap: (x, z) => [x, z], FLOOR: 0 }) };

/**
 * Whoever is about on the campus, in its canteens and on its shuttle.
 *
 * @param {number} hour The hour the page begins at. @param {object} [lamps] The light of the ground they walk on, by night on them too (`dressedPeople`).
 * @returns {ReturnType<typeof createPlaceLife>}
 */
export const campusLife = (hour, lamps) =>
  createPlaceLife({
    ...{ hour, crowds: { ...DRESS, lamps, clothes: CLOTHES }, outdoors: campusOutdoors, houses: HOUSES_READ, beasts: BEASTS },
    ...{ startLine: startShuttle, showLine: showShuttle },
    posts: [{ posts: OUTDOOR_POSTS, seed: 3 }],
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
    rows = Array.isArray(told?.[0]) ? told[which] : told,
    staff = STAFF_HERE[name];
  return rows
    ? {
        ...{ clothes: CLOTHES, createCrowds: dressedPeople(DRESS) },
        movers: () => [
          ...houseMovers({ plan, rows, usual: name in SOUTH_INDOORS ? USUALLY : undefined, hour, seed: 7 }),
          ...(staff ? [{ ...createPosts({ posts: housePosts([{ plan, staff }]), heightAt: () => 0, hour }), inRooms: true }] : []),
          ...(OUTSIDE[name] ? [createPlacePeople({ ...OUTSIDE[name](), hour })] : []),
        ],
      }
    : false;
}
