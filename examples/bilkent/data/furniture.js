/**
 * What stands along the roads and walks of the campus, by the class of the road (`road-looks.js`) and the part of the campus a walk lies in: rows as `furnishWays` takes them. Read off Street
 * View and the photographs. @module
 */
import { BIN_SCALE } from '../bins.js';

/** At the mouth of the EE side road (north/120) and the path to the first staff houses (north/80). */
export const NORTH_DRIVES = [
  { kind: 'globe', globes: 3, round: 0.18, up: 3.15, colour: 0x989b90, x: 102.2, z: -319.8, ax: 0, az: -1 },
  { kind: 'roadLamp', concrete: true, arm: 1.65, bend: 'straight', up: 8.2, colour: 0xa7a497, x: 108, z: -308.4, ax: 0.29, az: -0.957 },
  { kind: 'boxBin', scale: BIN_SCALE, colour: 0x819588, x: 108, z: -310.65, ax: 0, az: -1 },
  { kind: 'boxBin', scale: BIN_SCALE, colour: 0x5d7772, x: 147.55, z: -435.8, ax: 0.88, az: 0.475 },
];

/** Black louvred lamps at both edges of the forecourt and along the garden bends. */
export const RESEARCH_FURNITURE = [
  ...[
    [-182.55, 183.64],
    [-180.35, 183.62],
    [-186.15, 192.3],
    [-181.55, 191.15],
    [-156.5, 157.35],
    [-153.2, 161.55],
    [-150.2, 161.5],
    [-156.1, 183.1],
    [-153, 181.7],
    [-149.4, 186.65],
    [-145, 183.45],
    [-141.8, 187.9],
    [-136.1, 187.35],
    [-132.8, 193.7],
    [-126.8, 193.1],
  ].map(([x, z]) => ({ kind: 'bollardLamp', x, z, ax: 1, az: 0, colour: 0x323639, up: 0.82 })),
  { kind: 'postBin', scale: BIN_SCALE, colour: 0x395737, x: -182.5, z: 216.3, ax: 0.12, az: 0.993 },
  // beside the shelter at the grass field (south-middle/106)
  { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, x: 197, z: 141.7, ax: 1, az: 0 },
  { kind: 'postBin', scale: BIN_SCALE, colour: 0x395737, x: -194.25, z: 136.2, ax: -0.14, az: -0.99 },
  { kind: 'roadLamp', up: 8, arms: 1, bend: 'neck', arm: 1.45, colour: 0xa59f95, x: -180.95, z: 225.1, ax: 0.14, az: -0.99 },
];

