/**
 * What stands in the pond below Bilkent Park: the red-brown deck on posts at the end of its footbridge, the two white huts before it, and the reeds at the eastern shore. From the satellite's
 * picture; how high the rails are is a guess.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { bareLand } from '../levels.js';
import { BRIDGE, shoreLine } from './pond.js';

const { from: FROM, way: WAY, at } = BRIDGE,
  LONG = 45, // metres to the deck
  BROAD = 3.4,
  DECK = { from: 43, to: 56, half: 8.2 }, // metres along that way, and to either side
  FLOOR = -67.2, // the water stands 0.8 metres lower
  BED = -70.5,
  // three openings in the deck where the water shows, `[from, to]` along and across
  OPEN = [[[47, 53], [-6, -3.4]], [[47.6, 51.6], [-1, 1.2]], [[47, 53], [3.4, 6]]], // prettier-ignore
  RED = 0x9c6450,
  corners = ([a0, a1], [o0, o1]) => [at(a0, o0), at(a1, o0), at(a1, o1), at(a0, o1)];

// The boards of the deck between its openings, as rectangles.
function boards() {
  const { from, to, half } = DECK,
    cuts = [-half, ...OPEN.flatMap(([, across]) => across), half],
    laid = [[[0, from], [-BROAD / 2, BROAD / 2]]]; // prettier-ignore
  for (let i = 0; i < cuts.length; i += 2) laid.push([[from, to], [cuts[i], cuts[i + 1]]]); // prettier-ignore
  for (const [[a0, a1], across] of OPEN) laid.push([[from, a0], across], [[a1, to], across]); // prettier-ignore
  return laid;
}

/** @returns {{ walls: { near: object, far: object, x: number, z: number }[], solids: object[] }} The footbridge, its deck and the two huts, as `estateWalls` gives its walls. */
export function pondDeck() {
  const faces = new CityFaces(),
    [ux, uz] = WAY,
    // along the way it runs, `out` to the right of it
    frame = { x: FROM[0], y: 0, z: FROM[1], ax: ux, az: uz, nx: -uz, nz: ux },
    rail = (a, b) => {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]),
        count = Math.max(1, Math.round(long / 2)),
        point = (share, high) => [a[0] + (b[0] - a[0]) * share, FLOOR + high, a[1] + (b[1] - a[1]) * share];
      for (let i = 0; i <= count; i++) faces.bar(point(i / count, 0), point(i / count, 1.05), 0.045);
      for (const high of [0.55, 1.05]) faces.bar(point(0, high), point(1, high), 0.03);
    };
  faces.place(frame);
  for (const [[a0, a1], [o0, o1]] of boards()) {
    faces.use(SURFACE.wood, C(RED), 0.55, 5);
    faces.slab([a0, a1], [FLOOR - 0.22, FLOOR], [o0, o1], SIDE.all);
  }
  faces.use(SURFACE.metal, C(0x5b4a42), 0.5, 5);
  for (let along = 4; along < DECK.from; along += 6.5)
    for (const out of [-1.3, 1.3]) faces.bar([along, BED, out], [along, FLOOR - 0.2, out], 0.09);
  for (const along of [DECK.from + 0.6, DECK.to - 0.6]) for (const out of [-7.6, -2.4, 2.4, 7.6]) faces.bar([along, BED, out], [along, FLOOR - 0.2, out], 0.09); // prettier-ignore
  faces.use(SURFACE.paint, C(0x8d5545), 0.5, 5);
  const { from, to, half } = DECK,
    side = BROAD / 2;
  for (const sign of [-1, 1]) {
    rail([0, side * sign], [from, side * sign]);
    rail([from, side * sign], [from, half * sign]);
    rail([from, half * sign], [to, half * sign]);
  }
  rail([to, -half], [to, half]);
  for (const [[a0, a1], [o0, o1]] of OPEN) {
    rail([a0, o0], [a1, o0]);
    rail([a0, o1], [a1, o1]);
    rail([a0, o0], [a0, o1]);
    rail([a1, o0], [a1, o1]);
  }
  const huts = [
    [-13, -5.4],
    [-11.6, 4.6],
  ].map(([along, out]) => {
    // prettier-ignore
    const [x, z] = at(along, out),
      ground = bareLand(x, z);
    faces.use(SURFACE.paint, C(0xe4e1d8), 0.45, 9);
    faces.slab([along - 1.6, along + 1.6], [ground - 0.4, ground + 2.5], [out - 1.4, out + 1.4], SIDE.all - SIDE.bottom);
    faces.use(SURFACE.paint, C(0xcfcac0), 0.4, 9);
    faces.slab([along - 1.8, along + 1.8], [ground + 2.5, ground + 2.62], [out - 1.6, out + 1.6], SIDE.all);
    faces.use(SURFACE.metal, C(0x6b6e70), 0.4, 9);
    faces.slab([along - 0.45, along + 0.45], [ground, ground + 2], [out + 1.4, out + 1.44], SIDE.all);
    return { points: corners([along - 1.6, along + 1.6], [out - 1.4, out + 1.4]), y0: ground - 1, y1: ground + 2.6 };
  });
  const parts = faces.parts(),
    [x, z] = at(LONG, 0),
    fence = [[[0, from], [-side - 0.1, -side]], [[0, from], [side, side + 0.1]], [[from, to], [-half - 0.1, -half]], [[from, to], [half, half + 0.1]], [[to, to + 0.1], [-half, half]], [[from - 0.1, from], [-half, -side]], [[from - 0.1, from], [side, half]], ...OPEN]; // prettier-ignore
  return {
    walls: [{ near: parts, far: parts, x, z }],
    solids: [
      ...boards().map(([along, across]) => ({ points: corners(along, across), y0: BED, y1: FLOOR })),
      ...fence.map(([along, across]) => ({ points: corners(along, across), y0: BED, y1: FLOOR + 1.05 })),
      ...huts,
    ],
  };
}

