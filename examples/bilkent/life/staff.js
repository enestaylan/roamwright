/**
 * Those who keep the campus going, at their posts, and its cats and dogs.
 * @module
 */
import { STREET_BEAST_KINDS } from 'roamwright/motion/herds/crowd-beasts.js';
import { defineKind } from 'roamwright/runtime/kinds/kinds.js';
import { BUILDINGS } from '../buildings.js';
import { CATS_HERE, POSTS_HERE } from '../dorms/life.js';
import { GREEN_CATS, GREEN_POSTS } from '../green/life.js';
import { CATS as ODEON_CATS } from '../odeon/dressing.js';
import { cats } from '../coffee-house/people.js';
import { quarterCats, quarterPosts } from '../lojmans/people.js';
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
  { ...RAKES, spots: [[-58.6, 20, 1.2], [-58.9, 22.4, 0.4], [-58.4, 25, 2.2], [-58.6, 23.4, 3.9]] },
  { ...RAKES, spots: [[1.7, 41, -1.2], [3.6, 42.4, 0.2], [2.8, 45, 1.7]] },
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

// At the main gate there is somebody at any hour: one on the island between its two roads, at the kerb of whoever drives in, and one who looks out for those who leave.
const KEEPS_GATE = { look: 'guard', minutes: [1.5, 5], at: { '': 7, phone: 0.6 } };
/** The guards of the main gate, for `createPosts`: more than a kilometre from the square. */
export const GATE_POSTS = [
  { ...KEEPS_GATE, spots: [[482.3, -1299.9, 0.7], [477.6, -1297.6, -0.4], [479.8, -1298.8, 0.2]] },
  { ...KEEPS_GATE, spots: [[478.5, -1304.9, 2.9], [481, -1306.2, 3.4]] },
]; // prettier-ignore

/** Those out of doors, for `createPosts`. */
export const OUTDOOR_POSTS = [...OUTDOORS, ...GREEN_POSTS, guards(), ...quarterPosts, ...POSTS_HERE];

// The middle of a plan and how far it goes from there.
function wholeOf({ outline }) {
  const [xs, zs] = [0, 1].map(axis => outline.map(point => point[axis])),
    [[x0, x1], [z0, z1]] = [xs, zs].map(at => [Math.min(...at), Math.max(...at)]); // prettier-ignore
  return { middle: [(x0 + x1) / 2, (z0 + z1) / 2], reach: Math.hypot(x1 - x0, z1 - z0) / 2 };
}

/** The houses of the campus with people in them and behind their counters, each with its plan: the first house of the file of that name, or another `part` of another `file`. */
export const HOUSES_READ = HOUSES_WITH_PEOPLE.map(house => {
  const plan = [BUILDINGS[house.file ?? house.name].default].flat()[house.part ?? 0];
  return { ...wholeOf(plan), ...house, plan };
});

// The street dogs of the city: broad in the chest and short in the coat, tawny or cream, with the plate in the ear that says the town has seen to them.
const STREET_DOG = 'dog of the campus',
  { dog: DOG } = STREET_BEAST_KINDS;
defineKind('creature', STREET_DOG, {
  title: 'Street dog',
  street: {
    ...DOG,
    size: [0.35, 0.04],
    look: {
      ...DOG.look,
      ...{ girth: 1.3, depth: 1.14, bone: 1.22, tuck: 0.35, long: 0.93 },
      ...{ head: 1.08, skull: 1.14, muzzle: 0.84, neck: [0.86, 1.4, 0.42], tail: [0.95, 0.45, 0.9] },
      ...{ fur: 0.3, earTag: 0xf2b81a },
    },
    coats: [
      { body: [0xb08c5e, 0xa07a4c, 0xbd9a6c], white: [0, 0.3], points: [0.5, 0.9], pale: [0.5, 1], often: 3 },
      { body: [0xcbb99a, 0xd8cbb0], points: [0.1, 0.5], pale: [0.4, 0.8] },
    ],
  },
});

/**
 * The cats and dogs of the campus, for `beasts` of a world's people: a cat under the copper maples of the terrace, one by the pool and one that goes about the
 * library's steps; two dogs on the lawn beside the square, one awake and one stretched out in the sun, and one curled up under a bench; and those of the staff's quarter.
 */
export const BEASTS = [
  ...GREEN_CATS,
  ...cats,
  ...ODEON_CATS,
  ...quarterCats,
  { kind: 'cat', coat: 0xe0a060, places: [{ x: -38.9, z: 52.8, yaw: 1.9, rest: 'lie', seconds: 240 }, { x: -37.6, z: 48.2, yaw: 0.4, rest: 'sit', seconds: 80 }] },
  { kind: 'cat', coat: 0x9a9a9a, places: [{ x: -49.4, z: 36.4, yaw: 1.3, rest: 'sit', seconds: 90 }, { x: -48.6, z: 40.8, yaw: 2.2, rest: 'lie', seconds: 200 }] },
  { kind: 'cat', coat: 0xf4eee4, places: [{ x: 40.4, z: -98.2, yaw: 2.6, rest: 'lie', seconds: 150 }, { x: 42.8, z: -95.4, yaw: 0.6, rest: 'sit', seconds: 60 }] },
  { kind: STREET_DOG, places: [{ x: -53.9, z: 21.4, yaw: 1.35, rest: 'lie' }] },
  { kind: STREET_DOG, places: [{ x: -55.3, z: 24.3, yaw: 2.5, rest: 'side' }] },
  { kind: STREET_DOG, places: [{ x: -38.5, z: 4.1, yaw: 3.3, rest: 'curl' }] },
  ...CATS_HERE,
]; // prettier-ignore
