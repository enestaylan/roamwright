/**
 * What the satellite's picture of 2026 shows on the campus and beside it, and the open map does not have yet: houses, roofs of sun panels over parked cars, and the ground of houses that were
 * torn down (62. and 63. Yurt with their tennis court, 5. and 10. Lojman and the houses joined to these two). Outlines read off the picture to about two metres, storeys judged by the shadows.
 * @module
 */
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
  // on the first of the building sites past the dormitories two towers rise as bare frames of concrete, with the long office of the site and the two white houses in which the flats are sold
  { way: 73, storeys: 19, kind: 'shell', line: '-68,656 -44,653 -41,684 -65,689' },
  { way: 74, storeys: 19, kind: 'shell', line: '-60,712 -50,702 -8,738 -18,750' },
  { way: 75, storeys: 1, kind: 'shell', line: '-10,706 18,684 40,697 12,725' },
  { way: 76, storeys: 1, kind: 'works', line: '-102,734 -96,727 -64,752 -70,760' },
  { way: 77, storeys: 1, kind: 'plaza', line: '16,765 31,773 22,787 7,777' },
  { way: 78, storeys: 1, kind: 'plaza', line: '5.5,779.5 21,789 10,805 -3,796' },
  // and on the second, farther south
  { way: 79, storeys: 14, kind: 'shell', line: '-180,915 -141,903 -138,932 -176,942' },
  { way: 80, storeys: 14, kind: 'shell', line: '-160,960 -134,952 -124,985 -148,995' },
  { way: 81, storeys: 1, kind: 'shell', line: '-134,915 -108,907 -82,1000 -116,1005' },
  { way: 82, storeys: 1, kind: 'works', line: '-83,878 -62,871 -59,879 -80,886' },
  // the gardeners' hut on the hill over the great car park
  { way: 83, storeys: 1, kind: 'works', line: '215,-93 224.5,-93 224.5,-86.5 215,-86.5' },
];

/** The hall under white cloth beside them. */
export const WHITE_HALL = read('-191.8,673.7 -170.6,671.4 -169.3,682.9 -190.5,685');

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

/** The ground where houses stood, as areas: rolled grit south of 61. Yurt, turned earth in the staff's quarter. */
export const CLEARED = [
  {
    colour: 0xb7ab93,
    wear: 0.55,
    line: '36.2,600 47.7,590.7 60,583 76,585 82,592 77.5,599 77.5,639 74,655 63,662 53.4,665 32.8,656 26,650 26,636.6 13.3,623',
  },
  { colour: 0xa08a6c, wear: 0.8, line: '31,-538 54,-535 71,-529 73,-521 63,-515 61,-503 52,-497 45,-512 29,-515 27.5,-525' },
  { colour: 0x9c7a5a, wear: 0.85, line: '112,-535 130,-544 138,-543 139,-529 153,-520 151,-513 127,-500 111,-500 101,-504 108,-520' },
].map(({ line, ...look }) => ({ ...look, surface: 'soil', points: read(line) }));

/** Two building sites past the dormitories, bare earth to their fences. They reach past the campus's own land: `cityAreas` lays them there. */
export const SITES = [
  '-116,722 -82,680 -72,648 -40,646 -22,662 20,663 62,682 70,710 88,722 75,745 40,775 30,800 0,808 -40,795 -75,762 -110,740',
  '-190,940 -186,905 -112,868 -100,880 -88,930 -62,1000 -70,1015 -190,1015',
].map(line => ({ surface: 'soil', colour: 0xb09c80, wear: 0.8, points: read(line) }));

/** The gardens on the hill over the great car park: one worn clearing, and in it the beds, some green and some turned over. */
const GARDEN = {
  surface: 'soil',
  colour: 0x8d7656,
  wear: 0.7,
  points: read(
    '194.7,-101 203.9,-101 216.5,-94 253,-91 262,-101 276,-123 306,-156 315,-149 276,-106 251,-76 244,-69 230,-49.5 205,-60 202.7,-71 194.7,-85',
  ),
};
const BED_WAY = [0.99, 0.13]; // the beds lie along it
/** The clearing of those gardens and the beds in it, as areas of the ground, the later over the earlier. */
export const HILL_BEDS = [
  GARDEN,
  ...[
    [213, -79, 9, 6, 0], [224, -79, 8, 6, 1], [234.5, -81, 9, 7, 0], [243, -83, 5, 6, 1], [212, -69, 8, 6, 1], [222, -69, 9, 6, 0], [233, -69, 7, 6, 1],
    [214, -60, 8, 5, 0], [226, -58, 9, 6, 1], [234, -90, 8, 4, 1], [262, -96, 5, 7, 0], [270, -106, 6, 7, 1], [279, -117, 6, 7, 0], [289, -128, 6, 7, 1], [299, -140, 6, 7, 0],
  ].map(([x, z, wide, deep, isGreen]) => ({
    ...(isGreen ? { surface: 'grass', colour: 0x57693a, wear: 0.4 } : { surface: 'soil', colour: 0x6b543b, wear: 0.6 }),
    points: [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([u, v]) => [x + (u * wide * BED_WAY[0]) / 2 - (v * deep * BED_WAY[1]) / 2, z + (u * wide * BED_WAY[1]) / 2 + (v * deep * BED_WAY[0]) / 2]),
  })),
]; // prettier-ignore

/** Where of itself nothing grows: the lots, the sites and the gardens. */
export const BARE_SINCE = [...CLEARED, ...SITES, GARDEN].map(({ points }) => points);
