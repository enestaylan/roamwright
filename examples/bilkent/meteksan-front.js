/** The flags before the shop and café. The street rises southwards while the shop floor stays level. */
const flags = { surface: 'flags', colour: 0xd9d4ca, wear: 0.34 };

// Three runs parallel the kerb, which bends in at each end. Both corners are mitred so
// the crossfall meets the end slopes at the same height all the way along their seam.
// prettier-ignore
export const aprons = [
  { ...flags, outline: [[-8.3,-19],[-4.95,-19],[-4.95,-23],[-8.3,-23]], meet: [-6.4,-19.85,-6.4,-23] },
  { ...flags, outline: [[0,-16.7],[0,16.4],[3.3,16.4],[3.3,-10],[1.96,-16.7]] },
  { ...flags, outline: [[0,-16.7],[1.96,-16.7],[3.46,-18.2],[0,-18.2]], meet: [0,-16.7,0,-18.2] },
  { ...flags, outline: [[1.96,-16.7],[3.3,-10],[5.1,-10],[3.46,-18.2]], meet: [3.3,-10,3.3+1.8/1.04,-10-0.36/1.04] },
  { ...flags, outline: [[3.3,-10],[3.3,24.5],[5.1,24.5],[5.1,-10]], meet: [3.3,0,5.1,0] },
  { ...flags, outline: [[3.3,24.5],[2.98,26.5],[4.46,28.5],[5.1,24.5]], meet: [3.3,24.5,3.3+1.8/1.0256,24.5+0.288/1.0256] },
  { ...flags, outline: [[0,26.5],[0,28.5],[4.46,28.5],[2.98,26.5]], meet: [0,26.5,0,28.5] },
  { ...flags, outline: [[0,16.4],[0,26.5],[2.98,26.5],[3.3,24.5],[3.3,16.4]] },
];

const DARK = 0x272a30,
  SCREEN = 0xbec1c3,
  PALE = 0xe9eaeb,
  SHEET = 0x606877,
  YELLOW = 0xffd43c,
  EAST = Math.PI / 2;

// Each six-bay screen opens one bay off centre, leaving space for the bench between them.
// The moving leaves meet the same mid-rail as the opaque lower panes on either side.
const slide = {
  wide: 1.94,
  high: 2.35,
  leaves: 2,
  kind: 'sliding',
  look: { panes: [1, 2], blind: [0], board: SCREEN, color: DARK, foot: 0.075, stile: 0.047, grip: 1.13 },
};
const screen = { wide: 5.82, high: 2.35, across: 6, up: [1.19, 1.16], blind: [0], board: SCREEN, frame: DARK, bar: 0.05 };

export const shopDoors = [
  { ...slide, at: [0, 0.07], name: 'main', glazed: { ...screen, doors: [2 / 3] } },
  { ...slide, at: [0, 6.03], name: 'out', glazed: { ...screen, doors: [1 / 3] } },
];

// The two partitions behind the north display divide the glass into three lights.
export const street = {
  near: [0.2, 4],
  wall: { surface: 'panel', colour: PALE, wear: 0.18 },
  windows: {
    sill: 0.14,
    head: 2.78,
    sunk: 0.12,
    panes: [1, 1],
    bar: 0.07,
    frame: DARK,
    room: 'hall',
    at: [
      { at: 14.77, width: 5.92, panes: [3, 1] },
      { at: 37.06, width: 12.42 },
    ],
  },
  bands: [
    { low: 3.05, high: 4.42, out: 0.2, storeys: [0], surface: 'metal', colour: SHEET, wear: 0.24 },
    { low: 4.42, high: 4.54, out: 0.26, storeys: [0], surface: 'metal', colour: 0x404852, wear: 0.3 },
  ],
};

export const porch = {
  from: [2.97, 8.75],
  to: [2.97, -2.65],
  deep: 2.9,
  under: 2.97,
  rise: 0.75,
  heel: 0.98,
  beam: 0.34,
  eave: 0,
  bars: 0,
  slats: 3,
  frames: 2,
  postColour: PALE,
  base: 0,
  colour: YELLOW,
  wear: 0.09,
  roof: { surface: 'metal', colour: SHEET },
};
const name = { thing: 'wallName', capitals: false, out: 0.05, of: 'glow', color: 0xf6f6f1, y: 3.29 },
  label = { thing: 'wallName', capitals: false, high: 0.21, out: 0.032, color: 0x222326, y: 2.51 };
export const signs = [
  { ...name, text: 'METEKSAN', high: 0.63, places: [[3.08, 4.06, EAST]] },
  { ...name, text: 'market', high: 0.36, places: [[3.08, 0.76, EAST]] },
  { ...label, text: 'giriş', places: [[0.01, -0.9, EAST]] },
  { ...label, text: 'çıkış', places: [[0.01, 7, EAST]] },
  {
    thing: 'slatPanel',
    wide: 0.59,
    high: 1.15,
    broad: 0.15,
    gap: 0.06,
    deep: 0.085,
    board: SHEET,
    metal: YELLOW,
    y: 3.07,
    places: [
      [0.204, -16.29, EAST],
      [0.204, 26.94, EAST],
    ],
  },
];
