/**
 * 77. and 78. Yurt: five storeys of grey-beige panels over a low cellar, white windows by twos and threes, the stairs behind tall ones, and flat roofs of red tiles with wide eaves; 78 with its door in the
 * corner of the court, 77 with one to the road and one to the lawn behind.
 * @module
 */
import { leavesAt, letters, shellPlan, wallOf, wallsOf } from './shell.js';

const LEVELS = [3.4, 3, 3, 3, 3],
  CELLAR = 2.4,
  PANEL = { surface: 'slabPanels', slab: [4.5, 3], colour: 0xbcb7b3, wear: 0.42 },
  FRAME = 0xf1efe9,
  WINDOW = {
    width: 0.82,
    gap: 0.1,
    sill: 0.85,
    head: 2.25,
    panes: [1, 2],
    bar: 0.07,
    frame: FRAME,
    room: 'home',
    sunk: 0.14,
    ledge: { out: 0.06 },
    stain: 0.45,
  },
  STAIR = { width: 0.95, sill: 0.05, head: 2.72, panes: [1, 3], room: 'stair' },
  RED = 0x8c1d28;

// Where the windows of a wall stand: a gable has three, two and its stair; a long wall twos and now and then a three; a short one two or a stair.
function windowsOf(long, isLeft) {
  if (long < 2.4) return null;
  if (long < 3.4) return [{ at: long / 2, ...STAIR }];
  if (long < 6.5) return [{ at: long / 2, group: 2 }];
  if (long < 9.5) return [0.26, 0.74].map(share => ({ at: long * share, group: 2 }));
  if (long < 20) {
    const from = [
      { at: long * 0.24, group: 3 },
      { at: long * 0.58, group: 2 },
      { at: long * 0.84, ...STAIR },
    ];
    return isLeft ? from.map(({ at: u, ...row }) => ({ ...row, at: long - u })) : from;
  }
  const many = Math.round(long / 4.5);
  return Array.from({ length: many }, (_, i) => ({ at: ((i + 0.5) * long) / many, group: i % 4 === 1 ? 3 : 2 }));
}

const large = ({ outline, parts, doors, wall = PANEL, blind = [], pipes = 14, own = [], around, ...told }) => {
  const isAt = (place, near) => Math.hypot(place[0] - near[0], place[1] - near[1]) < 1,
    walls = wallsOf(outline).map((wall, i) => ({
      ...wall,
      at: own.find(({ near }) => isAt(near, wall.near))?.at ?? windowsOf(wall.long, i % 2 === 1),
    }));
  return shellPlan({
    ...told,
    outline,
    cellars: 1,
    storeys: [{ height: CELLAR }, ...LEVELS.map(height => ({ height }))],
    doors,
    front: {
      wall,
      windows: null,
      base: { high: 0.4, out: 0.05, surface: 'concrete', colour: 0xa49d8e },
      crown: { kind: 'eave', high: 0.3, out: 0.12, surface: 'render', colour: 0xe4dfd2 },
    },
    fronts: walls.flatMap(({ near, long, at }) =>
      !at
        ? []
        : [
            { near, windows: { ...WINDOW, at } },
            // of the cellar only small panes under the ceiling are over the grass
            { near, storeys: [-1], windows: blind.some(place => Math.hypot(place[0] - near[0], place[1] - near[1]) < 4) || long < 4 ? null : { ...WINDOW, every: 4.5, group: 2, width: 0.8, sill: 1.5, head: 2.05, panes: [1, 1], stain: 0.2 } }, // prettier-ignore
          ],
    ),
    roof: {
      ...{
        kind: 'pitched',
        slope: 0.24,
        eave: 1,
        surface: 'tiles',
        colour: 0xa64f36,
        wear: 0.35,
        gutter: { surface: 'metal', colour: 0xe9e8e3 },
        parts,
      },
      // two grey boxes astride the ridge of every bar
      houses: parts.flatMap(([[x0, z0], , [x1, z1]]) => {
        const isAlong = x1 - x0 > z1 - z0,
          [middle, half] = [[(x0 + x1) / 2, (z0 + z1) / 2], Math.max(x1 - x0, z1 - z0) / 7];
        return [-half, half].map(off => ({ at: [middle[0] + (isAlong ? off : 0), middle[1] + (isAlong ? 0 : off)], wide: isAlong ? 2 : 3.2, deep: isAlong ? 3.2 : 2, high: 3.3, surface: 'metal', colour: 0x74787c })); // prettier-ignore
      }),
    },
    around: { services: { pipes, boxes: 0.03, colour: 0xe9e8e3, seed: outline.length }, ...around },
  });
};
const box = (x0, x1, z0, z1) => [[x0, z0], [x0, z1], [x1, z1], [x1, z0]]; // prettier-ignore

