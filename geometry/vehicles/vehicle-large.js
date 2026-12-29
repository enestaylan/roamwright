/**
 * The large vehicles of a town of today as rows of numbers: a van, a delivery lorry, a bus and the cars of a tram. They are of no maker
 * and carry no name. Places are metres behind the front of the vehicle and metres over the road. Worker-safe.
 *
 * @level whole
 * @module
 */

import { line } from './vehicle-cars.js';
import { VEHICLE_FACE } from './vehicle-mesh.js';
import { motorRecipe } from './vehicle-recipe.js';

// A row of outlines as broad as said: `[from, to]` pairs between two heights.
const panes = (low, high, spans) =>
  spans.map(([from, to]) => [
    [from, low],
    [from, high],
    [to, high],
    [to, low],
  ]);

const van = {
  form: {
    length: 5.4,
    width: 1.99,
    foot: line('0 0.3, 0.3 0.25, 4.9 0.27, 5.4 0.38'),
    deck: line('0 2.24, 1.6 2.24, 2.4 2.27, 5.1 2.26, 5.4 2.23'),
    crown: line('0 0.05, 2 0.07, 5.4 0.06'),
    plan: line('0 0.95, 0.9 0.995, 2 1, 5 1, 5.4 0.99'),
    front: {
      // nose, bonnet and windscreen in one line
      face: line('0 0.09, 0.08 0.01, 0.2 0, 0.31 0.05, 0.37 0.12, 0.42 0.36, 0.46 0.68, 0.5 0.8, 0.7 1.12, 0.92 1.55, 1 1.86'),
      bow: 0.26,
      power: 2.7,
    },
    rear: { face: line('0 0.07, 0.1 0.01, 0.2 0.01, 0.24 0.05, 1 0.08'), bow: 0.03, power: 3 },
    tuck: 0.05,
    lean: 0.15,
    waist: 0.44,
    creases: [
      { at: 0.45, out: 0.018, up: 0.12, down: 0.2, over: line('0.7 0.4, 1.4 1, 5.2 1, 5.4 0.6') },
      { at: 0.17, out: 0.014, up: 0.12, down: 0.06, over: line('1.2 0.4, 2 1, 3.6 1, 3.9 0.4') },
    ],
    round: [0.09, 0.08, 0.09],
    axles: [0.96, 4.24],
    radius: 0.345,
    arch: 0.055,
    flare: 0.014,
  },
  drawn: {
    windows: [line('1.36 1.22, 1.52 1.44, 1.93 1.92, 2.42 1.94, 2.46 1.22')],
    bands: [line('1.24 1.2, 1.86 1.97, 2.5 1.97, 2.5 1.18, 1.3 1.17')],
    screen: line('0 2.02, 0.72 1.98, 0.83 1.28, 0 1.24'),
    screenBand: line('0 2.08, 0.77 2.04, 0.9 1.17, 0 1.13'),
    rearPanes: [line('0.1 1.36, 0.1 1.95, 0.72 1.95, 0.76 1.36')],
    headlamp: line('0.6 0.8, 0.94 0.8, 1.32 0.88, 1.36 1.02, 1.16 1.02, 0.66 0.9'),
    beams: line('0.8 0.845 0.034, 1.02 0.88 0.036'),
    strips: [line('0.64 0.88, 0.9 0.94, 1.16 1.005, 1.3 1.008')],
    taillamp: line('0.86 0.95, 0.88 1.5, 1.07 1.5, 1.08 0.95'),
    tails: [line('0.92 1.02, 0.93 1.22')],
    brakes: [line('0.98 1.02, 0.99 1.22')],
    turns: [line('0.95 1.29, 1 1.29')],
    reverses: [line('0.95 1.4, 1 1.4')],
    grilles: [line('0 0.88, 0.52 0.87, 0.5 0.74, 0 0.73'), line('0 0.5, 0.6 0.5, 0.66 0.36, 0 0.35')],
    skirt: 0.05,
    skirtRear: 0.56,
    seams: [line('1.2 0.36, 1.13 0.95, 1.27 1.16, 1.82 2, 2.52 2.02, 2.56 1.16, 2.56 0.36')],
    rightSeams: [line('2.72 0.36, 2.72 2.12, 3.78 2.12, 3.78 0.9, 3.72 0.36')],
    leftSeams: [line('2.76 0.86, 2.76 1.02, 2.94 1.02, 2.94 0.86')],
    endSeams: [line('0 0.95, 0.62 0.95, 0.8 1.05, 0.86 1.135, 0 1.12')],
    rearSeams: [line('0 0.6, 0.86 0.6, 0.86 2.16, 0 2.18')],
    middleSeam: 0.6,
    handles: line('2.38 1.0'),
    plainHandles: true,
    plate: { front: 0.6, rear: 1.02 },
  },
  mirrors: { foot: [1.42, 1.19, 0.94], size: [0.19, 0.3, 0.13], cap: VEHICLE_FACE.trim, reach: 0.06 },
  seats: { hip: 0.86, front: 2.22, dash: 1.6, dashTop: 1.2, aside: 0.46 },
  rim: { spokes: 8, plain: true },
  tread: 0.225,
};

