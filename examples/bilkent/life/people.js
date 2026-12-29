/**
 * The people of the campus: how they are dressed, who is out of doors, and who is in a house of it.
 * @module
 */
import { STAFF_LOOKS } from 'roamwright/geometry/people/looks-staff.js';
import { STUDENT_LOOKS, STUDENT_SECONDS } from 'roamwright/geometry/people/looks-students.js';
import { wardrobeOf } from 'roamwright/geometry/people/peoples-today.js';
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { createPosts } from 'roamwright/motion/towns/at-posts.js';
import { createLatePeople } from 'roamwright/motion/towns/late-people.js';
import { indoorsOf, peopleIndoors } from 'roamwright/motion/towns/people-indoors.js';
import { createPlacePeople } from 'roamwright/motion/towns/place-people.js';
import { dressedPeople } from 'roamwright/rendering/world/dressed-people.js';
import { HOUSES_WITH_PEOPLE, INDOORS_HERE } from './indoors.js';
import { campusOutdoors } from './outdoors.js';
import { readHouse } from './read-house.js';
import { showShuttle, startShuttle } from './shuttle.js';
import { BEASTS, COUNTER_POSTS, OUTDOOR_POSTS, planOf } from './staff.js';

// (the whole page has one season)
const DRESSED = {
  clothes: [0xd8d4c8, 0x23262e, 0x7d2f34, 0x2f4a6d, 0x55705a, 0xb98a3a, 0x8b8f96, 0xa7b7c9, 0x6b4a6e, 0xc9b7a0],
  createCrowds: dressedPeople({
    looks: wardrobeOf({ season: 'warm', city: 'turkish', looks: STUDENT_LOOKS }),
    characters: STAFF_LOOKS,
    city: 'turkish',
    seconds: STUDENT_SECONDS,
  }),
};

const placeOf = (options, hour) => createPlacePeople({ ...options, hour });
const SEEN = { indoors: 45, outdoors: 160 }; // metres past where they are to which they are drawn

/**
 * Whoever is about on the campus, in its canteens and on its shuttle.
 *
 * @param {number} hour The hour the page begins at.
 * @returns {{ people: object, show: (world: object, uniforms: object) => { ready: Promise<void> }, update: (camera: object, seconds: number, night: boolean) => void }} `people` for that of `createWorld`; `show`
 *   once its world is there, with what its windows share, `update` once a frame.
 */
export function campusLife(hour) {
  let shuttle = null,
    buses = null,
    everybody = [];
  function* onFoot() {
    for (const { figures } of everybody) yield* figures;
  }
  function movers({ groundAt }) {
    shuttle = startShuttle(groundAt, onFoot);
    const outdoors = campusOutdoors(groundAt, shuttle).map(options => placeOf(options, hour)),
      indoors = HOUSES_WITH_PEOPLE.map(({ file, most, middle: [x, z], reach }) => {
        const { at, turn = 0 } = planOf(file),
          [cos, sin] = [Math.cos(turn), Math.sin(turn)];
        return createLatePeople({ most, reach, hour, seen: SEEN.indoors, middle: { x: at[0] + x * cos + z * sin, z: at[1] - x * sin + z * cos }, told: read.then(run => run(file)).then(storeys => storeys.map(indoorsOf)) });
      });
    everybody = outdoors;
    return [
      ...outdoors,
      ...indoors,
      { ...createPosts({ posts: OUTDOOR_POSTS, heightAt: groundAt, hour, seed: 3 }), seen: SEEN.outdoors },
      { ...createPosts({ posts: COUNTER_POSTS, heightAt: groundAt, hour, seed: 5 }), seen: SEEN.indoors },
    ];
  } // prettier-ignore
  let begin;
  const read = new Promise(resolve => (begin = resolve)); // until there are workers to read the houses' rooms
  return {
    people: { ...DRESSED, movers, beasts: () => BEASTS },
    show(world, uniforms) {
      const { workers } = world;
      begin(file => (workers?.pooled() ? workers.run('people indoors', file) : readHouse(file)));
      buses = showShuttle(world, uniforms, shuttle);
      return buses;
    },
    update(camera, seconds, night) {
      shuttle?.update(Math.min(seconds, 0.25));
      buses?.update(camera, seconds, { night });
    },
  };
}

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
    ...DRESSED,
    movers: () => peopleIndoors(readBuilding(plan), rows, { seed: 7 }).map(({ seen, ...options }) => ({ ...createPlacePeople({ ...options, hour }), seen })),
  }; // prettier-ignore
}
