/**
 * Broken rock as it falls and lies: blocks parted along flat joints with their corners chipped, many small to few large, sunk
 * in what they lie on and leaning on one another. Pure arithmetic, worker-safe.
 *
 * ```js
 * const { position, normal, height } = brokenRock(mulberry32(7), { flat: 0.5 }); // the corners of one block, a metre across
 * ```
 *
 * @level matter
 * @need a broken block's bare corners, for stones drawn by the hundred or at rest on ground of your own
 * @module
 */

import { TAU, lerp } from '../../math/numbers/scalar.js';
import { bodyReach, boxBody, cutBody } from '../meshes/convex-cut.js';

/**
 * One broken block, about a metre across, its longest side level and its broadest face down, its middle at the origin.
 * @param {() => number} random - Deterministic random numbers in [0, 1).
 * @param {object} [options]
 * @param {number} [options.breaks=5] - Large faces the break left, besides the joints it parted along.
 * @param {number} [options.chips=9] - Small ones, off its corners and edges.
 * @param {number} [options.flat=0.66] - Its height for its length.
 * @returns {{ position: Float32Array, normal: Float32Array, height: number }} Three corners a triangle.
 */
export function brokenRock(random, { breaks = 5, chips = 9, flat = 0.66 } = {}) {
  const hy = 0.5 * flat * lerp(0.85, 1.15, random()),
    hz = 0.5 * lerp(0.62, 0.95, random());
  let body = boxBody(0.5, -hy, hy, hz);
  const cut = (n, off) => {
    const length = Math.hypot(...n),
      unit = n.map(v => v / length);
    body = cutBody(body, unit, bodyReach(body, unit) - off);
  };
  for (let i = 0; i < breaks; i++) {
    // mostly at its upper part: it lies on the face it is broadest on
    const a = ((i + 0.8 * random()) / breaks) * TAU;
    cut([Math.cos(a), lerp(-0.25, 1.1, random()), Math.sin(a)], lerp(0.08, 0.24, random()));
  }
  for (let i = 0; i < chips; i++) {
    const a = random() * TAU,
      y = lerp(-1, 1, random());
    cut([Math.cos(a), y, Math.sin(a) * 1.2], lerp(0.012, 0.055, random()));
  }
  const position = [],
    normal = [];
  let low = Infinity,
    high = -Infinity;
  for (const ring of body) {
    for (const p of ring) {
      low = Math.min(low, p[1]);
      high = Math.max(high, p[1]);
    }
    // the ring's own face, by Newell: a sliver of three points does not decide it
    let nx = 0,
      ny = 0,
      nz = 0;
    ring.forEach((p, i) => {
      const q = ring[(i + 1) % ring.length];
      nx += (p[1] - q[1]) * (p[2] + q[2]);
      ny += (p[2] - q[2]) * (p[0] + q[0]);
      nz += (p[0] - q[0]) * (p[1] + q[1]);
    });
    const length = Math.hypot(nx, ny, nz);
    if (length < 1e-7) continue;
    for (let i = 1; i + 1 < ring.length; i++)
      for (const p of [ring[0], ring[i], ring[i + 1]]) {
        position.push(...p);
        normal.push(nx / length, ny / length, nz / length);
      }
  }
  return { position: Float32Array.from(position), normal: Float32Array.from(normal), height: high - low };
}

/**
 * A size drawn as broken rock comes, many small to few large: the count over a size goes as its power `-order`,
 * about 2 to 2.6 for rock broken by a fall (an estimate from what is known of fragments, not of one place).
 *
 * @param {() => number} random A number from 0 to 1.
 * @param {number} least The smallest size.
 * @param {number} most The largest.
 * @param {number} [order=2.3] The power; the nearer 0, the more large ones there are.
 * @returns {number} The size, in the same measure.
 */
export function brokenSize(random, least, most, order = 2.3) {
  const a = least ** -order,
    b = most ** -order;
  return (a - random() * (a - b)) ** (-1 / order);
}

