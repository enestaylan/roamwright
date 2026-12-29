/**
 * The pond below Bilkent Park: the dam with the pale track on its crown, the tracks round the water, the dry pitch, the red-brown deck on posts at the end of its footbridge with the two white
 * huts before it, and the reeds at the eastern shore. All of it from the satellite's picture; how high the rails are is a guess.
 * @module
 */
import { C } from 'roamwright/geometry/builder/primitives.js';
import { CityFaces, SIDE, SURFACE } from 'roamwright/geometry/builder/city-surface.js';
import { smoothRoads } from 'roamwright/geometry/ground/smooth-roads.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { createHash } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { LAKES } from '../data/beyond.js';
import { bareLand } from '../levels.js';

const EARTH = { surface: 'unpaved', colour: 0xb3a688, wear: 0.5, seed: 0 },
  // the crown of the dam from end to end, the way behind it to the pitch, the ways down both shores and those through the young woods
  TRACKS = [
    { width: 4.6, line: '564,-863 600,-892 651,-926 690,-958 720,-976 746,-983 772,-985 800,-984 829,-983 833,-995' },
    { width: 2.4, line: '736,-1005 754,-1007 772,-1007 789,-1005 805,-1002 820,-996 833,-995 852,-1003 862,-1013' },
    { width: 1.8, line: '829,-983 829,-958 826,-938 831,-922 841,-912 858,-905 875,-904 888,-898 895,-891 902,-878 907,-866' },
    { width: 3.4, line: '509,-1123 512,-1098 516,-1072 523,-1030 531,-989 545,-943 556,-900 564,-863' },
    { width: 5, line: '564,-863 562,-848 571,-832 583,-822 603,-812 622,-805 634,-796' },
    { width: 1.8, line: '634,-796 648,-771 659,-746 676,-718 695,-684 713,-654 730,-620 744,-592 750,-560' },
    { width: 1.4, line: '801,-793 813,-772 827,-746 822,-722 811,-700 812,-676 816,-654 822,-632 827,-612 836,-580' },
    { width: 2.2, line: '881,-741 880,-710 881,-679 883,-640 888,-582 900,-556 914,-540' },
  ],
  PITCH = { points: '867,-1001 913,-1010 916,-989 871.6,-979', surface: 'soil', colour: 0xa3906a, wear: 0.5, seed: 0 };

const shoreLine = () => readMapLine(LAKES.find(({ name }) => name === 'Bilkent Göleti').line),
  // the bare slopes of the dam, and the pitch with its verge
  BARE = [
    '548,-872 600,-906 651,-940 720,-990 772,-999 829,-998 838,-975 800,-950 786,-900 778,-880 768,-957 667,-902 593,-845 570,-835 548,-850',
    '862,-1006 916,-1016 921,-985 866,-974',
  ].map(readMapLine);
let shore = null;

/** @param {number} x @param {number} z @returns {boolean} Whether no tree grows there: in the water and four metres from it, on the dam, on the pitch. */
export function isByPond(x, z) {
  if (x < 540 || x > 930 || z < -1020) return false;
  shore ??= shoreLine();
  if (insidePolygon(shore, x, z) || BARE.some(points => insidePolygon(points, x, z))) return true;
  return shore.some(([ax, az], i) => {
    const [bx, bz] = shore[(i + 1) % shore.length],
      [dx, dz] = [bx - ax, bz - az],
      t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz)));
    return Math.hypot(x - ax - dx * t, z - az - dz * t) < 4;
  });
}

let laid = null;
/** @returns {{ line: number[][], width: number }[]} The tracks as they are gone. */
export const pondTracks = () => (laid ??= smoothRoads(TRACKS.map(row => ({ ...row, line: readMapLine(row.line) }))));

/** @returns {object[]} The tracks, the landing before the bridge and the pitch as areas of the ground, the later over the earlier. */
export const pondAreas = () => [
  ...pondTracks().map(({ line, width }) => ({ ...EARTH, line, width })),
  { ...PITCH, points: readMapLine(PITCH.points), edge: { width: 0.25, colour: 0x8d8570 } },
  { surface: 'concrete', colour: 0xc4b8a2, wear: 0.55, seed: 3, points: BRIDGE_FOOT },
];

const FROM = [672.5, -902], // where the footbridge leaves the shore
  WAY = [0.474, 0.881], // the way it runs, one long
  LONG = 45, // metres to the deck
  BROAD = 3.4,
  DECK = { from: 43, to: 56, half: 8.2 }, // metres along that way, and to either side
  FLOOR = -67.2, // the water stands 0.8 metres lower
  BED = -70.5,
  // three openings in the deck where the water shows, `[from, to]` along and across
  OPEN = [[[47, 53], [-6, -3.4]], [[47.6, 51.6], [-1, 1.2]], [[47, 53], [3.4, 6]]], // prettier-ignore
  RED = 0x9c6450,
  at = (along, out) => [FROM[0] + WAY[0] * along - WAY[1] * out, FROM[1] + WAY[1] * along + WAY[0] * out],
  corners = ([a0, a1], [o0, o1]) => [at(a0, o0), at(a1, o0), at(a1, o1), at(a0, o1)],
  BRIDGE_FOOT = [at(-24, -4.5), at(-14, -2.6), at(1, -2), at(1, 2), at(-14, 2.6), at(-24, 4.5)];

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
