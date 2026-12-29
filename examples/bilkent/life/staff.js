/**
 * Those who keep the campus going, at their posts, and its cats and dogs.
 * @module
 */
import { readBuilding } from 'roamwright/geometry/premises/building-plan.js';
import { BUILDINGS } from '../buildings.js';
import { entrances } from './entrances.js';
import { HOUSES_WITH_PEOPLE } from './indoors.js';

const WORKING = [[7.4, 0], [7.5, 1], [16.9, 1], [17, 0]], // prettier-ignore
  LIBRARY = '46.9,-103.3',
  BESIDE = 1.7, // metres from the middle of a door that its guard stands
  BEFORE = 1.1;

const RAKES = { at: { rake: 1 }, minutes: [0.5, 1.4], hours: WORKING, look: 'gardener' },
  SWEEPS = { at: { sweep: 1 }, minutes: [0.3, 0.9], hours: WORKING, look: 'sweeper' };

/** `[x, z, yaw]` by turns. */
const OUTDOORS = [
  { ...RAKES, spots: [[-58.6, 20, 1.2], [-58.9, 22.4, 0.4], [-58.4, 25, 2.2], [-59, 23.4, 3.9]] },
  { ...RAKES, spots: [[2.6, 40, -1.2], [3.6, 42.4, 0.2], [2.8, 45, 1.7]] },
  { ...SWEEPS, spots: [[-52, 22, 2.8], [-52.1, 24.6, 0.3], [-51.8, 27.4, 0], [-52.2, 30.2, 0.2], [-51.9, 26, 3]] },
  { ...SWEEPS, spots: [[-20, 71, 0.4], [-19.6, 74, 0], [-19.9, 77, 0.3], [-19.6, 73, 2.9]] },
]; // prettier-ignore

// A guard beside the doors of the library, who looks at whoever comes.
function guards() {
  const [wantedX, wantedZ] = LIBRARY.split(',').map(Number),
    { x, z, yaw } = entrances.reduce((best, door) => (Math.hypot(door.x - wantedX, door.z - wantedZ) < Math.hypot(best.x - wantedX, best.z - wantedZ) ? door : best)),
    [ox, oz] = [Math.sin(yaw), Math.cos(yaw)],
    at = (side, out) => [x + ox * out + oz * side, z + oz * out - ox * side];
  return { look: 'guard', spots: [[...at(BESIDE, BEFORE), yaw - 0.4], [...at(BESIDE + 0.5, BEFORE + 0.6), yaw - 0.8]], at: { '': 6, phone: 1 }, minutes: [1.5, 4], hours: [[7, 0], [7.1, 1], [23, 1], [23.2, 0]] };
} // prettier-ignore

/** Those out of doors, for `createPosts`. */
export const OUTDOOR_POSTS = [...OUTDOORS, guards()];

/**
 * The plan of a file that has one house, or its first.
 * @param {string} file Its name in `../buildings/`.
 * @returns {object}
 */
export const planOf = file => [BUILDINGS[file].default].flat()[0];

/** Those behind the counters of the canteens and the café. */
export const COUNTER_POSTS = HOUSES_WITH_PEOPLE.flatMap(({ file, staff }) => {
  const building = readBuilding(planOf(file)),
    { at, turn, y } = building,
    [cos, sin] = [Math.cos(turn), Math.sin(turn)];
  return staff.map(({ storey = 0, spots, yaw, ...post }) => ({
    ...{ at: { serve: 5, '': 2 }, minutes: [0.4, 1.4], ...post },
    y: y + building.rooms.find(room => room.storey === storey).y,
    spots: spots.map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos, yaw + turn]),
  }));
});

/**
 * The cats and dogs of the campus: a cat on the planter by the terrace and one that goes about the library's steps, two dogs asleep in the sun.
 * @param {object} here Where they are: the ground's height, metres (`groundAt`).
 * @returns {object[]} The `beasts` of `standWorldPeople`.
 */
export const BEASTS = ({ groundAt }) => [
  { kind: 'cat', coat: 0xe0a060, places: [{ x: -46.3, z: 52.6, y: groundAt(-45.3, 54.5) + 1.1, yaw: 1.9, rest: 'lie' }] },
  { kind: 'cat', coat: 0x9a9a9a, places: [{ x: -49.4, z: 36.4, yaw: 1.3, rest: 'sit', seconds: 90 }, { x: -48.6, z: 40.8, yaw: 2.2, rest: 'lie', seconds: 200 }] },
  { kind: 'cat', coat: 0xf4eee4, places: [{ x: 40.4, z: -98.2, yaw: 2.6, rest: 'lie', seconds: 150 }, { x: 42.8, z: -95.4, yaw: 0.6, rest: 'sit', seconds: 60 }] },
  { kind: 'dog', places: [{ x: -53.2, z: 17.2, yaw: 0.9, rest: 'lie' }] },
  { kind: 'dog', places: [{ x: -52.4, z: 19, yaw: 2.4, rest: 'lie' }] },
]; // prettier-ignore
