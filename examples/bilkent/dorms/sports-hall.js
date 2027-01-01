/**
 * The sports hall of the dormitories: blank walls of travertine, a front that stands out in the middle with a round roof on two columns over the door and an arched window above, and tall strips of glass
 * where the front meets the wings. Over the hall itself a dark hipped roof lies behind the wall's edge.
 * @module
 */
import { baysOf, leavesAt, letters, shellPlan } from 'roamwright/geometry/premises/shell-plan.js';

const STONE = { surface: 'slabPanels', slab: [2.2, 0.42], colour: 0xdccaa4, wear: 0.22 },
  PLASTER = { surface: 'render', colour: 0xe6dcc6, wear: 0.2 },
  DARK = 0x24282a,
  EACH = 4.7, // metres
  NICHE = { wide: 7.4, deep: 1.5 },
  PANE = { width: 1.05, sill: 1.5, head: 2.6, panes: [1, 1], bar: 0.07, frame: DARK, room: 'hall', sunk: 0.22 },
  LOGGIA = { width: 2.1, sill: 0.05, head: 3.9, panes: [2, 1], bar: 0.07, frame: DARK, room: 'hall', sunk: 1.1 },
  OUTLINE = [[-28.6, -59.1], [-28.6, -17.9], [-24.3, -17.9], [-24.3, -1.9], [-10.2, -1.9], [-10.2, 0], [10.2, 0], [10.2, -1.9], [24.4, -1.9], [24.4, -17.9], [28.7, -17.9], [28.7, -59.1]], // prettier-ignore
  // a half ring before a wall, `flat` of its breadth deep: the road runs close by
  halfRound = (radius, z, flat = 0.68) =>
    Array.from({ length: 15 }, (_, i) => [-Math.cos((i / 14) * Math.PI) * radius, z + Math.sin((i / 14) * Math.PI) * radius * flat]);

/** The covered swimming pool beside 78: blank walls of the same stone, one side of glass over a terrace, and a low roof of blue-grey sheets that stands far out over them. */
export const poolHouse = shellPlan({
  ...{ name: 'Kapalı Yüzme Havuzu', at: [-291.7, 545.5], turn: 0.059, y: 32.3 },
  outline: [[-13.57, -54.1], [-13.57, 0], [13.57, 0], [13.57, -54.1]],
  storeys: [{ height: 5.4 }],
  doors: [{ at: [-13.57, -46], wide: 2.4, high: 2.5 }],
  front: { wall: STONE, windows: null, base: { high: 0.4, out: 0.04, surface: 'granite', colour: 0x9d9382 }, crown: { kind: 'none' } },
  fronts: [{ near: [-13.57, -27.05], windows: { ...PANE, width: 3.6, sill: 0.2, head: 4.4, panes: [3, 3], bar: 0.09, at: [14, 18.4, 22.8, 27.2, 31.6, 36] } }],
  roof: { kind: 'pitched', slope: 0.22, eave: 1.7, surface: 'metal', colour: 0x5d7280, wear: 0.2 },
  around: {
    services: { pipes: 0, boxes: 0, units: 2, hoods: 3, colour: 0x8f9394, seed: 80 },
    // The terrace stands 1.59 m above the verge. Cut the flight back into it to leave the lower landing off the road.
    flights: [{ from: [-19.2, -46], to: [-16.2, -46], y0: -1.59, y1: 0, width: 2.6, steps: 10, surface: 'granite', colour: 0xb9ad97 }], // prettier-ignore
    aprons: [
      { outline: [[-13.6, -50], [-17.6, -50], [-17.6, -47.5], [-16.2, -47.5], [-16.2, -44.5], [-17.6, -44.5], [-17.6, -14], [-13.6, -14]], y: 0, surface: 'flags', colour: 0xb9ad97 },
      { outline: [[-19.2, -47.3], [-20, -47.3], [-20, -44.7], [-19.2, -44.7]], y: -1.59, surface: 'flags', colour: 0xb9ad97 },
    ], // prettier-ignore
    things: [
      leavesAt([-13.45, -46, -Math.PI / 2], { wide: 2.4, high: 2.5, color: DARK, side: 0 }),
      letters('KAPALI YÜZME HAVUZU', [-13.6, -41.6, -Math.PI / 2], 3.1, { high: 0.3, color: 0x3c4a52 }),
    ],
  },
}); // prettier-ignore

