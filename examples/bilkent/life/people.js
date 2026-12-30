/**
 * The people of the campus: how they are dressed, who is out of doors, who is in a house of it, and its shuttle.
 * @module
 */
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS, STUDENT_SECONDS } from 'roamwright/geometry/people/looks-students.js';
import { TODAY_CUTS } from 'roamwright/geometry/people/persons-today.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { houseMovers } from 'roamwright/motion/towns/house-movers.js';
import { housePosts } from 'roamwright/motion/towns/house-people.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';
import { guestsOutside } from '../coffee-house/people.js';
import { STANDS } from '../data/coffee-house.js';
import { EXTRA_POSTS } from '../extras/index.js';
import { INDOORS_HERE, STAFF_HERE, USUALLY_TAUGHT } from './indoors.js';
import { SOUTH_INDOORS, USUALLY } from './indoors-south.js';
import { HOME_LOOKS, childrenAtPlay } from '../lojmans/people.js';
import { HEADSCARVES, campusOutdoors } from './outdoors.js';
import { ODEON_POSTS, odeonPeople } from '../odeon/life.js';
import { startRoads } from './roads.js';
import { showShuttle } from './shuttle.js';
import { BEASTS, HOUSES_READ, OUTDOOR_POSTS } from './staff.js';

// mostly white, black, grey, navy and denim, as students are; a strong colour is on one of three
const CLOTHES = [
  ...[0xe2dfd6, 0xd8d4c8, 0xcfd2d4, 0x23262e, 0x1f2023, 0x2c2e33, 0x8b8f96, 0x5d6168, 0xa9abab, 0x26344d, 0x2f4a6d, 0x31405a],
  ...[0x6f8aa8, 0xa7b7c9, 0xc9b7a0, 0xb5a78f, 0x7d2f34, 0x55705a, 0x4a5240, 0xb98a3a, 0x7a4b38, 0x5b4a63, 0xc99a9c, 0x3c7078],
];
// most are fair and many of them blond; hardly anybody is dark
const PEOPLES = { blond: 38, fair: 46, olive: 14, eastern: 0.6, brown: 0.7, black: 0.7 };
/** The same clothes and hair on the way to a lecture as in the hall. */
export const CAMPUS_DRESS = {
  cuts: {
    ...TODAY_CUTS,
    woman: { ...TODAY_CUTS.woman, young: ['long straight', 'ponytail', 'long curls', 'half up', 'high bun', 'plait'] },
  },
  looks: wardrobeOf({ season: 'warm', city: 'turkish', most: 34, looks: STUDENT_LOOKS }),
  ...{ characters: STAFF_LOOKS, city: PEOPLES, seconds: STUDENT_SECONDS },
};

// Who is before a house that has its own gardens, on its page alone: the plan's `[0, 0]` in the middle, its ground floor at 0.
const OUTSIDE = { 'coffee-house': () => guestsOutside(() => STANDS.level, { onMap: (x, z) => [x, z], FLOOR: 0 }) };

/**
 * Whoever is about on the campus, in its canteens and on its shuttle.
 *
 * @param {number} hour The hour the page begins at. @param {object[]} flights The steps of its ground (`campusGround`).
 * @param {() => { x: number, z: number, r: number }[]} standing What stands on that ground, once it is laid (`standing.js`).
 * @param {object} [lamps] The light of the ground they walk on, by night on them too (`dressedPeople`).
 * @returns {ReturnType<typeof createPlaceLife>}
 */
export const campusLife = (hour, flights, standing, lamps) =>
  createPlaceLife({
    ...{
      hour,
      // whoever lives in the staff's houses is met out of doors alone
      crowds: { ...CAMPUS_DRESS, characters: [...STAFF_LOOKS, ...HOME_LOOKS], lamps, clothes: CLOTHES },
      outdoors: (groundAt, shuttle) => [...campusOutdoors(groundAt, shuttle, flights, standing()), ...odeonPeople(groundAt)],
      games: childrenAtPlay,
      houses: HOUSES_READ,
      beasts: BEASTS,
    },
    without: HEADSCARVES,
    ...{ startLine: startRoads, showLine: showShuttle },
    posts: [
      { posts: [...OUTDOOR_POSTS, ...EXTRA_POSTS], seed: 3 },
      { posts: ODEON_POSTS, seed: 9 },
    ],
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
    staff = STAFF_HERE[name],
    usual = name in SOUTH_INDOORS ? USUALLY : USUALLY_TAUGHT;
  return rows
    ? {
        ...{ clothes: CLOTHES, createCrowds: dressedPeople(CAMPUS_DRESS) },
        movers: () =>
          [
            ...houseMovers({ plan, rows, usual, hour, seed: 7 }),
            ...(staff ? [{ ...createPosts({ posts: housePosts([{ plan, staff }]), heightAt: () => 0, hour }), inRooms: true }] : []),
            ...(OUTSIDE[name] ? [createPlacePeople({ ...OUTSIDE[name](), hour })] : []),
          ].map(mover => ({ ...mover, without: HEADSCARVES })),
      }
    : false;
}
