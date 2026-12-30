/**
 * Balls to play with, and the rack they are kept on between two games.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { ballRack, playBall } from 'roamwright/geometry/props/ball-parts.js';
 *
 * playBall(new GeometryBuilder(), { wide: 0.24, color: 0xc4622d }); // for basketball
 * playBall(new GeometryBuilder(), { wide: 0.65, color: 0x4f7fa8, seams: 0 }); // to sit and stretch on
 * playBall(new GeometryBuilder(), { wide: 0.057, seams: 0, color: 0x265997, caps: 0xfff8db }); // a stripe
 * ballRack(new GeometryBuilder(), { caged: true }); // wire sides to hold the balls in transit
 * ballRack(new GeometryBuilder(), { across: 5, down: 3, balls: [0xc4622d, 0xe6e2d4, 0x2f5f9a] });
 * ```
 *
 * @level part
 * @need a ball, balls on a rack in a sports hall or a shop
 * @module
 */
import { Matrix4 } from 'three';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { metalBench } from './sheet-metal.js';
import { bentRod, turnedAt } from './turned.js';

const LEATHER = 0xc4622d,
  SEAM = 0x1d1c1b,
  ROUND = [12, 8, 5], // rings of a ball from pole to pole: near, across a room, far
  TAU = Math.PI * 2;

// One ball about its middle; its seams are two rings and lie turned by chance.
function ballAt(builder, [x, y, z], radius, { color, caps, seams, ink, detail, turn }) {
  const rings = ROUND[detail],
    profile = Array.from({ length: rings + 1 }, (_, i) => [
      Math.sin((i / rings) * Math.PI) * radius,
      -Math.cos((i / rings) * Math.PI) * radius,
    ]);
  const axis = new Matrix4().setPosition(x, y, z),
    sides = rings * 2;
  if (caps == null) turnedAt(builder, axis, profile, { sides }, C(color));
  else {
    const end = Math.round(rings / 3);
    turnedAt(builder, axis, profile.slice(0, end + 1), { sides }, C(caps));
    turnedAt(builder, axis, profile.slice(end, rings - end + 1), { sides }, C(color));
    turnedAt(builder, axis, profile.slice(rings - end), { sides }, C(caps));
  }
  if (detail) return;
  for (let k = 0; k < seams; k++) {
    const angle = turn + (k * Math.PI) / seams,
      [sine, cosine] = [Math.sin(angle), Math.cos(angle)],
      ring = Array.from({ length: 20 }, (_, i) => {
        const [a, b] = [Math.cos((i / 20) * TAU) * radius, Math.sin((i / 20) * TAU) * radius];
        return [x + a * cosine, y + b, z + a * sine];
      });
    bentRod(builder, ring, { thick: radius * 0.05, sides: 4, across: [-sine, 0, cosine], closed: true }, C(ink));
  }
}

/** A ball where it lies. Joint: `top`. */
export const playBall = definePart(
  'playBall',
  {
    wide: [0.24, 0.02, 3, 'm'],
    seams: [2, 0, 6],
    caps: [null], // a second colour at the two poles, leaving a stripe round the middle
    of: ['cloth'],
    color: [LEATHER],
    ink: [SEAM],
  },
  (into, own) => {
    const { wide, seams, caps, of, color, ink, detail, seed } = own;
    within(into, of, own, builder => ballAt(builder, [0, wide / 2, 0], wide / 2, { color, seams, caps, ink, detail, turn: seed * 1.3 }));
    return { top: standAt(own, [0, wide, 0], wide, wide) };
  },
);

/** A frame of tube on wheels, with balls on pairs of rails one over the other. With `balls: []`, leave the centres as joints for a different ball. Joints: `top`, `cradles`. */
export const ballRack = definePart(
  'ballRack',
  {
    across: [5, 1, 30],
    down: [3, 1, 8],
    ball: [0.24, 0.05, 1, 'm'],
    full: [0.8, 0, 1],
    wheels: [true],
    caged: [false], // bars around the shelf rails to keep the balls in as it rolls
    balls: [[LEATHER, LEATHER, 0xe6e2d4]],
    metal: [0x2c2f33],
  },
  (into, own) => {
    const { across, down, ball, full, wheels, caged, balls, metal, detail, seed } = own,
      each = ball * 1.08,
      x = (across * each) / 2 + 0.03,
      z = caged ? ball / 2 + 0.014 : ball * 0.42,
      low = wheels ? 0.16 : 0.1,
      rise = ball * 1.45,
      high = low + (down - 1) * rise + ball * 1.1,
      places = [],
      cradles = [],
      rest = Math.sqrt((ball / 2 + 0.01) ** 2 - (ball * 0.3) ** 2);
    within(into, 'iron', own, builder => {
      const { tube, chance, plate } = metalBench(builder, own, metal);
      for (const side of [-1, 1]) {
        for (const deep of [-1, 1]) tube([[side * x, wheels ? 0.06 : 0, deep * z], [side * x, high, deep * z]], { thick: 0.028 }); // prettier-ignore
        for (const y of [low, high]) tube([[side * x, y, -z], [side * x, y, z]], { thick: 0.024 }); // prettier-ignore
        if (wheels && detail < 2) for (const deep of [-1, 1]) tube([[side * x - 0.014, 0.04, deep * z], [side * x + 0.014, 0.04, deep * z]], { thick: 0.08 }); // prettier-ignore
      }
      for (let shelf = 0; shelf < down; shelf++) {
        const y = low + shelf * rise;
        for (const deep of [-1, 1]) tube([[-x, y, deep * ball * 0.3], [x, y, deep * ball * 0.3]], { thick: 0.02 }); // prettier-ignore
        for (let i = 0; i < across; i++)
          if (chance() < full) {
            const at = (i - (across - 1) / 2) * each;
            if (balls.length) places.push([at, y + rest, 0, balls[Math.floor(chance() * balls.length)], chance() * TAU]);
            else cradles.push(standAt(own, [at, y + rest, 0], ball, ball, { turn: chance() * TAU }));
          }
      }
      // Retain the balls at the back and sides. At the front they lift over a lip on each shelf.
      if (caged) {
        for (const y of [low, high]) plate([-x, y, -z], [x, y, -z], 0.018, 0.018, { ease: 0 });
        for (let i = 1; i < 2 * across; i++) {
          const at = (i / across - 1) * x;
          plate([at, low, -z], [at, high, -z], 0.008, 0.008, { ease: 0 });
        }
        for (const side of [-1, 1]) plate([side * x, low, 0], [side * x, high, 0], 0.009, 0.009, { ease: 0 });
        for (let shelf = 0; shelf < down; shelf++) {
          const y = low + shelf * rise + ball * 0.22;
          plate([-x, y, z], [x, y, z], 0.016, 0.016, { ease: 0 });
        }
      }
    });
    if (places.length)
      within(into, 'cloth', own, builder => {
        for (const [at, y, deep, color, turn] of places)
          ballAt(builder, [at, y, deep], ball / 2, { color, seams: 2, ink: SEAM, detail, turn: turn + seed });
      });
    return { cradles, top: standAt(own, [0, high, 0], x * 2, z * 2) };
  },
);
