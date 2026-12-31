/**
 * What the satellite's picture of 2026 shows on the campus and beside it, and the open map does not have yet: houses, roofs of sun panels over parked cars, and the ground of houses that were
 * torn down (62. and 63. Yurt with their tennis court, 5. and 10. Lojman and the houses joined to these two). Outlines read off the picture to about two metres, storeys judged by the shadows.
 * @module
 */
import { bareLot } from 'roamwright/geometry/ground/bare-lot.js';
import { gardenPlots } from 'roamwright/geometry/ground/garden-plots.js';
import { lineDistance } from 'roamwright/geometry/ground/path-field.js';
import { readMapLine as read } from 'roamwright/geometry/maps/map-features.js';

/** Houses, as rows of `plain-houses.js`; the map has no number for them, so each has one of ours under a hundred. */
export const NEW_HOUSES = [
  // the offices at the crossing of 1606. Sk., under a flat pale roof in steps
  { way: 61, storeys: 4, kind: 'office', line: '-301.3,-15.3 -288.7,-16.5 -288.7,-13.5 -267.4,-13.5 -266.2,1.4 -278.9,2.1 -280.5,0.2 -290.3,1.4 -290.3,-1.6 -300.6,-0.9' }, // prettier-ignore
  // the long shop on the lot by the Beytepe road
  { way: 62, storeys: 1, kind: 'works', line: '-610,342 -563,363.1 -566,371.5 -613,351.5' },
  // among the works: a shed by the red hall, a yard's house of three parts, and two low sheds behind the great halls
  { way: 63, storeys: 2, kind: 'works', line: '-357,305 -343.5,303.5 -341,337 -355,339' },
  { way: 64, storeys: 1, kind: 'works', line: '-501,216.5 -468,216.5 -468,231 -501,231' },
  { way: 65, storeys: 2, kind: 'works', roof: 'red', line: '-500.5,232 -485,232 -485,251 -500.5,251' },
  { way: 66, storeys: 1, kind: 'works', line: '-484,232 -474,232 -474,250 -484,250' },
  { way: 67, storeys: 1, kind: 'works', line: '-484,122 -473,122 -472.5,158 -481,158' },
  { way: 68, storeys: 1, kind: 'works', line: '-482.5,175 -468.5,175 -468.5,188 -482.5,188' },
  // four flat roofs in a row where 1598. Cd. ends, and the low house north of them
  {
    way: 69,
    storeys: 1,
    kind: 'works',
    line: '-166.6,667.2 -157.7,666.5 -158,661.1 -148.1,660.8 -148.1,665.7 -139.3,665.5 -138,683.8 -165.7,685.3',
  },
  {
    way: 70,
    storeys: 1,
    kind: 'works',
    line: '-137.4,672 -135.1,671.4 -135.3,666 -127.3,665.8 -126.9,670.9 -124.4,670.9 -123.6,681.5 -136.8,682',
  },
  {
    way: 71,
    storeys: 1,
    kind: 'works',
    line: '-122.5,667.4 -117,667 -117.2,663.4 -109,663.3 -108.7,666.7 -103,666.8 -102.4,679.8 -121.7,680',
  },
  { way: 72, storeys: 1, kind: 'works', line: '-118.8,645 -105,645 -105,649.5 -118.8,649.5' },
  // the power station by 1606. Cadde: the engine house under its dark red sheets, a block behind the tanks and two stores
  { way: 73, storeys: 2, kind: 'works', roof: 'maroon', line: '-323.5,-365.5 -302.5,-365.5 -302.5,-351 -323.5,-351' },
  { way: 74, storeys: 1, kind: 'works', roof: 'tan', line: '-345.5,-347 -333,-347 -333,-340 -345.5,-340' },
  { way: 75, storeys: 1, kind: 'works', roof: 'white', line: '-349,-315 -335.5,-315 -335.5,-303 -349,-303' },
  { way: 76, storeys: 1, kind: 'works', roof: 'white', line: '-329.5,-307 -317.6,-307 -317.6,-296 -329.5,-296' },
  // sheds in the wood behind it and by UMRAM, the cottage and the hut by the crossing of 1598. and 1605. Cadde
  { way: 77, storeys: 1, kind: 'works', roof: 'white', line: '-301,-430 -291,-424.7 -293.8,-416.2 -302.5,-421.5' },
  { way: 78, storeys: 1, kind: 'works', roof: 'white', line: '-230.7,-499.5 -221.2,-496 -223.3,-490.4 -232,-493.6' },
  { way: 79, storeys: 1, kind: 'flats', roof: 'red', line: '-107,-695 -99,-698.5 -96.4,-692 -104.5,-688.5' },
  { way: 80, storeys: 1, kind: 'works', roof: 'tan', line: '-88,-712.5 -79,-712.5 -79,-707 -88,-707' },
  // the gardeners' hut on the hill over the great car park
  { way: 83, storeys: 1, kind: 'works', line: '215,-93 224.5,-93 224.5,-86.5 215,-86.5' },
];

