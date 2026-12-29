/**
 * Tall signs that stand out from the front of a house and are read by who comes along the street: a case of painted sheet on brackets, a name in glass tubes
 * from top to foot on both its sides, bulbs round its edge, and an arrow, a disc or a star over it. {@link buildTallSign} makes one, {@link tallSigns}
 * hangs them along the fronts of a town. Worker-safe.
 *
 * ```js
 * const faces = new CityFaces();
 * buildTallSign(faces, { name: 'DINER', high: 5, crown: 'arrow' }); // local: it stands out along +u from the wall at u = 0
 * buildTallSign(faces, { name: 'HOTEL', high: 9, wide: 1.3, paint: 0x1c2a3a, light: 0x59d0ff, bulbs: 0, crown: 'none' }); // plain and tall, one colour of light
 * const rows = tallSigns(planQuarter({ seed: 7 }).houses, { names: ['DINER', 'HATS', 'JAZZ'], every: 24 }); // rows for `placeThings`
 * ```
 *
 * @level whole
 * @need a tall lit sign with a name from top to foot that stands out from a house, as a theatre's, a diner's or a hotel's
 * @module
 */

import { pointSegmentDistance } from '../../math/light/sight-rays.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { SIDE, SURFACE } from '../builder/city-surface.js';
import { C } from '../builder/primitives.js';
import { shopsOf } from './city-shops.js';
import { layWriting, textWidth } from './sign-letters.js';

const IRON = C(0x1b1c1e),
  TUBES = [0xff3b30, 0xff7ab0, 0x49c8ff, 0xffb02e, 0x5cf0a8, 0xf4f1e6],
  CASES = [0x5a1218, 0x14283c, 0x16181b, 0x0f3a34, 0x4a2a10],
  CROWNS = ['arrow', 'disc', 'star', 'none'],
  BULB = 0xffd58a,
  FOOT = 5.4; // metres: over the heads and the boards of the shops

// Points round a middle, those of a star in and out by turns.
const ring = ([u, v], size, many, inner = 1) =>
  Array.from({ length: many }, (_, i) => {
    const angle = Math.PI / 2 + (i * 2 * Math.PI) / many,
      reach = size * (i % 2 ? inner : 1);
    return [u + Math.cos(angle) * reach, v + Math.sin(angle) * reach];
  });

// The outline of what crowns it, over the middle of the case, and which way it is filled from.
const crownOf = {
  disc: (u, v, size) => ({ middle: [u, v + size], line: ring([u, v + size], size, 20) }),
  star: (u, v, size) => ({ middle: [u, v + size], line: ring([u, v + size], size * 1.15, 10, 0.45) }),
  // it bends over and points back at the door
  arrow: (u, v, size) => ({
    middle: [u, v + size * 0.7],
    line: [[u + size * 1.1, v + size * 0.35], [u + size * 1.1, v + size * 1.05], [u, v + size * 1.05], [u, v + size * 1.5], [u - size * 1.1, v + size * 0.7], [u, v - size * 0.1], [u, v + size * 0.35]], // prettier-ignore
  }),
};

/**
 * Builds one, standing out along +u from a wall at u = 0; its two broad sides look along the wall.
 *
 * @param {import('../builder/city-surface.js').CityFaces} faces What it is added to, its frame set.
 * @param {object} [o]
 * @param {string} [o.name='DINER'] What it says, in Latin capitals (`sign-letters.js`), one letter under another. @param {number} [o.high=5] Its case, metres.
 * @param {number} [o.wide=1] How far the case reaches out. @param {number} [o.foot=5.4] The case's foot over the ground. @param {number} [o.off=0.35] What it keeps from the wall.
 * @param {number} [o.paint] The case's colour, sRGB. @param {number} [o.light] The tubes'. @param {number} [o.bulbs=0.26] Metres from bulb to bulb round its edge; 0 for none.
 * @param {'arrow' | 'disc' | 'star' | 'none'} [o.crown='disc'] What stands over it. @param {() => number} [o.pick] Draws the colours that are not given.
 */
export function buildTallSign(
  faces,
  { name = 'DINER', high = 5, wide = 1, foot = FOOT, off = 0.35, paint, light, bulbs = 0.26, crown = 'disc', pick } = {},
) {
  const draw = typeof pick === 'function' ? pick : mulberry32(Math.floor((pick ?? 0.3) * 2 ** 31)),
    drawn = list => list[Math.floor(draw() * list.length)],
    sheet = C(paint ?? drawn(CASES)),
    tube = C(light ?? drawn(TUBES)),
    thick = 0.13,
    ends = [off, off + wide],
    top = foot + high,
    middle = off + wide / 2,
    over = crownOf[crown]?.(middle, top + 0.08, wide * 0.46);
  faces.use(SURFACE.metal, IRON, 0.4);
  for (const v of [foot + high * 0.12, foot + high * 0.5, foot + high * 0.88]) {
    faces.bar([0, v, 0], [off, v, 0], 0.035);
    faces.bar([0, v + 0.45, 0], [off, v, 0], 0.018);
  }
  faces.use(SURFACE.metal, sheet, 0.35);
  faces.slab(ends, [foot, top], [-thick, thick], SIDE.all);

  const before = [faces.frame, faces.view],
    [frame, view] = before;
  for (const way of [1, -1]) {
    // the far side is written from its own left
    const turned = u => (way > 0 ? u : -u),
      place = { ...frame, ax: frame.ax * way, az: frame.az * way, nx: frame.nx * way, nz: frame.nz * way };
    faces.place(place, view);
    writeDown(faces, name, { u: turned(middle), foot, high, wide, out: thick + 0.03, light: tube });
    if (over) crownFaces(faces, over, turned, { out: thick * 0.6, sheet, tube });
    if (bulbs) edgeBulbs(faces, { ends: ends.map(turned).sort((a, b) => a - b), foot, top, every: bulbs, out: thick + 0.004 });
  }
  faces.place(...before);
}

