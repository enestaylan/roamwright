/**
 * The small things somebody wears about them: charms, teeth, bones and beads strung at the neck and hung from a belt, and a
 * kerchief pushed into a cuff. Each follows the bones of what it hangs from.
 *
 * @level part
 * @module
 */
import { unit } from '../../math/numbers/vectors.js';
import { ROOT } from '../bodies/figure-bones.js';
import { armShare } from './body-build.js';
import { HANGS, KIND, garmentTag } from '../bodies/garment-tags.js';
import { seat } from './garment-fittings.js';
import { C } from '../builder/primitives.js';

// What is strung: each a solid of rings along the way it hangs, [how far down it, share of its radius], its length and radius in metres.
const THINGS = [
    {
      rings: [
        [0, 0.5],
        [0.2, 1],
        [0.6, 0.62],
        [1, 0.06],
      ],
      long: 0.03,
      radius: 0.0055,
      colour: 0xb5a582,
      kind: KIND.leather,
    }, // a tooth
    {
      rings: [
        [0, 0.3],
        [0.3, 1],
        [0.7, 1],
        [1, 0.3],
      ],
      long: 0.011,
      radius: 0.0055,
      colour: 0x5e3527,
      kind: KIND.leather,
    }, // a clay bead
    {
      rings: [
        [0, 0.7],
        [0.14, 1],
        [0.32, 0.5],
        [0.7, 0.46],
        [0.86, 1],
        [1, 0.6],
      ],
      long: 0.036,
      radius: 0.0062,
      colour: 0xa89a7c,
      kind: KIND.leather,
    }, // a knucklebone
    {
      rings: [
        [0, 0.25],
        [0.1, 0.8],
        [0.5, 1],
        [0.9, 0.8],
        [1, 0.25],
      ],
      long: 0.025,
      radius: 0.0125,
      flat: 0.16,
      colour: 0x7a6238,
      kind: KIND.plate,
    }, // a disc of bronze
    {
      rings: [
        [0, 0.3],
        [0.25, 0.9],
        [0.75, 0.9],
        [1, 0.3],
      ],
      long: 0.015,
      radius: 0.0045,
      colour: 0x22343a,
      kind: KIND.plate,
    }, // glazed stone
  ],
  CORD = { colour: 0x2b2018, radius: 0.0013, sides: 4 },
  SIDES = 7,
  NECKLACE = { count: 13, wide: 0.088, from: 1.478, falls: 0.115, off: 0.007 }, // metres: half its breadth, its height at the sides, how far lower it is before
  BELTED = { count: 9, round: [0.045, 0.15], off: 0.014, hangs: [0.015, 0.075] }, // where along the line of a belt, from the front, and on how long a cord
  KERCHIEF = { columns: 9, rows: 7, long: 0.12, wide: [0.016, 0.046], deep: 0.008, inside: 0.012, off: 0.016 };

// A solid of rings from `p` along `way`, `out` the way it faces.
function turned(body, place, way, out, { rings, long, radius, flat = 1, sides = SIDES }, colour) {
  const first = body.count / 3,
    across = unit([way[1] * out[2] - way[2] * out[1], way[2] * out[0] - way[0] * out[2], way[0] * out[1] - way[1] * out[0]]),
    corners = [];
  rings.forEach(([along, share], ring) => {
    const [a, b] = [rings[Math.max(0, ring - 1)], rings[Math.min(rings.length - 1, ring + 1)]],
      slope = ((a[1] - b[1]) * radius) / ((b[0] - a[0]) * long);
    for (let k = 0; k < sides; k++) {
      const turn = (k / sides) * 2 * Math.PI,
        [c, s] = [Math.cos(turn), Math.sin(turn)],
        q = place.map((v, i) => v + way[i] * along * long + (across[i] * c + out[i] * s * flat) * share * radius),
        n = unit(way.map((v, i) => v * slope + across[i] * c * flat + out[i] * s));
      body.raw(...q, ...n, ...colour.map(v => Math.min(1, v * (0.75 + 0.35 * share))), ROOT, ROOT, 1);
      if (!ring) continue;
      const [here, next] = [ring * sides + k, ring * sides + ((k + 1) % sides)];
      corners.push(here - sides, here, next - sides, here, next, next - sides);
    }
  });
  body.triangles(first, corners);
}

function cord(body, from, to, out) {
  body.tv = garmentTag(0.2, KIND.leather);
  const way = to.map((v, k) => v - from[k]),
    long = Math.hypot(...way);
  turned(
    body,
    from,
    unit(way),
    out,
    {
      rings: [
        [0, 1],
        [1, 1],
      ],
      long,
      radius: CORD.radius,
      sides: CORD.sides,
    },
    C(CORD.colour),
  );
}

