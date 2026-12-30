/**
 * The east forecourt, measured from the sports hall's north-west corner. The stair with the
 * lower doors on its left has a yellow border down both cheeks. Beyond it the lawn turns
 * the corner behind the seats. Cabinet size and distances between fittings are estimates.
 * @module
 */
import { insetPolygon } from 'roamwright/math/plane/polygon.js';
import { turnedAbout } from 'roamwright/math/plane/turned.js';

/** The court's place in campus metres. */
export const COURT_SITE = { at: [-87.2, 250.9], turn: -0.0559 };

const { at, turn } = COURT_SITE,
  point = turnedAbout(...at, turn),
  along = Math.cos(turn),
  across = -Math.sin(turn),
  lamp = { kind: 'roadLamp', ax: along, az: across, arm: 1.65, up: 5.75, colour: 0x898681, headColour: 0x5d5c59 },
  [stairX, stairZ] = point(49.5, 26.27),
  [cornerX, cornerZ] = point(47.21, 41.92),
  [boxX, boxZ] = point(47.08, 38.84);

/** The two lamps reach to the south. The cabinet opens east, between the seats. */
export const COURT_FITTINGS = [
  { ...lamp, x: stairX, z: stairZ },
  { ...lamp, x: cornerX, z: cornerZ },
  { kind: 'cabinet', x: boxX, z: boxZ, ax: across, az: -along, size: [0.86, 0.4, 0.905], stickers: 0, colour: 0xd8dadd },
];

// The outline of one of them: how far east, and how far south of its middle.
const BED = [[47.1, -0.38], [47.1, 0.38], [51.64, 0.38], [51.74, 0.23], [51.74, -0.24], [51.65, -0.38]], // prettier-ignore
  KERB = { width: 0.085, rise: 0.045, colour: 0xa49e93, surface: 'granite' },
  SOIL = { surface: 'soil', colour: 0x514334, wear: 0.45, edge: KERB },
  // marigolds
  FLOWERS = { leaf: 0x536532, blossoms: [0xe6b936, 0xf1cf50, 0xd89122], high: 0.19, head: 0.035, apart: 0.22, each: 3 };

/** Soil between the walk and the stair cheeks, following the fall of the paving. */
export const COURT_BORDERS = [26.96, 31.84].map(z => ({ points: BED.map(([x, south]) => point(x, z + south)), ...SOIL }));

/** Marigold colours in the narrow bed inside each kerb. */
export const COURT_FLOWERS = COURT_BORDERS.map(({ points }, i) => ({ points: insetPolygon(points, 0.19), ...FLOWERS, seed: 35 + i }));