const RAIL = { at: [0.04, 0.96], thick: 0.045, bars: 1, colour: 0x2a2c2d },
  STONE = { surface: 'granite', colour: 0xb7b0a2 },
  CARPET = { surface: 'granite' },
  // the way out of a wall that looks east
  EAST = Math.PI / 2;

/** White bars before the windows of a ground floor, but by its door. */
const grilles = (outline, { door }) =>
  wallsOf(outline).flatMap(({ long }, i) => {
    const wall = wallOf(outline[i], outline[(i + 1) % outline.length]);
    return (windowsOf(long, i % 2 === 1) ?? []).flatMap(({ at: u, group = 1, width }) => {
      if (width) return [];
      const place = wall.place(u);
      return Math.hypot(place[0] - door[0], place[1] - door[1]) < 5.4 ? [] : [{ thing: 'windowGrille', wide: group * (WINDOW.width + WINDOW.gap) + 0.12, high: 1.6, y: WINDOW.sill - 0.1, places: [place] }]; // prettier-ignore
    });
  });

const COURT = [0, 6.4], // the door in the court, in the wall that looks east
  AROUND_78 = [[-63.5, -8.8], [-63.5, 9.1], [-55.4, 9.1], [-55.4, 12.7], [-21, 12.7], [-21, 11.1], [-18.1, 11.1], [-18.1, 17.7], [0, 17.7], [0, -8.6], [44.4, -8.6], [44.4, -26.3], [37.5, -26.3], [37.5, -30], [-20, -30], [-20, -8.8]]; // prettier-ignore
/** 78. Yurt, about its court with the cars in it. */
export const yurt78 = large({
  ...{ name: '78. Yurt', at: [-252.7, 440.7], turn: 0.0892, y: 32.1 },
  outline: AROUND_78,
  wall: { ...PANEL, colour: 0x9e9994 },
  parts: [box(-63.5, -18, -8.8, 12), box(-20, 44.4, -29.2, -8.6), box(-18.1, 0, -12, 17.7)],
  doors: [{ at: COURT, wide: 4.4, high: 2.6 }],
  blind: [[0, 4.5], [22, -8.6]], // prettier-ignore
  around: {
    // a broad flat roof with the number on its edge, on a wall to either side; broad steps, a red carpet down their middle between rails of ochre tube
    porches: [{ outline: [[0.02, 11.4], [3.4, 11.4], [3.4, 1.4], [0.02, 1.4]], under: 2.95, thick: 1.15, ...{ surface: 'render', colour: 0xe6e1d5 }, piers: { places: [[1.9, 1.75], [1.9, 11.05]], size: [2.9, 0.5], surface: 'render', colour: 0xd9d1bd } }], // prettier-ignore
    aprons: [{ outline: [[0.05, 11.5], [3.6, 11.5], [3.6, 1.3], [0.05, 1.3]], y: 0, ...STONE }], // prettier-ignore
    flights: [
      { ...CARPET, from: [5.7, COURT[1]], to: [3.6, COURT[1]], y0: -0.98, y1: 0, width: 4.6, steps: 7, colour: 0x8a2430, rail: { ...RAIL, at: [0.02, 0.98], colour: 0xb9822f } },
      ...[-1, 1].map(side => ({ ...CARPET, from: [5.7, COURT[1] + side * 3.55], to: [3.6, COURT[1] + side * 3.55], y0: -0.98, y1: 0, width: 2.5, steps: 7, colour: 0xc9c2b2 })),
    ], // prettier-ignore
    // The red walk forks towards the car park and the path alongside the wing. Both end at the head of the outdoor steps.
    ways: [
      { line: [[5.7, 6.4], [10.4, 6.4], [13.6, 4.1]], width: 1.85, surface: 'granite', colour: 0x952937 },
      { line: [[9.3, 6.4], [11.1, 4.1], [13.6, 4.1]], width: 1.8, surface: 'flags', colour: 0xc1bbb0 },
      { line: [[5.7, 6.4], [8.8, 6.4]], width: 9.6, surface: 'flags', colour: 0xbdb8ac },
      { line: [[8.8, 6.4], [10.4, 6.4], [13.6, 4.1]], width: 4.2, surface: 'flags', colour: 0xbdb8ac },
    ], // prettier-ignore
    things: [
      leavesAt([COURT[0] - 0.12, COURT[1], EAST], { wide: 4.4, high: 2.6, color: FRAME, side: 1 }),
      letters('78', [3.42, COURT[1] + 0.6, EAST], 3.18, { high: 0.72, color: RED }),
      { thing: 'wallGlobe', y: 2.2, places: [-2.9, 2.9].map(off => [0.02, COURT[1] + off, EAST]) },
      { thing: 'doormat', wide: 2.4, deep: 1.6, cloth: 0x7d1f2c, places: [[1.5, COURT[1], EAST]] },
      ...grilles(AROUND_78, { door: COURT }),
    ],
  },
});

