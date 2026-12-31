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
