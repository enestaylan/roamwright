/**
 * The prayer hall from the carpet to the crown. The framed reliefs and the figures in the ceiling stand for the calligraphy.
 * @module
 */
import { mirrorPlaces, turnedAbout } from 'roamwright/math/plane/turned.js';
import { at, CARVED, CREAM, EAST, GILT, LIGHT_OAK, NORTH, OAK, RISE, WEST } from '../mosque-inside.js';

const TRAVERTINE = 0xe2d5bb,
  BRONZE = 0xd6c7a8;

/** The pale wall under the wood lining on both levels. */
export const MARBLE = { surface: 'travertinePanels', colour: 0xe7dfd5, wear: 0.04 };
/** The flat soffit outside the eight beams. */
export const LINING = { surface: 'veneer', colour: 0x8b6249, wear: 0.06 };
/** Blue and white glass seen from below under the bronze roof. */
export const LANTERN = {
  ...{ foot: 11.2, eye: 5.25, rise: 5.2, drum: 1.3, tiers: 1, star: 2 },
  lining: { ...LINING, course: 0.85, border: 0x805235, rosette: 0xd3a56a },
  beams: { surface: 'veneer', colour: 0x966f51, broad: 0.16 },
  roof: { colour: BRONZE, bands: 22, wear: 0.1 },
  steel: { colour: 0x4a4744 },
  dome: {
    high: 5.3,
    ribs: 16,
    rings: 7,
    braced: true,
    broad: 0.15,
    colour: 0x514f50,
    glass: 0x41576a,
    glow: 0.08,
    panes: [
      [0x4362d2, 0x203db5, 0x304ce0, 0x738eda],
      [0x869bf1, 0x3150ba, 0x213fca, 0xc6d8fe],
      [0xe1ebff, 0x4869d7, 0x899bec, 0xfcfcff],
      [0x728bdc, 0xdfebff, 0x426bdb, 0x778bd9],
      [0x354dc8, 0xc6daff, 0xf0f4ff, 0x4364d9],
      [0xb5c7f9, 0xe9f3ff, 0xe0ebff, 0x8bacf6],
      [0xfdfbfb, 0x8eaff5, 0x4962ac, 0xeef5ff],
      [0x1c253c, 0x242636, 0x242636, 0x1c253c],
    ],
  },
};

// The ridges meet the eight corners of the lantern foot. Each pair returns to a different wall.
const MIDDLE = 1.9,
  SOFFIT = 7.7 - RISE,
  PIERS = {
    wide: 2.28,
    high: SOFFIT,
    folds: 1,
    flatBack: true,
    fold: 0.56,
    course: 0.72,
    gap: 0.014,
    varied: 0.09,
    plinth: 0.4,
    color: 0xb78b60,
    core: 0x966a49,
  },
  ANGLE = (-3 * Math.PI) / 4,
  // Layer the stone, frame and relief along the same diagonal wall.
  qiblaBay = turnedAbout(8.35, 10.25, ANGLE),
  INLAY = { of: 'stone', color: 0xe2d7c7, figure: 0xb49563, points: 24, skip: 10, rings: 3, line: 0.026 };

const GRILLE = { foot: 0, frame: 0.046, each: 0.22, broad: 0.018, wood: LIGHT_OAK },
  LOW_SCREEN = { ...GRILLE, high: 0.78, foot: 0.07 },
  DARK_PANEL = 0x392527,
  PULPIT = -6.04,
  DESK = 7.45;