/** The halls under white cloth: beside the four flat roofs, and in the clearing behind UMRAM. */
export const WHITE_HALLS = [
  read('-191.8,673.7 -170.6,671.4 -169.3,682.9 -190.5,685'),
  read('-207,-426.5 -195.2,-422 -205.4,-394.4 -217.2,-398.8'),
];

/** Tanks, as `buildStorageTanks` takes them: the two of the power station, and the one that lies on its slab in the gravel behind UMRAM. Their heights are judged by how far the picture leans. */
export const TANKS = [
  { x: -345, z: -373.2, radius: 4.3, high: 5, turn: 2.6 },
  { x: -341.4, z: -355.3, radius: 5.5, high: 5.6, turn: 2.6 },
  { x: -203.4, z: -457.3, radius: 1.3, long: 11, turn: -0.347, colour: 0xe9e7e1 },
];
const TANK_SLAB = '-213,-457 -209,-464.5 -194,-459 -197,-450.5';

// Over the car park by 7. Cadde: a single row, two rows nose to nose with the lane beside them, and a single one, each by the ends of its middle line. The lot falls two metres from end to end:
// each roof goes down in four steps.
const ROWS = [
    { ends: '-231.5,-113.5 -229.7,-52.3', deep: 8.6, paired: false },
    { ends: '-218.3,-113.5 -216.5,-52.3', deep: 16.4, paired: true },
    { ends: '-203.4,-119.3 -201.5,-52.3', deep: 8.2, paired: false },
  ],
  STEPS = 4;

/**
 * @param {number} x East, metres.
 * @param {number} z South, metres.
 * @returns {boolean} Whether this place lies under one of the roofs.
 */
export const isUnderSunRoof = (x, z) => ROWS.some(({ ends, deep }) => lineDistance(read(ends), x, z) < deep / 2 + 0.3);

/** Roofs of sun panels, as `carportRoof` takes them. */
export const SUN_ROOFS = ROWS.flatMap(({ ends, ...row }) => {
  const [[x0, z0], [x1, z1]] = read(ends),
    at = share => [x0 + (x1 - x0) * share, z0 + (z1 - z0) * share];
  return Array.from({ length: STEPS }, (_, i) => ({ ...row, line: [at(i / STEPS), at((i + 0.985) / STEPS)] }));
});

// What feet and wheels leave of dry ground here: straw, grit, small stones.
const TONES = { grass: 0x6f7446, straw: 0x978d5e, earth: 0xdbcbae, stones: 0xe6dbc6 };

