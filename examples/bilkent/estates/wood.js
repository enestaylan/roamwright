/**
 * What grows in the estates and how its ground lies: each part is an outline drawn after the satellite, with the trees that mix there, how close they stand and what lies under them. The houses
 * of Bilkent Park stand in a dense wood of pines, spruces and ash; the gardens of Bilkent 1 are planted with all kinds; the hills about it are set with pines in rows along the slope.
 * @module
 */
import { readMapLine } from 'roamwright/geometry/maps/map-features.js';
import { standWoods } from 'roamwright/geometry/plants/wood-stands.js';
import { clearGround } from 'roamwright/geometry/towns/clear-ground.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { ESTATE_HOUSES } from './houses.js';
import { PATHS, WELLS } from './paths.js';
import { isByPond, pondTracks } from './pond.js';
import { FORECOURT, STREETS, onLots } from './streets.js';

const read = readMapLine,
  WOOD = {
    blackPine: 7.5,
    blueSpruce: 1.3,
    cedar: 1.6,
    ash: 1.4,
    maple: 1,
    chestnut: 0.5,
    locust: 0.4,
    birch: 0.5,
    silverPoplar: 0.4,
    crimson: 0.15,
  },
  GARDEN = {
    blackPine: 4,
    maple: 2,
    ash: 1.8,
    blueSpruce: 1.6,
    cedar: 1.6,
    lime: 1,
    birch: 0.8,
    locust: 0.6,
    redPlum: 0.5,
    crimson: 0.3,
    spruce: 0.4,
  },
  PINES = { blackPine: 12, cedar: 1 },
  BROAD = { ash: 2.8, blackPine: 2.4, maple: 2, locust: 0.9, silverPoplar: 0.7, cedar: 0.8, lime: 0.5, plane: 0.5, poplar: 0.4 };

/** All that is told of here: the two estates, the hills beside them and the woods as far as the campus's own. */
export const ESTATES = read(
  '-150,-1850 -20,-1850 60,-1800 200,-1705 330,-1790 345,-1640 352,-1500 352,-1400 372,-1340 420,-1305 560,-1360 740,-1440 860,-1500 960,-1590 1030,-1640 1065,-1600 1120,-1480 1165,-1370 1165,-1330 1220,-1240 1240,-1100 1240,-900 952,-900 940,-830 908,-790 906,-600 890,-545 790,-505 740,-530 690,-522 600,-522 570,-600 566,-820 520,-900 -150,-900',
);

/** Lawns and yards in the woods, where nothing is planted. */
export const GLADES = [
  // the lawn with its two banks inside the bend of the northern chain
  '838,-1330 850,-1351 872,-1366 893,-1369 897,-1362 884,-1345 862,-1318 853,-1311 838,-1322',
  '846,-1322 858,-1340 866,-1334 854,-1316',
  // the pitch, the round one, the court by the wood and the small yards between the towers
  '1046,-1400 1070,-1400 1070,-1363 1046,-1363',
  '926,-1307 952,-1307 953,-1281 926,-1281',
  '868,-1207 892,-1207 892,-1171 868,-1171',
  '874,-1178 904,-1178 904,-1150 880,-1150',
  '902,-1192 918,-1196 918,-1183 902,-1182',
  // the lawn west of the second chain, a clearing by the pumps
  '776,-1152 800,-1160 804,-1140 780,-1132',
]
  .map(read)
  .concat([FORECOURT]);

