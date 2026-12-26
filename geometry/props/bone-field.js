/**
 * Bones lying loose over ground where many have died or been eaten: a battlefield years after, a beast's lair, the floor under a tower. Long
 * bones and skulls, each of a shade of its own; near or far they are one drawn batch. (A few bones on a floor are the kind `strewnBones`; a
 * heap is `emberBoneHeap` or `ashBoneMound`, geometry/props/bone-heaps.js.)
 *
 * ```js
 * import { mulberry32 } from 'roamwright/math/numbers/random.js';
 * import { createUnitShapes } from 'roamwright/geometry/builder/primitives.js';
 * import { strewBones } from 'roamwright/geometry/props/bone-field.js';
 *
 * strewBones(into, createUnitShapes(), { x: 0, z: 0, outer: 20, count: 300, groundAt, random: mulberry32(7) });
 * ```
 *
 * @level part
 * @need bones lying about over an open ground
 * @module
 */
import { TAU } from '../../math/numbers/scalar.js';
import { dim } from '../../math/numbers/color.js';
import { C } from '../builder/primitives.js';
import { femur, skull } from './remains.js';

const SOCKET = 0x1e1c1a, // what is dark in a skull
  OVER = 0.03; // metres a bone's middle lies over the ground

/**
 * Lays them. They lie evenly by the square metre between two rings round a point, or in one arc of that, or over a square of ground (`area`).
 *
 * @param {{ add: Function }} sink - Where the shapes go: a builder, or a batch of remains of one material.
 * @param {{ sph: object, cone6: object }} shapes - The unit shapes they are made of (`createUnitShapes`).
 * @param {object} field
 * @param {number[]} [field.area] - `[x0, z0, x1, z1]` in place of the rings, metres.
 * @param {(x: number, z: number) => boolean} [field.but] - Where none lies: a trodden way.
 * @param {number} [field.x=0] - The middle of the rings, metres.
 * @param {number} [field.z=0]
 * @param {number} [field.inner=0] - The radius within which none lie, metres.
 * @param {number} [field.outer=10] - And beyond which none lie.
 * @param {number} field.count - How many bones and skulls.
 * @param {number} [field.from=0] - The arc they lie in, radians: 0 is along x, and it runs towards z.
 * @param {number} [field.to=TAU]
 * @param {number | number[]} [field.tone=0xb4ab96] - The bones' colour, packed sRGB; each is a little off it. Of several, each takes one by chance.
 * @param {number} [field.skulls=7] - Every which one is a skull.
 * @param {boolean} [field.split=false] - The long bones broken short, as when gnawed or trodden.
 * @param {number} [field.size=1] - Times a man's bones, for a field that must read from far off.
 * @param {(x: number, z: number) => number} field.groundAt - The ground's height, metres.
 * @param {() => number} field.random - Numbers from 0 to 1 that they are drawn by.
 */
export function strewBones(
  sink,
  shapes,
  {
    area,
    but,
    x = 0,
    z = 0,
    inner = 0,
    outer = 10,
    count,
    from = 0,
    to = TAU,
    tone = 0xb4ab96,
    skulls = 7,
    split = false,
    size = 1,
    groundAt,
    random,
  },
) {
  const shortest = split ? 0.18 : 0.32,
    longer = split ? 0.22 : 0.3;
  for (let i = 0; i < count; i++) {
    const bearing = from + random() * (to - from),
      off = inner + Math.sqrt(random()) * (outer - inner),
      [bx, bz] = area
        ? [area[0] + random() * (area[2] - area[0]), area[1] + random() * (area[3] - area[1])]
        : [x + Math.cos(bearing) * off, z + Math.sin(bearing) * off];
    if (but?.(bx, bz)) continue;
    const y = groundAt(bx, bz) + OVER,
      colour = dim(C(typeof tone === 'number' ? tone : tone[Math.floor(random() * tone.length)], 0.12, random), 0.75 + random() * 0.25),
      yaw = random() * TAU,
      length = (shortest + random() * longer) * size;
    if (i % skulls === 0)
      skull(sink, shapes, { x: bx, y: y - 0.06 * size, z: bz, scale: (0.2 + random() * 0.06) * size, yaw, tone: colour, dark: C(SOCKET) });
    else
      femur(sink, shapes, [bx, y, bz], [bx + Math.cos(yaw) * length, y + (random() - 0.5) * 0.06, bz + Math.sin(yaw) * length], {
        radius: (0.022 + random() * 0.012) * size,
        tone: colour,
      });
  }
}
