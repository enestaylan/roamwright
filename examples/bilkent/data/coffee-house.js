/**
 * The coffee house by the traffic lights in numbers: where it stands, the corners of its walls and eaves, its measured colours, its ways, trees, hedges and turf,
 * and the hours it keeps. Read off the satellite's picture and the photographs. Metres from the middle of its lantern, x to the east, z to the south.
 * @module
 */

/** The middle of its lantern on the map, the height of its floor, and how far the land round it lies under that. */
export const STANDS = { at: [1039, -1574], floor: -80.9, level: -0.5 };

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

/** The corners of its eaves, from the north round by the west; two in one direction are the step of the roof at the wing. */
export const EAVES_LINE = [[0.4, -8.6], [-6.1, -5.9], [-8.35, 0.1], [-5.5, 6], [0.4, 8.3], [7.11, 3.32], [11.05, 5.16], [12.3, 1], [10.5, -1.7], [9.8, -10.1], [4.5, -12.2], [0.9, -8.8]]; // prettier-ignore

/** The estate's drive from the avenue past the house: each point `[x, height over the floor of the house, z]`. */
export const DRIVE = [[22.5, -0.44, -29], [12, -0.35, -25.3], [6, -0.55, -23.2], [-0.5, -1, -20.7], [-14, -2.1, -14], [-24, -3, -6.3], [-34, -4, 3]]; // prettier-ignore
/** Its way on to the towers. */
export const DRIVE_ON = [[-34, -4, 3], [-60, -5.6, 30], [-111, -8.4, 85], [-135, -9.2, 114]]; // prettier-ignore
/** The short way from the drive to the lane. */
export const LINK = [[-33, -3.95, 3.5], [-26, -3.2, 11.5], [-17, -2, 17.5], [-9, -1.1, 21]]; // prettier-ignore
/** The lane behind the garden, with cars along it. */
export const LANE = [[-111, -8.4, 85], [-84, -6.1, 66], [-40, -3.4, 41], [-12, -1.2, 25], [0, -0.35, 22.4], [11.7, 0.35, 26], [21, 1, 28.5]]; // prettier-ignore

/** Turf that has grown into the pebbles: `[x, z, wide, deep, turn]` of each patch, none with a straight edge. */
export const TURFS = [[12.2, -12.4, 2.2, 3, 0.4], [17.2, -10.4, 2, 2.6, 1.2], [13.1, -6.3, 1.5, 2.4, 0.2], [17.6, -5.8, 1.8, 3.2, 0.1], [14.6, -0.6, 3.6, 1.6, 0.2], [-4.2, 9.9, 1.9, 2.6, 0.3], [-0.6, 14.4, 3.2, 1.8, 0.1], [4.6, 13.6, 2.8, 1.9, 2.8], [8.8, 9.6, 2.4, 2, 0.8], [2.6, 9, 1.8, 1.1, 0.4]]; // prettier-ignore

/** Where the house, its two gardens and its yard lie level. */
export const PLOT = [[-9.6, -6.5], [-9.6, 5], [-7.6, 9], [-7.4, 17.4], [9.4, 18], [14, 9.5], [19.2, 5], [20.4, -13.5], [12.6, -17.6], [2.6, -18.4], [-3.4, -14.4], [-5, -10.6]]; // prettier-ignore

/** The trees, as rows of a kind of `planting.js`, `x,z` in the house's own frame, and how large. */
export const TREES = [
  ['cedar', 1.05, [[-0.6, -14.6]]], // prettier-ignore
  ['blueSpruce', 0.62, [[20.9, -9]]], // prettier-ignore
  ['ash', 0.8, [[13.6, -18.6], [20.4, -15.6], [21.4, -2.2]]], // prettier-ignore
  ['blackPine', 0.92, [[-11.6, -8.6], [-12.4, 1.6], [-10.6, 8.4], [-3.4, 19], [4.4, 19.2], [11.2, 13.4], [14.6, 7.6], [24.6, 6], [26, 12.4], [22.4, 0.4], [-15, 7.6]]], // prettier-ignore
  ['maple', 0.6, [[-19.6, -3.6], [-23.4, 1.6], [-16.4, -7.4], [-27.6, 6], [18.6, 8.8]]], // prettier-ignore
  ['cedar', 0.75, [[-18.4, 3], [21.4, 19]]], // prettier-ignore
];