/** The prayer hall seen from the gallery and straight up from below the rings. */
export const FITTINGS = [
  at('foldedPier', mirrorPlaces([[4.29, 12.91, NORTH]]), { ...PIERS, deep: 1.32 }),
  at(
    'foldedPier',
    mirrorPlaces([
      [11.96, 6.19, WEST],
      [11.96, -2.39, WEST],
    ]),
    { ...PIERS, deep: 3.22 },
  ),
  at('foldedPier', mirrorPlaces([[4.29, -9.35]]), { ...PIERS, deep: 1.8 }),
  at('foldedPier', mirrorPlaces([[...qiblaBay(0, -0.08), ANGLE]]), {
    wide: 8.44,
    high: SOFFIT,
    deep: 0.16,
    fold: 0,
    folds: 3,
    course: 0.72,
    gap: 0.014,
    plinth: 0.12,
    of: 'stone',
    color: MARBLE.colour,
    core: 0xc6bbaa,
  }),
  at('ringChandelier', [[0, MIDDLE, Math.PI / 24]], { y: SOFFIT + LANTERN.rise + LANTERN.drum + LANTERN.dome.high, wide: 7.4, rings: 3, apart: 0.78, narrows: -0.2, drop: 13.8, gather: 0.18, hangers: 8, lights: 40, thick: 0.05, tall: 0.095, color: 0x495262, light: 6, siteLight: 1.6 }), // prettier-ignore
  at(
    'wallSconce',
    mirrorPlaces([
      [4.29, 12.25, NORTH],
      [10.35, 6.19, WEST],
      [10.35, -2.39, WEST],
      [4.29, -8.45],
    ]),
    { y: 4.4, color: 0x5e503f, light: 1.4 },
  ),
  at(
    'downlight',
    mirrorPlaces([
      [1.8, 12.18],
      [7.9, 9.8],
      [12.8, 0.1],
      [12.8, 3.7],
    ]),
    { y: SOFFIT, wide: 0.17, out: 0.045, light: 2.2 },
  ),
  at('shopSign', mirrorPlaces([[...qiblaBay(0, -0.01), ANGLE]]), {
    y: 1.9,
    wide: 3.1,
    high: 3.1,
    lines: [],
    of: 'stone',
    frame: 0.04,
    deep: 0.05,
    color: INLAY.color,
    frameColor: INLAY.figure,
  }),
  at('starRoundel', mirrorPlaces([[...qiblaBay(0, 0.04), ANGLE]]), { ...INLAY, y: 3.45, wide: 2.87 }),
  // One deep opening between the sloping stone reveals. Its tiers run the full width under the lintel.
  at('wallNiche', [[0, 13.53, NORTH]], {
    wide: 2.08,
    high: 4.95,
    hollow: 0.42,
    head: 3.05,
    tiers: 10,
    margin: 1.22,
    arch: 'flat',
    splay: 0.55,
    trim: 0.024,
    of: 'stone',
    color: TRAVERTINE,
    inner: 0x99603a,
    band: 0xcdb89a,
  }),
  at('frettedScreen', mirrorPlaces([[2.71, 13.48, NORTH]]), { ...GRILLE, wide: 0.82, high: 5.9, each: 0.29 }),
  at('frettedScreen', mirrorPlaces([[2.24, 12.02, NORTH]]), { ...LOW_SCREEN, wide: 1.72 }),
  at('frettedScreen', mirrorPlaces([[1.4, 12.27, EAST]]), { ...LOW_SCREEN, wide: 0.46 }),
  at('microphone', [[-0.75, 12.22, NORTH]], { high: 1.1, reach: 0.35 }),
  at('bookRest', [[-1.05, 12.15, 0.1]], { wood: LIGHT_OAK }),
  // The dark panel closes the foot of the minbar. Gold figures stand for the lettering on its cloth.
  at('speakingSteps', [[PULPIT, 9.6, NORTH]], {
    steps: 12,
    canopy: 2.1,
    cap: 'dome',
    capColor: GILT,
    gate: 2.3,
    figure: GILT,
    wood: CARVED,
  }),
  at('shopSign', [[PULPIT, 7.7, NORTH]], {
    y: 0.05,
    wide: 0.77,
    high: 2.02,
    lines: [],
    of: 'wood',
    frame: 0.04,
    deep: 0.04,
    color: DARK_PANEL,
    frameColor: OAK,
  }),
  at('starRoundel', [[PULPIT, 7.66, NORTH]], { y: 1.23, wide: 0.48, color: DARK_PANEL, figure: GILT, line: 0.009 }),
  at('frettedScreen', [[PULPIT, 10.69, NORTH]], { ...GRILLE, y: 2.4, wide: 0.76, high: 0.77, wood: CARVED }),
  at('lectern', [[DESK, 9.32, NORTH]], { wide: 1.34, deep: 0.74, high: 1.32, slope: 0, wood: CARVED }),
  at('frettedScreen', [[DESK, 8.996, NORTH]], { ...GRILLE, wide: 1.1, y: 0.47, high: 0.7, wood: OAK }),
  at('microphone', [[DESK, 9.38, 0]], { y: 1.32, high: 0.32, reach: 0.38 }),
  at('elbowChair', [[DESK, 10.26, NORTH]], { wood: CARVED }),
  // Lit carved panels between the side piers. Books and rests are in the open bays by the gallery.
  at('frettedScreen', mirrorPlaces([[13.52, MIDDLE, WEST]]), {
    y: 0.61,
    wide: 3.8,
    high: 4.92,
    foot: 0,
    each: 0.45,
    broad: 0.032,
    frame: 0.06,
    wood: 0xad8856,
  }),
  at('bookcase', mirrorPlaces([[13.39, -4.7, WEST], [13.39, -7.5, WEST]]), { wide: 1.7, deep: 0.3, high: 1.05, shelves: 2, wood: OAK, leathers: [0x3b2a20, 0x27443a, 0x5a2a26, 0x2c3a4e, 0x6b5130] }), // prettier-ignore
  at(
    'bookRest',
    mirrorPlaces([
      [12.5, -4.3, WEST],
      [12.6, -5.2, -1.4],
      [12.5, -7.4, WEST],
    ]),
    { wood: LIGHT_OAK },
  ),
  at('beadRow', mirrorPlaces([[13.55, -6.1, WEST]]), { y: 1.5, wood: OAK }),
  at('radiator', mirrorPlaces([[13.54, MIDDLE, WEST]]), { wide: 3.8, high: 0.45, color: CREAM }),
  at('foldedCloth', mirrorPlaces([[13.39, -4.7]]), { y: 1.05, wide: 0.42, deep: 0.26, high: 0.16, colors: [0x6e2a2a, 0x31503f, 0x8b7446] }),
  at('starRoundel', mirrorPlaces([[13.55, -6.1, WEST]]), { ...INLAY, y: 3.45, wide: 2.4 }),
  // for those who cannot kneel, a row of chairs before the back wall
  at(
    'chair',
    [-13, -12.3, -11.6, -10.9].map((x, i) => [x, -9.3, i % 2 ? 0.05 : -0.04]),
    { wood: LIGHT_OAK },
  ),
];
