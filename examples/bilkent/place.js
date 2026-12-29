/** What has a name on the campus: the best places to stand, by their keys, and what the map shows. @module */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { BUILDINGS } from './buildings.js';
import { HOUSES } from './data/houses.js';
import { PLAIN } from './outskirts.js';
import { STAFF_HOUSES } from './staff-quarter.js';

/** Where one stands and what one looks at, `[x, metres over the ground there, z]`; the keys 1 to 9 lead there. The visit opens at the first. */
export const views = [
  { name: 'statue', eye: [-26.5, 2.3, 15.7], look: [-29.9, 1, 25], hour: 10, fly: true, begins: true },
  { name: 'terrace', eye: [-32.5, 1.7, 53.5], look: [-29, 2.6, 0], hour: 10.5 },
  { name: 'aerial', eye: [-145, 78, -133], look: [-41.5, 23, 90], hour: 10, fly: true },
  { name: 'fountain', eye: [-20.5, 1.7, 129], look: [-60, 3.5, 141], hour: 11 },
  { name: 'library', eye: [14, 1.7, -64], look: [44, 5, -110], hour: 9 },
  { name: 'promenade', eye: [-25.5, 1.7, 190], look: [-27, 6, 260], hour: 10 },
  { name: 'court', eye: [24, 1.7, 283], look: [4, 3, 268], hour: 13 },
  { name: 'market', eye: [207, 1.7, -375], look: [194, 2.5, -386], hour: 11 },
  { name: 'lojman', eye: [205, 1.7, -441], look: [176, 3, -462], hour: 16 },
  { name: 'unicef', eye: [112.1, 1.65, -436.55], look: [121.65, 3.3, -428.3], hour: 15 },
  { name: 'lawn', eye: [206, 1.7, 150], look: [120, 12, -40], hour: 15 },
  // without a key of their own, for the pages that tell of these places (pages.js)
  { name: 'statue-near', eye: [-24.2, 1.5, 28.2], look: [-30.2, 2.3, 26.8], hour: 9.5 },
  { name: 'library-door', eye: [27, 1.7, -72], look: [40, 6, -118], hour: 9.5 },
  { name: 'law', eye: [-43, 1.7, 14], look: [-74, 6, 34], hour: 9.5 },
  { name: 'science', eye: [-22, 1.7, 112], look: [-60, 5, 152], hour: 9 },
  { name: 'economics', eye: [126, 1.7, 214], look: [96, 7, 190], hour: 9.5 },
  { name: 'education', eye: [14, 1.7, 14], look: [42, 5, 38], hour: 16.5 },
  { name: 'engineering', eye: [109, 1.7, -331], look: [126, 7, -316], hour: 16 },
  { name: 'rectorate', eye: [112, 1.7, -212], look: [80, 13, -252], hour: 9 },
  { name: 'architecture', eye: [-46, 1.7, 338], look: [-14, 6, 366], hour: 16.5 },
  { name: 'food-court', eye: [-33, 1.7, 326], look: [-58, 3.5, 330], hour: 10 },
  { name: 'canteen', eye: [100, 1.7, -120], look: [120, 4, -145], hour: 16 },
  { name: 'sports', eye: [-20, 1.7, 258], look: [-48, 5, 276], hour: 10 },
];

/**
 * Places kept free for who stands there, by name: `x` and `z`, and the way they face, radians from south towards east. `statue-man` is on the flat of
 * the square beside the north-east corner of the plinth, with the statue at his shoulder and the sun of the morning and of noon on his face; nobody walks nearer
 * to him than `free` metres.
 */
export const spots = {
  'man-economics': {
    x: 98.6,
    z: 113.8,
    yaw: 1.2,
    free: 0.7,
    students: [
      [-1.6, 2.3],
      [1.2, -2.6],
    ],
  }, // before the main door of A and H
  'man-rectorate': {
    x: 91.4,
    z: -231.6,
    yaw: 1.2,
    free: 0.7,
    students: [
      [0.6, 2.6],
      [-1.8, -2.2],
    ],
  }, // on the paving before the revolving doors of EA
  'statue-man': { place: 'statue-man', x: -27.9, z: 25.8, yaw: 2.65, free: 0.7 },
};

const middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]),
  round = value => Math.round(value * 10) / 10;

// what the map says of a house nobody walks into yet
const TOLD = {
  UNICEF: 'The committee house with four pairs of white-framed windows above the entrance.',
  'Öğrenci Dekanlığı': 'U: the Dean of Students, clubs and advice, in the long house with the glazed hall at its end.',
  '2. Lojman': 'One of the houses for the staff: brown windows, deep balconies, red hipped roofs among pines.',
};

/** Houses that only stand around the campus, by their names: read from near by alone, metres. */
const AROUND = { are: /^(Cyber|\d+\. (Lojman|Yurt)|Meteksan$)/, far: 130 };

// a house by its letters and its name: as its row says, once; what the file of one that is walked into tells of itself goes before it
const buildings = [...HOUSES, ...STAFF_HOUSES, ...PLAIN]
  .filter(({ name }, i, all) => name && all.findIndex(other => other.name === name) === i)
  .map(({ name, letter, line, file, points = readMapLine(line) }) => {
    const [x, z] = middleOf(points);
    return {
      ...{ name: letter && !name.includes(letter) ? `${letter} · ${name}` : name, x: round(x), z: round(z) },
      kind: 'landmark',
      reach: Math.round(Math.max(...points.map(([px, pz]) => Math.hypot(px - x, pz - z))) * 0.8),
      ...(AROUND.are.test(name) && { far: AROUND.far }),
      ...(TOLD[name] && { desc: TOLD[name] }),
      ...BUILDINGS[file]?.place,
    };
  });

/** What the map names and a tap or a long look tells of. */
export const places = [
  {
    name: 'İhsan Doğramacı',
    x: -30.3,
    z: 28.3,
    reach: 3,
    kind: 'landmark',
    desc: 'The founder in bronze, by Omar Eldarov: a gift of Azerbaijan, set up on 26 June 2002.',
  },
  {
    name: 'Ana Meydan',
    x: -30,
    z: 18,
    reach: 12,
    kind: 'district',
    desc: 'The main square, its pool behind the statue and the stairs down to the library before it.',
  },
  { name: 'Fen Fakültesi Havuzu', x: -38, z: 135, reach: 12, kind: 'landmark', desc: 'The science fountain in its bowl of steps.' },
  { name: 'Şenlik Çim Alanı', x: 261, z: 86, reach: 40, kind: 'district', desc: 'The lawn of the Mayfest.' },
  { name: 'Akademik Otopark', x: 156, z: 92, reach: 25, kind: 'district' },
  { name: 'Mescit Otoparkı', x: 191, z: 233, reach: 50, kind: 'district' },
  ...buildings,
];
