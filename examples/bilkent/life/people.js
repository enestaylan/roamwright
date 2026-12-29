/**
 * The people of the campus: how they are dressed, who is out of doors, who is in a house of it, and its shuttle.
 * @module
 */
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS, STUDENT_SECONDS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { housePosts, standHousePeople } from 'roamwright/motion/towns/house-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';
import { guestsOutside } from '../coffee-house/people.js';
import { groundOf } from '../coffee-house/place.js';
import { INDOORS_HERE, STAFF_HERE } from './indoors.js';
import { campusOutdoors } from './outdoors.js';
import { showShuttle, startShuttle } from './shuttle.js';
import { BEASTS, HOUSES_READ, OUTDOOR_POSTS } from './staff.js';

// mostly white, black, grey, navy and denim, as students are; a strong colour is on one of three
const CLOTHES = [
  ...[0xe2dfd6, 0xd8d4c8, 0xcfd2d4, 0x23262e, 0x1f2023, 0x2c2e33, 0x8b8f96, 0x5d6168, 0xa9abab, 0x26344d, 0x2f4a6d, 0x31405a],
  ...[0x6f8aa8, 0xa7b7c9, 0xc9b7a0, 0xb5a78f, 0x7d2f34, 0x55705a, 0x4a5240, 0xb98a3a, 0x7a4b38, 0x5b4a63, 0xc99a9c, 0x3c7078],
];
// (the whole page has one season)
const DRESS = {
  looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }),
  ...{ characters: STAFF_LOOKS, city: 'turkish', seconds: STUDENT_SECONDS },
};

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
 * @param {string} name Its file's name. @param {object} plan Its plan, where it stands. @param {number} hour The hour the page begins at.
 * @returns {object | false} False where nobody is told of yet.
 */
export const peopleOf = (name, plan, hour) =>
  !!INDOORS_HERE[name] && {
    ...{ clothes: CLOTHES, createCrowds: dressedPeople(DRESS) },
    movers: () => [
      ...standHousePeople(plan, INDOORS_HERE[name], { hour }),
      ...(name === 'coffee-house'
        ? [createPlacePeople({ ...guestsOutside(() => groundOf.LEVEL, { onMap: (x, z) => [x, z], FLOOR: 0 }), hour })]
        : []),
      ...(STAFF_HERE[name] ? [createPosts({ posts: housePosts([{ plan, staff: STAFF_HERE[name] }]), heightAt: () => 0, hour })] : []),
    ],
  };