const ROAD = [54.5, -8.3],
  LAWN = [4.2, -17.6],
  AROUND_77 = [[-7.5, -20.7], [-7.5, -2.5], [0, -2.5], [0, 0], [35.7, 0], [35.7, -3.2], [37.6, -3.2], [37.6, 3.9], [55.4, 3.9], [55.4, -4.2], [54.5, -4.2], [54.5, -12.4], [56.4, -12.4], [56.4, -20.7], [54.5, -20.7], [54.5, -23.6], [56.5, -23.6], [56.5, -58.6], [53.9, -58.6], [53.9, -66.1], [35.7, -66.1], [35.7, -20.7], [5.6, -20.7], [5.6, -17.6], [2.8, -17.6], [2.8, -20.7]], // prettier-ignore
  CLOTH = { surface: 'render', colour: 0x55565a, wear: 0.6 },
  LANDING = { x: 59.6, high: 0.75, steps: 5 }; // metres: how far the yard before the door goes, and how much lower than the road it lies
/** 77. Yurt, along the road, whose door lies a few steps under it, with the hairdresser's. */
export const yurt77 = large({
  ...{ name: '77. Yurt', at: [-256.6, 548], turn: 0.0589, y: 35.45 },
  outline: AROUND_77,
  parts: [box(-7.5, 40, -20.7, -0.5), box(35.7, 56.5, -66.1, 3.9)],
  own: [{ near: ROAD, at: [{ at: 1.1 }, { at: 4.1, group: 2 }, { at: 7.1 }] }], // prettier-ignore
  doors: [{ at: ROAD, wide: 4.2, high: 2.55 }, { at: LAWN, wide: 1.8, high: 2.4 }], // prettier-ignore
  blind: [[55.4, -0.2], ROAD, [18, 0]], // prettier-ignore
  around: {
    porches: [{ outline: [[54.52, -4.3], [56.9, -4.3], [56.9, -12.3], [54.52, -12.3]], under: 2.85, thick: 1.1, ...{ surface: 'render', colour: 0xe6e1d5 }, piers: { places: [-4.55, -6.1, -10.5, -12.05].map(z => [56.6, z]), size: [0.42, 0.42], surface: 'render', colour: 0xe0d8c6 } }], // prettier-ignore
    aprons: [{ outline: [[54.55, -4.25], [LANDING.x, -4.25], [LANDING.x, -12.35], [54.55, -12.35]], y: 0, ...STONE }, { outline: [[2.85, -17.65], [5.55, -17.65], [5.55, -21.6], [2.85, -21.6]], y: 0, ...STONE }], // prettier-ignore
    // up to the road, stone to one side of the rail and a strip of grey cloth to the other
    flights: [
      { from: [LANDING.x, ROAD[1] + 1.6], to: [LANDING.x + 1.9, ROAD[1] + 1.6], y0: 0, y1: LANDING.high, width: 2.8, steps: LANDING.steps, ...STONE, cheeks: { width: 0.3, rise: 0.3, colour: 0xc9c2b2 } },
      { from: [LANDING.x, ROAD[1] - 1.2], to: [LANDING.x + 1.9, ROAD[1] - 1.2], y0: 0, y1: LANDING.high, width: 2.8, steps: LANDING.steps, ...CLOTH, cheeks: { width: 0.3, rise: 0.3, colour: 0xc9c2b2 }, rail: { ...RAIL, at: [0.97], colour: 0x5f7f8c } },
      { from: [4.2, -25.6], to: [4.2, -21.6], y0: -1.85, y1: 0, width: 2.7, steps: 12, ...STONE, rail: RAIL },
    ], // prettier-ignore
    things: [
      leavesAt([ROAD[0] - 0.12, ROAD[1], EAST], { wide: 4.2, high: 2.55, color: FRAME, side: 1 }),
      leavesAt([LAWN[0], LAWN[1] + 0.12, Math.PI], { wide: 1.8, color: FRAME }),
      letters('77', [56.92, ROAD[1], EAST], 3.1, { high: 0.66, color: 0xb0307c }),
      { thing: 'doormat', wide: 1.8, deep: 1.2, cloth: 0x33353a, places: [[55.7, ROAD[1], EAST]] },
      { thing: 'wayBoard', rows: ['77 BAYAN KUAFÖRÜ', 'GÜZELLİK SALONU'], wide: 2.3, high: 1.5, color: 0x1f6a48, places: [[62.4, -16, EAST]] },
      ...grilles(AROUND_77, { door: ROAD }).filter(({ places: [[x]] }) => x > 50),
    ], // prettier-ignore
  },
});
