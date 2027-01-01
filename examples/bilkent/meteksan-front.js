/**
 * Meteksan Market’s east face, from the display beside the staff rooms to the café. The two sliding entrances share a yellow porch.
 *
 * @module
 */
const flags = { surface: 'flags', colour: 0xe1dcd5, wear: 0.34 },
  bank = { surface: 'grass', colour: 0x6b7650, wear: 0.5 },
  north = [0, -21.35, 0, -23.2];

// The kerb bends by 0.20 m and 0.16 m per metre at the ends. Project the 1.8 m crossfall
// onto each normal so the slopes agree at both mitres.
/** The yard landing and the continuous walk where the street rises past the level shop floor. */
export const aprons = [
  // The railed flight starts 4.2 m from the gates. Grade the grass back into the hill beside it.
  { ...flags, outline: [[-15.6,-16.7],[-11.8,-16.7],[-11.8,-19],[-2.65,-19],[-2.65,-16.7],[0,-16.7],[0,-21.35],[-15.6,-21.35]], blend: 5 }, // prettier-ignore
  { ...flags, outline: [[-13,-21.35],[1.18,-21.35],[0.5525,-23.2],[-11.2,-23.2]], meet: north }, // prettier-ignore
  { ...bank, outline: [[-15.6,-21.35],[-13,-21.35],[-11.2,-23.2],[-15.6,-23.2]], meet: north }, // prettier-ignore
  { surface: 'drain', seed: 42, colour: 0x514f4c, y: 0.003, outline: [[-3.74,-20.68],[-3.32,-20.68],[-3.32,-21.1],[-3.74,-21.1]] }, // prettier-ignore
  { ...flags, outline: [[0,-16.7],[0,16.4],[3.3,16.4],[3.3,-10],[1.96,-16.7]] }, // prettier-ignore
  // Two more mitres follow the bend of 1598. The crossfalls end 0.8 and 1.13 m east of the inner edges.
  { ...flags, outline: [[0,-16.7],[1.96,-16.7],[3.46,-18.2],[1.96,-19.95],[1.56,-20.95],[1.18,-21.35],[0,-21.35]], meet: [1.96,-16.7,3.46,-16.7] }, // prettier-ignore
  { ...flags, outline: [[1.96,-19.95],[3.46,-18.2],[2.12,-21.55],[1.56,-20.95]], meet: [1.96,-19.95,1.96+0.8/1.16,-19.95-0.32/1.16] }, // prettier-ignore
  { ...flags, outline: [[1.56,-20.95],[2.12,-21.55],[0.5525,-23.2],[1.18,-21.35]], meet: [1.56,-20.95,1.56+1.13/1.9025,-20.95-1.0735/1.9025] }, // prettier-ignore
  { ...flags, outline: [[1.96,-16.7],[3.3,-10],[5.1,-10],[3.46,-18.2]], meet: [3.3,-10,3.3+1.8/1.04,-10-0.36/1.04] }, // prettier-ignore
  { ...flags, outline: [[3.3,-10],[3.3,24.5],[5.06,24.5],[5.1,-10]], meet: [3.3,0,5.1,0] }, // prettier-ignore
  { ...flags, outline: [[3.3,24.5],[2.98,26.5],[4.46,28.5],[5.06,24.5]], meet: [3.3,24.5,3.3+1.8/1.0256,24.5+0.288/1.0256] }, // prettier-ignore
  { ...flags, outline: [[0,26.5],[0,28.5],[4.46,28.5],[2.98,26.5]], meet: [0,26.5,0,28.5] }, // prettier-ignore
  { ...flags, outline: [[0,16.4],[0,26.5],[2.98,26.5],[3.3,24.5],[3.3,16.4]] }, // prettier-ignore
];

const DARK = 0x272a30,
  GLASS = 0x63727a,
  SCREEN = 0xbec1c3,
  PALE = 0xf3f9ff,
  SHEET = 0x646e80,
  YELLOW = 0xffd43c,
  EAST = Math.PI / 2;

// Each six-bay screen opens one bay off centre, leaving space for the bench between them.
// The moving leaves meet the same mid-rail as the opaque lower panes on either side.
const slide = {
  wide: 1.94,
  high: 2.35,
  leaves: 2,
  kind: 'sliding',
  look: { panes: [1, 2], blind: [0], board: SCREEN, coat: GLASS, color: DARK, foot: 0.075, stile: 0.047, grip: 1.13 },
};
const screen = { wide: 5.82, high: 2.35, across: 6, up: [1.19, 1.16], blind: [0], board: SCREEN, coat: GLASS, frame: DARK, bar: 0.05 };

/** The moving pairs stay on the footpaths at −0.9 m and 7 m despite the offset of the fixed lights. */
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
    room: 'curtain', // The coated display glass reflects the street even when the rooms stand behind it.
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

/** The three yellow slats run back to the wall above the two glass canopies. */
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
/** Raised lettering below the gable and on the lintels, with three fins marking each end of the fascia. */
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
      [-12.004, -18.59, -EAST],
    ],
  },
];
