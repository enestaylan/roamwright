/**
 * The city to the horizon, as it lies round the square: its island between two rivers, its park, the towers one knows from far off, and how high it is where. Metres from the
 * square, x east, z south, the shores by hand to about a hundred metres.
 * @module
 */
import { fingerPiers } from 'roamwright/geometry/towns/finger-piers.js';
import { createOutlineField } from 'roamwright/math/plane/outline-field.js';
import { insidePolygon } from 'roamwright/math/plane/polygon.js';
import { planSkyline } from 'roamwright/geometry/towns/skyline.js';
import { TOWER_STYLES } from 'roamwright/geometry/towns/tower-styles.js';

/** The grid of the streets: its crossing is the square's own, its long side runs from river to river. */
export const GRID = { x: -3, z: 4, turn: -0.506, block: [245, 60], streets: [27, 19.6] };
/** The stretch of it that `ground.js` lays, metres from the crossing. */
export const OWN = [-264, 262, -311, 322];

const WEST = [[-2489, 6386], [-2574, 4553], [-2194, 3498], [-2110, 2832], [-2025, 1721], [-1899, 1110], [-1561, 0], [-1350, -389], [-760, -1499], [-211, -2610], [717, -4275], [2068, -6774], [2900, -8200]],
  EAST = [[4900, -8200], [4768, -4775], [4093, -3609], [3587, -2721], [3629, -1943], [2996, -833], [2279, -56], [1435, 1110], [1181, 1610], [970, 2443], [1181, 3331], [1013, 4331], [717, 5275], [-464, 5608], [-1393, 5941], [-2250, 6450]],
  JERSEY = [[1400, -8200], [802, -7218], [-1224, -3331], [-2490, -1333], [-3123, 0], [-3545, 2388], [-3925, 4609], [-4600, 5886], [-5200, 9000]],
  QUEENS = [[6400, -8200], [6100, -4300], [4262, -2221], [3500, -900], [2996, -100], [2068, 1555], [1983, 3109], [1477, 4775], [970, 5886], [-380, 5997], [-1139, 6885], [-2574, 9000]]; // prettier-ignore

/** What of the ground is built over: Manhattan, by its two shores from the harbour up to the Heights and down again. */
export const island = [...WEST].reverse().concat([...EAST].reverse());
/** The two rivers and the harbour, and the lakes of the park. */
export const water = [
  [...WEST].reverse().concat(JERSEY),
  [...EAST, ...[...QUEENS].reverse()],
  [[-2489, 6386], [-2250, 6450], [-1393, 5941], [-1139, 6885], [-2574, 9000], [-5200, 9000], [-4600, 5886]],
  [[1720, -3350], [2110, -3390], [2200, -3010], [2010, -2760], [1690, -2880]],
  [[1060, -2130], [1250, -2210], [1340, -1960], [1190, -1820], [1090, -1900]],
]; // prettier-ignore
/** The park, from 59th to 110th Street, and the long one on the Hudson. */
export const parks = [
  [[304, -1122], [1055, -711], [3055, -4309], [2321, -4720]],
  [[-235, -2590], [-110, -2560], [860, -4230], [2190, -6700], [2068, -6774], [717, -4275]],
]; // prettier-ignore

const FOUND = 400, // metres a side of the squares by which a water or a park is found
  { spire, crystal, cake, granite, slab } = TOWER_STYLES,
  // the towers downtown and over the rivers, by the heights that are published
  FAR = [
    [-2338, 4997, 541, 12, crystal], [-2203, 5230, 329, 8, crystal], [-2236, 5286, 298, 13, crystal], [-1924, 5064, 241, 113, spire], [-1696, 5242, 265, 15, crystal],
    [-2042, 5675, 283, 96, spire], [-1873, 5730, 290, 94, spire], [-1764, 4475, 250, 9, crystal], [-1980, 5560, 248, 65, slab], [-2330, 5480, 226, 40, granite],
    [-4135, 4686, 274, 7, crystal], [-4093, 4942, 238, 22, crystal], [-4260, 4420, 210, 8, crystal], [3511, 1210, 201, 36, crystal], [3630, 1270, 232, 5, crystal], [3420, 980, 180, 6, crystal],
  ]; // prettier-ignore

// How high the city is: about the square and east of it towers, a dip downtown of it, towers again at the island's end, lower flats beside the park.
function rise(x, z) {
  const bump = (cx, cz, wide, high) => high * Math.exp(-((x - cx) ** 2 + (z - cz) ** 2) / wide ** 2);
  return 0.3 + bump(300, 0, 1300, 0.75) + bump(-1900, 5500, 1100, 1) + bump(2700, -1700, 900, 0.25) + bump(-900, 700, 700, 0.2);
}
const within = outlines => createOutlineField(outlines, { cell: FOUND }),
  [wetAt, greenAt] = [within(water), within(parks)];

/** The houses from a kilometre off to the island's ends, and the towers on the other banks. */
export const farHouses = [
  // the piers of the Hudson, from the Village up to 59th Street
  ...fingerPiers({ shore: WEST.slice(3, 9), seed: 8, long: [130, 270] }),
  ...planSkyline({
    ...{ ...GRID, seed: 21, reach: 6200, inner: 905, lots: [60, 110], finest: 55 },
    ...{ heights: [16, 80], tall: { share: 0.24, heights: [95, 220] }, rise },
    isFree: (x, z) => insidePolygon(island, x, z) && greenAt(x, z) < 0,
    towers: FAR.map(([x, z, height, age, style]) => ({ x, z, height, age, style, wide: 48 })),
  }),
  // the far banks: houses of flats here and there over the low roofs
  ...planSkyline({
    ...{ x: 0, z: 0, turn: 0.2, seed: 5, reach: 5600, inner: 1500, block: [180, 120], streets: [120, 110], lots: [60, 90], finest: 80 },
    ...{
      heights: [9, 34],
      tall: { share: 0.05, heights: [60, 130] },
      styles: { cake, crystal, flats: TOWER_STYLES.flats, loft: TOWER_STYLES.loft },
    },
    isFree: (x, z) => !insidePolygon(island, x, z) && wetAt(x, z) < 0,
  }),
];