/** Each part of the wood, as `standWoods` takes it, with how its ground lies as `cover`; `terraced` where it was planted along the slope. */
export const PARTS = [
  {
    ...{ name: 'Bilkent Park', kinds: WOOD, apart: 5.9, size: [0.6, 1.12], kept: 0.9, holes: GLADES, cover: 'litter' },
    points: read('752,-1396 862,-1420 912,-1472 1048,-1588 1072,-1590 1104,-1516 1152,-1412 1162,-1342 1128,-1298 1052,-1186 978,-1098 846,-1072 776,-1060 722,-1090 716,-1160 736,-1292 744,-1330'), // prettier-ignore
  },
  {
    ...{ name: 'the pines north of the lanes', kinds: WOOD, apart: 4.8, size: [0.6, 1.05], cover: 'needles' },
    points: read('584,-1342 640,-1368 736,-1416 756,-1376 770,-1352 756,-1332 700,-1316 648,-1290 640,-1268 616,-1238 586,-1262 580,-1300'), // prettier-ignore
  },
  {
    ...{ name: 'the triangle by the boulevard', kinds: PINES, apart: 5.2, rows: 0.62, size: [0.5, 0.86], cover: 'needles' },
    points: read('760,-1398 800,-1428 852,-1448 850,-1428 826,-1386 806,-1376 774,-1376'),
  },
  {
    ...{ name: 'the strip along the boulevard', kinds: WOOD, apart: 4.8, size: [0.55, 0.95], cover: 'litter' },
    points: read('862,-1446 930,-1498 1056,-1604 1066,-1592 1010,-1540 926,-1466 872,-1428'),
  },
  {
    ...{ name: 'the gardens of the villas', kinds: GARDEN, apart: 6.4, size: [0.36, 0.72], kept: 0.84, cover: 'garden' },
    points: read('604,-1284 756,-1332 744,-1270 730,-1180 722,-1090 640,-1072 612,-1086 626,-1190 642,-1262'),
  },
  {
    ...{ name: 'the southern foot of Bilkent Park', kinds: BROAD, apart: 5.6, size: [0.45, 0.9], kept: 0.86, cover: 'garden' },
    points: read('626,-1076 724,-1086 784,-1056 768,-1026 704,-994 640,-986 606,-1010'),
  },
  {
    ...{ name: 'the wood down to the pond', kinds: WOOD, apart: 5, size: [0.55, 1], cover: 'needles' },
    points: read('566,-1252 604,-1232 626,-1190 612,-1086 604,-1000 660,-960 690,-900 548,-900 536,-1050 526,-1150 552,-1196'),
  },
  {
    ...{ name: 'the southern wood by the boulevard', kinds: BROAD, apart: 5.6, size: [0.45, 0.95], kept: 0.85, cover: 'litter' },
    points: read('700,-990 780,-1016 860,-1040 972,-1080 1002,-1050 962,-960 950,-900 700,-900 690,-950'),
  },
  {
    ...{ name: 'east of the boulevard', kinds: BROAD, apart: 6, size: [0.45, 0.9], kept: 0.72, cover: 'dry' },
    points: read('982,-930 1034,-1010 1100,-1110 1136,-1160 1126,-1060 1122,-1010 1106,-960 1116,-900 972,-900'),
  },
  {
    ...{ name: 'between the two roads to the campus', kinds: BROAD, apart: 6, size: [0.45, 0.95], kept: 0.74, cover: 'dry' },
    points: read('392,-1246 440,-1200 456,-1130 462,-1000 480,-900 352,-900 330,-960 344,-1060 360,-1160'),
  },
  {
    ...{ name: 'below the car park', kinds: BROAD, apart: 5.6, size: [0.5, 0.95], kept: 0.8, cover: 'dry' },
    points: read('470,-1170 512,-1150 530,-1050 544,-900 490,-900 472,-1000 462,-1110'),
  },
  // round the pond: a thicket at its inlet, young pines in rows on both slopes
  {
    ...{ name: 'the thicket at the inlet', kinds: { ash: 3, silverPoplar: 1.4, locust: 1.2, blackPine: 1, poplar: 0.6 }, apart: 4.6, size: [0.4, 0.85], cover: 'litter' }, // prettier-ignore
    points: read('790,-900 950,-900 938,-830 906,-796 880,-792 806,-832 790,-866'),
  },
  {
    ...{ name: 'the pines on the eastern slope', kinds: PINES, apart: 6.2, rows: 1.6, size: [0.3, 0.55], kept: 0.8, cover: 'dry' },
    points: read('830,-812 890,-786 906,-770 904,-600 888,-560 850,-560 838,-640 834,-720'),
  },
  ...[
    '572,-818 610,-814 656,-755 645,-733 572,-724',
    '572,-715 657,-718 673,-623 595,-600',
    '595,-597 675,-615 698,-566 682,-527 605,-527',
  ].map((line, i) => ({
    ...{ name: `the rows west of the pond, ${i + 1}`, kinds: PINES, apart: 4.8, rows: 0.1 + i * 0.5, size: [0.34, 0.6], cover: 'terraces' },
    points: read(line),
  })),
  {
    ...{ name: 'the saplings', kinds: { blackPine: 3, ash: 1 }, apart: 4.6, rows: 1.2, size: [0.13, 0.2], cover: 'dry' },
    points: read('661,-731 688,-725 716,-650 742,-590 688,-576 676,-640'),
  },
  // Bilkent 1
  {
    ...{
      name: 'the grove behind the hall',
      kinds: { ...PINES, blueSpruce: 2.4 },
      apart: 5,
      terraced: 0.5,
      size: [0.55, 0.95],
      cover: 'needles',
    },
    points: read('228,-1522 252,-1580 296,-1648 330,-1640 350,-1600 350,-1512 330,-1496 306,-1496 268,-1512'),
  },
  {
    ...{ name: 'the grove of the pavilions', kinds: WOOD, apart: 5, size: [0.5, 0.95], kept: 0.85, cover: 'litter' },
    points: read('152,-1494 200,-1540 256,-1534 270,-1512 306,-1496 308,-1482 260,-1452 214,-1424 206,-1420'),
  },
  {
    ...{ name: 'the gardens of the lower streets', kinds: GARDEN, apart: 6.2, size: [0.4, 0.8], kept: 0.86, cover: 'garden' },
    points: read('-22,-1448 60,-1536 140,-1620 236,-1700 312,-1800 336,-1790 340,-1660 300,-1650 236,-1572 160,-1510 120,-1486 50,-1408 26,-1404'), // prettier-ignore
  },
  {
    ...{ name: 'the gardens of the upper streets', kinds: GARDEN, apart: 6, size: [0.45, 0.85], kept: 0.88, cover: 'garden' },
    points: read('204,-1420 270,-1458 316,-1496 350,-1500 356,-1400 368,-1330 326,-1330 268,-1280 236,-1290 160,-1342 152,-1366'),
  },
  {
    ...{ name: 'round the towers', kinds: WOOD, apart: 5.9, size: [0.6, 1.1], kept: 0.82, cover: 'garden' },
    points: read('-98,-1332 -46,-1424 20,-1402 54,-1410 150,-1488 206,-1418 158,-1344 180,-1300 236,-1240 240,-1214 146,-1158 92,-1184 28,-1230 -56,-1294'), // prettier-ignore
  },
  {
    ...{ name: 'the hill under the towers', kinds: PINES, apart: 5, terraced: 0.95, size: [0.42, 0.78], cover: 'terraces' },
    points: read('-150,-1290 -98,-1322 -40,-1282 40,-1212 136,-1146 150,-1140 112,-1060 40,-940 20,-900 -150,-900'),
  },
  {
    ...{ name: 'the slope down to the avenue', kinds: { blackPine: 5, ash: 1.4, cedar: 1 }, apart: 5.4, terraced: 0.95, size: [0.4, 0.85], cover: 'terraces' }, // prettier-ignore
    points: read('150,-1140 240,-1210 262,-1276 330,-1326 384,-1296 352,-1240 268,-1150 180,-1010 104,-900 30,-900 112,-1060'),
  },
  {
    ...{ name: 'the bank below Bülbül', kinds: BROAD, apart: 5.4, size: [0.4, 0.85], kept: 0.7, cover: 'dry' },
    points: read('-104,-1360 -58,-1420 0,-1494 98,-1588 190,-1676 176,-1690 80,-1604 -30,-1500 -120,-1380'),
  },
  {
    ...{ name: 'the dark hill beyond the road', kinds: { blackPine: 5, ash: 1 }, apart: 6.4, terraced: 1.05, size: [0.3, 0.66], kept: 0.72, cover: 'dark' }, // prettier-ignore
    points: read('-150,-1850 -20,-1850 50,-1800 100,-1716 20,-1640 -60,-1560 -122,-1470 -150,-1430'),
  },
];

