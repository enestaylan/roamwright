/**
 * The coffee house by the traffic lights, its body: an eight-sided hall under a low tiled roof with a lantern, its eaves drawn out to the north-east over a
 * veranda. Metres from the middle of the lantern, x to the east, z to the south. Read off the satellite's picture and the photographs of its front and inside.
 * @module
 */
import { ceilingUnder, overSlopes, readSlopes, roundOpening, roundSlopes } from 'roamwright/geometry/premises/sloped-roof.js';

/** How high its eaves lie over the floor. */
export const EAVES = 3.15;

/** The colours measured in the photographs. */
export const TONES = {
  ...{
    render: 0xefebe1,
    cream: 0xe9dfc4,
    white: 0xf1eee6,
    charcoal: 0x4b484a,
    sage: 0x7c8a5e,
    oak: 0xb98a55,
    oakDark: 0xa9673a,
    tile: 0xa7704f,
  },
  ...{ veneer: 0xc4924c, golden: 0xc2832f, carpet: 0x615c56, floorboards: 0x74402a, foot: 0x857a70, fascia: 0x35353a },
  ...{ boards: 0x8c4d22, black: 0x1b1c1e, slate: 0x918b80, green: 0x0b4f3c, dark: 0x39342f, letters: 0xf4f3ee },
};

/**
 * A place told by the compass and its distance from the lantern.
 *
 * @param {number} compass Degrees, 0 to the north, 90 to the east. @param {number} far Metres.
 * @returns {number[]} `[x, z]` in the plan of the house.
 */
export const round = (compass, far) => {
  const angle = (compass * Math.PI) / 180;
  return [Math.sin(angle) * far, -Math.cos(angle) * far];
};

/** The corners of its walls, from the north round by the west. */
export const NORTH = [0, -7.7],
  NORTH_WEST = [-5.4, -5.4],
  WEST = [-7.6, 0.1],
  SOUTH_WEST = [-5, 5.4],
  SOUTH = [0.35, 7.45],
  SOUTH_EAST = [6.72, 3.1],
  WING_SOUTH = [10.55, 4.8],
  WING_EAST = [11.55, 1],
  WING_NORTH = [9.9, -1.4],
  NORTH_EAST = [5.4, -5.4];

/** The outline of its outer walls, counter-clockwise from above. */
export const OUTLINE = [NORTH, NORTH_WEST, WEST, SOUTH_WEST, SOUTH, SOUTH_EAST, WING_SOUTH, WING_EAST, WING_NORTH, NORTH_EAST];

const eaves = [[0.4, -8.6], [-6.1, -5.9], [-8.35, 0.1], [-5.5, 6], [0.4, 8.3], [7.11, 3.32], [11.05, 5.16], [12.3, 1], [10.5, -1.7], [9.8, -10.1], [4.5, -12.2], [0.9, -8.8]], // prettier-ignore
  opening = roundOpening({ far: 1.7 }),
  TOP = 5.8;

// Along the wing's south edge, where its roof ends over the lower one, a narrow slope of tiles falls to the south, broader the farther out: the satellite's pictures show it lit.
const strip = (() => {
  const [bx, bz] = eaves[6],
    far = Math.hypot(bx, bz),
    [ux, uz] = [bx / far, bz / far],
    at = (along, off) => [ux * along - uz * off, TOP + ((EAVES - TOP) * along) / far - 0.36 * off, uz * along + ux * off];
  return [at(2.2, 0), at(2.2, 0.35), at(far, 1.9), at(far, 0)];
})();

/** The front corners of the roof: the veranda's, over the ramp to the west and the garden to the east. */
export const FRONT = [
  [4.5, -12.2],
  [9.8, -10.1],
];

/** The roof as the plan of a building tells it: twelve slopes of tiles, white bands at its eaves, the lantern on top. */
export const roof = {
  ...{ kind: 'sloped', surface: 'pantiles', colour: TONES.tile, wear: 0.55, thick: 0.3 },
  slopes: overSlopes(roundSlopes({ top: TOP, low: EAVES, eaves, opening }), [strip]),
  step: { surface: 'render', colour: TONES.render, wear: 0.2 },
  edge: { high: 0.26, colour: 0xe9e6dc, wear: 0.4 },
  gutter: { colour: 0xe3e0d6 },
  caps: { colour: 0x9a6546 },
  under: { colour: TONES.white, boards: { wide: 0.2, gap: 0.02, colour: 0x7d431e, wear: 0.2 } },
  lantern: { outline: opening, foot: 5, curb: 0.72, rise: 0.5, colour: 0xd9d8d2, lining: 0xf6f4ee },
};

/** How high the ceiling of the hall is over a place, and the white soffit in the ring of columns. */
export const SOFFIT = 4.6;
/** The height of the hall's ceiling over the floor at a place, metres. */
export const ceilingAt = ceilingUnder(readSlopes(roof, 'The coffee house'), SOFFIT).at;

/** The eight columns of the ring, on the lines where two slopes meet. */
export const RING = 2.8;
/** Where each of them stands. */
export const COLUMNS = Array.from({ length: 8 }, (_, i) => round(i * 45, RING));

const along = ([ax, az], [bx, bz]) => {
  const long = Math.hypot(bx - ax, bz - az);
  return [(bx - ax) / long, (bz - az) / long];
};

/**
 * Places along a wall of the house, for whoever stands in it.
 *
 * @param {number[]} from Where one begins to measure. @param {number[]} to The end of it, the room to its left.
 * @returns {{ at: (u: number, out: number) => number[], yaw: number }} `at` is a place `u` metres along it and `out` into the room; `yaw` looks into the room.
 */
export const wallOf = (from, to) => {
  const [ax, az] = along(from, to),
    [nx, nz] = [az, -ax];
  return { at: (u, out) => [from[0] + ax * u + nx * out, from[1] + az * u + nz * out], yaw: Math.atan2(nx, nz) };
};
