/**
 * Railings, low walls and wire beside the ways of the campus: where each runs, how high it is, what it is made of. Lines are `x,z` in metres. The street views name the kind and the side it stands on,
 * the ground of today its exact line. Heights are estimated from doors and from people beside them.
 * @module
 */

/** The green of every tube railing on the campus, stairs and flat alike (south-middle/61, 62, 117), sRGB. */
export const RAIL_GREEN = 0x606e64;

/** Railings of painted tube, as `buildIronFence` takes them over its `bent` form. */
export const TUBES = [
  // at the back of the walk along FF, open where the path comes down to it (south-middle/117)
  {
    colour: RAIL_GREEN,
    high: 0.86,
    post: 1.9,
    line: '-50.4,415.2 -48,414.75 -44,414.25 -40,413.6 -36,412.25 -32,410.85 -24,407.52 -11.6,401.5',
  },
  { colour: RAIL_GREEN, high: 0.86, post: 1.9, line: '-8.5,399.98 11.2,390.2' },
  // from the plane tree at the zebra to the bus shelter on 1598 (north/66, road/82)
  { colour: 0x34443d, post: 2.9, line: '-17,-516.6 -14.68,-503' },
  // on the stone edge of the bed beside the way up to the Health Centre (south-middle/131)
  { colour: 0x8c454e, post: 1.05, high: 0.8, line: '-8.8,71.5 -9.02,75 -9.2,78 -9.36,80.9' },
];

/** AB west. A rail at each bank of the upper landing and one on the retaining wall down on the forecourt. */
export const LANDING_RAILS = [
  { colour: 0x626668, line: '-180.494,127.156 -177.641,126.841' },
  { colour: 0x626668, line: '-177.142,136.736 -177.074,137.352 -179.688,137.641' },
  {
    colour: 0x626668,
    line: '-182.292,135.654 -182.105,137.344 -183.546,137.503',
    wall: {
      high: 1.14,
      thick: 0.4,
      stuff: ['stone', 0xf4e7d2, 0.45],
      cope: { high: 0.055, over: 0.018, stuff: ['granite', 0xd8cebc, 0.4] },
    },
  },
];

/** The low wall of cast concrete along the drive between G and H, under its shrubs (south-middle/122). */
export const DRIVE_WALL = {
  ...{ heads: 'none', rails: 0, wall: { high: 0.95, thick: 0.24, stuff: ['concrete', 0xcbc2ba, 0.7] } },
  line: '65.2,103 69,103.4 74,103.84 80.6,104.42 81.5,104.46',
};

/** The low walls to both sides of EE's portal, with one tube of steel over them: they keep the bay before it from the fall of the land (north/25, 36). */
export const PORTAL_WALLS = {
  // cast paving between the kerb and the foot of the northern one
  walk: {
    colour: 0xa9a69e,
    line: '116.75,-335 116.25,-334.85 115.2,-337 112.95,-341.65 108.1,-344.9 108.4,-345.3 110.4,-344 112.4,-342.6 113.9,-340.4 115.3,-338.4 116.75,-337.3',
  },
  ...{ heads: 'none', ends: 'bent', rails: 1, rail: 0.03, high: 0.2, post: 2.2, stuff: 'metal', colour: 0xa9adb0 },
  wall: { high: 0.82, thick: 0.28, stuff: ['concrete', 0xafaba4, 0.45] },
  lines: ['116.6,-337.4 115.3,-338.4 113.9,-340.4 112.4,-342.6 110.4,-344 108.4,-345.3', '117.95,-323.3 117.9,-320.8 117.7,-316'],
};

/** Wire on grey posts between 1598 and the car park beside it, from the end of the works' fence to the dormitories' junction (south-middle/118, dorms/35). */
export const DORM_WIRE = {
  ...{ high: 1.95, post: 3.1, half: 0.032, roundPosts: true, colour: 0x999c9b },
  line: '-194.1,290.4 -192.4,300 -191,310 -189.55,320 -188.15,330 -187.2,336.4 -186.55,341 -186,348 -185.5,355 -185.2,361 -185.25,367 -185.6,370.2',
};

/** The yard at the fork of 1598 (north/82, road/83): concrete ground held by a wall, on it green wire with a gate at the head of the steps, and in it a shed. */
export const YARD = {
  y: -27.3, // metres over the square
  line: '98.6,-482.6 85,-483.9 84.2,-467.6 101.2,-469.2',
  steps: { from: [88, -485.75], to: [87.8, -483.63], count: 6, width: 1.5 },
  gate: { at: 9.98, width: 1.4 }, // metres along the first side
  shed: '86.4,-478.2 87.4,-469 98,-470.4 96.6,-479.6',
  wire: { high: 1.95, post: 2.6, braced: true, stays: true, roundPosts: true, colour: 0x2a4037 },
  concrete: 0xc4bdb2,
  wall: 0xa99e90,
};

/** The steps from the walk of 1598 down to the car park of the sports hall: a landing, then the risers, a tube bent down at both ends on either side (south-middle/31, 71). */
export const LOT_STEPS = {
  from: [-174.35, 252.2],
  to: [-178.45, 252.2],
  count: 4,
  landing: 2.5,
  width: 2,
  colour: 0xc7b3a6,
  rail: 0x645c55,
};

// The small type in around/49 cannot be read. Keep the white field, red frame and badge.
const red = 0xb33632,
  warning = {
    at: 48.6,
    foot: 0.93,
    wide: 0.46,
    high: 0.65,
    print: {
      ground: 0xe6e5de,
      bands: [
        { from: 0, to: 0.035, colour: red },
        { from: 0.965, to: 1, colour: red },
      ],
      shapes: [
        {
          points: [
            [0, 0.035],
            [0.05, 0.035],
            [0.05, 0.965],
            [0, 0.965],
          ],
          colour: red,
        },
        {
          points: [
            [0.95, 0.035],
            [1, 0.035],
            [1, 0.965],
            [0.95, 0.965],
          ],
          colour: red,
        },
        {
          points: [
            [0.26, 0.58],
            [0.74, 0.58],
            [0.74, 0.82],
            [0.26, 0.82],
          ],
          colour: red,
        },
      ],
      lines: [{ from: 0.14, to: 0.47, count: 4 }],
    },
  };

const perimeter = {
  post: 3.1,
  high: 1.7,
  half: 0.062,
  rail: 0.009,
  stays: true,
  colour: 0x868684,
  postStuff: ['concrete', 0xb5b2ae, 0.59],
  strands: { rise: 0.34, reach: 0.24, count: 3, half: 0.005 },
};

/** Both sides of the western bend (around/49–50). The posts lean in towards the road. */
export const WEST_WIRE = [
  { ...perimeter, line: '-503.8,-421 -495.4,-455 -476.75,-510 -472.7,-520 -467.5,-530 -463.65,-535 -454,-555', notices: [warning] },
  { ...perimeter, line: '-439.8,-555 -452.25,-530 -456.4,-510 -468,-469' },
];
