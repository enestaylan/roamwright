/**
 * The two gates of the campus, stood on its ground: guard houses, barriers, flagpoles and railings, the flags that fly there and the roses on the outer lawn.
 *
 * @module
 */
import { roundOutline } from 'roamwright/geometry/ground/basin.js';
import { buildIronFence } from 'roamwright/geometry/towns/iron-fence.js';
import { GATE_FLAGS, GATE_RAIL, GATE_ROSES, GATE_THINGS } from './data/gates.js';
import { FLAG_COLOURS } from './odeon/dressing.js';

const TOP = 0.15; // of a pole, over its flag

/**
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces What they are added to.
 * @param {(x: number, z: number) => number} groundAt How high the land lies, metres.
 * @param {(row: object) => object} plant Stands one fitting on that ground and gives it back with its height.
 * @returns {{ points: number[][], y0: number, y1: number }[]} What one cannot walk through.
 */
export function buildGates(faces, groundAt, plant) {
  const solids = GATE_THINGS.map(({ solid: [wide, deep, high], ...row }) => {
    const { x, z, y } = plant(row),
      { ax, az } = row,
      corner = (along, out) => [x + ax * along - az * out, z + az * along + ax * out];
    return { points: [corner(-wide, -deep), corner(wide, -deep), corner(wide, deep), corner(-wide, deep)], y0: y - 0.5, y1: y + high };
  });
  return [...solids, ...buildIronFence(faces, { ...GATE_RAIL, heightAt: groundAt }).solids];
}

/** @returns {object[]} The flags at the main gate, as `createFrontFlags` takes them. @param {(x: number, z: number) => number} groundAt How high the land lies, metres. */
export const gateFlags = groundAt =>
  GATE_FLAGS.map(({ kind, x, z, ax, az, up }) => ({
    ...{ x, y: groundAt(x, z), z, ax, az, lean: Math.PI / 2, long: up - TOP, size: [1.6, 2.4] },
    ...{ kind, colours: FLAG_COLOURS[kind] },
  }));

/** @returns {object[]} The roses of the outer lawn, as `flowerBed` takes them. @param {(x: number, z: number) => number} groundAt How high the land lies, metres. */
export const gateRoses = groundAt =>
  GATE_ROSES.map(([x, z], i) => ({
    ...{ points: roundOutline(x, z, 0.45), groundAt, seed: 31 + i, high: 0.86, apart: 0.24, each: 2, head: 0.046 },
    blossoms: [0xd98a9c, 0xe7b3bb],
  }));
