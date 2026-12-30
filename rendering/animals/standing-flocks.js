/**
 * Birds that stand about where people leave crumbs, pigeons in a square or sparrows by the tables: each flock pecks round its place until someone comes too near, goes up all together, turns
 * once or twice over the roofs' foot and comes down again. By night most of them are at roost.
 *
 * ```js
 * const flocks = createStandingFlocks([{ x: 4, z: 12, count: 24, reach: 5, on: [[8, 12, 3.4]] }], { heightAt: () => 0, lens: camera, random: mulberry32(7) });
 * scene.add(flocks.group);
 * flocks.update(1 / 60, 1); // each frame: its seconds, and how much of a day it is
 * ```
 *
 * @level place
 * @need pigeons in a square that fly up when somebody walks through them
 * @module
 */
import * as THREE from 'three';
import { createBirdFlock } from './bird-flock.js';

const PACE = 8.5, // metres a second in the air
  AWAKE = 0.12, // how much of a day it must be for more than a few to be about
  LATE = 3; // so many of a flock are, by night

// Places on the ground round a middle, thickest within, each looking its own way.
const perchesOf = ({ x, z, count, reach }, heightAt, random) =>
  Array.from({ length: count }, () => {
    const [turn, far] = [random() * 2 * Math.PI, reach * random() ** 0.8],
      at = { x: x + Math.cos(turn) * far, z: z + Math.sin(turn) * far };
    return { ...at, y: heightAt(at.x, at.z), yaw: random() * 2 * Math.PI, ground: true };
  });
// And on what stands there, where nothing is pecked.
const topsOf = (on, heightAt, random) => on.map(([x, z, up]) => ({ x, z, y: heightAt(x, z) + up, yaw: random() * 2 * Math.PI }));

/**
 * @param {{ x: number, z: number, count: number, reach: number, on?: number[][], kind?: string, startle?: number, up?: number, wide?: number }[]} rows The flocks: where, how many, how far they stand
 *   about it in metres; `kind` of bird (`pigeon`), how near one may come (`startle`, 2.4 m), how high they turn over it (`up`, 9 m) and on how wide a round (`wide`, 15 m); `on`, those besides who stand on a lamp, a post or a roof, one each: `[x, z, metres over the ground]`.
 * @param {object} o
 * @param {(x: number, z: number) => number} o.heightAt The ground's height. @param {import('three').Camera} o.lens Whose coming startles them.
 * @param {() => number} o.random @param {number} [o.showNear=130] Metres from which they are drawn.
 * @returns {{ group: THREE.Group, update: (dt: number, day: number) => void }} `update` once a frame: its seconds, and `day`, 0 by night to 1.
 */
export function createStandingFlocks(rows, { heightAt, lens, random, showNear = 130 }) {
  const group = new THREE.Group(),
    flocks = rows.map(({ kind = 'pigeon', startle = 2.4, up = 9, wide = 15, on = [], ...row }) => {
      const perches = [...perchesOf(row, heightAt, random), ...topsOf(on, heightAt, random)],
        birds = createBirdFlock({ kind, count: perches.length, lens, random, showNear, shadows: true, perches, startle });
      group.add(birds.mesh);
      return { birds, at: [row.x, heightAt(row.x, row.z) + up, row.z, wide, up / 3] };
    });
  let seconds = 0;
  return {
    group,
    update(dt, day) {
      seconds += dt;
      for (const { birds, at } of flocks) {
        birds.only(day > AWAKE ? Infinity : LATE);
        birds.update(...at, seconds, PACE);
      }
    },
  };
}
