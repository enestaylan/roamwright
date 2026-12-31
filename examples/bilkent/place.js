/** What has a name on the campus: the best places to stand, by their keys, and what the map shows. @module */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { LOOKOUTS, SIGHTS } from './around/skyline.js';
import { BUILDINGS } from './buildings.js';
import { HOUSES } from './data/houses.js';
import { EXTRA_PLACES } from './extras/where.js';
import { PLACE as ODEON } from './odeon/figures.js';
import { englishName } from './english.js';
import { GREEN_PLACES, GREEN_VIEWS } from './green/places.js';
import { estatePlaces } from './estates/places.js';
import { PLAIN } from './outskirts.js';
import { STAFF_HOUSES } from './staff-quarter.js';

/** Where one stands and what one looks at, `[x, metres over the ground there, z]`; the keys 1 to 9 lead there. The visit opens at the first. Whoever travels to its `place` stands there too. */
export const views = [
  {
    name: 'statue',
    eye: [-26.5, 2.3, 15.7],
    look: [-29.9, 1, 25],
    hour: 10,
    fly: true,
    begins: true,
    free: { wide: 6 },
    place: 'İhsan Doğramacı',
  },
  { name: 'terrace', eye: [-32.5, 1.7, 53.5], look: [-29, 2.6, 0], hour: 10.5, place: 'Ana Meydan' },
  { name: 'aerial', eye: [-145, 78, -133], look: [-41.5, 23, 90], hour: 10, fly: true },
  { name: 'fountain', eye: [-20.5, 1.7, 129], look: [-60, 3.5, 141], hour: 11, place: 'Fen Fakültesi Havuzu' },
  { name: 'library', eye: [14, 1.7, -64], look: [44, 5, -110], hour: 9 },
  { name: 'promenade', eye: [-25.5, 1.7, 190], look: [-27, 6, 260], hour: 10 },
  { name: 'court', eye: [24, 1.7, 283], look: [4, 3, 268], hour: 13 },
  { name: 'market', eye: [207, 1.7, -375], look: [194, 2.5, -386], hour: 11, place: 'Meteksan Market' },
  { name: 'lojman', eye: [205, 1.7, -441], look: [176, 3, -462], hour: 16, place: '2. Lojman' },
  { name: 'unicef', eye: [112.1, 1.65, -436.55], look: [121.65, 3.3, -428.3], hour: 15, place: 'UNICEF' },
  { name: 'lawn', eye: [206, 1.7, 150], look: [120, 12, -40], hour: 15, place: 'Şenlik Çim Alanı' },
  // without a key of their own, for the pages that tell of these places (pages.js)
  { name: 'statue-near', eye: [-26.3, 1.5, 25], look: [-30.2, 2.3, 27.3], hour: 9.5 },
  { name: 'library-door', eye: [45.42, 2.12, -120.3], look: [45.74, 3.25, -127.58], hour: 9.5, place: 'Kütüphane' },
  { name: 'law', eye: [-41, 1.7, 21], look: [-74, 6, 34], hour: 9.5, place: 'Hukuk Fakültesi (B)' },
  { name: 'science', eye: [-22, 1.7, 112], look: [-60, 5, 152], hour: 9, place: 'Fen Fakültesi' },
  { name: 'ab', place: 'AB', eye: [-149.6, 2.4, 119.3], look: [-162.2, 5.5, 112.7], hour: 10, fly: true },
  { name: 'sn', place: 'SN', eye: [-91, 1.8, 188], look: [-83.5, 3, 198.7], hour: 10, fly: true },
  { name: 'sl', place: 'SL', eye: [-68.5, 1.8, 188.6], look: [-60, 4, 200], hour: 10, fly: true },
  { name: 'nanotam', place: 'NANOTAM', eye: [-189, 2.35, 197], look: [-174.3, 5, 184.5], hour: 15, fly: true },
  { name: 'unam', place: 'UNAM (SU)', eye: [-116, 2.7, 119], look: [-105.2, 6.5, 130.8], hour: 10, fly: true },
  {
    name: 'economics',
    eye: [0, 1.7, 121.7],
    look: [21, 6.8, 116],
    hour: 15,
    place: 'İktisadi, İdari ve Sosyal Bilimler Fakültesi (A, H, MA)',
  },
  { name: 'education', eye: [14, 1.7, 14], look: [42, 5, 38], hour: 16.5, place: 'Eğitim Fakültesi (G)' },
  { name: 'engineering', eye: [108.6, 1.7, -329.5], look: [126, 7, -316], hour: 16, place: 'Mühendislik Fakültesi' },
  { name: 'rectorate', eye: [112, 1.7, -212], look: [80, 13, -252], hour: 9, place: 'Rektörlük (EA)' },
  { name: 'architecture', eye: [-46, 1.7, 338], look: [-14, 6, 366], hour: 16.5, place: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi' },
  { name: 'food-court', eye: [-33, 1.7, 326], look: [-58, 3.5, 330], hour: 10, place: 'Yemek Alanı · Kitabevi' },
  { name: 'canteen', eye: [100, 1.7, -120], look: [120, 4, -145], hour: 16, place: 'Marmara Yemekhanesi' },
  { name: 'ankuva', eye: [628.8, 1.7, -1577.9], look: [628.6, 5, -1589.8], hour: 12, fly: true, place: BUILDINGS.ankuva.default.name },
  { name: 'center', eye: [814, 1.7, -1578], look: [824.5, 5, -1608], hour: 11, place: 'Bilkent Center' },
  { name: 'coffee-house', eye: [1047, 1.7, -1592.3], look: [1045.5, 1.9, -1579], hour: 10.5, place: 'Starbucks' },
  { name: 'sports', eye: [-20, 1.7, 258], look: [-48, 5, 276], hour: 10, place: 'Merkez Spor Salonu' },
  { name: 'dormitories', eye: [-178, 1.7, 632], look: [-196, 6, 604], hour: 10, place: 'Yurtlar' },
  ...GREEN_VIEWS,
  // the staff's quarter in its wood, its courts, its children's park, the slope with its glasshouse
  { name: 'quarter', eye: [115, 85, -435], look: [178, 0, -700], hour: 10, fly: true },
  { name: 'tennis', eye: [118, 1.7, -615], look: [150, 2, -650], hour: 16, place: 'Tenis Kortları' },
  { name: 'playground', eye: [77, 1.7, -708], look: [60, 1.5, -712], hour: 11, place: 'Merkez Lojmanlar Çocuk Parkı' },
  { name: 'glasshouse', eye: [286, 1.7, -418], look: [272, 2.5, -430], hour: 10, place: 'Sera' },
  { name: 'school', eye: [169.6, 1.7, -737], look: [178, 2.4, -743], hour: 16, place: 'Müzik ve Bale Okulu' },
  { name: 'mosque', eye: [971.85, 1.7, -1772.84], look: [1018.59, 6.5, -1816.96], hour: 15, place: BUILDINGS.mosque.default.name },
  { name: 'odeon', eye: [328, 1.7, -699], look: [286, 9, -713], hour: 9.5, place: 'Odeon' },
  { name: 'odeon-rows', eye: [228, 5.7, -716], look: [275, 3, -712.6], hour: 11 },
  ...LOOKOUTS,
];

/**
 * Places kept free for who stands there, by name: `x` and `z`, and the way they face, radians from south towards east. `statue-man` is on the flat of
 * the square to the right of the statue for whoever faces it, a step and a half from the edging of its lawn, and looks at who comes in; nobody walks nearer
 * to him than `free` metres.
 */
export const spots = {
  'man-economics': { x: 10.3, z: 119.3, yaw: -1.34, free: 2.1 }, // on the level paving beside the foot of the main stair of A and H
  'man-rectorate': { x: 90.5, z: -229, yaw: 1, free: 2.1 }, // on the paving six metres before the revolving doors of EA, aside of the way to them
  'statue-man': { place: 'statue-man', x: -33.4, z: 24.65, yaw: 2.5, free: 2.1 },
};

// what is told of a house that is not walked into
const TOLD = {
  Anaokulu:
    'The kindergarten under the staff’s quarter: a long house with a red roof, its yard with slides and huts beside the glasshouse.',
  Sera: 'The glasshouse under the slope: white bars, propped vents and roses along its foot.',
  'Müzik ve Bale Okulu': 'The school of music and ballet, among the houses of the staff.',
  'Ahmed Adnan Saygun Araştırma Merkezi': 'The hall against the school of music, where its pupils give their concerts.',
  UNICEF: 'The committee house with four pairs of white-framed windows above the entrance.',
  'Öğrenci Dekanlığı': 'U: the Dean of Students, clubs and advice, in the long house with the glazed hall at its end.',
  '2. Lojman': 'One of the houses for the staff: brown windows, deep balconies, red hipped roofs among pines.',
};

const middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]),
  round = value => Math.round(value * 10) / 10;

