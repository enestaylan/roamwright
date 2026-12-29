/**
 * What is sprayed by night on the shutters and walls of a town: a name written in one breath with a single can, or swollen letters filled with a pale colour inside a dark line.
 * No word is written: the pen loops as a hand does. Told by a few numbers. Worker-safe.
 *
 * ```js
 * layTag(faces, { u: 0.4, v: 0.7, wide: 1.6, high: 0.6, out: 0.01, seed: 3 }); // one line of one can
 * layTag(faces, { u: 0.4, v: 0.5, wide: 2.6, high: 1.2, out: 0.01, seed: 8, form: 'swollen', colours: [0xd8d4c4, 0x1c2430] });
 * layTag(faces, { u: 3, v: 1, wide: 0.5, high: 0.2, out: 0.01, seed: 5, pen: 0.012, letters: 3 }); // a marker's scribble by a door
 * ```
 *
 * @level part
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const CANS = [0x1b1d22, 0x23407a, 0x8c1f2a, 0xd8d4c4, 0x2b5d44, 0x5d2f6a],
  FILLS = [0xd8d4c4, 0x9fb6c4, 0xc9a24a, 0xb78fa8, 0x8fb09a];

// A line of one breadth laid flat on the wall through places `[u, v]`.
function stroke(faces, points, pen, out) {
  const ends = points.map(([u, v], i) => {
    const [a, b] = [points[Math.max(0, i - 1)], points[Math.min(points.length - 1, i + 1)]],
      long = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1,
      [du, dv] = [((b[1] - a[1]) / long) * pen * 0.5, (-(b[0] - a[0]) / long) * pen * 0.5];
    return [
      [u - du, v - dv, out],
      [u + du, v + dv, out],
    ];
  });
  for (let i = 1; i < ends.length; i++) {
    const [[a, b], [c, d]] = [ends[i - 1], ends[i]],
      round = (d[0] - b[0]) * (a[1] - b[1]) - (d[1] - b[1]) * (a[0] - b[0]);
    // (where the pen turns back on itself the strip lies the other way round)
    faces.face(round > 0 ? [b, d, a, c] : [a, c, b, d]);
  }
}

// A name in one breath: loops that go on to the right, some up, some down, and a stroke back under them all.
function written(random, { u, v, wide, high, letters }) {
  const steps = 9,
    points = [];
  for (let k = 0; k < letters; k++) {
    const [tall, broad, turn] = [0.55 + 0.45 * random(), 0.35 + 0.3 * random(), random() < 0.3 ? -1 : 1];
    for (let i = 0; i < steps; i++) {
      const angle = (i / steps) * Math.PI * 2;
      points.push([
        u + (wide * (k + i / steps + broad * Math.sin(angle) * 0.6)) / letters,
        v + high * (0.5 - 0.5 * Math.cos(angle * turn) * tall + 0.16 * (random() - 0.5)),
      ]);
    }
  }
  if (random() < 0.6) points.push([u + wide * 0.95, v - high * 0.18], [u + wide * 0.3, v - high * 0.12], [u, v - high * 0.24]);
  return points;
}

/**
 * Sprays one on a wall.
 * @param {import('../builder/city-surface.js').CityFaces} faces Its frame set on the wall.
 * @param {object} o
 * @param {number} o.u Its left end along the wall, metres. @param {number} o.v Its foot. @param {number} o.wide @param {number} o.high
 * @param {number} [o.out=0.008] How far before the wall it lies, metres.
 * @param {number} [o.seed=1] Which one it is.
 * @param {'line' | 'swollen'} [o.form='line'] One line of one can, or letters filled inside a dark line.
 * @param {number} [o.letters] How many letters it seems to have. @param {number} [o.pen] How broad its line is, metres.
 * @param {number[]} [o.colours] sRGB: of the line; of swollen letters the filling and their line. Without them drawn from the usual cans.
 */
export function layTag(faces, { u, v, wide, high, out = 0.008, seed = 1, form = 'line', letters, pen, colours }) {
  const random = mulberry32(seed * 7919 + 13),
    drawn = list => list[Math.floor(random() * list.length)],
    spray = colour => faces.use(SURFACE.paint, C(colour), 0.35, seed & 255);
  if (form !== 'swollen') {
    spray(colours?.[0] ?? drawn(CANS));
    stroke(faces, written(random, { u, v, wide, high, letters: letters ?? 3 + Math.floor(random() * 4) }), pen ?? 0.03 + high * 0.03, out);
    return;
  }
  const count = letters ?? 3 + Math.floor(random() * 3),
    sides = 14,
    [fill, line] = colours ?? [drawn(FILLS), CANS[Math.floor(random() * 3)]];
  for (let k = 0; k < count; k++) {
    // each a cushion with a dent or two, leaning on the next
    const middle = [u + (wide * (k + 0.5)) / count, v + high * (0.5 + 0.08 * (random() - 0.5))],
      [dents, turned] = [2 + Math.floor(random() * 3), random() * 6.3],
      rim = Array.from({ length: sides + 1 }, (_, i) => {
        const angle = ((i % sides) / sides) * Math.PI * 2,
          swell = 0.84 + 0.17 * Math.cos(angle * dents + turned);
        return [middle[0] + (Math.cos(angle) * swell * wide * 0.62) / count, middle[1] + Math.sin(angle) * swell * high * 0.5];
      }),
      before = out + k * 0.0015;
    spray(fill);
    for (let i = 0; i < sides; i++) faces.face([[...rim[i], before], [...rim[i + 1], before], [...middle, before], [...middle, before]]); // prettier-ignore
    spray(line);
    stroke(faces, rim, pen ?? 0.05, before + 0.0008);
    stroke(faces, [[middle[0] - 0.05, middle[1]], [middle[0] + 0.05, middle[1] + high * 0.1]], pen ?? 0.05, before + 0.0008); // prettier-ignore
  }
}