const lorry = {
  form: {
    length: 2.05,
    width: 2.24,
    foot: line('0 0.36, 0.3 0.34, 2.05 0.5'),
    deck: line('0 2.42, 2.05 2.42'),
    crown: line('0 0.07'),
    plan: line('0 0.955, 0.5 1, 2.05 1'),
    front: { face: line('0 0.05, 0.1 0, 0.42 0.01, 0.52 0.05, 0.6 0.1, 0.9 0.3, 1 0.44'), bow: 0.16, power: 3 },
    rear: { face: line('0 0'), bow: 0.02, power: 4 },
    tuck: 0.03,
    lean: 0.07,
    waist: 0.5,
    creases: [{ at: 0.5, out: 0.014, up: 0.1, down: 0.12 }],
    round: [0.1, 0.12, 0.09],
    axles: [1.14],
    radius: 0.42,
    arch: 0.07,
    flare: 0.03,
  },
  body: { ahead: 3.85, track: 2.435 }, // its wheels stand as wide as its box
  box: { from: 2.2, long: 5.5, wide: 2.48, low: 0.98, high: 3.3, axles: [5.75], guards: true, livery: true },
  boxWheels: { radius: 0.42, arch: 0.07 },
  drawn: {
    windows: [line('0.5 1.5, 0.72 2.2, 1.32 2.22, 1.36 1.4, 0.72 1.38')],
    bands: [line('0.42 1.42, 0.64 2.26, 1.38 2.28, 1.42 1.34, 0.7 1.32')],
    screen: line('0 2.18, 0.9 2.15, 0.96 1.5, 0 1.46'),
    screenBand: line('0 2.24, 0.95 2.21, 1.02 1.4, 0 1.36'),
    headlamp: line('0.62 0.6, 1.08 0.6, 1.2 0.8, 0.62 0.78'),
    beams: line('0.74 0.69 0.05, 0.92 0.69 0.05'),
    strips: [line('0.68 0.625, 1.06 0.625')],
    frontTurns: [line('1.02 0.68, 1.1 0.74')],
    grilles: [line('0 1.24, 0.82 1.22, 0.78 0.9, 0 0.88'), line('0 0.54, 0.6 0.54, 0.6 0.44, 0 0.44')],
    skirt: 0.06,
    skirtFront: 0.56,
    seams: [line('0.36 0.72, 0.36 1.36, 0.6 2.3, 1.42 2.32, 1.5 1.3, 1.5 1.05, 1.36 0.98, 1.1 1.02, 0.62 0.84')],
    endSeams: [line('0 1.3, 0.9 1.28, 0.9 0.84, 0 0.84')],
    handles: line('1.32 1.2'),
    plainHandles: true,
    plate: { front: 0.68 },
  },
  mirrors: { foot: [0.42, 1.62, 1.06], size: [0.2, 0.42, 0.13], cap: VEHICLE_FACE.trim, reach: 0.12 },
  seats: { hip: 1.36, front: 1.2, dash: 0.72, dashTop: 1.42, aside: 0.56 },
  rim: { spokes: 8, plain: true },
  tread: 0.26,
};

