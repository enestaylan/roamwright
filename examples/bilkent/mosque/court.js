/**
 * The court before the prayer hall. The name, reliefs and door share the face of the thick stone lining.
 * @module
 */
import { mirrorPlaces } from 'roamwright/math/plane/turned.js';
import { RISE } from '../mosque-inside.js';

/** The inner edges of the walks and the jamb line of the prayer hall. */
export const COURT = { x: 10.4, south: -28.95, north: -48.25 };

const FACE = COURT.south - 0.7,
  GOLD = 0xffe4a6;

/** The landing runs through the flared reveal. Keep the facing just below its paving. */
export const facing = {
  line: [[9.85, -29.3], [-9.85, -29.3]], // prettier-ignore
  high: 6.65,
  thick: 0.7,
  surface: 'mottledTravertine',
  colour: 0xfffdfd,
  wear: 0.15,
  sunk: 0,
  cap: null,
  openings: [{ at: [0, -29.3], wide: 2.84, from: RISE - 0.02, to: RISE + 2.92, splay: 0.84 }],
};

/** The metal eave turns all four corners. The narrow light strip follows the wall above the lettering. */
export const eave = {
  line: [[-COURT.x, COURT.south], [-COURT.x, COURT.north], [COURT.x, COURT.north], [COURT.x, COURT.south]], // prettier-ignore
  closed: true,
  y: 7.85,
  out: 2.3,
  back: 1.2,
  fall: 0.2,
  thick: 0.18,
  colour: 0xc6c7bf,
  seams: 0.55,
  ribs: { every: 1.04, broad: 0.115, deep: 0.26, surface: 'concrete', colour: 0xa8acb1 },
  under: { surface: 'concrete', colour: 0xacb0ba },
  glow: { colour: 0xffe9c5, bright: 0.9, wide: 0.07, offset: 0.46 },
};

/** Stars stand for the calligraphy. Set the gold relief forward of its pale backing and inside the stone rim. */
export const reliefs = [
  {
    thing: 'wallName',
    text: 'DOĞRAMACIZADE ALİ PAŞA CAMİİ',
    high: 0.215,
    gap: 0.38,
    of: 'glow',
    stroke: 0.19,
    color: 0xfff6e6,
    y: RISE + 5.35,
    places: [[0, FACE, Math.PI]],
  },
  {
    thing: 'shopSign',
    wide: 4.62,
    high: 1,
    deep: 0.03,
    lines: [],
    of: 'glow',
    frame: 0.058,
    frameColor: 0xc0bfbc,
    color: 0xe5e2d8,
    y: RISE + 3.92,
    places: [[0, FACE, Math.PI]],
  },
  {
    thing: 'frettedScreen',
    wide: 4.46,
    high: 0.84,
    frame: 0.024,
    foot: 0,
    each: 0.25,
    broad: 0.014,
    wood: GOLD,
    y: RISE + 4,
    places: [[0, FACE - 0.042, Math.PI]],
  },
  {
    thing: 'starRoundel',
    wide: 1.72,
    points: 16,
    skip: 7,
    rings: 2,
    line: 0.035,
    of: 'stone',
    color: 0xfffcf6,
    figure: GOLD,
    y: RISE + 2.02,
    places: mirrorPlaces([[4.4, FACE, Math.PI]]),
  },
];

const GRANITE = { surface: 'granite', colour: 0x514d49, wear: 0.15 };

/** The pebble courses lead to the door. Lay the drains last so they cut across the bands. */
export const courtFloor = {
  surface: 'flags',
  colour: 0xfffaed,
  wear: 0.16,
  seed: 2,
  inlays: [
    ...[-7.5, -6.3, -4.5, -2.7, -0.9, 0.9, 2.7, 4.5, 6.3, 7.5].map(x => ({ line: [[x, COURT.north], [x, COURT.south]], wide: 0.155, surface: 'gravel', colour: 0xffffff, wear: 0.07 })), // prettier-ignore
    ...[-1, 1].flatMap(side =>
      [-1, 1].map(end => ({
        line: [[side * 6.55, -38.6 + end * 5.45], [side * 10.5, -38.6 + end * 1.5]], // prettier-ignore
        wide: 0.18,
        ...GRANITE,
      })),
    ),
    ...[-44.05, -38.6, -33.15].map(z => ({ line: [[-6.55, z], [6.55, z]], wide: 0.15, ...GRANITE })), // prettier-ignore
    ...[-43.2, -34].map(z => ({ line: [[-8.25, z], [8.25, z]], wide: 0.105, surface: 'grate', colour: 0x585556 })), // prettier-ignore
  ],
};