// The ground of the torn-down houses, for `bareLot`.
const LOTS = [
  {
    // rolled grit south of 61. Yurt
    line: '36.2,600 47.7,590.7 60,583 76,585 82,592 77.5,599 77.5,639 74,655 63,662 53.4,665 32.8,656 26,650 26,636.6 13.3,623',
    cover: { soft: 3.2, dry: 0.98, damp: 0, stony: 0.42, worn: 0.93, tones: {} },
    earth: 0xb3a58e,
    patches: [
      [60, 596, 7, 1.1],
      [40, 612, 9, 0.86],
      [66, 618, 8, 1.06],
      [50, 632, 10, 0.84],
      [68, 640, 6, 1.12],
      [36, 645, 7, 1.07],
      [56, 652, 6, 0.88],
    ],
    grown: [
      [58, 655, 5],
      [71, 652, 6],
      [30, 640, 3],
      [74, 604, 3],
      [44, 622, 2.4],
    ],
    wheels: [
      '24,625 36,618 48,607 60,598 71,594',
      '30,648 38,640 44,628 54,618 66,612 73,602',
      '58,590 62,602 60,616 52,630 48,644 52,655',
      '34,606 46,612 56,624 60,638 55,650',
    ],
  },
  {
    // turned earth in the staff's quarter, with what the digger left
    line: '31,-538 54,-535 71,-529 73,-521 63,-515 61,-503 52,-497 45,-512 29,-515 27.5,-525',
    cover: { soft: 2.8, dry: 0.95, damp: 0, stony: 0.5, worn: 0.95, tones: { earth: 0xcfae8b } },
    earth: 0xb09779,
    patches: [
      [40, -528, 6, 1.1],
      [54, -520, 7, 0.84],
      [56, -506, 5, 0.9],
      [64, -524, 5, 1.08],
    ],
    grown: [
      [31, -520, 3],
      [68, -518, 2.6],
      [47, -533, 2.4],
    ],
    wheels: ['57,-501 56,-511 50,-520 41,-524 34,-526', '60,-505 60,-515 55,-525 46,-530'],
  },
  {
    line: '112,-535 130,-544 138,-543 139,-529 153,-520 151,-513 127,-500 111,-500 101,-504 108,-520',
    cover: { soft: 2.8, dry: 0.95, damp: 0, stony: 0.45, worn: 0.96, tones: { earth: 0xc79b74 } },
    earth: 0xaa835f,
    patches: [
      [120, -530, 7, 0.9],
      [130, -518, 7, 0.82],
      [114, -510, 6, 1.12],
      [142, -518, 5, 1.06],
    ],
    grown: [
      [106, -506, 3],
      [148, -515, 3],
      [134, -540, 3],
    ],
    wheels: ['112,-503 117,-513 126,-521 131,-532', '106,-508 112,-520 121,-528 127,-538'],
  },
];
// Trodden ground that was always so: the gravel behind UMRAM with the tank on its slab, and the drive to it from the wood.
const YARDS = [
  {
    line: '-240.5,-491 -236,-491.5 -230.5,-480 -233.4,-470 -232.4,-450.5 -228,-446.5 -208,-439.5 -198.5,-438 -198,-429.5 -206,-430 -208.5,-435.5 -229,-440.6 -236,-448 -238.4,-470 -239.5,-480',
    cover: { soft: 2, dry: 0.95, damp: 0, stony: 0.4, worn: 0.8, tones: {} },
    earth: 0xb0a189,
    patches: [],
    grown: [],
    wheels: [],
  },
  {
    line: '-220,-471 -212,-470 -199,-465.5 -188.5,-461 -190,-455 -196.5,-442 -212,-446 -228.5,-450.5',
    cover: { soft: 2.4, dry: 0.95, damp: 0, stony: 0.55, worn: 0.85, tones: {} },
    earth: 0xaea492,
    patches: [
      [-216, -456, 6, 0.92],
      [-204, -447, 4, 0.94],
    ],
    grown: [
      [-223, -453, 2],
      [-206, -444, 2],
    ],
    wheels: ['-214,-443 -218,-450 -217,-459 -211,-466'],
  },
];
/** The footpath that runs on from there down the hill, as `ways` of `createNaturalCover`. */
export const SINCE_TRACKS = [
  { line: read('-231,-442 -232,-428 -232,-415 -229.5,-408 -227,-398 -218,-392 -214,-386'), width: 1.8, worn: 0.86 },
];

// The way in between the tanks and the engine house, laid with asphalt as the lorries' yard west of it (`PARKING`).
const PAVED = ['-337.5,-386 -318,-379.5 -299,-372 -300.5,-349.5 -324,-349 -329.5,-347.5 -335.5,-347.5'].map(line => ({
  surface: 'asphalt',
  colour: 0xa39f98,
  wear: 0.85,
  seed: 3,
  points: read(line),
}));

const BARE_LOTS = [...LOTS, ...YARDS].map(({ line, wheels, cover, ...lot }, seed) =>
  bareLot({ ...lot, seed, outline: read(line), wheels: wheels.map(read), cover: { ...cover, tones: { ...TONES, ...cover.tones } } }),
);

// The gardens on the hill over the great car park, for `gardenPlots`: one worn clearing, and in it the beds, some of them green and some turned over.
const CLEARING = read(
    '194.7,-101 203.9,-101 216.5,-94 253,-91 262,-101 276,-123 306,-156 315,-149 276,-106 251,-76 244,-69 230,-49.5 205,-60 202.7,-71 194.7,-85',
  ),
  GARDENS = gardenPlots({
    clearing: CLEARING,
    cover: { tones: { ...TONES, earth: 0xb1956c, straw: 0x9c8a5c } },
    turn: 0.13,
    // prettier-ignore
    beds: [
    [213, -79, 9, 6, 0], [224, -79, 8, 6, 1], [234.5, -81, 9, 7, 0], [243, -83, 5, 6, 1], [212, -69, 8, 6, 1], [222, -69, 9, 6, 0], [233, -69, 7, 6, 1],
    [214, -60, 8, 5, 0], [226, -58, 9, 6, 1], [234, -90, 8, 4, 1], [262, -96, 5, 7, 0], [270, -106, 6, 7, 1], [279, -117, 6, 7, 0], [289, -128, 6, 7, 1], [299, -140, 6, 7, 0],
    ],
  });