const bus = {
  form: {
    length: 11.95,
    width: 2.55,
    foot: line('0 0.32, 0.6 0.29, 11.4 0.3, 11.95 0.36'),
    deck: line('0 2.98'),
    crown: line('0 0.1, 11.95 0.1'),
    plan: line('0 0.97, 0.6 1, 11.5 1, 11.95 0.985'),
    front: { face: line('0 0.06, 0.12 0, 0.3 0.01, 0.75 0.08, 0.92 0.14, 1 0.24'), bow: 0.24, power: 3 },
    rear: { face: line('0 0.05, 0.12 0, 0.5 0.01, 1 0.12'), bow: 0.1, power: 3.6 },
    tuck: 0.02,
    lean: 0.05,
    waist: 0.4,
    creases: [{ at: 0.27, out: 0.012, up: 0.03, down: 0.03 }],
    round: [0.13, 0.12, 0.12],
    axles: [2.7, 8.6],
    radius: 0.47,
    arch: 0.06,
    flare: 0.012,
  },
  drawn: {
    windows: panes(1.3, 2.4, [
      [2.05, 3.3],
      [3.4, 4.75],
      [6.95, 8.2],
      [8.3, 9.65],
      [9.75, 11.1],
    ]),
    leftWindows: [
      line('0.42 1.05, 0.42 2.42, 1.95 2.4, 1.95 1.3, 1.2 1.05'),
      ...panes(1.3, 2.4, [
        [4.85, 5.8],
        [5.9, 6.85],
      ]),
    ],
    rightWindows: panes(0.5, 2.42, [
      [0.62, 1.14],
      [1.24, 1.8],
      [4.98, 5.72],
      [5.84, 6.62],
    ]),
    bands: [line('0.1 1.24, 0.1 2.62, 11.25 2.62, 11.25 1.24')],
    leftBands: [line('0.1 1, 0.1 1.6, 2 1.6, 1.3 1')],
    rightDoors: [
      [0.62, 1.82],
      [4.97, 6.65],
    ],
    rightBands: panes(0.42, 2.6, [
      [0.54, 1.9],
      [4.88, 6.74],
    ]),
    screen: line('0 2.46, 1.03 2.42, 1.06 1.04, 0 0.98'),
    screenBand: line('0 2.92, 1.1 2.88, 1.15 0.94, 0 0.88'),
    rearPane: line('0 2.3, 0.9 2.28, 0.94 1.5, 0 1.48'),
    rearBand: line('0 2.75, 1.08 2.72, 1.12 1.36, 0 1.34'),
    headlamp: line('0.72 0.56, 1.2 0.57, 1.46 0.66, 1.44 0.78, 0.8 0.74'),
    beams: line('0.92 0.645 0.045, 1.1 0.66 0.045'),
    strips: [line('0.8 0.715, 1.2 0.735, 1.4 0.755')],
    frontTurns: [line('1.24 0.66, 1.34 0.69')],
    taillamp: line('1.06 0.72, 1.06 1.3, 1.24 1.3, 1.24 0.72'),
    tails: [line('1.11 0.8, 1.11 0.98')],
    brakes: [line('1.18 0.8, 1.18 0.98')],
    turns: [line('1.12 1.06, 1.18 1.06')],
    reverses: [line('1.12 1.18, 1.18 1.18')],
    grilles: [line('0 0.5, 0.62 0.5, 0.62 0.4, 0 0.4')],
    skirt: 0.05,
    second: 0.98,
    seams: panes(0.36, 0.9, [
      [3.5, 4.8],
      [6.9, 7.9],
      [9.4, 10.6],
    ]),
    rightSeams: panes(0.4, 2.52, [
      [0.57, 1.87],
      [4.92, 6.7],
    ]),
    rearSeams: [line('0 0.62, 0.96 0.62, 0.96 1.28, 0 1.28')],
    plate: { front: 0.62, rear: 0.5 },
    line: [2.68, 0.88, 0.26],
  },
  room: { along: [0.5, 11.6], wide: 2.36, floor: 0.42, roof: 2.62, rows: line('2.2 4.9, 7 11.3'), pitch: 0.82, driver: 1.2 },
  mirrors: { foot: [0.16, 2.02, 1.18], size: [0.2, 0.42, 0.13], cap: VEHICLE_FACE.trim, reach: 0.12 },
  rim: { spokes: 10, plain: true },
  tread: 0.28,
};