/** Houses that only stand around the campus, by their names: read from near by alone, metres. */
const AROUND = { are: /^(Cyber|\d+\. (Lojman|Yurt)|Yurt |Meteksan$)/, far: 130 };

// with what the pages call it, by which it has its address
const inEnglish = ({ called, ...place }, english = called ?? englishName(place.name)) => ({
  ...place,
  ...(english && { called: english }),
});

// a house by its letters and its name: as its row says, once; what the file of one that is walked into tells of itself goes before it
const buildings = [...HOUSES, ...STAFF_HOUSES, ...PLAIN]
  .filter(({ name }, i, all) => name && all.findIndex(other => other.name === name) === i)
  .map(({ name, letter, called, line, file, points = readMapLine(line) }) => {
    const [x, z] = middleOf(points);
    return inEnglish({
      called,
      ...{ name: letter && !name.includes(letter) ? `${letter} · ${name}` : name, x: round(x), z: round(z) },
      kind: 'landmark',
      reach: Math.round(Math.max(...points.map(([px, pz]) => Math.hypot(px - x, pz - z))) * 0.8),
      ...(AROUND.are.test(name) && { far: AROUND.far }),
      ...(TOLD[name] && { desc: TOLD[name] }),
      ...BUILDINGS[file]?.place,
      ...(name === 'Odeon' && ODEON),
    });
  });

