/**
 * The birds of the campus: hooded crows and pigeons on its lawns, sparrows by the terrace, and one or two of each on a lamp near by. Each flock is on a piece of lawn that no path crosses and where nobody sits.
 * @module
 */
const GLOBE = 3.36, // metres up a lamp with one globe is its top
  on = (...lamps) => lamps.map(([x, z]) => [x, z, GLOBE]);

/** For `createStandingFlocks`: where each flock is, how many are on the grass and how far about, and on which lamps the others sit. */
export const FLOCKS = [
  { kind: 'hooded crow', x: 0, z: 35, count: 4, reach: 3.4, startle: 3.2, on: on([-14.3, 28.5]) },
  { kind: 'sparrow', x: -2, z: 52, count: 9, reach: 2.6, on: on([-14.2, 46], [-14, 64.8]) },
  { kind: 'pigeon', x: -63, z: 37, count: 7, reach: 3, on: on([-46.3, 37], [-46.8, 46]) },
  { kind: 'pigeon', x: 49, z: -60, count: 6, reach: 3.2 }, // before the library
  { kind: 'hooded crow', x: 67, z: -131, count: 3, reach: 5, startle: 3.2 }, // on the green behind it
  { kind: 'sparrow', x: 2, z: 161, count: 8, reach: 2.2 }, // by the lawn of G
  { kind: 'hooded crow', x: 221, z: 80, count: 4, reach: 6, startle: 3.2 }, // on the lawn of the Mayfest
];

/** @param {number} x @param {number} z @param {number} room Metres. @returns {boolean} Whether one of the flocks is within `room` of a place. */
export const areBirdsBy = (x, z, room) => FLOCKS.some(flock => Math.hypot(flock.x - x, flock.z - z) < flock.reach + room);