/** The hedges round the garden behind and between the one in front and the avenue, thujas at the corners, and low bushes on the bank; as `plantOut` takes them. */
export const GREENS = [
  { hedge: [[-6.1, 8.6], [-6.4, 13.2], [-5.6, 16.6], [1.4, 17.4], [8.6, 16.9], [11.9, 12.4]], tall: 1.75, wide: 0.85, leaf: 0x3a4a2b }, // prettier-ignore
  { hedge: [[18.8, -14.6], [19.7, -8], [19.4, -0.4], [17.4, 2.6]], tall: 1.5, leaf: 0x40532b }, // prettier-ignore
  { shrub: 'thuja', leaf: 0x66753c, places: [[10.7, -10.9, 1.5, 2.7, 0.3], [11.6, -9.6, 1.2, 2.2, 1.3]] }, // prettier-ignore
  { shrub: 'thuja', leaf: 0x55683a, places: [[-7.2, 6.6, 1.3, 2.4, 0.8], [12.6, 11.2, 1.4, 3, 2.1]] }, // prettier-ignore
  { shrub: 'bush', leaf: 0x73713a, places: [[4.3, -15.6, 1.15, 0.8, 0], [2.4, -15.6, 0.95, 0.7, 2]] }, // prettier-ignore
  // along the wall behind
  { shrub: 'bush', leaf: 0x50602f, places: [[-4.6, 7.2, 1, 0.8, 0], [-3.2, 7.6, 1.1, 0.95, 1], [-1.4, 7.8, 0.9, 0.7, 2], [1.6, 7.9, 1.1, 0.9, 3], [2.9, 7, 0.95, 0.75, 4], [4.4, 5.9, 1.15, 1, 5], [5.4, 5.2, 0.9, 0.7, 0], [10.2, 5.7, 1, 0.8, 2]] }, // prettier-ignore
  { shrub: 'bush', leaf: 0x4c5c30, places: [[1.2, -13.1, 0.8, 0.55, 0], [-1.9, -12, 0.8, 0.6, 1], [-3, -10.9, 0.7, 0.5, 2], [0.2, -14.6, 0.75, 0.5, 4]] }, // prettier-ignore
];

/** How many of its chairs are taken by the hour, `[hour, share]`. */
export const GUESTS = [[7.3, 0], [8, 0.35], [9.5, 0.6], [12.5, 0.85], [15.5, 1], [18, 0.9], [21, 0.7], [23, 0.35], [23.9, 0]]; // prettier-ignore
/** How long the line before the till is. */
export const LINE = [[7.3, 0], [8.2, 1], [10, 0.5], [12.6, 1], [14, 0.5], [16, 0.9], [19, 0.6], [22.5, 0.2], [23.5, 0]]; // prettier-ignore
/** Whether anybody is behind the counter. */
export const STAFF = [[7, 0], [7.1, 1], [23.9, 1], [24, 0]]; // prettier-ignore

/** How one goes from the main door over the veranda, down the ramp to the drive, to the garden in front and round the wing to the one behind. */
export const WAYS = [
  [[1.75, -8.3], [3.4, -9.5], [6.6, -10.35]], // prettier-ignore
  [[6.6, -10.35], [7.2, -9.3], [6.9, -7.2], [6.9, -5.3], [7.4, -4.8]], // prettier-ignore
  [[6.6, -10.35], [7.09, -10.85], [9.73, -17.55], [10, -18.4]], // prettier-ignore
  [[10, -18.4], [4.6, -17.5], [2, -17.3], [-1.4, -15.7], [-4.9, -12.2], [-8, -12.6]], // prettier-ignore
  [[10, -18.4], [11.2, -15.6], [12.7, -10.8], [12.4, -6.4], [12.6, -2], [12.6, 3.4], [11.2, 7.4], [6.6, 8.2], [3.2, 10], [-0.4, 10.4]], // prettier-ignore
  [
    [7.52, 4.96],
    [7.03, 6.05],
    [6.6, 8.2],
  ], // from the door to the garden behind, down its steps
  [[10, -18.4], [14.5, -21.4], [21, -23.4]], // prettier-ignore
];

/** The cats of the house: one that sleeps on the veranda, one about the back garden. */
export const CATS = [
  { kind: 'cat', coat: 0xd9b48a, places: [[3.2, 13.6, 0.6, 'lie', 260], [-0.6, 13.4, 2.2, 'sit', 90]] }, // prettier-ignore
  { kind: 'cat', coat: 0x55534f, places: [[11.6, -13, 0.9, 'sit', 120], [16.8, -8.4, 4.2, 'lie', 240]] }, // prettier-ignore
];

/** The balls clipped on their stems on the bank by the steps: `[x, z, high]`. */
export const BALLS = [
  [3.9, -13.3, 1.3],
  [3.4, -13.7, 0.98],
  [4.15, -13.9, 0.8],
  [3.55, -14.4, 0.62],
  [4.3, -14.5, 1.05],
  [2.9, -14.2, 1.16],
];
