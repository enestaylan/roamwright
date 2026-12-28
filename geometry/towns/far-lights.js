/**
 * The lights of a town across a valley or a water, as points: lamps along its streets and lit windows between them, thick by its shore or its middle and
 * thinner up its hills, for `createLightPoints` to draw in one go. Worker-safe.
 *
 * ```js
 * const shore = [[-900, 800], [700, 800], [700, 1400], [-900, 1400]];
 * const city = farLights({ outline: shore, every: 22, heightAt: (x, z) => (z - 800) * 0.08, seed: 3 }); // a hillside full of lights
 * const village = farLights({ outline: shore, every: 90, share: 0.4, up: [2, 4], heightAt: () => 5, seed: 3 }); // a few, low down
 * const road = farLights({ line: [[-900, 780], [700, 780]], every: 35, up: [8, 8], heightAt: () => 2 }); // the lamps along a quay or a bridge
 * const looks = { color: new THREE.Color(1, 0.7, 0.36), pointScale: { value: 900 }, emitterDiameter: 1.2, haloDiameter: 9 };
 * createLightPoints({ ...city, ...looks, intensity: { value: 1 } }); // 0 by day
 * ```
 *
 * @level place
 * @need the lights of a far town, a shore or a road at night
 * @module
 */

import { mulberry32 } from '../../math/numbers/random.js';
import { insidePolygon } from '../../math/plane/polygon.js';

/**
 * Lays them out.
 *
 * @param {object} o
 * @param {number[][]} [o.outline] Where the town stands, `[x, z]`, metres. @param {number[][]} [o.line] Or a road along which they stand in a row.
 * @param {number} [o.every=30] Metres between two. @param {number} [o.share=0.8] How many of them burn, 0 to 1.
 * @param {number[]} [o.up=[4, 14]] The least and the most of their height over the ground, metres.
 * @param {(x: number, z: number) => number} [o.heightAt] The ground's height, metres; 0 everywhere if not given.
 * @param {number} [o.seed=0] The same seed lays them the same.
 * @returns {{ positions: Float32Array, seeds: Float32Array }} Three numbers and one for each, as `createLightPoints` takes them.
 */
export function farLights({ outline, line, every = 30, share = 0.8, up = [4, 14], heightAt = () => 0, seed = 0 }) {
  const random = mulberry32(seed + 4211),
    positions = [],
    seeds = [],
    add = (x, z) => {
      const luck = random();
      if (random() > share) return;
      positions.push(x, heightAt(x, z) + up[0] + (up[1] - up[0]) * luck * luck, z);
      seeds.push(random());
    };
  if (line)
    for (let i = 0; i + 1 < line.length; i++) {
      const [[x0, z0], [x1, z1]] = [line[i], line[i + 1]],
        count = Math.max(1, Math.round(Math.hypot(x1 - x0, z1 - z0) / every));
      for (let k = 0; k < count; k++) add(x0 + ((x1 - x0) * (k + 0.5)) / count, z0 + ((z1 - z0) * (k + 0.5)) / count);
    }
  if (outline) {
    const [xs, zs] = [0, 1].map(axis => outline.map(point => point[axis]));
    for (let z0 = Math.min(...zs); z0 < Math.max(...zs); z0 += every)
      for (let x0 = Math.min(...xs); x0 < Math.max(...xs); x0 += every) {
        const [x, z] = [x0 + random() * every, z0 + random() * every];
        if (insidePolygon(outline, x, z)) add(x, z);
      }
  }
  return { positions: new Float32Array(positions), seeds: new Float32Array(seeds) };
}