function hangs(body, at, out, n) {
  const thing = THINGS[n % THINGS.length];
  body.tv = garmentTag(0.6, thing.kind);
  turned(body, at, unit([0.12 * Math.sin(n * 2.4), -1, 0.04]), out, thing, C(thing.colour));
}

/**
 * A string of them round the neck, on the breast.
 * @param {object} body - The figure's builder (builder.js).
 * @param {function(number, number): number} breast - How far before the middle the dressed breast stands at a height and a place across.
 */
function addNecklace(body, breast) {
  const { count, wide, from, falls, off } = NECKLACE,
    on = t => {
      const x = wide * Math.sin(t * 1.5) * 1.0025,
        y = from - falls * (1 - t * t);
      return [x, y, breast(y, x) + off];
    };
  let last = null;
  for (let i = 0; i < count; i++) {
    const p = on((i / (count - 1)) * 2 - 1),
      out = unit([p[0] * 2, 0.25, 1]);
    if (last) cord(body, last, p, out);
    if (i && i < count - 1) hangs(body, p, out, i);
    last = p;
  }
  body.tv = 0;
}

/**
 * Things hung from a belt, each on a cord of its own.
 *
 * @param {object[]} line - The belt's (figure-straps.js, layStrap).
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 */
function addBeltCharms(body, line) {
  const { count, round, off, hangs: cords } = BELTED;
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? 1 : -1,
      along = round[0] + ((round[1] - round[0]) * i) / count,
      { at, out } = line[Math.round((side > 0 ? along : 1 - along) * line.length) % line.length],
      way = unit([out[0], 0, out[2]]),
      top = at.map((v, k) => v + way[k] * off - (k === 1 ? 0.018 : 0)),
      low = [top[0] + way[0] * 0.006, top[1] - cords[0] - (cords[1] - cords[0]) * (0.5 + 0.5 * Math.sin(i * 4.1)), top[2] + way[2] * 0.006];
    cord(body, top, low, way);
    hangs(body, low, way, i * 2 + 1);
  }
  body.tv = 0;
}

/**
 * A kerchief of thin stuff pushed into the cuff of a sleeve, its end hanging out of it.
 *
 * @param {import('../builder/builder.js').GB} body The figure's builder.
 * @param {object} made - The sleeve's garment (garment-fit.js).
 * @param {object} build - body-build.js's.
 * @param {function(number[], number[]): number[]} bones - What a point of it follows (garment-finish.js).
 * @param {object} o
 * @param {number[]} o.colour Linear colour.
 */
function addKerchief(body, made, build, bones, { colour }) {
  const { at, base, edge } = made;
  let [best, most] = [-1, -Infinity];
  for (let i = 0; i < edge.length; i++) {
    if (!edge[i] || base[i * 3] < 0 || armShare(base[i * 3], base[i * 3 + 1], build.fem) < 0.9) continue;
    const worth = at[i * 3] + 0.6 * at[i * 3 + 2]; // the cuff's outer side, toward the front
    if (worth > most) [best, most] = [i, worth];
  }
  if (best < 0) return;
  const { p: place, n: normal, follows } = seat(made, build, bones, best),
    { columns, rows, long, wide, deep, inside, off } = KERCHIEF,
    first = body.count / 3,
    out = unit([normal[0], 0, normal[2]]),
    across = [out[2], 0, -out[0]],
    tint = C(colour),
    corners = [],
    all = follows.reduce((sum, v, k) => sum + (k % 2 ? v : 0), 0);
  body.tv = garmentTag(HANGS * 0.6, KIND.silk);
  for (let row = 0; row < rows; row++)
    for (let column = 0; column < columns; column++) {
      const [t, u] = [row / (rows - 1), (column / (columns - 1)) * 2 - 1],
        fold = Math.sin(u * 7.5 + t * 1.3),
        half = wide[0] + (wide[1] - wide[0]) * Math.sqrt(t),
        x = u * half + 0.006 * Math.sin(t * 3),
        z = -inside * (1 - t) ** 2 + off * Math.sqrt(t) + deep * fold * (0.4 + 0.6 * t),
        down = 0.025 - long * t * (1 - 0.35 * Math.abs(u) + 0.12 * Math.sin(u * 5)),
        lean = Math.cos(u * 7.5 + t * 1.3) * 0.8;
      body.raw(
        ...place.map((v, k) => v + across[k] * x + out[k] * z + (k === 1 ? down : 0)),
        ...unit(out.map((v, k) => v - across[k] * lean)),
        ...tint.map(v => v * (0.82 + 0.2 * fold)),
        follows[0],
        follows[2] ?? follows[0],
        follows[1] / all,
      );
      if (!row || !column) continue;
      const i = row * columns + column,
        [a, b, d] = [i - columns - 1, i - columns, i - 1];
      corners.push(a, d, b, b, d, i);
    }
  body.triangles(first, corners);
  body.tv = 0;
}

export { addBeltCharms, addKerchief, addNecklace };
