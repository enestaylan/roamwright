/**
 * What lies round the campus: dry steppe in patches with fields and planted plots on it, tracks, the avenue going off over it, and blocks of flats of the city a kilometre off.
 * The avenue is the map's; the patches, the tracks and where the blocks stand are made up after what one sees from the campus.
 * @module
 */
import { SIDE, SURFACE, OPEN_SKY, wallFrame } from 'roamwright/geometry/builder/city-surface.js';
import { C } from 'roamwright/geometry/builder/primitives.js';
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { TAU } from 'roamwright/math/numbers/scalar.js';
import { mulberry32 } from 'roamwright/math/numbers/random.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { HOUSES } from './data/houses.js';
import { ROADS } from './data/map.js';

/** The campus's own land, metres: laid finely, down to past the avenue behind the art faculty. */
export const LAND = { x0: -416, z0: -416, x1: 416, z1: 480 };
const INNER = 416, // where the country begins
  OUTER = 1640, // how far out something may lie
  // straw, thin green after rain, bare clay, stubble, stony ground, young pines set in rows
  GROUNDS = [
    { surface: 'grass', colour: 0xa3966a, wear: 0.7 },
    { surface: 'grass', colour: 0x86855a, wear: 0.6 },
    { surface: 'soil', colour: 0x8f7859, wear: 0.5 },
    { surface: 'grass', colour: 0xb3a272, wear: 0.4 },
    { surface: 'unpaved', colour: 0x9b8f7a, wear: 0.6 },
    { surface: 'grass', colour: 0x5f6a42, wear: 0.6 },
  ],
  PLANTED = GROUNDS.length - 1;

const roads = ROADS.map(({ line, width }) => ({ width, line: readMapLine(line) })),
  isOut = ([x, z], spare = 0) => Math.max(Math.abs(x), z - (LAND.z1 - INNER), -z) > INNER + spare;

// A patch of ground: long the way the slope lies, its edge bent as a plough or the land would have it.
function patch(random, i) {
  const turn = random() * TAU,
    off = INNER + 60 + random() * (OUTER - INNER - 260),
    [x, z] = [Math.sin(turn) * off * 1.15, Math.cos(turn) * off * 1.15],
    [long, wide] = [70 + 130 * random(), 45 + 70 * random()],
    lies = random() * Math.PI,
    waves = random() * TAU;
  return {
    ...{ ...GROUNDS[i % GROUNDS.length], seed: 4 },
    points: Array.from({ length: 22 }, (_, k) => {
      const a = (k / 22) * TAU,
        r = 1 + 0.16 * Math.sin(a * 3 + waves) + 0.1 * Math.sin(a * 5 - waves * 2),
        [u, v] = [
          Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * long * r,
          Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.7 * wide * r,
        ];
      return [x + u * Math.cos(lies) - v * Math.sin(lies), z + u * Math.sin(lies) + v * Math.cos(lies)];
    }),
  };
}
const random = mulberry32(61),
  patches = Array.from({ length: 84 }, (_, i) => patch(random, i));

const TRACKS = [
  '430,-300 560,-420 700,-470 860,-640 1010,-690 1240,-880 1500,-930',
  '700,-470 760,-300 900,-160 930,40 1080,210 1130,430',
  '-430,-330 -560,-380 -640,-540 -820,-650 -900,-860 -1120,-1010',
  '-640,-540 -590,-720 -660,-930 -600,-1180',
  '430,330 590,420 640,600 820,700 900,930',
];

/** @param {number[]} point `[x, z]` @returns {boolean} Whether it lies past the campus's own land. */
export const isBeyond = point => isOut(point);

/** @returns {object[]} The areas of the country round the campus's own land, as `round` of `createLaidLand` takes them. */
export const countryAreas = () => [
  ...patches,
  ...TRACKS.map(line => ({ surface: 'unpaved', colour: 0xa99a7e, wear: 0.5, line: readMapLine(line), width: 5 })),
];

/**
 * Trees that stand out there: in the planted plots, along the avenue, and here and there one alone.
 * @returns {{ x: number, z: number, isPine: boolean, size: number }[]}
 */