/** Along the roads; a mast in the island (`median`) where a road has two carriageways. Metres behind the kerb include the pavement of that class. */
export const BY_ROADS = {
  west: [
    { kind: 'roadLamp', colour: 0xa6a29a, side: 'median', arms: 2, up: 9.6, arm: 1.9, bend: 'straight', every: 32 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 85, loose: 0.35, back: 2.6 },
    { kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', back: 2.5 },
  ],
  southWest: [
    { kind: 'roadLamp', colour: 0xa6a29a, side: 'median', arms: 2, up: 9.6, arm: 1.9, bend: 'straight', every: 32 },
    { kind: 'roadLamp', colour: 0xa6a29a, every: 34, up: 7, back: 2.6 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 85, loose: 0.35, back: 2.6 },
  ],
  eighth: [
    { kind: 'roadLamp', colour: 0xa6a29a, side: 'median', arms: 2, up: 9.6, arm: 1.9, bend: 'straight', every: 32 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 60, loose: 0.35, back: 2.7 },
    { kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', back: 2.6 },
    { kind: 'bench', every: 75, loose: 0.4, back: 3 },
  ],
  ridge: [
    { kind: 'roadLamp', colour: 0xa6a29a, every: 30, back: 2.2, bend: 'straight', arm: 2 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 60, loose: 0.35, back: 2.2, side: -1 },
    { kind: 'roadSign', face: 'noStopping', every: 60, loose: 0.3, looks: 'traffic', back: 2.2, side: -1 },
  ],
  grove: [
    { kind: 'roadLamp', colour: 0xa6a29a, every: 30, side: -1, back: 2.2, bend: 'straight', arm: 2 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 85, loose: 0.35, side: -1, back: 2.2 },
    { kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', back: 0.5 },
  ],
  staff: [
    { kind: 'roadLamp', colour: 0xaaa69b, every: 29, back: 2.2, up: 8.4 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x3f6a4a, every: 60, loose: 0.35, back: 2.2, side: -1 },
  ],
  staffLane: [{ kind: 'roadLamp', colour: 0xaaa69b, every: 33, back: 0.7, up: 8.4 }],
  homes: [
    { kind: 'roadLamp', colour: 0xa6a29a, every: 30, back: 2.4 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 60, loose: 0.35, back: 2.4, side: -1 },
    { kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', back: 2.4, side: -1 },
  ],
  inner: [
    { kind: 'roadLamp', colour: 0xa6a29a, every: 30, side: -1, back: 0.6 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 85, loose: 0.35, back: 2.2 },
    { kind: 'roadSign', face: 'noStopping', every: 95, loose: 0.3, looks: 'traffic', side: -1, back: 0.6 },
  ],
  outer: [
    { kind: 'roadLamp', colour: 0xa6a29a, every: 34, side: -1, back: 0.6 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 120, loose: 0.35, back: 2.2 },
  ],
};

/** The masts of a broad road where it has no island: behind its pavement. */
export const MASTS_AT_KERB = [{ kind: 'roadLamp', colour: 0xa6a29a, every: 30, back: 2.7, up: 9, arm: 2, bend: 'straight' }];

/** Along the walks: white globes on black posts, two by two on the library's green, low lamps under a dish on the slope east of Marmara, red posts with a white band on the library's plaza. */
export const BY_WALKS = {
  green: [
    { kind: 'globe', colour: 0x3d4143, every: 21, side: 0, back: 0.55, globes: 2, up: 3.7 },
    { kind: 'bench', every: 38, side: 0, loose: 0.4, back: 0.75, chance: 0.8 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 52, loose: 0.35, side: 0, back: 0.45 },
  ],
  slope: [
    { kind: 'dishLamp', every: 24, side: 0, back: 0.55 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 80, loose: 0.35, side: 0, back: 0.45 },
  ],
  plaza: [
    { kind: 'bandLamp', every: 16, side: 0, back: 0.55 },
    { kind: 'bench', every: 38, side: 0, loose: 0.4, back: 0.75, chance: 0.8 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 52, loose: 0.35, side: 0, back: 0.45 },
  ],
  middle: [
    { kind: 'globe', colour: 0x3d4143, every: 21, side: 0, back: 0.55 },
    { kind: 'bench', every: 38, side: 0, loose: 0.4, back: 0.75, chance: 0.8 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 52, loose: 0.35, side: 0, back: 0.45 },
  ],
  homes: [
    { kind: 'globe', colour: 0x3d4143, every: 28, side: 0, back: 0.55, round: 0.17, globes: 2, up: 3.3 },
    { kind: 'postBin', scale: BIN_SCALE, colour: 0x2f5a3c, every: 90, loose: 0.35, side: 0, back: 0.45 },
  ],
};

/** The shelters that are not the campus shuttle's, for `buildStop`. */
export const SHELTER = {
  long: 4.2,
  deep: 1.5,
  high: 2.35,
  roof: 'arched',
  cover: [0.72, 0.74, 0.72],
  poster: false,
  paint: [0.012, 0.07, 0.04],
  plate: [0.75, 0.2, 0.015],
};

/** The twin lamps of the car parks. */
export const LOT_LAMP = { kind: 'roadLamp', arms: 2, bend: 'straight', up: 8.6, arm: 1.5, colour: 0xa9abaa, pick: 0.6 };

/** Usual activities on the square's benches and under the law café parasols. */
export const ON_A_BENCH = { chat: 5, phone: 3, drink: 3, read: 2, eat: 1.5, type: 1 };

/** The pair of benches by the library doors, one reader on each. */
export const BY_LIBRARY = { at: { read: 4, phone: 2, write: 1 }, count: 1, busy: 60 };