// how the ground lies under each: metres over which it goes over into what is beside it, how dry and how bare, and its own tones
const LIES = {
  litter: { soft: 7, dry: 0.45, damp: 0.12, worn: 0.3, stony: 0.05, tones: { grass: 0x48522f, straw: 0x6b5f40, earth: 0x605240 } },
  needles: { soft: 6, dry: 0.8, damp: 0.02, worn: 0.3, stony: 0.05, tones: { grass: 0x494f2f, straw: 0x6c5f42, earth: 0x5f5340 } },
  garden: { soft: 6, dry: 0.3, damp: 0.2, worn: 0.14, tones: { grass: 0x566433, straw: 0x7a7348, earth: 0x6d5e47 } },
  dry: { soft: 9, dry: 0.76, damp: 0.02, worn: 0.3, stony: 0.16, tones: { grass: 0x6c7043, straw: 0x988a5d, earth: 0x8d7a5b } },
  terraces: { soft: 9, dry: 0.7, damp: 0, worn: 0.38, stony: 0.2, tones: { grass: 0x66703f, straw: 0x918458, earth: 0x887358 } },
  dark: {
    soft: 10,
    dry: 0.6,
    damp: 0,
    worn: 0.5,
    stony: 0.3,
    tones: { grass: 0x59613c, straw: 0x796d50, earth: 0x65564a, stones: 0x7b7267 },
  },
};
const LAWN = { soft: 4, dry: 0.08, damp: 0.3, worn: 0.02, tones: { grass: 0x5f7a35 } };