/** What the map names and a tap or a long look tells of. */
export const places = [
  ...[
    {
      name: 'Kütüphane',
      called: 'Library',
      aliases: ['Bilkent Library', 'Main Library', 'Library entrance', 'Kütüphane girişi'],
      x: 45.44,
      z: -127.98,
      reach: 3,
      kind: 'landmark',
      desc: 'Enter A Block through the oak doors under the glazed bridge. The bridge leads to B Block from the floor above.',
    },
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
    { name: 'Çatı Açık Büfe', x: -193, z: 611, reach: 9, kind: 'landmark', far: 90 },
    { name: 'Koşu Pisti', x: -491, z: 535, reach: 56, kind: 'landmark' },
    { name: 'Futbol Sahaları', x: -415, z: 630, reach: 20, kind: 'landmark' },
    { name: 'Basketbol Sahaları', x: -487, z: 692, reach: 22, kind: 'landmark' },
    { name: 'Yurtlar Tenis Kortları', x: -446, z: 693, reach: 17, kind: 'landmark' },
    { name: 'Kapalı Tenis Kortları', x: -416, z: 697, reach: 17, kind: 'landmark' },
    ...GREEN_PLACES,
    {
      name: 'Merkez Lojmanlar',
      x: 122,
      z: -760,
      reach: 60,
      kind: 'district',
      desc: 'The staff’s quarter: houses of three and four storeys under red roofs, deep in their wood on the hill north of the campus.',
    },
    {
      name: 'Merkez Lojmanlar Çocuk Parkı',
      x: 60,
      z: -709,
      reach: 12,
      kind: 'district',
      desc: 'The children’s park of the staff’s quarter: a climbing frame, a toy house and benches under the pines.',
    },
    { name: 'Tenis Kortları', x: 147, z: -643, reach: 18, kind: 'district', desc: 'Two red courts among the houses of the staff.' },
    {
      name: 'Sera Otoparkı',
      x: 298,
      z: -570,
      reach: 45,
      kind: 'district',
      desc: 'The great car park under the slope, between the glasshouse and the Odeon.',
    },
    {
      name: 'İhsan Doğramacı Mezarı',
      x: 1094,
      z: -1867,
      reach: 7,
      kind: 'landmark',
      desc: 'The founder’s tomb under its canopy of eight sides, at the end of a walk of pale slabs between cypresses.',
    },
    {
      name: 'Cami Otoparkı',
      x: 1160,
      z: -1915,
      reach: 40,
      kind: 'district',
      desc: 'The car park on the slope behind the founder’s garden: the lane from the mosque’s forecourt runs down past it to the boulevard.',
    },
    ...estatePlaces,
  ].map(place => inEnglish(place)),
  ...EXTRA_PLACES,
  ...buildings,
  ...SIGHTS,
];

/** What several houses are together, each named on the map by itself: the search finds them, and each has its address. */
export const groups = [
  { name: 'Fen Fakültesi', called: 'Faculty of Science', x: -74, z: 130, reach: 62 },
  { name: 'Mühendislik Fakültesi', called: 'Faculty of Engineering', x: 100, z: -290, reach: 80 },
  { name: 'Güzel Sanatlar, Tasarım ve Mimarlık Fakültesi', called: 'Art, Design and Architecture', x: 30, z: 305, reach: 80 },
  { name: 'Yurtlar', called: 'Dormitories', x: -190, z: 604, reach: 110, kind: 'District' },
].map(group => ({ kind: 'Faculty', ...group }));