/** Yurtlar Spor Salonu. */
export const sportsHall = shellPlan({
  ...{ name: 'Yurtlar Spor Salonu', at: [-298.05, 615.9], turn: 0.0603, y: 36.75, outline: OUTLINE },
  bays: [
    ...baysOf(5, [['niche', 10.2 - NICHE.wide / 2, 10.2 + NICHE.wide / 2, NICHE.deep]]),
    ...baysOf(3, [['strip', 11.2, 14.1, 0.8]]),
    ...baysOf(7, [['strip', 0, 2.9, 0.8]]),
  ],
  looks: {
    niche: { wall: PLASTER, windows: { ...PANE, every: 9, width: 4.4, sill: 0.1, head: 3.5, panes: [6, 3] }, base: null },
    strip: { wall: { surface: 'metal', colour: 0x3b4042 }, margin: 0.1, windows: { ...PANE, band: true, every: 1.3, sill: 0.1, head: EACH - 0.15, panes: [1, 3] }, base: null },
  }, // prettier-ignore
  cellars: 1,
  storeys: [{ height: 4.4 }, { height: EACH }, { height: EACH }],
  doors: [{ at: [0, -NICHE.deep], wide: 4.6, high: 2.9 }],
  front: {
    wall: STONE,
    windows: null,
    base: { high: 0.35, out: 0.04, surface: 'granite', colour: 0x9d9382 },
    crown: { kind: 'parapet', high: 0.7, out: 0.05, ...STONE },
  },
  // two small square panes to either side of the door, one over another
  fronts: [
    ...[-7, 7].map(x => ({ near: [x, 0], windows: { ...PANE, at: [1.9, 4.5] } })),
    // Three rows of four in the east return and two tall lights over the arcade (dorms/157).
    { near: [24.4, -9.9], storeys: [0], windows: { ...PANE, width: 0.88, at: [6.1, 8.15, 10.2, 12.25], sill: 1.3, head: 2.35, rows: [{ sill: 3.6, head: 4.65 }] } },
    { near: [24.4, -9.9], storeys: [1], windows: { ...PANE, width: 0.88, at: [6.1, 8.15, 10.2, 12.25], sill: 1.2, head: 2.25 } },
    { near: [28.7, -38.5], storeys: [1], windows: { ...PANE, width: 1.35, sill: 0.45, head: 2.95, at: [2, 5.3] } },
    { near: [28.7, -38.5], storeys: [0], windows: { ...LOGGIA, head: 3.1, at: [1.8, 4.8, 7.8] } },
    // to the west small ones by the corner, and to the north along the upper floor; below, where the hill falls away, a row of piers with shade behind them
    { near: [-28.6, -38.5], storeys: [0, 1], windows: { ...PANE, width: 0.9, at: [30.6, 32.8, 35, 37.2] } },
    { near: [-28.6, -38.5], storeys: [-1], windows: { ...LOGGIA, at: [2.6, 5.8, 9, 12.2, 15.4, 18.6, 21.8] } },
    { near: [0, -59.1], storeys: [1], windows: { ...PANE, width: 1.2, at: [3, 7.6, 12.2, 16.8, { at: 28.6, width: 8.6, sill: 0.3, head: 3.8, panes: [6, 2] }, 40.4, 45, 49.6, 54.2] } },
    { near: [0, -59.1], storeys: [-1], windows: { ...LOGGIA, at: [32, 35.4, 38.8, 42.2, 45.6, 49, 52.4, 55.2] } },
  ], // prettier-ignore
  roof: {
    ...{ kind: 'pitched', parapet: true, slope: 0.2, eave: -0.3, surface: 'metal', colour: 0x4d4447, wear: 0.4 },
    parts: [[[-27.4, -57.8], [-27.4, -19.4], [27.5, -19.4], [27.5, -57.8]]], // prettier-ignore
  },
  around: {
    services: { pipes: 0, boxes: 0, units: 4, hoods: 8, colour: 0x8f9394, seed: 79 },
    porches: [
      { outline: halfRound(6.2, 0.02), under: 3.55, thick: 0.5, ...PLASTER, piers: { places: [[-3.1, 2.7], [3.1, 2.7]], size: [0.55, 0.55], round: true, ...PLASTER } }, // prettier-ignore
      { outline: halfRound(4.4, 0.02), under: 4.04, thick: 0.75, ...PLASTER, piers: { places: [] } }, // the balcony over it
    ],
    // Three curved marble treads (dorms/158). Keep their ends short of the kerb on the crossfall.
    flights: [{ round: [0, -3.9], spread: 0.51, from: [0, 4.58], to: [0, 3.56], y0: -0.41, y1: 0, steps: 3, surface: 'marble', colour: 0xd5c8b5 }], // prettier-ignore
    aprons: [{ outline: [[-6.4, 0.05], ...halfRound(6.4, 0.05, 0.55).slice(1, -1), [6.4, 0.05]], y: 0, surface: 'marble', colour: 0xd5c8b5 }], // prettier-ignore // prettier-ignore
    things: [
      leavesAt([0, -NICHE.deep - 0.1, 0], { wide: 4.6, high: 2.9, color: DARK, side: 1 }),
      // the wall over the door, with its arch
      { thing: 'piercedWall', wide: NICHE.wide - 0.02, high: 5.2, thick: 0.4, across: 1, tiers: [{ foot: 0.05, high: 3.9, wide: 5.4 }], color: 0xe6dcc6, y: EACH + 0.2, places: [[0, -0.2, 0]] },
      // Brass plaque on the stone pier between the window and the recess (dorms/158).
      { thing: 'wayBoard', rows: ['BEDEN EĞİTİMİ', 'VE SPOR MERKEZİ'], wide: 1.2, each: 0.26, gap: 0.005, posts: 0, high: 2.76, color: 0xb49859, ink: 0x493317, places: [[-4.54, 0.004, 0]] },
      { thing: 'wallGlobe', y: 2.6, places: [[-3.95, 0.02, 0], [3.95, 0.02, 0]] },
      { thing: 'planter', wide: 0.9, high: 0.5, places: [[-5.2, 1.2], [5.2, 1.2]] }, // prettier-ignore
    ],
  },
}); // prettier-ignore
