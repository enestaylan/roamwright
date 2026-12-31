/**
 * The houses of the estates: which of the map's houses is of which kind, what the map leaves out or has too square, and the colour of each roof as measured from the air.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { CITY_HOUSES } from '../data/plain-houses.js';
import { KINDS } from './kinds.js';

const span = (first, last) => Array.from({ length: last - first + 1 }, (_, i) => first + i),
  // the map's numbers of each kind
  OF_KIND = {
    green: [1169593040, 1169593041, 1169593043, 1169593044],
    rose: [1169593026, 1169593028, 1169593030, 1169593031, 1169593032],
    link: [1169593027],
    hinge: [1169593029, 1169593042],
    point: span(1169593033, 1169593039),
    redVilla: span(1169592995, 1169593004),
    greyVilla: span(1169593005, 1169593014),
    creamVilla: span(1169593015, 1169593020),
    yellowVilla: span(1169593021, 1169593025),
    serce: [975620502],
    albatros: [975620512, 975620513, ...span(975620515, 975620518)],
    olive: [975620514],
    eldem: [224615714, 224615715],
    shops: span(975620562, 975620564),
    slab: [975620503, ...span(975620519, 975620521)],
    low: [975620504, 975620505, ...span(975620508, 975620511), ...span(975620522, 975620525)],
    row: [975620507, ...span(975620526, 975620552), ...span(975620565, 975620571)],
    pair: [...span(975620553, 975620560), ...span(975620572, 975620579)],
    club: [975620561],
    pavilion: [975620581, 1492208469],
    lodge: [975620501],
  },
  // where one house's storeys are not its kind's: the row before the wood stands on a slope
  STOREYS = { 975620509: 4, 975620510: 4, 975620522: 4, 975620517: 17, 975620519: 9, 975620520: 9 },
  // the rows whose houses are of other colours than those along Bülbül, two and two by turns
  WALLS = [
    [
      [...span(975620526, 975620538), 975620507],
      [0xe3d191, 0xece8de],
    ],
    [
      [...span(975620565, 975620571), ...span(975620539, 975620545)],
      [0x6f8272, 0xece8de],
    ],
  ];

// The bent arcades of shops between the chains and their towers, which the map leaves out.
const ARCADES = [
  '906,-1381 914,-1375.7 924,-1372.7 936,-1372.7 946,-1375.6 943.5,-1387 933.3,-1385 923.3,-1385.3 913.3,-1388 907.5,-1391',
  '968.3,-1399.5 974,-1408.3 978,-1420 978,-1431.7 974,-1440.7 969.8,-1445.5 959,-1442 961.7,-1436.7 963.3,-1426.7 961.3,-1415 957.5,-1407.5',
  '851.5,-1305.5 858.3,-1295 862.7,-1281.7 863.3,-1268.5 860.5,-1262.6 848.5,-1264.5 852,-1273.3 851.7,-1283.3 846.7,-1292.7 841.5,-1297',
  '815.5,-1229.3 823.3,-1229.3 832.7,-1232.3 839.5,-1236.4 845,-1226.5 836.7,-1219 826.7,-1215.7 815.5,-1214.7',
];

// Two towers of Eldem Sokak are plain squares on the map; from the air they have the shape of their neighbours: that house's outline, laid over them.
const SHAPED = { 224615714: 975620513, 224615715: 975620513 };

// Roofs that are not of the common tile, as seen from the air: laid anew, or old and grey, or dark red.
const TILES = {
  brown: [0x96664f, [1169593006, 1169593012, 1169593024, 975620548, 975620559, 975620578]],
  red: [0x8b4a40, [975620528, 975620540, 975620541, 975620544, 975620545, 1169593017, 1169593023, 1169593008]],
  pale: [0xb98567, [1169593005, 1169593035, 1169593038, 1169593039, 975620513, 975620502, 975620571]],
};

const middleOf = points => points.reduce(([x, z], point) => [x + point[0] / points.length, z + point[1] / points.length], [0, 0]);

/**
 * A house of the estates before it is planned.
 * @typedef {object} EstateHouse
 * @property {number} way The map's number for it, or one of its own. @property {keyof typeof KINDS} kind @property {number[][]} outline `[x, z]`, metres.
 * @property {number} storeys
 */