export function countryTrees() {
  const random = mulberry32(17),
    trees = [];
  patches.forEach(({ points }, i) => {
    if (i % GROUNDS.length !== PLANTED) return;
    const [xs, zs] = [points.map(p => p[0]), points.map(p => p[1])];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 15)
      for (let z = Math.min(...zs); z < Math.max(...zs); z += 15)
        if (insidePolygon(points, x, z) && random() < 0.8)
          trees.push({ x: x + 3 * random(), z: z + 3 * random(), isPine: true, size: 0.4 + 0.4 * random() });
  });
  for (const { line, width } of roads)
    if (width >= 7)
      for (let i = 1; i < line.length; i++) {
        const [[ax, az], [bx, bz]] = [line[i - 1], line[i]],
          long = Math.hypot(bx - ax, bz - az);
        for (let s = 8; s < long; s += 17) {
          const at = [
            ax + ((bx - ax) * s) / long - ((bz - az) / long) * (width / 2 + 4),
            az + ((bz - az) * s) / long + ((bx - ax) / long) * (width / 2 + 4),
          ];
          if (isOut(at, 10) && random() < 0.75) trees.push({ x: at[0], z: at[1], isPine: false, size: 0.5 + 0.3 * random() });
        }
      }
  for (let i = 0; i < 260; i++) {
    const [x, z] = [(random() * 2 - 1) * OUTER, (random() * 2 - 1) * OUTER];
    if (isOut([x, z], 20)) trees.push({ x, z, isPine: random() < 0.4, size: 0.35 + 0.4 * random() });
  }
  const clear = ({ x, z }) =>
    !roads.some(({ line, width }) =>
      line.slice(1).some(([bx, bz], i) => {
        const [ax, az] = line[i],
          [dx, dz] = [bx - ax, bz - az],
          t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
        return Math.hypot(x - ax - dx * t, z - az - dz * t) < width / 2 + 2;
      }),
    ) && !HOUSES.some(({ line }) => insidePolygon(readMapLine(line), x, z));
  return trees.filter(tree => Math.max(Math.abs(tree.x), Math.abs(tree.z)) < OUTER && clear(tree));
}

// Quarters of flats on the rises about: the middle of each, how far it spreads, how many blocks, of how many storeys.
const QUARTERS = [
  { x: -1280, z: 420, over: [210, 420], count: 26, storeys: [9, 15] },
  { x: -420, z: -1420, over: [480, 130], count: 20, storeys: [8, 17] },
  { x: 900, z: -1330, over: [330, 170], count: 12, storeys: [5, 12] },
  { x: 1150, z: 640, over: [300, 300], count: 20, storeys: [4, 7] },
  { x: -300, z: 1360, over: [560, 160], count: 18, storeys: [6, 14] },
];
const WALLS = [0x6f675c, 0x7d7468, 0x5e6266, 0x85776a].map(hex => C(hex)),
  BANDS = [0xd9d2c2, 0xcfc6b2, 0xe2ddd2, 0xc7a993, 0xb9c2c4].map(hex => C(hex)),
  STOREY = 3,
  OUT = 0.7; // metres its balconies stand out: a kilometre off, nothing nearer to the wall would hold

/**
 * Builds the blocks of flats: each a dark body with a pale band of balconies round every storey, which is all one sees of it from here.
 * @param {import('roamwright/geometry/builder/city-surface.js').CityFaces} faces
 * @param {(x: number, z: number) => number} groundAt
 */
export function buildQuarters(faces, groundAt) {
  const random = mulberry32(29);
  for (const { x, z, over, count, storeys } of QUARTERS)
    for (let i = 0; i < count; i++) {
      const [px, pz] = [x + (random() * 2 - 1) * over[0], z + (random() * 2 - 1) * over[1]],
        [wide, deep] = [17 + 13 * random(), 13 + 5 * random()],
        turn = (i % 2 ? 0.2 : 0.2 + Math.PI / 2) + 0.15 * random(),
        many = Math.round(storeys[0] + (storeys[1] - storeys[0]) * random()),
        foot = groundAt(px, pz);
      if (Number.isNaN(foot)) continue;
      const [ax, az] = [Math.cos(turn), Math.sin(turn)],
        { frame } = wallFrame([px - (ax * wide) / 2, pz - (az * wide) / 2], [px + (ax * wide) / 2, pz + (az * wide) / 2], foot);
      faces.place(frame, OPEN_SKY);
      faces.use(SURFACE.render, WALLS[i % WALLS.length], 0.4, i);
      faces.slab([0, wide], [-6, many * STOREY + 1.4], [-deep, 0], SIDE.all);
      faces.use(SURFACE.render, BANDS[(i * 3 + many) % BANDS.length], 0.3, i);
      for (let k = 1; k <= many; k++) faces.slab([-OUT, wide + OUT], [k * STOREY - 1, k * STOREY + 0.9], [-deep - OUT, OUT], SIDE.all);
    }
}