// The lower deck of a bus with two: the bus's own with a lower roof. Above it stands the upper one.
const lowerDeck = {
  ...bus,
  form: { ...bus.form, length: 10.9, deck: line('0 2.5'), axles: [2.5, 7.9], plan: line('0 0.95, 0.6 1, 10.4 1, 10.9 0.98') },
  drawn: {
    ...bus.drawn,
    windows: panes(1.25, 2.05, [
      [2.05, 3.3],
      [3.4, 4.75],
      [6.05, 7.3],
      [7.4, 8.75],
      [8.85, 10.1],
    ]),
    leftWindows: [line('0.42 1.05, 0.42 2.07, 1.95 2.05, 1.95 1.25, 1.2 1.05'), ...panes(1.25, 2.05, [[4.85, 5.95]])], // prettier-ignore
    rightWindows: panes(0.5, 2.07, [
      [0.62, 1.14],
      [1.24, 1.8],
      [4.85, 5.38],
      [5.45, 5.95],
    ]),
    bands: [line('0.1 1.19, 0.1 2.18, 10.3 2.18, 10.3 1.19')],
    rightBands: panes(0.42, 2.16, [
      [0.54, 1.9],
      [4.78, 6.02],
    ]),
    screen: line('0 2.1, 1.03 2.06, 1.06 1.04, 0 0.98'),
    screenBand: line('0 2.44, 1.1 2.4, 1.15 0.94, 0 0.88'),
    rearPane: line('0 1.98, 0.9 1.96, 0.94 1.4, 0 1.38'),
    rearBand: line('0 2.2, 1.08 2.18, 1.12 1.28, 0 1.26'),
    second: undefined,
    seams: panes(0.36, 0.9, [
      [3.4, 4.6],
      [9, 10.3],
    ]),
    rightSeams: panes(0.4, 2.12, [
      [0.57, 1.87],
      [4.81, 5.99],
    ]),
    line: [2.27, 1.3, 0.2],
  },
  room: { ...bus.room, along: [0.5, 10.5], roof: 2.3, rows: line('2.2 4.5, 6.3 10'), driver: 1.2 },
};
const openDeck = { along: [0.12, 10.8], wide: 2.52, floor: 2.56, rail: 0.82, rows: line('1.5 10.4'), round: 0.4 };

const tramBody = {
  width: 2.4,
  foot: line('0 0.24, 0.5 0.2'),
  crown: line('0 0.1'),
  tuck: 0.03,
  lean: 0.07,
  waist: 0.4,
  creases: [{ at: 0.27, out: 0.012, up: 0.03, down: 0.03 }],
  round: [0.12, 0.12, 0.06],
  radius: 0.3,
  arch: 0,
};
const RAILS = { track: 1.55, hidden: true }; // its wheels run under the skin
const FLAT = { face: line('0 0'), bow: 0 };