// the dam and the banks of the pond: dry grass, thin, and no needles
const BANKS = [
  '540,-880 600,-916 651,-950 720,-1000 772,-1008 838,-1004 846,-972 812,-948 796,-900 778,-878 700,-880 593,-838 560,-826',
  '574,-836 640,-826 670,-770 700,-728 736,-656 772,-600 786,-560 740,-560 716,-640 676,-716 640,-790',
].map(read);

/** @param {number[][]} points `[x, z]` @returns {object} How the ground lies under a wood of the map's, a row of `areas` for `createNaturalCover`. */
export const woodCover = points => ({ ...LIES.terraces, points });

/** @returns {object[]} How the ground of the estates lies, rows of `areas` for `createNaturalCover`: the later over the earlier. */
export const estateCover = () => [
  ...PARTS.map(({ points, cover }) => ({ ...LIES[cover], points })),
  ...BANKS.map(points => ({ ...LIES.dry, soft: 7, points })),
  ...GLADES.slice(0, 2).map(points => ({ ...LAWN, points })),
];

/** @returns {object} The estates' ground as an area of the laid land, whose colour is its cover's from place to place. */
export const estateGround = () => ({ surface: 'grass', colour: 0x8a8259, wear: 0.5, seed: 4, covered: true, points: ESTATES });

/** @param {number[]} point `[x, z]` @returns {boolean} Whether a place is told of here, and nothing else is to be planted or laid there. */
export const isInEstates = ([x, z]) => insidePolygon(ESTATES, x, z);

// Bushes over the rims of the beds on the decks, and one slight tree in each.
const inWells = () =>
  WELLS.flatMap(([a, b, c, d], number) =>
    [0.15, 0.4, 0.62, 0.85].map((along, i) => {
      const [x, z] = [0, 1].map(axis => (a[axis] + d[axis]) / 2 + ((b[axis] + c[axis] - a[axis] - d[axis]) / 2) * along);
      return { kind: i === 1 + (number % 2) ? 'redPlum' : 'juniper', x, z, size: i === 1 + (number % 2) ? 0.8 : 0.9 + 0.1 * i, stand: 0 };
    }),
  );

// Trees planted by terraces stand on lines of one height, `step` metres one over the other: each is moved up or down the slope to the nearest of them.
function onTerrace({ x, z }, step, heightAt) {
  for (let turn = 0; turn < 3; turn++) {
    const [along, across] = [heightAt(x + 3, z) - heightAt(x - 3, z), heightAt(x, z + 3) - heightAt(x, z - 3)].map(rise => rise / 6),
      slope = along * along + across * across;
    if (slope < 0.0009) return null; // too flat for any
    const height = heightAt(x, z),
      up = Math.round(height / step) * step - height;
    if (Math.abs(up) > 3 * Math.sqrt(slope)) return null;
    x += (along * up) / slope;
    z += (across * up) / slope;
  }
  return [x, z];
}

/**
 * @param {object} place
 * @param {(x: number, z: number) => number} place.heightAt The land.
 * @param {{ line: number[][], width: number }[]} place.roads The roads round the estates.
 * @returns {{ kind: string, x: number, z: number, size: number, stand: number }[]} Every tree of the estates, `stand` the number of its part in {@link PARTS}.
 */
export function estateTrees({ heightAt, roads }) {
  const houses = ESTATE_HOUSES.map(({ outline }) => ({ footprint: outline })),
    isClear = clearGround({ roads: [...STREETS, ...PATHS, ...pondTracks(), ...roads], houses, verge: 2.7, apart: 3.1 }),
    stood = standWoods(
      PARTS.map(({ cover, terraced, ...row }) => row),
      { isOpen: (x, z) => isClear(x, z) && !onLots(x, z, 1.2) && !isByPond(x, z) && !insidePolygon(FORECOURT, x, z), seed: 23 },
    ),
    near = new Set();
  const placed = stood.flatMap(tree => {
    const { terraced } = PARTS[tree.stand];
    if (!terraced) return [tree];
    const at = onTerrace(tree, terraced, heightAt);
    if (!at || !isClear(...at)) return [tree];
    // two that came to one place are one
    const key = `${Math.round(at[0] / 3.4)},${Math.round(at[1] / 3.4)}`;
    if (near.has(key)) return [];
    near.add(key);
    return [{ ...tree, x: at[0], z: at[1] }];
  });
  return [...placed, ...inWells()];
}
