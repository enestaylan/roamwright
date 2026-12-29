/**
 * The works at a wall under siege, each where it stands on the ground: ladders, and barricades across a street's mouth. The engines that
 * throw, roll and ram are machines (geometry/machines/siege-kinds.js). Worker-safe.
 *
 * ```js
 * const shapes = createUnitShapes();
 * barricade(into, shapes, mulberry32(4), groundAt, { ax: -5, az: 0, bx: 5, bz: 0 }); // from one house to the other
 * siegeLadder(into, shapes, { x: 0, y: 0, z: 3.6, topY: 8, top: 0, tone: [0.4, 0.3, 0.2] });
 * ```
 *
 * @level place
 * @need a street barricaded with carts and barrels, or ladders against a wall
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS } from '../builder/primitives.js';

/** The timbers of a siege's works at the wall (sRGB hex). */
export const SIEGE_WORKS = Object.freeze({ timber: Object.freeze([0x6a5038, 0x5a4430, 0x7a5e40]) });

/**
 * A siege ladder from the ground at (x, y, z) up to a parapet at (x, topY, top): two rails, and rungs every 0.4 m.
 * @param {{ add: Function }} sink A builder.
 * @param {object} U The unit shapes (`box`).
 * @param {object} options
 * @param {number} options.x
 * @param {number} options.y The ground at its foot.
 * @param {number} options.z Its foot.
 * @param {number} options.topY The height its top leans on.
 * @param {number} options.top Where along z its top leans on the wall.
 * @param {number[]} options.tone Its wood (`C`).
 */
export function siegeLadder(sink, U, { x, y, z, topY, top, tone }) {
  const run = z - top,
    rise = topY - y,
    long = Math.hypot(run, rise),
    tip = -Math.atan2(run, rise),
    dz = Math.sin(-tip),
    dy = Math.cos(tip);
  for (const side of [-0.28, 0.28]) sink.add(U.box, tone, TRS(x + side, y, z, 0.09, long, 0.11, 0, tip));
  for (let d = 0.35; d < long - 0.2; d += 0.4) sink.add(U.box, tone, TRS(x, y + dy * d, z - dz * d, 0.6, 0.05, 0.06));
}

/**
 * A barricade across a street's mouth from (ax, az) to (bx, bz): overturned carts, beams and barrels heaped breast-high.
 * @param {{ add: Function }} sink A builder.
 * @param {object} shapes The unit shapes (`box`, `cyl`).
 * @param {() => number} random The stream it is drawn from.
 * @param {(x: number, z: number) => number} ground The ground's height.
 * @param {object} options
 * @param {number} options.ax
 * @param {number} options.az
 * @param {number} options.bx
 * @param {number} options.bz
 * @param {number[]} [options.timber] The woods it is heaped of (sRGB hex).
 */
export function barricade(sink, shapes, random, ground, { ax, az, bx, bz, timber = SIEGE_WORKS.timber }) {
  const len = Math.hypot(bx - ax, bz - az),
    yaw = Math.atan2(bx - ax, bz - az);
  for (let d = 0.6; d < len; d += 1.1 + random() * 0.6) {
    const x = ax + ((bx - ax) * d) / len + (random() - 0.5) * 0.6,
      z = az + ((bz - az) * d) / len + (random() - 0.5) * 0.6,
      y = ground(x, z),
      tone = C(timber[Math.floor(random() * timber.length)], 0.1, random);
    if (random() < 0.3) sink.add(shapes.cyl, tone, TRS(x, y, z, 0.7, 0.95, 0.7, random() * TAU));
    else
      sink.add(
        shapes.box,
        tone,
        TRS(x, y, z, 1.3 + random(), 0.9 + random() * 0.6, 0.5 + random() * 0.4, yaw + (random() - 0.5) * 0.5, (random() - 0.5) * 0.3),
      );
    if (random() < 0.5)
      sink.add(shapes.box, tone, TRS(x, y + 0.9, z, 2.6, 0.18, 0.2, yaw + (random() - 0.5) * 0.8, 0, (random() - 0.5) * 0.5));
  }
}