/**
 * Lays stones where they would come to rest: the large first, then smaller ones against them and into the gaps, each sunk into
 * the ground and tilted with it.
 *
 * @param {object} options
 * @param {Array<{ x: number, y: number, z: number, reach: number, most: number, count: number, rise?: number, fall?: number }>} options.places - Where
 *   stone gathers: the middle, how far it spreads, the largest stone that finds room there, how many lie, and how far over and
 *   under the middle's height the ground there may lie (1.5 and 4 m).
 * @param {(x: number, z: number, over: number) => number} options.groundAt - The highest ground at a point no higher than `over`,
 *   or -Infinity.
 * @param {number} options.kinds - How many shapes there are.
 * @param {number} [options.least=0.25] - Metres: the smallest stone.
 * @param {number} [options.sunk=0.3] - The share of a stone's height that lies in the ground, about.
 * @param {number} [options.step=0.9] - Metres, for a stone of a metre: where the ground falls away more within it, it has rolled on.
 * @param {() => number} options.random - Deterministic random numbers in [0, 1).
 * @returns {Float32Array[]} For each shape, its stones {@link STONE_NUMBERS} each: x, y, z, size, and its turn as a quaternion.
 */
export function restStones({ places, groundAt, kinds, least = 0.25, sunk = 0.3, step = 0.9, random }) {
  const laid = Array.from({ length: kinds }, () => []);
  for (const place of places) {
    const sizes = Array.from({ length: place.count }, () => brokenSize(random, least, Math.max(least * 1.01, place.most))).sort(
        (a, b) => b - a,
      ),
      here = []; // x, z, size and top of the stones laid at this place
    for (const size of sizes) {
      const radius = size * 0.45,
        // a small stone comes to rest against a large one as often as not
        by = here.length && size < here[0][2] * 0.6 && random() < 0.6 ? here[Math.floor(random() ** 2 * here.length)] : null,
        a = random() * TAU,
        off = by ? (by[2] * 0.5 + radius) * lerp(0.6, 1.05, random()) : place.reach * Math.sqrt(random()),
        x = (by ? by[0] : place.x) + Math.cos(a) * off,
        z = (by ? by[1] : place.z) + Math.sin(a) * off,
        over = place.y + (place.rise ?? 1.5) + size * 0.3;
      let y = groundAt(x, z, over);
      if (y === -Infinity || y < place.y - (place.fall ?? 4)) continue;
      const east = groundAt(x + radius, z, over),
        west = groundAt(x - radius, z, over),
        north = groundAt(x, z + radius, over),
        south = groundAt(x, z - radius, over);
      let low = Math.min(east, west, north, south);
      if (low < y - step * size) {
        if (low < y - 2.2 * step * size) continue;
        y = lerp(low, y, 0.5); // wedged between two steps
      }
      // what it would run into it lies on, if that is larger, a heap being stone on stone; else it finds no room
      let room = true;
      for (const [ox, oz, os, top] of here) {
        const reach = (os + size) * 0.36,
          d = Math.hypot(ox - x, oz - z);
        if (d >= reach) continue;
        if (size > os * 0.8 || top > y + os) {
          room = false;
          break;
        }
        const rest = top - size * 0.12 - (d / reach) ** 2 * os * 0.45;
        if (rest > y) y = low = rest;
      }
      if (!room) continue;
      // it lies with the ground, and leans on the one it stopped at
      let tx = (west - east) / (2 * radius) + (random() - 0.5) * 0.5,
        tz = (south - north) / (2 * radius) + (random() - 0.5) * 0.5;
      if (by) {
        const lean = 0.45 * random();
        tx += Math.cos(a) * lean;
        tz += Math.sin(a) * lean;
      }
      const steep = Math.hypot(tx, tz),
        share = steep > 0.8 ? 0.8 / steep : 1,
        ux = tx * share,
        uz = tz * share,
        // from upright to the ground's own slope, then turned about it
        length = Math.hypot(ux, 1, uz),
        yaw = random() * Math.PI,
        cy = Math.cos(yaw),
        sy = Math.sin(yaw),
        qx = uz / length,
        qz = -ux / length,
        qw = 1 + 1 / length,
        q = Math.hypot(qx, qz, qw);
      const X = qx / q,
        Z = qz / q,
        Wq = qw / q;
      const middle = lerp(low, y, 0.6) + size * (0.33 - sunk * lerp(0.6, 1.4, random()) * 0.66);
      laid[Math.floor(random() * kinds)].push(x, middle, z, size, X * cy - Z * sy, Wq * sy, Z * cy + X * sy, Wq * cy);
      here.push([x, z, size, middle + size * 0.3]);
    }
  }
  return laid.map(list => Float32Array.from(list));
}

/** Numbers to a stone of {@link restStones}. */
export const STONE_NUMBERS = 8;
