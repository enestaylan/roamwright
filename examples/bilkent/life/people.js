/**
 * The people of the campus: how they are dressed, who is out of doors, who is in a house of it, and its shuttle.
 * @module
 */
import { floodWash } from 'roamwright/rendering/light/flood-light.js';
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS, STUDENT_SECONDS } from 'roamwright/geometry/people/looks-students.js';
import { TODAY_LOOKS } from 'roamwright/geometry/people/looks-today.js';
import { TODAY_CUTS } from 'roamwright/geometry/people/persons-today.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { createCatchGame } from 'roamwright/motion/towns/catch-game.js';
import { spaceStays, spacePosts } from 'roamwright/motion/towns/standing-room.js';
import { createPlaceLife } from 'roamwright/rendering/world/place-life.js';
import { EXTRA_POSTS } from '../extras/index.js';
import { HOME_LOOKS, childrenAtPlay } from '../lojmans/people.js';
import { HEADSCARVES, SITS_OUT, campusOutdoors } from './outdoors.js';
import { ODEON_POSTS, odeonPeople } from '../odeon/life.js';
import { PLAYERS } from '../odeon/lights.js';
import { pianist } from '../odeon/rehearsal.js';
import { startRoads } from './roads.js';
import { SEASON } from './season.js';
import { showShuttle } from './shuttle.js';
import { BEASTS, GATE_POSTS, HOUSES_READ, OUTDOOR_POSTS } from './staff.js';
import { campusTour } from './tour.js';

/** Voices carry across the dining tables. In the stacks they drop to a whisper. */
export const VOICE_LEVELS = { 'library-a': 0.035, 'library-b': 0.035, 'food-court': 1.6, marmara: 1.6, mescit: 0.08 };

/** The colours of what they wear: mostly white, black, grey, navy and denim, as students are; a strong colour is on one of three. */
export const CLOTHES = [
  ...[0xe2dfd6, 0xd8d4c8, 0xcfd2d4, 0x23262e, 0x1f2023, 0x2c2e33, 0x8b8f96, 0x5d6168, 0xa9abab, 0x26344d, 0x2f4a6d, 0x31405a],
  ...[0x6f8aa8, 0xa7b7c9, 0xc9b7a0, 0xb5a78f, 0x7d2f34, 0x55705a, 0x4a5240, 0xb98a3a, 0x7a4b38, 0x5b4a63, 0xc99a9c, 0x3c7078],
];
// most are fair and many of them blond; hardly anybody is dark
const PEOPLES = { blond: 38, fair: 46, olive: 14, eastern: 0.6, brown: 0.7, black: 0.7 };
/**
 * @param {'warm'|'cool'|'cold'} season The season of the visit.
 * @returns {ReturnType<typeof wardrobeOf>} Student outfits, including those prepared for rain.
 */
export const studentLooks = season => wardrobeOf({ season, city: 'turkish', most: 34, looks: STUDENT_LOOKS, umbrellas: 0.55 });

/** The same clothes and hair on the way to a lecture as in the hall. */
export const CAMPUS_DRESS = {
  cuts: {
    ...TODAY_CUTS,
    woman: { ...TODAY_CUTS.woman, young: ['long straight', 'ponytail', 'long curls', 'half up', 'high bun', 'plait'] },
  },
  looks: studentLooks(SEASON),
  ...{
    characters: [...STAFF_LOOKS, ...HOME_LOOKS, TODAY_LOOKS.find(({ name }) => name === pianist.look)],
    city: PEOPLES,
    seconds: STUDENT_SECONDS,
  },
};

/**
 * The outdoor districts and their staff share the same walks, including the wings of the stage.
 * @param {object[]} flights Outdoor stairs and ramps from campusGround.
 * @param {() => { blocks: { x: number, z: number, r: number }[], surfaceAt: (x: number, z: number) => string }} standing Obstacles on the laid ground, in metres, and what that ground is of.
 * @returns {object} The outdoors function and posts for createPlaceLife. Laying out the districts places the stage crew.
 */
export function campusGatherings(flights, standing) {
  const crew = { posts: ODEON_POSTS, seed: 9 };
  return {
    posts: [{ posts: [...OUTDOOR_POSTS, ...EXTRA_POSTS], seed: 3 }, crew, { posts: GATE_POSTS, seed: 12 }],
    outdoors(groundAt, shuttle) {
      const [court, hall] = odeonPeople(groundAt);
      crew.posts = spacePosts(ODEON_POSTS, hall);
      const reserved = crew.posts.flatMap(post => post.spots.map(([x, z]) => ({ x, z })));
      return [...campusOutdoors(groundAt, shuttle, flights, standing()), ...spaceStays([court, hall], { reserved })];
    },
  };
}

/**
 * Whoever is about on the campus, in its canteens and on its shuttle.
 *
 * @param {number} hour The hour the page begins at. @param {object[]} flights The steps of its ground (`campusGround`).
 * @param {() => { blocks: { x: number, z: number, r: number }[], surfaceAt: (x: number, z: number) => string }} standing What stands on that ground, once it is laid (`standing.js`), and what it is of.
 * @param {object} [lamps] The light of the ground they walk on, by night on them too (`dressedPeople`).
 * @returns {ReturnType<typeof createPlaceLife>}
 */
export const campusLife = (hour, flights, standing, lamps) =>
  createPlaceLife({
    ...{
      hour,
      // whoever lives in the staff's houses is met out of doors alone
      crowds: {
        ...CAMPUS_DRESS,
        lamps,
        light: lamps && floodWash(PLAYERS.floods, { level: lamps.uNight, bounds: PLAYERS.bounds }),
        clothes: CLOTHES,
      },
      ...campusGatherings(flights, standing),
      games: (groundAt, at, free, traffic) => [
        ...childrenAtPlay(groundAt, at, traffic),
        campusTour({ hour: at, landAt: groundAt, flights, standing: standing().blocks, free, traffic }),
        createCatchGame({
          places: [
            [234, 97],
            [240.5, 97],
          ],
          // Leave the books and bags off the hands that receive the pass.
          looks: SEASON === 'warm' ? ['plain tee', 'wide jeans'] : ['hooded', 'hooded girl'],
          heightAt: groundAt,
          hour: at,
          hours: SITS_OUT,
          traffic,
          seed: 13,
        }),
      ],
      houses: HOUSES_READ,
      beasts: BEASTS,
    },
    without: HEADSCARVES,
    ...{ startLine: startRoads, showLine: showShuttle },
  });
