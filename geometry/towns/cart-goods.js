/**
 * What a cart or a stand of today has to sell, as faces for a town's material: rings of bread, rolls, cobs, a heap of nuts with paper cones
 * in it, fruit in a pyramid, cans, bottles, flowers in buckets. {@link layGoods} fills a shelf of any size with one of them. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * layGoods(faces, { what: 'cans', across: [-0.5, 0.5], deep: [-0.2, 0.2], up: 0.9, random: mulberry32(3) });
 * ```
 *
 * @level part
 * @need bread, fruit, nuts, cans, bottles or cut flowers set out on a shelf in a street
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { layRing, layRound } from '../builder/city-round.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const TURN = Math.PI * 2,
  PAPER = 0xe9e2d0, // of the cones that nuts are sold in
  STRIPES = [0xf2eee2, 0xb3241f], // of a paper bag
  TIN = 0xc9ccce,
  ZINC = 0x9aa0a2, // of buckets
  STALKS = 0x3f6134, // sRGB, of cut flowers
  LABELS = [0xf1efe6, 0xc9302c, 0x2d6fae]; // of bottles, and their caps

// Of the six faces round a ring's section those one sees: of the uppermost of a pile all but the one it lies on, of the next its outer side and the upper edge of its hole, of the others the outer side.
const RING_FACES = [[0, 1, 2, 3, 5], [0, 2, 5], [0, 5]]; // prettier-ignore

const ball = (radius, pieces = 4) =>
  Array.from({ length: pieces + 1 }, (_, i) => {
    const angle = (i / pieces) * Math.PI;
    return [Math.max(1e-3, radius * Math.sin(angle)), radius - radius * Math.cos(angle)];
  });
const pick = (list, random) => list[Math.floor(random() * list.length)];

// Places `every` metres apart over a shelf, a little out of line.
function* places({ across: [left, right], deep: [rear, front], random, full }, [apart, back]) {
  const [columns, rows] = [Math.max(1, Math.floor((right - left) / apart)), Math.max(1, Math.floor((front - rear) / back))];
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++)
      if (random() < full)
        yield [
          left + ((i + 0.5) / columns) * (right - left) + (random() - 0.5) * apart * 0.12,
          rear + ((j + 0.5) / rows) * (front - rear),
          i,
        ];
}

const LAY = {
  rings(faces, { size, high, up, colours, random, plain, ...shelf }) {
    const [radius, thick] = [0.066 * size, 0.0165 * size],
      off = amount => (random() - 0.5) * amount;
    for (const [u, out] of places({ ...shelf, random }, [radius * 2.45, radius * 2.45]))
      for (let k = 0; k < high; k++) {
        faces.use(SURFACE.paint, dim(C(pick(colours, random)), 0.85 + 0.3 * random()), 0.1);
        const [middle, way] = [
            [u + off(0.012), up + thick * (1 + k * 1.75), out + off(0.012)],
            [off(0.1), 1, off(0.1)],
          ],
          rim = radius + thick * 0.7;
        if (plain)
          layRound(faces, [middle[0], middle[1] - thick, middle[2]], way, [[rim, 0], [rim, thick * 1.75], ...(k + 1 < high ? [] : [[radius - thick, thick * 1.5]])], 6); // prettier-ignore
        else layRing(faces, middle, way, { radius, thick, round: 12, only: RING_FACES[Math.min(2, high - 1 - k)] });
      }
  },
  rolls(faces, { size, high, up, colours, random, plain, ...shelf }) {
    const thick = 0.027 * size,
      long = 0.16 * size,
      profile = [[1e-3, 0], [thick * 0.8, thick * 0.45], [thick, thick * 1.3], [thick, long - thick * 1.3], [thick * 0.8, long - thick * 0.45], [1e-3, long]]; // prettier-ignore
    for (const [u, out] of places({ ...shelf, random }, [thick * 2.2, long * 1.06]))
      for (let k = 0; k < high; k++) {
        faces.use(SURFACE.paint, dim(C(pick(colours, random)), 0.9 + 0.2 * random()), 0.1);
        layRound(faces, [u + (k % 2) * thick, up + thick * (1 + k * 1.7), out - long / 2], [0, 0, 1], profile, plain ? 5 : 9);
      }
  },
  cobs(faces, { size, up, colours, random, plain, ...shelf }) {
    const thick = 0.026 * size;
    for (const [u, out] of places({ ...shelf, random }, [thick * 2.3, 0.24 * size])) {
      faces.use(SURFACE.paint, dim(C(pick(colours, random)), 0.55 + 0.5 * random()), 0.4);
      layRound(faces, [u, up + thick, out - 0.1], [0, 0, 1], [[1e-3, 0], [thick * 0.7, 0], [thick, 0.03], [thick * 0.95, 0.13], [thick * 0.5, 0.19], [1e-3, 0.2]], plain ? 5 : 10); // prettier-ignore
    }
  },
  nuts(faces, { across: [left, right], deep: [rear, front], up, colours, plain }) {
    const middle = [(left + right) / 2, up, (rear + front) / 2],
      wide = Math.min(right - left, front - rear) * 0.46,
      sides = plain ? 5 : 10;
    faces.use(SURFACE.gravel, C(colours[0]), 0.2);
    faces.turned(middle, [[wide, 0], [wide * 0.78, wide * 0.2], [wide * 0.4, wide * 0.42], [1e-3, wide * 0.5]], { sides: 18 }); // prettier-ignore
    // paper cones stand round it, filled
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TURN,
        foot = [middle[0] + Math.sin(angle) * wide * 0.7, up + wide * 0.1, middle[2] + Math.cos(angle) * wide * 0.7],
        way = [Math.sin(angle) * 0.35, 1, Math.cos(angle) * 0.35];
      faces.use(SURFACE.paint, C(PAPER), 0.1);
      layRound(faces, foot, way, [[2e-3, 0], [0.034, 0.14]], sides); // prettier-ignore
      faces.use(SURFACE.gravel, C(colours[0]), 0.2);
      layRound(faces, foot, way, [[0.033, 0.132], [0.02, 0.152], [1e-3, 0.16]], sides); // prettier-ignore
    }
  },
  popcorn(faces, { across: [left, right], deep: [rear, front], up, high, size, colours, random, plain }) {
    // a drift of it against the glass, higher on the side it is popped at
    const [wide, deep] = [right - left, front - rear],
      top = (s, t) => up + (0.1 + 0.05 * high) * size * (0.75 + 0.5 * Math.sin(2.2 * s + 0.5) + 0.12 * Math.sin(t * 7 + s * 11)),
      CELLS = plain ? [6, 3] : [18, 10],
      at = (i, j) => [left + (i / CELLS[0]) * wide, top(i / CELLS[0], j / CELLS[1]), rear + (j / CELLS[1]) * deep];
    faces.use(SURFACE.gravel, C(colours[0]), 0.1);
    for (let i = 0; i < CELLS[0]; i++) for (let j = 0; j < CELLS[1]; j++) faces.face([at(i, j + 1), at(i + 1, j + 1), at(i, j), at(i + 1, j)]);
    for (let i = 0; i < CELLS[0]; i++) {
      const [a, b] = [at(i, CELLS[1]), at(i + 1, CELLS[1])];
      faces.face([[a[0], up, front], [b[0], up, front], a, b]);
    }
    const flake = ball(0.011 * size, 2);
    for (let i = 0; i < (plain ? 0 : 150); i++) {
      const [s, t] = [random(), i % 3 ? 0.8 + 0.2 * random() : random()];
      faces.use(SURFACE.paint, dim(C(pick(colours, random)), 0.85 + 0.2 * random()), 0.05);
      layRound(faces, [left + s * wide, top(s, t) - 0.006, rear + t * deep - 0.004], [random() - 0.5, 1, random() - 0.5], flake, 5);
    }
    // paper bags beside it, waiting to be filled
    for (let i = 0; i < 4; i++) {
      const foot = [right - 0.07 - i * 0.012, top(1, 0.5) + 0.004 + i * 0.05, rear + deep * 0.3];
      for (let k = 0; k < 8; k++) {
        const [a, b] = [k, k + 1].map(n => (n / 8) * TURN),
          point = (angle, v) => [foot[0] + Math.cos(angle) * (0.032 + v * 0.1), foot[1] + v, foot[2] - Math.sin(angle) * (0.032 + v * 0.1)];
        faces.use(SURFACE.paint, C(STRIPES[k % 2]), 0.05);
        faces.face([point(a, 0), point(b, 0), point(a, 0.12), point(b, 0.12)]);
      }
    }
  }, // prettier-ignore
  fruit(faces, { size, high, up, colours, random, plain, across: [left, right], deep: [rear, front], full }) {
    const radius = 0.037 * size,
      wide = right - left,
      shape = ball(radius, plain ? 3 : 6);
    for (let k = 0; k < high; k++) {
      const inset = k * radius;
      if (wide < inset * 2 + radius * 2 || front - rear < inset * 2 + radius * 2) return;
      const shelf = { across: [left + inset, right - inset], deep: [rear + inset, front - inset], random, full };
      for (const [u, out] of places(shelf, [radius * 2.02, radius * 2.02])) {
        // each sort lies by itself
        const sort = Math.min(colours.length - 1, Math.floor(((u - left) / wide) * colours.length));
        faces.use(SURFACE.paint, dim(C(colours[sort]), 0.8 + 0.3 * random()), 0.05);
        layRound(faces, [u, up + k * radius * 1.45, out], [0, 1, 0], shape, plain ? 5 : 10);
      }
    }
  },
  cans(faces, { high, up, colours, random, plain, ...shelf }) {
    const sides = plain ? 5 : 12;
    for (const [u, out, column] of places({ ...shelf, random }, [0.069, 0.069]))
      for (let k = 0; k < high; k++) {
        const foot = [u, up + k * 0.123, out];
        faces.use(SURFACE.paint, C(colours[Math.floor(column / 2) % colours.length]), 0.05);
        layRound(faces, foot, [0, 1, 0], [[0.033, 0.01], [0.033, 0.108]], sides); // prettier-ignore
        faces.use(SURFACE.steel, C(TIN), 0.05);
        layRound(faces, foot, [0, 1, 0], [[0.026, 0], [0.033, 0.01]], sides); // prettier-ignore
        layRound(faces, foot, [0, 1, 0], [[0.033, 0.108], [0.027, 0.121], [1e-3, 0.118]], sides); // prettier-ignore
      }
  },
  bottles(faces, { up, colours, random, plain, ...shelf }) {
    const sides = plain ? 5 : 12;
    for (const [u, out, column] of places({ ...shelf, random }, [0.082, 0.082])) {
      faces.use(SURFACE.paint, C(colours[column % colours.length]), 0.02);
      layRound(faces, [u, up, out], [0, 1, 0], [[0.03, 0], [0.034, 0.02], [0.034, 0.14], [0.013, 0.2], [0.013, 0.225]], sides); // prettier-ignore
      faces.use(SURFACE.paint, C(pick(LABELS, random)), 0);
      layRound(faces, [u, up + 0.05, out], [0, 1, 0], [[0.0348, 0], [0.0348, 0.055]], sides); // prettier-ignore
      layRound(faces, [u, up + 0.222, out], [0, 1, 0], [[0.015, 0], [0.015, 0.02], [1e-3, 0.021]], sides); // prettier-ignore
    }
  },
  flowers(faces, { size, up, colours, random, plain, ...shelf }) {
    const [wide, tall] = [0.11 * size, 0.2 * size],
      sides = plain ? 6 : 12,
      bud = ball(0.026 * size, plain ? 2 : 4);
    for (const [u, out] of places({ ...shelf, random }, [wide * 2.3, wide * 2.3])) {
      const colour = C(pick(colours, random)), // one sort to a bucket
        count = plain ? 7 : 17;
      faces.use(SURFACE.metal, C(ZINC), 0.4);
      layRound(faces, [u, up, out], [0, 1, 0], [[1e-3, 0], [wide * 0.72, 0], [wide, tall]], sides); // prettier-ignore
      faces.use(SURFACE.grass, dim(C(STALKS), 0.8 + 0.4 * random()), 0.2);
      layRound(faces, [u, up + tall * 0.8, out], [0, 1, 0], [[wide * 0.7, 0], [wide * 1.25, tall * 0.8], [wide * 0.6, tall * 1.15], [1e-3, tall * 1.25]], sides); // prettier-ignore
      for (let i = 0; i < count; i++) {
        // the heads stand over the leaves as seeds do in a sunflower, none on another
        const far = Math.sqrt((i + 0.5) / count),
          turn = i * 2.4 + u * 9,
          high = tall * (1.75 + 0.32 * (1 - far * far) + 0.12 * random());
        faces.use(SURFACE.paint, dim(colour, 0.8 + 0.35 * random()), 0.05);
        layRound(
          faces,
          [u + Math.sin(turn) * far * wide * 1.2, up + high, out + Math.cos(turn) * far * wide * 1.2],
          [0, 1, 0],
          bud,
          plain ? 4 : 6,
        );
      }
    }
  },
};

const COLOURS = {
  flowers: [0xc8324a, 0xe9b32a, 0xeee6d8, 0xb8609a, 0xd8662a],
  rings: [0xb0692c, 0x9c5a25, 0xbd7a38],
  rolls: [0xcf9a57, 0xc48a48],
  cobs: [0xd9a62e, 0xcf9422],
  nuts: [0x6b3a1e],
  popcorn: [0xefe2b8, 0xf4ecd2, 0xe6cf8e],
  fruit: [0xd9761c, 0xb3261c, 0xd8b52c, 0x6f9a2e],
  cans: [0xc4201f, 0x1e4fa0, 0x2d8a4c, 0xd8d9da, 0xe0a31c],
  bottles: [0xa9c6d2, 0x8a3b12, 0xbfd3c4],
};

/** The kinds of goods {@link layGoods} knows. */
export const GOODS = Object.freeze(Object.keys(LAY));

/**
 * Sets goods out on a shelf.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What they are added to, in its frame.
 * @param {object} o
 * @param {string} o.what One of {@link GOODS}.
 * @param {number[]} o.across Where the shelf begins and ends along the frame, metres.
 * @param {number[]} o.deep Its back and its front.
 * @param {number} o.up The height of its top.
 * @param {() => number} o.random Seeded chance.
 * @param {number} [o.high=1] How many lie on each other.
 * @param {number} [o.full=0.93] The share of the places that is taken.
 * @param {number} [o.size=1] How large each is beside its usual size.
 * @param {readonly number[]} [o.colours] Their colours, 0xrrggbb.
 * @param {boolean} [o.plain=false] With fewer faces, for one that is never seen close by.
 */
export function layGoods(faces, { what, colours = COLOURS[what], high = 1, full = 0.93, size = 1, plain = false, ...where }) {
  const lay = LAY[what];
  if (!lay) throw new RangeError(`No such goods: "${what}". There are ${GOODS.join(', ')}.`);
  lay(faces, { ...where, colours, high, full, size, plain });
}
