/** The birds of Galata today: gulls round the tower, over the quay, on its posts and behind the ferries, and pigeons that people walk through. @module */
import { placesBeside } from 'roamwright/geometry/towns/beside-line.js';
import { postHeads } from 'roamwright/geometry/towns/city-embankment.js';
import { perchesOnRoofs } from 'roamwright/geometry/towns/roof-perches.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { createBirdFlock } from 'roamwright/rendering/animals/bird-flock.js';
import { TOWER } from '../galata-ground/tower.js';
import { LEVELS, QUAY_LINE } from './karakoy.js';
import { QUAY_WALK } from './quay.js';

const hash = createHash(73),
  GULL_PACE = 8.5, // metres a second
  ON_ROOFS = 46; // gulls

// The places on the roofs nearest to a point.
const roofPlaces = (houses, [x, z]) =>
  perchesOnRoofs(
    houses.filter(house => Math.hypot(house.x - x, house.z - z) < 130),
    { often: 0.4, together: 4 },
  )
    .sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z))
    .slice(0, ON_ROOFS);

// Places on the ground round a middle, thickest within, each looking its own way.
const about = ([x, z], reach, count, heightAt, seed) =>
  Array.from({ length: count }, (_, i) => {
    const [turn, far] = [hash(i, seed, 1) * 2 * Math.PI, reach * hash(i, seed, 2) ** 0.8],
      at = { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far };
    return { ...at, y: heightAt(at.x, at.z), yaw: hash(i, seed, 3) * 2 * Math.PI };
  });

/**
 * @param {object} o
 * @param {import('three').Object3D} o.group @param {import('three').Camera} o.camera @param {() => number} o.random @param {(x: number, z: number) => number} o.heightAt
 * @param {{ at: { x: number, z: number, pace: number } }[]} o.ferries
 * @param {object[]} o.houses The town's, on whose roofs gulls stand.
 * @param {() => ?object} o.feared Where a bird of prey is, or null.
 * @returns {(seconds: number, day: number) => void} Once a frame: the time, and how much of a day it is, 0 to 1.
 */
export function letBirdsFly({ group, camera, random, heightAt, ferries, houses, feared }) {
  const flock = (kind, count, more) =>
      createBirdFlock({ kind, count, lens: camera, random, showNear: 420, feared, shadows: !!more?.perches, ...more }),
    // flocks that wheel: whose, where, how wide, how deep
    wheeling = [
      { birds: flock('gull', 24, { showNear: 1600 }), at: () => [TOWER.x, 88, TOWER.z], wide: 42, deep: 14 },
      { birds: flock('gull', 18, { showNear: 900 }), at: () => [-40, 17, 442], wide: 34, deep: 7 },
      { birds: flock('gull', 14, { showNear: 900 }), at: () => [78, 15, 462], wide: 26, deep: 6 },
      ...ferries.map(({ at }) => ({ birds: flock('gull', 9, { showNear: 900 }), at: () => [at.x - Math.sin(at.yaw) * 9, 11, at.z - Math.cos(at.yaw) * 9], wide: 11, deep: 4 })), // prettier-ignore
    ],
    // those that stand about until someone comes too near
    standing = [
      { place: [2, -27], count: 34, reach: 6 },
      { place: [-30, -29], count: 12, reach: 3.4 },
      { place: [30, 12], count: 9, reach: 2.6 },
      { place: [66, 409], count: 26, reach: 6 },
      { place: [-38, 416], count: 16, reach: 4 },
    ].map(({ place, count, reach }, i) => ({
      birds: flock('pigeon', count, { perches: about(place, reach, count, heightAt, i), startle: 2.4, showNear: 130 }),
      ...{ at: () => [place[0], heightAt(...place) + 9, place[1]], wide: 15, deep: 3 },
    })),
    // along the edge of the quay, between the posts
    edge = placesBeside(QUAY_WALK, 0.3, 7.4, 3)
      .filter((_, i) => hash(i, 5, 1) < 0.6)
      .map(([x, z, yaw], i) => ({ x, y: LEVELS.quay + 0.1, z, yaw: yaw + (hash(i, 6, 1) - 0.5) * 2.4 })),
    heads = postHeads(QUAY_LINE, { y: LEVELS.quay })
      // not on the bridge's road, nor at the landing
      .filter(({ x }, i) => (x < 2 || (x > 47 && x < 80) || (x > 132 && x < 200)) && hash(i, 7, 1) < 0.55)
      .map((head, i) => ({ ...head, yaw: head.yaw + (hash(i, 8, 1) - 0.5) * 3 })),
    posted = {
      birds: flock('gull', edge.length + heads.length, { perches: [...edge, ...heads], startle: 4 }),
      at: () => [-60, 12, 430],
      wide: 30,
      deep: 5,
    },
    // and on the roofs one sees from the square, the gallery and the quay
    roofs = [TOWER, { x: 20, z: 400 }].map(({ x, z }, i) => ({
      birds: flock('gull', ON_ROOFS, { perches: roofPlaces(houses, [x, z]), startle: 5, showNear: 260 }),
      ...{ at: () => [x, 44 - 20 * i, z], wide: 40, deep: 9 },
    })),
    all = [...wheeling, ...standing, posted, ...roofs];
  for (const { birds } of all) group.add(birds.mesh);
  return (seconds, day) => {
    for (const { birds, at, wide, deep } of all) {
      birds.only(day > 0.12 ? Infinity : 5); // few are up by night
      birds.update(...at(), wide, deep, seconds, GULL_PACE);
    }
  };
}