// Where the shore bears reeds, by circles over it: brown for most of the year at the inlet in the east, thin along the dam.
const BEDS = [
    { x: 778, z: -940, radius: 26, every: 1.15 },
    { x: 780, z: -905, radius: 24, every: 1.15 },
    { x: 782, z: -865, radius: 16, every: 1.5 },
    { x: 700, z: -925, radius: 30, every: 3.2 },
    { x: 800, z: -700, radius: 24, every: 2.4 },
  ],
  chance = createHash(67);

/** @returns {number[][]} The clumps of reeds as `[x, y, z, size, turn, shade]`: their feet in the water or on the wet shore. */
export function pondReeds() {
  const shore = shoreLine(),
    rows = [];
  for (const { x: cx, z: cz, radius, every } of BEDS)
    for (let i = 0; i < shore.length; i++) {
      const [[ax, az], [bx, bz]] = [shore[i], shore[(i + 1) % shore.length]],
        long = Math.hypot(bx - ax, bz - az),
        [nx, nz] = [-(bz - az) / long, (bx - ax) / long];
      for (let along = 0; along < long; along += every)
        for (let row = 0; row < 5; row++) {
          const n = i * 97 + along,
            t = (along + chance(n, row, 1) * every) / long,
            out = (row - 1.5) * 0.9 + chance(n, row, 2) * 0.8,
            [x, z] = [ax + (bx - ax) * t + nx * out, az + (bz - az) * t + nz * out],
            away = Math.hypot(x - cx, z - cz) / radius;
          if (away > 0.55 + 0.45 * chance(n, row, 3)) continue;
          const isWet = insidePolygon(shore, x, z),
            y = isWet ? -68.3 : bareLand(x, z) - 0.05;
          rows.push([x, y, z, 1 + 0.5 * chance(n, row, 4), chance(n, row, 5) * 6.28, 0.8 + 0.25 * chance(n, row, 6)]);
        }
    }
  return rows;
}