/** The lots and the gardens together: `areas` of the ground, over any lawn of the map, `cover` for `createNaturalCover`, and `rows` of plants for `plantWays`. */
export const LAID_BARE = {
  areas: [
    ...[...BARE_LOTS, GARDENS].flatMap(({ areas }) => areas),
    { surface: 'concrete', colour: 0xbdb6a6, wear: 0.6, points: read(TANK_SLAB) },
    ...PAVED,
  ],
  cover: [...BARE_LOTS, GARDENS].flatMap(({ cover }) => cover),
  rows: [...BARE_LOTS, GARDENS].flatMap(({ rows }) => rows),
};
const outlines = BARE_LOTS.map(({ cover: [{ points }] }) => points);
/** The outlines of the lots where a house was torn down. */
export const CLEARED = outlines.slice(0, LOTS.length);
/** Where of itself no tree grows: the lots and the gardens, their rims left to the weeds. */
export const BARE_SINCE = [...outlines, CLEARING, ...PAVED.map(({ points }) => points)];
/** The middles of the lots, where nothing at all is planted. */
export const BARE_WITHIN = BARE_LOTS.map(({ within }) => within);

/** Stones that the clearing left, thrown together at the rims, as `seams` of `buildRockOutcrop`. */
export const LOOSE_STONES = [
  { line: read('30,652 36,652 44,659'), count: 20, seed: 11, size: [0.12, 0.36], spread: 1.6, colour: 0xb3a892 },
  { line: read('75,632 74,645 71,653'), count: 18, seed: 23, size: [0.12, 0.42], spread: 1.8, colour: 0xa99f8b },
  { line: read('64,-519 60,-508 56,-501'), count: 16, seed: 31, size: [0.12, 0.38], spread: 1.7, colour: 0xa8957c },
  { line: read('112,-524 106,-512 110,-503'), count: 18, seed: 47, size: [0.12, 0.4], spread: 1.8, colour: 0xa48a70 },
];

/** Two building sites past the dormitories: earth laid open, seen from afar. What is being built on them is left out on purpose: outside the campus nothing is built but what the owner named. */
const SITES = [
  '-116,722 -82,680 -72,648 -40,646 -22,662 20,663 62,682 70,710 88,722 75,745 40,775 30,800 0,808 -40,795 -75,762 -110,740',
  '-190,940 -186,905 -112,868 -100,880 -88,930 -62,1000 -70,1015 -190,1015',
];

const OPEN_EARTH = { soft: 14, dry: 0.97, damp: 0, stony: 0.3, worn: 0.88, tones: { ...TONES, earth: 0xd2bf9f } };
/** The open earth of the building sites, for the cover of the campus's land and of the country behind it. */
export const SITE_COVER = SITES.map(line => ({ ...OPEN_EARTH, points: read(line) }));

const row = (along, up, count) => ({ along, up, count });
/**
 * The panels to the sun on the roof of EE, on three of its four slopes that fall to the court, as rows of `buildFitting`: the southern one is bare. Counted on the satellite picture.
 */
export const COURT_PANELS = [
  {
    ...{ x: 126.8, z: -351.5, ax: 0, az: 1, slope: -0.15 },
    rows: [row(2.5, 0.9, 33), row(4.6, 2.8, 29), row(8, 5.6, 23), row(9.6, 7.5, 20), row(12, 10, 14), row(14.6, 12.2, 9)],
  },
  {
    ...{ x: 174.8, z: -351.5, ax: -1, az: 0, slope: -0.16 },
    rows: [row(5.2, 0.9, 40), row(7.4, 2.9, 36), row(11.1, 5.9, 30), row(12.4, 7.8, 27), row(17.6, 10.2, 18), row(19.4, 12.3, 14)],
  },
  {
    ...{ x: 174.8, z: -310.3, ax: 0, az: -1, slope: -0.135 },
    rows: [
      ...[row(3.2, 0.9, 34), row(5.8, 3, 29), row(7.6, 5.9, 26), row(9.2, 8, 23)],
      ...[row(11.2, 10.8, 19), row(13, 13, 16), row(15.2, 15.3, 12)],
    ],
  },
].map(side => ({ ...side, kind: 'slopePanels', y: 0.93, pick: 0.5 }));