// The letters one under another, as large as the case lets them be.
function writeDown(faces, name, { u, foot, high, wide, out, light }) {
  const letters = [...name],
    room = (high - 0.5) / letters.length,
    broadest = Math.max(...letters.map(letter => (letter === ' ' ? 0 : textWidth(letter)))),
    size = Math.min(room * 0.8, (wide - 0.34) / broadest);
  faces.use(SURFACE.signal, light, 0);
  letters.forEach((letter, i) => {
    if (letter === ' ') return;
    layWriting(faces, letter, {
      u: u - (textWidth(letter) * size) / 2,
      v: foot + high - 0.25 - room * (i + 0.5) - size / 2,
      high: size,
      out,
      pen: 0.13,
      steps: 6,
    });
  });
}

function crownFaces(faces, { middle, line }, turned, { out, sheet, tube }) {
  const fan = (size, at) =>
    line.forEach((from, i) => {
      const to = line[(i + 1) % line.length],
        [a, b] = [from, to]
          .map(point => point.map((value, axis) => middle[axis] + (value - middle[axis]) * size))
          .map(([u, v]) => [turned(u), v, at]),
        [first, last] =
          (a[0] - turned(middle[0])) * (b[1] - middle[1]) - (b[0] - turned(middle[0])) * (a[1] - middle[1]) > 0 ? [a, b] : [b, a];
      faces.face([[turned(middle[0]), middle[1], at], first, last, last]);
    });
  faces.use(SURFACE.metal, sheet, 0.3);
  fan(1, out);
  faces.use(SURFACE.signal, tube, 0.1);
  fan(0.8, out + 0.012);
}

function edgeBulbs(faces, { ends: [left, right], foot, top, every, out }) {
  const half = 0.032,
    [u0, u1, v0, v1] = [left + 0.075, right - 0.075, foot + 0.075, top - 0.075],
    [across, up] = [Math.max(1, Math.round((u1 - u0) / every)), Math.max(1, Math.round((v1 - v0) / every))],
    spots = [
      ...Array.from({ length: across + 1 }, (_, i) => [v0, v1].map(v => [u0 + ((u1 - u0) * i) / across, v])).flat(),
      ...Array.from({ length: up - 1 }, (_, i) => [u0, u1].map(u => [u, v0 + ((v1 - v0) * (i + 1)) / up])).flat(),
    ];
  faces.use(SURFACE.signal, C(BULB), 0.1);
  for (const [u, v] of spots) faces.slab([u - half, u + half], [v - half, v + half], [out, out + half], SIDE.front);
}

const at = ([x, z]) => [x, 0, z];

/**
 * Hangs them along the fronts of a town that have shops.
 *
 * @param {Parameters<typeof shopsOf>[0][]} houses Houses with their looks. @param {object} o
 * @param {readonly string[]} o.names What they say. @param {number} [o.every=24] About so many metres of front to a sign. @param {number} [o.seed=1]
 * @param {{ line: number[][], up: number[] }[]} [o.beside=[]] What else hangs on the fronts, as rows of screens have it: along which `line` and between which heights. @param {number} [o.apart=3] Metres kept from it.
 * @returns {object[]} Rows for `placeThings`, of the kind `tallSign`.
 */
export function tallSigns(houses, { names, every = 24, seed = 1, beside = [], apart = 3 }) {
  const random = mulberry32(seed);
  let next = 0; // the names go round, so that none hangs twice in one street
  const isTaken = (x, z, top) =>
    beside.some(
      ({ line, up: [low, high] }) =>
        low < top && high > FOOT && line.some((to, i) => i && pointSegmentDistance(at([x, z]), at(line[i - 1]), at(to)) < apart),
    );
  return houses.flatMap(house =>
    shopsOf(house).flatMap(({ frame, length, units }) =>
      units.flatMap(({ u0, u1, deal }) => {
        if (random() > (u1 - u0) / every || length < 5) return [];
        const [x, z] = [frame.x + frame.ax * (u0 + 0.12), frame.z + frame.az * (u0 + 0.12)],
          name = random() < 0.5 && deal.sign.length < 8 ? deal.sign : names[next++ % names.length],
          room = (house.height ?? 12) - FOOT - 1,
          high = Math.min(room, name.length * (0.62 + random() * 0.3) + 0.6);
        if (high < name.length * 0.45 || isTaken(x, z, FOOT + high + 2)) return [];
        const crown = CROWNS[Math.floor(random() * CROWNS.length)];
        return [{ kind: 'tallSign', x, z, ax: frame.nx, az: frame.nz, name, high, wide: 0.8 + random() * 0.4, crown, pick: random() }];
      }),
    ),
  );
}
