/**
 * What a cart or a stand of today has to sell, as faces for a town's material: rings of bread, rolls, cobs, a heap of nuts with paper cones
 * in it, fruit in a pyramid, cans, bottles. {@link layGoods} fills a shelf of any size with one of them. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces().place({ x: 0, y: 0, z: 0, ax: 1, az: 0, nx: 0, nz: 1 });
 * layGoods(faces, { what: 'cans', across: [-0.5, 0.5], deep: [-0.2, 0.2], up: 0.9, random: mulberry32(3) });
 * ```
 *
 * @level part
 * @need bread, fruit, nuts, cans or bottles set out on a shelf in a street
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';

const TURN = Math.PI * 2;

// A body turned about any line of the frame, shaded round: `profile` is `[radius, metres along the line]`.
function turnedAbout(faces, foot, way, profile, sides = 8) {
  const long = Math.hypot(...way),
    axis = way.map(n => n / long),
    other = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0],
    cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
    first = cross(other, axis),
    side = first.map(n => n / Math.hypot(...first)),
    up = cross(axis, side),
    { ax, az, nx, nz } = faces.frame,
    spoke = Array.from({ length: sides + 1 }, (_, i) => {
      const angle = (i / sides) * TURN;
      return side.map((n, k) => n * Math.cos(angle) + up[k] * Math.sin(angle));
    });
  for (let i = 0; i + 1 < profile.length; i++) {
    const [[r0, h0], [r1, h1]] = [profile[i], profile[i + 1]],
      slope = Math.hypot(r1 - r0, h1 - h0) || 1,
      [out, along] = [(h1 - h0) / slope, (r0 - r1) / slope];
    for (let k = 0; k < sides; k++) {
      const start = faces.claim();
      [
        [k, r0, h0],
        [k + 1, r0, h0],
        [k, r1, h1],
        [k + 1, r1, h1],
      ].forEach(([s, r, h], corner) => {
        const at = foot.map((n, j) => n + axis[j] * h + spoke[s][j] * r),
          [u, v, o] = spoke[s].map((n, j) => n * out + axis[j] * along);
        faces.corner(start + corner, faces.point(...at), [ax * u + nx * o, v, az * u + nz * o], [s * 0.05, h], [0, 0.8]);
      });
    }
  }
}

// A ring of bread lying on its side or leaning: `way` is the line through its hole.
function ring(faces, middle, way, radius, thick, [round, small]) {
  const long = Math.hypot(...way),
    axis = way.map(n => n / long),
    first = Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [-axis[2] || 1e-6, 0, axis[0]],
    size = Math.hypot(...first),
    a = first.map(n => n / size),
    b = [axis[1] * a[2] - axis[2] * a[1], axis[2] * a[0] - axis[0] * a[2], axis[0] * a[1] - axis[1] * a[0]],
    { ax, az, nx, nz } = faces.frame,
    corner = (i, j) => {
      const [p, q] = [(i / round) * TURN, (j / small) * TURN],
        out = a.map((n, k) => n * Math.cos(p) + b[k] * Math.sin(p)),
        normal = out.map((n, k) => n * Math.cos(q) + axis[k] * Math.sin(q));
      return [middle.map((n, k) => n + out[k] * radius + normal[k] * thick), normal, p, q];
    };
  for (let i = 0; i < round; i++)
    for (let j = 0; j < small; j++) {
      const start = faces.claim();
      [corner(i, j), corner(i + 1, j), corner(i, j + 1), corner(i + 1, j + 1)].forEach(([at, [u, v, o], p, q], k) =>
        faces.corner(start + k, faces.point(...at), [ax * u + nx * o, v, az * u + nz * o], [p * radius, q * thick], [0, 0.8]),
      );
    }
}

const ball = r =>
  Array.from({ length: 5 }, (_, i) => [Math.max(1e-3, r * Math.sin((i / 4) * Math.PI)), r - r * Math.cos((i / 4) * Math.PI)]);
const pick = (list, random) => list[Math.floor(random() * list.length)];

// Places `every` metres apart over a shelf, a little out of line.
function* places({ across: [u0, u1], deep: [o0, o1], random, full }, [apart, back]) {
  const [columns, rows] = [Math.max(1, Math.floor((u1 - u0) / apart)), Math.max(1, Math.floor((o1 - o0) / back))];
  for (let i = 0; i < columns; i++)
    for (let j = 0; j < rows; j++)
      if (random() < full)
        yield [u0 + ((i + 0.5) / columns) * (u1 - u0) + (random() - 0.5) * apart * 0.12, o0 + ((j + 0.5) / rows) * (o1 - o0), i, j];
}

const LAY = {
  rings(faces, o) {
    const [radius, thick] = [0.066 * o.size, 0.0165 * o.size];
    for (const [u, z] of places(o, [radius * 2.45, radius * 2.45]))
      for (let k = 0; k < o.high; k++) {
        faces.use(SURFACE.paint, dim(C(pick(o.colours, o.random)), 0.85 + 0.3 * o.random()), 0.1);
        ring(
          faces,
          [u + (o.random() - 0.5) * 0.012, o.up + thick * (1 + k * 1.75), z + (o.random() - 0.5) * 0.012],
          [0.1 * (o.random() - 0.5), 1, 0.1 * (o.random() - 0.5)],
          radius,
          thick,
          o.plain ? [8, 4] : [14, 6],
        );
      }
  },
  rolls(faces, o) {
    const r = 0.027 * o.size,
      long = 0.16 * o.size;
    for (const [u, z] of places(o, [r * 2.2, long * 1.06]))
      for (let k = 0; k < o.high; k++) {
        faces.use(SURFACE.paint, dim(C(pick(o.colours, o.random)), 0.9 + 0.2 * o.random()), 0.1);
        turnedAbout(faces, [u + (k % 2) * r, o.up + r * (1 + k * 1.7), z - long / 2], [0, 0, 1], [[1e-3, 0], [r * 0.8, r * 0.45], [r, r * 1.3], [r, long - r * 1.3], [r * 0.8, long - r * 0.45], [1e-3, long]], 7); // prettier-ignore
      }
  },
  cobs(faces, o) {
    const r = 0.026 * o.size;
    for (const [u, z] of places(o, [r * 2.3, 0.24 * o.size])) {
      const burnt = 0.55 + 0.5 * o.random();
      faces.use(SURFACE.paint, dim(C(pick(o.colours, o.random)), burnt), 0.4);
      turnedAbout(faces, [u, o.up + r, z - 0.1], [0, 0, 1], [[r * 0.7, 0], [r, 0.03], [r * 0.95, 0.13], [r * 0.5, 0.19], [1e-3, 0.2]], 8); // prettier-ignore
    }
  },
  nuts(faces, o) {
    const [[u0, u1], [o0, o1]] = [o.across, o.deep],
      middle = [(u0 + u1) / 2, o.up, (o0 + o1) / 2],
      r = Math.min(u1 - u0, o1 - o0) * 0.46;
    faces.use(SURFACE.gravel, C(o.colours[0]), 0.2);
    faces.turned(middle, [[r, 0], [r * 0.78, r * 0.2], [r * 0.4, r * 0.42], [1e-3, r * 0.5]], { sides: 14 }); // prettier-ignore
    // paper cones stand round it, filled
    for (let i = 0; i < 9; i++) {
      const angle = (i / 9) * TURN,
        foot = [middle[0] + Math.sin(angle) * r * 0.7, o.up + r * 0.1, middle[2] + Math.cos(angle) * r * 0.7],
        way = [Math.sin(angle) * 0.35, 1, Math.cos(angle) * 0.35];
      faces.use(SURFACE.paint, C(0xe9e2d0), 0.1);
      turnedAbout(faces, foot, way, [[2e-3, 0], [0.034, 0.14]], 7); // prettier-ignore
      faces.use(SURFACE.gravel, C(o.colours[0]), 0.2);
      turnedAbout(faces, foot, way, [[0.033, 0.132], [0.02, 0.152], [1e-3, 0.16]], 7); // prettier-ignore
    }
  },
  fruit(faces, o) {
    const r = 0.037 * o.size,
      [[u0, u1], [o0, o1]] = [o.across, o.deep];
    for (let k = 0; k < o.high; k++) {
      const inset = k * r;
      if (u1 - u0 < inset * 2 + r * 2 || o1 - o0 < inset * 2 + r * 2) return;
      for (const [u, z, i] of places({ ...o, across: [u0 + inset, u1 - inset], deep: [o0 + inset, o1 - inset] }, [r * 2.02, r * 2.02])) {
        // each sort lies by itself
        faces.use(
          SURFACE.paint,
          dim(C(o.colours[Math.floor(((i + 0.5) * r * 2.02 * o.colours.length) / (u1 - u0)) % o.colours.length]), 0.8 + 0.3 * o.random()),
          0.05,
        );
        turnedAbout(faces, [u, o.up + k * r * 1.45, z], [0, 1, 0], ball(r), 7);
      }
    }
  },
  cans(faces, o) {
    for (const [u, z, i] of places(o, [0.069, 0.069]))
      for (let k = 0; k < o.high; k++) {
        const colour = C(o.colours[Math.floor(i / 2) % o.colours.length]),
          foot = [u, o.up + k * 0.123, z];
        faces.use(SURFACE.metal, colour, 0.05);
        turnedAbout(faces, foot, [0, 1, 0], [[0.026, 0], [0.033, 0.01], [0.033, 0.108], [0.027, 0.121]], 9); // prettier-ignore
        faces.use(SURFACE.metal, C(0xb9bcbe), 0.05);
        turnedAbout(faces, foot, [0, 1, 0], [[0.027, 0.121], [1e-3, 0.118]], 9); // prettier-ignore
      }
  },
  bottles(faces, o) {
    for (const [u, z, i] of places(o, [0.082, 0.082])) {
      const colour = C(o.colours[i % o.colours.length]);
      faces.use(SURFACE.paint, colour, 0.02);
      turnedAbout(faces, [u, o.up, z], [0, 1, 0], [[0.03, 0], [0.034, 0.02], [0.034, 0.14], [0.013, 0.2], [0.013, 0.225]], 9); // prettier-ignore
      faces.use(SURFACE.paint, C(pick([0xf1efe6, 0xc9302c, 0x2d6fae], o.random)), 0);
      turnedAbout(faces, [u, o.up + 0.05, z], [0, 1, 0], [[0.0348, 0], [0.0348, 0.055]], 9); // prettier-ignore
      turnedAbout(faces, [u, o.up + 0.222, z], [0, 1, 0], [[0.015, 0], [0.015, 0.02], [1e-3, 0.021]], 7); // prettier-ignore
    }
  },
};

const COLOURS = {
  rings: [0xb0692c, 0x9c5a25, 0xbd7a38],
  rolls: [0xcf9a57, 0xc48a48],
  cobs: [0xd9a62e, 0xcf9422],
  nuts: [0x6b3a1e],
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