const tramEnd = {
  form: {
    ...tramBody,
    length: 9.4,
    deck: line('0 3.18'),
    plan: line('0 0.9, 0.9 0.97, 2 1, 9.4 1'),
    front: { face: line('0 0.2, 0.1 0.03, 0.22 0, 0.36 0.07, 0.6 0.4, 0.85 0.92, 1 1.4'), bow: 0.55, power: 2.4 },
    rear: FLAT,
    axles: [1.7, 3.3],
  },
  drawn: {
    windows: [
      line('1.34 1.25, 1.66 2.28, 2.3 2.42, 2.3 1.15'),
      ...panes(1.15, 2.45, [
        [2.42, 3.6],
        [5.42, 6.6],
        [6.7, 7.5],
      ]),
      ...panes(0.42, 2.48, [
        [3.78, 4.44],
        [4.52, 5.18],
        [7.74, 8.38],
        [8.46, 9.1],
      ]),
    ],
    seams: panes(0.36, 2.54, [
      [3.72, 5.24],
      [7.68, 9.16],
    ]),
    bands: [line('1.05 1.08, 1.5 2.4, 2.1 2.6, 9.28 2.6, 9.28 1.05')],
    screen: line('0 2.62, 0.72 2.52, 0.94 1.42, 0 1.3'),
    screenBand: line('0 2.95, 0.72 2.86, 1.06 1.3, 0.96 1.14, 0 1.08'),
    headlamp: line('0.62 0.78, 1.12 0.82, 1.62 0.95, 1.6 1.03, 1.1 0.96, 0.62 0.91'),
    beams: line('0.8 0.85 0.036, 1 0.87 0.036'),
    strips: [line('0.68 0.892, 1.1 0.94, 1.55 1.008')],
    skirt: 0.06,
    second: 0.98,
    line: [2.77, 0.56, 0.2],
  },
  room: { along: [1.9, 9.35], wide: 2.22, floor: 0.4, roof: 2.72, rows: line('2.6 3.4, 5.6 7.4'), pitch: 0.86, driver: 1.95 },
  rim: {},
  tread: 0.12,
  body: RAILS,
};
const tramMiddle = {
  form: { ...tramBody, foot: line('0 0.2'), length: 7.2, deck: line('0 3.18'), front: FLAT, rear: FLAT, axles: [3, 4.2] },
  drawn: {
    windows: [
      ...panes(1.15, 2.45, [
        [0.2, 1.1],
        [2.9, 4.3],
        [6.1, 7],
      ]),
      ...panes(0.42, 2.48, [
        [1.28, 1.96],
        [2.04, 2.72],
        [4.48, 5.16],
        [5.24, 5.92],
      ]),
    ],
    bands: [line('0.1 1.05, 0.1 2.6, 7.1 2.6, 7.1 1.05')],
    seams: panes(0.36, 2.54, [
      [1.22, 2.78],
      [4.42, 5.98],
    ]),
    skirt: 0.06,
    second: 0.98,
  },
  room: { along: [0.05, 7.15], wide: 2.22, floor: 0.4, roof: 2.72, rows: line('0.5 1.1, 3 4.2, 6.2 7'), pitch: 0.86 },
  rim: {},
  tread: 0.12,
  body: RAILS,
};

/** The engine's large vehicles, by name ({@link geometry/vehicles/vehicle-kinds!VehicleKind}). */
export const LARGE_VEHICLES = Object.freeze({
  van: {
    title: 'Van',
    recipe: motorRecipe(van),
    paint: 'van',
    street: { length: 5.4, width: 1.99, gains: 1.8, brakes: 2.3, pace: 12.5, often: 2.2 },
  },
  lorry: {
    title: 'Delivery lorry',
    recipe: motorRecipe(lorry),
    paint: 'lorry',
    street: { length: 7.7, width: 2.5, gains: 1.1, brakes: 1.9, pace: 11, often: 0.8 },
  },
  // these go their rounds (`motion/towns/street-rounds.js`)
  bus: { title: 'Bus', recipe: motorRecipe(bus), paint: 'bus' },
  busAtStop: {
    title: 'Bus with its doors open',
    recipe: motorRecipe({ ...bus, drawn: { ...bus.drawn, rightWindows: panes(0.43, 2.45, bus.drawn.rightDoors) } }),
    paint: 'bus',
    asked: true,
  },
  tourBus: {
    title: 'Open bus with two decks',
    recipe: motorRecipe({ ...lowerDeck, upper: { ...openDeck, cover: [0.12, 2.9] } }),
    paint: 'tour',
    asked: true,
  },
  doubleDecker: {
    title: 'Closed bus with two decks',
    recipe: motorRecipe({ ...lowerDeck, upper: { ...openDeck, floor: 2.5, rail: 0.78, cover: [0.12, 10.8] } }),
    paint: 'bus',
    asked: true,
  },
  tramEnd: { title: 'End car of a tram', recipe: motorRecipe(tramEnd), paint: 'bus' },
  tramMiddle: { title: 'Middle car of a tram', recipe: motorRecipe(tramMiddle), paint: 'bus' },
});