const onMap = new Map(CITY_HOUSES.map(row => [row.way, row]));
/** @type {EstateHouse[]} Every house the estates build. */
export const ESTATE_HOUSES = [
  ...Object.entries(OF_KIND).flatMap(([kind, ways]) =>
    ways
      .filter(way => onMap.has(way))
      .map(way => {
        let outline = readMapLine(onMap.get(way).line);
        if (SHAPED[way]) {
          const shape = readMapLine(onMap.get(SHAPED[way]).line),
            [to, from] = [middleOf(outline), middleOf(shape)];
          outline = shape.map(([x, z]) => [x + to[0] - from[0], z + to[1] - from[1]]);
        }
        return { way, kind, outline, storeys: STOREYS[way] ?? KINDS[kind].storeys };
      }),
  ),
  ...ARCADES.map((line, i) => ({ way: 900 + i, kind: 'arcade', outline: readMapLine(line), storeys: KINDS.arcade.storeys })),
];

const seedOf = way => way % 9973; // by which a house is known again once it is planned
const named = (goods, sign) => ({ goods, sign, badge: '' }),
  UNNAMED = named('books', '');
/**
 * What is written over the shops of Eldem Sokak, as the pictures of the street show it, house by house, from the left as one stands before them. The other sides of those houses have rooms
 * without a name on the ground.
 */
const SIGNS = {
  975620564: [
    named('grocer', 'MA EMLAK'),
    named('meals', 'komagene'),
    named('lamps', 'SC YAPI DEKORASYON'),
    named('grocer', 'BİL & ÇAM MARKET'),
  ],
  975620563: [named('scents', 'erkek kuaförü'), UNNAMED, UNNAMED, UNNAMED],
  975620562: [UNNAMED, named('clothes', 'TERZİ KURU TEMİZLEME'), named('scents', 'INTER KUAFÖR'), UNNAMED],
};
/**
 * @param {{ seed: number, footprint: number[][] }} house As it is planned.
 * @returns {object[][] | undefined} What its shops sell and are called, for each of its sides as `buildHouse` takes them; nothing for a house without.
 */
export function shopsOfHouse({ seed, footprint }) {
  const way = Object.keys(SIGNS).find(known => seedOf(known) === seed);
  if (!way) return undefined;
  // the street lies to the south-west of them, so that side's middle is the farthest that way
  const toStreet = footprint.map(([x, z], i) => {
      const [nx, nz] = footprint[(i + 1) % footprint.length];
      return Math.hypot(nx - x, nz - z) > 15 ? z + nz - x - nx : -Infinity;
    }),
    front = toStreet.indexOf(Math.max(...toStreet));
  return footprint.map((_, i) => (i === front ? SIGNS[way] : [UNNAMED, UNNAMED, UNNAMED, UNNAMED, UNNAMED]));
}

/** The map's numbers of the houses that the estates build, for `MADE` of `outskirts.js`. */
export const ESTATE_WAYS = ESTATE_HOUSES.map(({ way }) => way);

/** @returns {object[]} The houses as `planMappedQuarter` takes them. */
export const estateHouses = () =>
  ESTATE_HOUSES.map(({ way, kind, outline, storeys }) => {
    const { age, style } = KINDS[kind],
      tile = Object.values(TILES).find(([, ways]) => ways.includes(way)),
      row = WALLS.find(([ways]) => ways.includes(way));
    return {
      ...{ outline, storeys, age, seed: seedOf(way), use: kind === 'arcade' ? 'shop' : 'home' },
      style: { ...style, washing: false, ...(tile && { slates: [tile[0]] }), ...(row && { walls: [['render', [row[1][way % 2]]]] }) },
    };
  });
