/**
 * Small things thrown out of a hand on to a table or a floor: they fall, bounce twice, lower each time, then spin and skid to where they lie.
 * Dice, knucklebones, coins, stones of a game. Where each comes to rest is given, so that what was thrown can be read.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createThrownThings } from 'roamwright/rendering/props/thrown-things.js';
 *
 * const dice = [new THREE.Mesh(geometry, material), new THREE.Mesh(geometry, material)];
 * const { group, update } = createThrownThings(
 *   dice.map((thing, i) => ({ thing, x: 0.75 + i * 0.13, z: 1.5, yaw: i })),
 *   { lift: 0.014 },
 * );
 * scene.add(group);
 * update(seconds); // from the throw on
 * ```
 *
 * @level part
 * @need dice or coins cast, that must fall as told
 * @module
 */
import { Group } from 'three';

// Each stretch of the way: when it ends (seconds after the hand opens), how much of the way it has brought them, and how high it bounces
const STRETCHES = [
    { until: 0.36, way: 0.6 },
    { until: 0.7, way: 0.8, bounce: 0.16 },
    { until: 0.92, way: 0.89, bounce: 0.06 },
  ],
  LANDED = 0.92,
  SKID = 1.7, // seconds
  STILL = LANDED + SKID;

/** How far along they are `fallen` seconds after the hand opened, 0 to 1, and how high, metres; thrown from `hand` metres up. */
function flightAt(fallen, hand) {
  let [from, begun] = [0, 0];
  for (const { until, way, bounce } of STRETCHES) {
    if (fallen < until) {
      const u = (fallen - begun) / (until - begun);
      return { way: from + (way - from) * u, high: bounce ? bounce * 4 * u * (1 - u) : hand * (1 - u * u) };
    }
    [from, begun] = [way, until];
  }
  return { way: from + (1 - from) * (1 - (1 - Math.min(1, (fallen - LANDED) / SKID)) ** 2.6), high: 0 };
}

/**
 * Makes the throw, out of a hand at the group's origin.
 *
 * @param {{ thing: import('three').Object3D, x: number, z: number, yaw?: number }[]} things - What is thrown, and where each comes to lie
 *   (metres from under the hand) and which way round (radians).
 * @param {object} [thrown]
 * @param {number} [thrown.hand=0.75] - The hand's height over the floor, metres. The floor is at y 0.
 * @param {number} [thrown.lift=0] - From the floor to a thing's own origin where it lies.
 * @param {number} [thrown.apart=0.045] - Seconds between one leaving the hand and the next.
 * @returns {{ group: Group, update: (seconds: number) => void }} The things, and what puts them where they are so long after the throw began.
 */
export function createThrownThings(things, { hand = 0.75, lift = 0, apart = 0.045 } = {}) {
  const group = new Group();
  for (const { thing } of things) group.add(thing);
  return {
    group,
    update(seconds) {
      things.forEach(({ thing, x, z, yaw = 0 }, i) => {
        const fallen = Math.max(0, seconds - i * apart),
          { way, high } = flightAt(fallen, hand),
          spin = (i % 2 ? -1 : 1) * (9 + i * 2.3),
          left = Math.max(0, 1 - fallen / STILL);
        thing.position.set(x * way, lift + high, z * way);
        thing.rotation.set(fallen < LANDED ? spin * (LANDED - fallen) : 0, yaw + spin * left ** 2 * 1.6, 0);
      });
    },
  };
}
