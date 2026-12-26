/**
 * A dome of metal plates laid between ribs, whole over a hall or sunk to its shoulder in ash or sand; and a crown of a band and tall points worked into such a
 * curve, for the arms of who built it.
 *
 * ```js
 * import { metalDome, wroughtCrown } from 'roamwright/geometry/towns/metal-dome.js';
 *
 * const { side } = metalDome(into, { radius: 8, down: 1.3 }); // its middle on the ground, so that much of it stands out
 * wroughtCrown(into, { at: side.at, wide: 4 });
 * ```
 *
 * @level part
 * @need a dome of copper or bronze plates, whole or half buried; a crown worked in metal on a wall, a door or a shield
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { within } from '../props/craft.js';
import { writeShared } from '../props/shared-corners.js';
import { timber } from '../props/timber.js';

const ROWS = 9;

/** The dome, its middle at its joint. Joints: `top`; `side`, a place on its curve towards +z, y out of it and z down it. */
export const metalDome = definePart(
  'metalDome',
  {
    radius: [8, 0.5, 200, 'm'],
    down: [1.32, 0.2, 1.571, 'radians'], // from its top to its lowest edge
    ribs: [12, 3, 120],
    rib: [0.09, 0.005, 4, 'm'], // how thick, from its middle
    side: [1.02, 0, 1.571, 'radians'], // how far down the `side` lies
    metal: [0x8a4e2c],
    weathered: [0x3f6a5a], // what every third rib has turned, and the plates here and there
    stained: [0.18, 0, 1], // how much of the plates
  },
  (into, own) => {
    const { radius, down, ribs, rib, side, metal, weathered, stained } = own,
      chance = mulberry32(own.seed),
      [bright, green] = [C(metal), C(weathered)],
      sides = ribs * 4,
      on = (angle, tip, out = radius) => [
        Math.sin(tip) * Math.sin(angle) * out,
        Math.cos(tip) * out,
        Math.sin(tip) * Math.cos(angle) * out,
      ],
      runs = Array.from({ length: sides }, () => chance() * stained * 2),
      corners = [],
      triangles = [];
    for (let r = 0; r <= ROWS; r++)
      for (let k = 0; k <= sides; k++) {
        const angle = (k / sides) * TAU,
          tip = (r / ROWS) * down,
          old = Math.min(1, runs[k % sides] * (r / ROWS)); // it runs down from the seams
        corners.push([...on(angle, tip), ...on(angle, tip, 1), bright.map((value, c) => lerp(value, green[c], old))]);
        if (r && k) {
          const here = r * (sides + 1) + k;
          triangles.push(here, here - sides - 1, here - sides - 2, here, here - sides - 2, here - 1);
        }
      }
    within(into, 'metal', own, builder => {
      writeShared(builder, corners, triangles, bright);
      for (let k = 0; k < ribs; k++) {
        const angle = (k / ribs) * TAU,
          color = k % 3 ? dim(bright, 0.86) : green;
        for (let r = 0; r < ROWS; r++)
          timber(
            builder,
            on(angle, (r / ROWS) * down, radius + rib * 0.2),
            on(angle, ((r + 1) / ROWS) * down, radius + rib * 0.2),
            { wide: rib * 2, thick: rib * 1.6, ease: rib * 0.4, step: 1, end: 1 },
            color,
          );
      }
    });
    const frame = tip => (own.at ?? new Matrix4()).clone().multiply(new Matrix4().makeRotationX(tip).setPosition(...on(0, tip)));
    return { top: { at: frame(0), wide: radius, bone: own.bone }, side: { at: frame(side), wide: radius, bone: own.bone } };
  },
);

// A four-sided point that lies along -z at `x`, its half breadth, its height and its length given.
function spike(builder, x, [half, tall, long], color) {
  const foot = [[-half, 0], [0, tall], [half, 0]], // prettier-ignore
    faces = [
      [0, 1],
      [1, 2],
    ]; // prettier-ignore the two that are seen
  for (const [a, b] of faces) {
    const [[ax, ay], [bx, by]] = [foot[a], foot[b]],
      normal = [(ay - by) * -long, (bx - ax) * long, ax * by - bx * ay].map(value => value / (long * Math.hypot(half, tall)));
    writeShared(builder, [[x + ax, ay, 0], [x + bx, by, 0], [x, 0, -long]].map(at => [...at, ...normal, 1]), [0, 1, 2], color); // prettier-ignore
  }
}

/** The crown, lying on its joint, its points to -z. */
export const wroughtCrown = definePart(
  'wroughtCrown',
  {
    wide: [2.6, 0.05, 60, 'm'],
    high: [null, 0.02, 60, 'm'], // its middle point over its band; two fifths of its breadth, if not said
    points: [5, 1, 40],
    band: [0.13, 0.02, 1], // its band, a share of its breadth
    metal: [0xb08a3a],
  },
  (into, own) => {
    const { wide, points, band, metal } = own,
      high = own.high ?? wide * 0.42,
      gold = C(metal),
      thick = wide * 0.045,
      half = (points - 1) / 2;
    within(into, 'metal', own, builder => {
      timber(
        builder,
        [-wide / 2, thick / 2, 0],
        [wide / 2, thick / 2, 0],
        { wide: wide * band, thick, ease: thick * 0.2, step: 1, end: 1 },
        gold,
      );
      for (let k = 0; k < points; k++) {
        const off = half ? (k - half) / half : 0,
          x = off * wide * 0.46;
        spike(builder, x, [wide * 0.075, thick, high * (1 - 0.32 * Math.abs(off))], gold);
      }
    });
    return {};
  },
);
