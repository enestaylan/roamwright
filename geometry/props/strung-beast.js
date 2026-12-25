/**
 * A dead beast strung up by its hind legs: a sheep or a goat at a butcher's, a hare or a deer from the hunt, an offering on a pole. It hangs
 * straight down from its joint, whatever way that looks.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { bole } from 'roamwright/geometry/props/growth-parts.js';
 * import { strungBeast } from 'roamwright/geometry/props/strung-beast.js';
 *
 * const into = new GeometryBuilder(),
 *   { top } = bole(into, { high: 4, thick: 0.14, lean: 0.4 });
 * strungBeast(into, { at: top.at, drop: 0.5, hide: 0x8a7e68, horns: 0.2 });
 * strungBeast(into, { long: 0.32, legs: 1.5, drop: 0.1, hide: 0x7a6448 }); // a hare
 * ```
 *
 * @level part
 * @need a slaughtered sheep, a goat or game hung up by its hind legs
 * @module
 */
import { Matrix4 } from 'three';
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { limb, limbSides, ringed } from './limb.js';

const SIDES = [10, 7, 5],
  // its trunk from the hips down to the neck, shares of its length: how far down, half its breadth, half its depth, and how far its belly sags
  TRUNK = [
    [0, 0.05, 0.06, 0],
    [0.09, 0.15, 0.17, 0],
    [0.3, 0.17, 0.2, 0.015],
    [0.56, 0.185, 0.235, 0.03],
    [0.8, 0.16, 0.22, 0.02],
    [0.95, 0.1, 0.15, 0.02],
    [1.12, 0.075, 0.1, 0.045], // the neck, bent by the head's weight
    [1.24, 0.07, 0.085, 0.09],
  ];

/** The beast on its cord. Joint: `end`, its nose, for what drips from it. */
export const strungBeast = definePart(
  'strungBeast',
  {
    long: [0.75, 0.05, 4, 'm'], // its trunk
    legs: [1, 0.2, 3], // how long they are beside what a sheep's are
    drop: [0.4, 0, 20, 'm'], // the cord from its joint to its hooves
    turn: [null, -7, 7, 'radians'], // by chance if not said
    hide: [0x8a7e68],
    mottled: [0.08, 0, 0.5],
    foul: [0.35, 0, 1], // how dark its throat and head are with blood
    shanks: [null], // its lower legs and its muzzle; its hide's, darker, if not said
    horns: [0, 0, 2, 'm'],
    horn: [0x6a5e4c],
    cord: [0x4a3a2a],
  },
  (into, own) => {
    const { long, legs, drop, mottled, foul, horns, horn, cord, detail, seed } = own,
      chance = mulberry32(seed),
      upright = own.at ? new Matrix4().copyPosition(own.at) : new Matrix4(),
      placed = { ...own, at: upright.multiply(new Matrix4().makeRotationY(own.turn ?? chance() * TAU)) },
      sides = SIDES[detail],
      hide = C(own.hide, mottled, chance),
      shank = own.shanks === null ? dim(hide, 0.62) : C(own.shanks),
      hips = -drop - 0.5 * long * legs,
      sway = (chance() - 0.5) * 0.06 * long,
      put = (x, y, z) => [x * long + sway * y, hips - y * long, z * long],
      rows = detail > 1 ? TRUNK.filter((_, i) => i % 2 === 0 || i === TRUNK.length - 1) : TRUNK,
      rings = rows
        .map(([down, half, deep, out]) => {
          const dark = lerp(1, 0.55, foul * Math.max(0, (down - 0.6) / 0.64));
          return Array.from({ length: sides }, (_, i) => {
            const a = (i / sides) * TAU,
              [x, y, z] = put(Math.sin(a) * half, down, Math.cos(a) * deep + out);
            return [x, y, z, dark * (0.88 + 0.24 * chance())];
          });
        })
        .reverse(),
      [nx, ny, nz] = put(0, 1.52, 0.2);
    within(into, 'cloth', placed, builder => {
      const line = (points, thick, tip, color) =>
        limb(builder, points.map(point => put(...point)), { thick: thick * long, tip, sides: limbSides(0.1, detail), chance }, color); // prettier-ignore
      ringed(builder, rings, hide);
      // its head, the nose the lowest of it
      line([[0, 1.16, 0.06], [0, 1.27, 0.11], [0, 1.4, 0.17], [0, 1.52, 0.2]], 0.19, 0.42, dim(hide, lerp(1, 0.5, foul))); // prettier-ignore
      for (const side of [-1, 1]) {
        const stray = (chance() - 0.5) * 0.08;
        line([[side * 0.09, 0.12, 0], [side * 0.07, -0.16 * legs, -0.05], [side * 0.03, -0.5 * legs, 0]], 0.15, 0.3, shank); // prettier-ignore
        line([[side * 0.1, 0.84, 0.13], [side * 0.11, 1.08, 0.24 + stray], [side * 0.08, 0.84 + 0.52 * legs, 0.24 + stray]], 0.11, 0.42, shank); // prettier-ignore
        if (detail > 1) continue;
        line(
          [
            [side * 0.07, 1.22, 0.08],
            [side * 0.17, 1.32, 0.05],
          ],
          0.07,
          0.2,
          dim(hide, 0.7),
        ); // its ears, fallen forward
        if (horns) limb(builder, [[side * 0.05, 1.22, 0.06], [side * 0.09, 1.2, -0.04], [side * 0.13, 1.32, -0.1]].map(([x, y, z]) => put(x, 1.22 + (y - 1.22) * (horns / long) * 3, z * (1 + horns))), { thick: 0.045 * long, chance }, C(horn)); // prettier-ignore
      }
      limb(builder, [[0, 0, 0], [sway * 0.4, -drop / 2, 0], put(0, -0.5 * legs, 0)], { thick: 0.022, tip: 1, sides: 3, chance }, C(cord)); // prettier-ignore
    });
    return { end: standAt(placed, [nx, ny, nz]) };
  },
);
