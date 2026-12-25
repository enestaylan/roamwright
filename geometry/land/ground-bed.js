/**
 * Beds that lie on the ground wherever they are put: a shelf of bare rock swept clear of snow, a slide of broken stone under a cliff, ash
 * about a pyre. A bed is told by how high it lies over the ground at each point, not by a height of its own, so that `layOnGround`
 * (rendering/land/laid-on-ground.js) can set it down on any slope.
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { groundBed, strewShards } from 'roamwright/geometry/land/ground-bed.js';
 *
 * const random = mulberry32(7),
 *   bed = groundBed({ rings: 6, sides: 24, reach: [4, 5], random, rise: d => 0.04 * (1 - d), tint: () => [0.3, 0.28, 0.25] }),
 *   shards = strewShards({ count: 200, reach: [4, 5], random, tint: () => [0.4, 0.38, 0.33] });
 * ```
 *
 * @level matter
 * @need the shape of a patch of rock, rubble or ash that lies on the ground, whatever the ground is
 * @module
 */
import { TAU, sstep } from '../../math/numbers/scalar.js';

const RAGGED = { from: 0.75, least: 0.82, spread: 0.22 }, // past this share of the way out the rim wanders between these shares of it
  RIM_SUNK = -0.12; // metres: the last ring goes under the ground, so that no edge of the bed stands clear of it

/**
 * @typedef {object} Bed
 * @property {Float32Array} position Of each vertex, x and z about the bed's middle; its y is filled in when it is laid.
 * @property {Float32Array} color Linear RGB.
 * @property {Float32Array} rise How high each lies over the ground under it, metres.
 * @property {number[]} index
 */

/**
 * A round bed, in rings of vertices about its middle, its rim ragged and sunk.
 *
 * @param {object} bed
 * @param {number} bed.rings - Rings from the middle to the rim.
 * @param {number} bed.sides - Vertices to a ring.
 * @param {[number, number]} bed.reach - How far it lies out along x and z, metres.
 * @param {() => number} bed.random - Numbers from 0 to 1.
 * @param {(out: number, random: () => number) => number} bed.rise - Its height over the ground, metres, by how far out it is: 0 at the middle, 1 at
 *   the rim.
 * @param {(out: number, random: () => number) => number[]} bed.tint - Its colour there, linear RGB.
 * @returns {Bed}
 */
export function groundBed({ rings, sides, reach: [rx, rz], random, rise: riseAt, tint }) {
  const edge = Array.from({ length: sides }, () => RAGGED.least + random() * RAGGED.spread),
    count = 1 + rings * sides,
    position = new Float32Array(count * 3),
    color = new Float32Array(count * 3),
    rise = new Float32Array(count),
    index = [];
  rise[0] = riseAt(0, random);
  color.set(tint(0, random), 0);
  for (let r = 1; r <= rings; r++)
    for (let s = 0; s < sides; s++) {
      const v = 1 + (r - 1) * sides + s,
        bearing = (s / sides) * TAU,
        ring = r / rings,
        out = ring * (ring > RAGGED.from ? edge[s] : 1);
      position[v * 3] = Math.cos(bearing) * out * rx;
      position[v * 3 + 2] = Math.sin(bearing) * out * rz;
      rise[v] = r === rings ? RIM_SUNK : riseAt(out, random);
      color.set(tint(out, random), v * 3);
    }
  for (let s = 0; s < sides; s++) {
    const next = (s + 1) % sides;
    index.push(0, 1 + next, 1 + s);
    for (let r = 1; r < rings; r++) {
      const inner = 1 + (r - 1) * sides,
        outer = inner + sides;
      index.push(inner + s, inner + next, outer + s, inner + next, outer + next, outer + s);
    }
  }
  return { position, color, rise, index };
}

/**
 * Chips and flakes of stone strewn over such a bed, each a low three-sided shard with its ridge off its middle; they thin out towards its
 * rim, and a few lie past it on the bare ground.
 *
 * @param {object} shards
 * @param {number} shards.count - The most there are; those thinned out are left out of the index.
 * @param {[number, number]} shards.reach - The bed's own.
 * @param {() => number} shards.random - Numbers from 0 to 1.
 * @param {(random: () => number) => number[]} shards.tint - The colour of one, linear RGB.
 * @param {[number, number]} [shards.size=[0.04, 0.13]] - Half across the least and the greatest, metres; most are small.
 * @param {[number, number]} [shards.thins=[0.6, 1.15]] - How far out they begin to thin, and where none are left, the bed's rim at 1.
 * @returns {Bed}
 */
export function strewShards({ count, reach: [rx, rz], random, tint, size: [least, most] = [0.04, 0.13], thins: [from, to] = [0.6, 1.15] }) {
  const position = new Float32Array(count * 12),
    color = new Float32Array(count * 12),
    rise = new Float32Array(count * 4),
    index = [];
  for (let c = 0, v = 0; c < count; c++, v += 4) {
    const bearing = random() * TAU,
      out = Math.sqrt(random()) * to,
      kept = random() < 1 - sstep(from, to, out),
      x = Math.cos(bearing) * out * rx,
      z = Math.sin(bearing) * out * rz,
      size = (least + random() ** 2 * (most - least)) * (kept ? 1 : 0),
      turn = random() * TAU,
      tone = tint(random);
    for (let k = 0; k < 3; k++) {
      const corner = turn + (k / 3) * TAU + (random() - 0.5) * 0.9;
      position.set([x + Math.cos(corner) * size, 0, z + Math.sin(corner) * size * (0.5 + random() * 0.5)], (v + k) * 3);
      rise[v + k] = 0.02;
      color.set(tone, (v + k) * 3);
    }
    position.set([x + (random() - 0.5) * size * 0.6, 0, z + (random() - 0.5) * size * 0.6], (v + 3) * 3);
    rise[v + 3] = 0.03 + size * (0.3 + random() * 0.4);
    color.set(tone, (v + 3) * 3);
    if (kept) index.push(v, v + 3, v + 1, v + 1, v + 3, v + 2, v + 2, v + 3, v);
  }
  return { position, color, rise, index };
}
