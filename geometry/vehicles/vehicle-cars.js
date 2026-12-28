/**
 * The cars of a town of today as rows of numbers: a small hatchback, a saloon, an estate, a tall family car, and a taxi low and tall. They are of no
 * maker and carry no name. Places are metres behind the front of the vehicle and metres over the road. Worker-safe.
 *
 * @level whole
 * @module
 */

import { motorRecipe } from './vehicle-recipe.js';

/**
 * Reads a line of places written as text, so that a curve keeps to one row.
 *
 * @param {string} text Pairs of numbers, one after another with commas between: `'0 0.24, 0.3 0.2'`.
 * @returns {number[][]} The pairs.
 */
export const line = text => text.split(',').map(pair => pair.trim().split(/\s+/).map(Number));

const hatch = {
  form: {
    length: 4.06,
    width: 1.75,
    foot: line('0 0.25, 0.3 0.2, 0.7 0.185, 3.3 0.19, 3.8 0.26, 4.06 0.34'),
    deck: line('0 0.72, 0.25 0.8, 0.7 0.89, 1.25 0.95, 2.2 0.98, 3.4 1.02, 4.06 1.0'),
    crown: line('0 0.03, 0.6 0.06, 1.2 0.075, 2.2 0.04, 4.06 0.03'),
    plan: line('0 0.96, 0.75 0.995, 1.5 0.985, 2.4 0.985, 3.3 1, 3.8 0.98, 4.06 0.955'),
    front: { face: line('0 0.07, 0.14 0.02, 0.36 0, 0.62 0.02, 0.85 0.07, 1 0.13'), bow: 0.33, power: 2.6 },
    rear: { face: line('0 0.12, 0.16 0.03, 0.4 0, 0.6 0.03, 0.8 0.05, 1 0.07'), bow: 0.2, power: 2.8 },
    tuck: 0.07,
    lean: 0.03,
    waist: 0.6,
    creases: [
      { at: 0.76, out: 0.015, up: 0.18, down: 0.4, over: line('0.4 0, 0.9 0.8, 1.6 1, 3.6 1, 4 0.3') },
      { at: 0.19, out: 0.017, up: 0.3, down: 0.12, over: line('0.95 0, 1.4 0.6, 2.4 1, 3 0.5') },
    ],
    ridge: { x: 0.5, out: 0.014, narrow: 0.12 },
    axles: [0.8, 3.35],
    radius: 0.315,
    arch: 0.042,
  },
  cabin: {
    screen: [1.16, 1.86],
    back: [4.0, 3.62],
    roof: line('1.16 1.32, 1.86 1.41, 2.4 1.452, 3 1.44, 3.55 1.395, 4 1.33'),
    lean: 0.18,
    plan: line('1.1 0.94, 1.8 1, 2.5 1, 3.3 0.98, 4 0.93'),
    bow: [0.2, 0.16],
  },
  drawn: {
    doors: [1.24, 2.26, 3.12],
    cover: [0.4, 0.56],
    bonnet: { from: 0.12, nose: 0.58, half: 0.7 },
    lid: { low: 0.62, half: 0.68 },
    headlamp: line('0.5 0.62, 0.72 0.6, 1.08 0.635, 1.34 0.74, 1.3 0.775, 1 0.765, 0.7 0.73, 0.5 0.685'),
    beams: line('0.72 0.665 0.034, 0.94 0.69 0.034'),
    strips: [line('0.54 0.636, 0.72 0.618, 1.06 0.652, 1.27 0.74'), line('1.24 0.762, 1 0.748')],
    taillamp: line('0.56 0.86, 0.6 0.77, 0.95 0.75, 1.2 0.8, 1.26 0.93, 1.12 0.97, 0.9 0.955, 0.6 0.91'),
    tails: [line('0.6 0.87, 0.63 0.79, 0.94 0.77, 1.15 0.81, 1.2 0.91, 1.1 0.95, 0.9 0.935')],
    brakes: [line('0.86 0.86, 1.08 0.88')],
    turns: [line('0.88 0.81, 1.02 0.82')],
    reverses: [line('0.68 0.83, 0.78 0.84')],
    grille: line('0 0.665, 0.45 0.66, 0.46 0.625, 0 0.62'),
    intake: line('0 0.42, 0.5 0.42, 0.6 0.28, 0 0.27'),
    vent: line('0.8 0.46, 1.06 0.48, 1.03 0.33, 0.86 0.3'),
    diffuser: [0.6, 0.4],
    plate: { front: 0.52, rear: 0.79 },
    glass: { pillar: [3.42, 3.2], low: 0.15 },
    rearGlass: { low: 0.16, high: 0.86, post: 0.1 },
    handles: line('2.08 0.85, 2.96 0.87'),
    fin: 0.8,
    highBrake: [1.36, 0.3],
  },
  mirrors: { foot: [1.52, 0.975, 0.79] },
  seats: { hip: 0.5, front: 2.2, rear: 2.96, dash: 1.62, dashTop: 0.96, aside: 0.34 },
  rim: { spokes: 7, thick: 0.13 },
  tread: 0.2,
};

const saloon = {
  form: {
    length: 4.68,
    width: 1.83,
    foot: line('0 0.24, 0.3 0.2, 0.75 0.185, 3.9 0.19, 4.4 0.25, 4.68 0.33'),
    deck: line('0 0.68, 0.3 0.76, 0.8 0.86, 1.5 0.925, 2.6 0.955, 3.8 0.995, 4.4 1.005, 4.68 0.985'),
    crown: line('0 0.03, 0.7 0.06, 1.4 0.075, 2.4 0.04, 3.9 0.06, 4.68 0.055'),
    plan: line('0 0.955, 0.8 0.992, 1.6 0.985, 2.6 0.985, 3.6 1, 4.3 0.975, 4.68 0.94'),
    front: { face: line('0 0.09, 0.12 0.03, 0.35 0, 0.62 0.015, 0.85 0.05, 1 0.1'), bow: 0.34, power: 2.7 },
    rear: { face: line('0 0.13, 0.15 0.04, 0.4 0, 0.62 0.03, 0.8 0.07, 1 0.04'), bow: 0.24, power: 2.9 },
    tuck: 0.075,
    lean: 0.03,
    waist: 0.6,
    creases: [
      { at: 0.79, out: 0.016, up: 0.16, down: 0.4, over: line('0.4 0, 0.9 0.7, 1.6 1, 4.1 1, 4.6 0.3') },
      { at: 0.2, out: 0.018, up: 0.3, down: 0.12, over: line('1 0, 1.5 0.5, 2.8 1, 3.4 0.6') },
    ],
    ridge: { x: 0.56, out: 0.016, narrow: 0.14 },
    axles: [0.82, 3.66],
    radius: 0.33,
    arch: 0.045,
  },
  cabin: {
    screen: [1.36, 2.12],
    back: [4.12, 3.32],
    roof: line('1.36 1.3, 2.12 1.395, 2.65 1.44, 3.2 1.415, 3.6 1.345, 4.12 1.22'),
    lean: 0.2,
    plan: line('1.3 0.94, 2 1, 2.7 1, 3.4 0.965, 4.15 0.86'),
    bow: [0.2, 0.16],
  },
  drawn: {
    doors: [1.44, 2.46, 3.42],
    cover: [0.42, 0.6],
    bonnet: { from: 0.1, nose: 0.6, half: 0.74 },
    lid: { low: 0.6, half: 0.62 },
    headlamp: line('0.5 0.6, 0.8 0.585, 1.18 0.625, 1.5 0.715, 1.46 0.735, 1.12 0.705, 0.8 0.672, 0.5 0.655'),
    beams: line('0.86 0.63 0.027, 1 0.642 0.027'),
    strips: [line('0.55 0.614, 0.8 0.6, 1.15 0.638, 1.42 0.71')],
    taillamp: line('0.5 0.79, 0.82 0.765, 1.25 0.8, 1.42 0.885, 1.2 0.905, 0.5 0.875'),
    tails: [line('0.53 0.805, 0.82 0.785, 1.2 0.815, 1.34 0.875'), line('0.53 0.862, 1.15 0.89')],
    brakes: [line('0.9 0.84, 1.15 0.852')],
    turns: [line('0.76 0.835, 0.84 0.838')],
    reverses: [line('0.54 0.833, 0.61 0.833')],
    grille: line('0 0.655, 0.43 0.645, 0.46 0.6, 0.38 0.545, 0 0.54'),
    intake: line('0 0.375, 0.56 0.375, 0.62 0.29, 0 0.275'),
    vent: line('0.86 0.45, 1.12 0.47, 1.1 0.34, 0.9 0.3'),
    diffuser: [0.62, 0.4],
    plate: { front: 0.455, rear: 0.7 },
    glass: { pillar: [3.78, 3.44], quarter: 3.36, bright: true },
    handles: line('2.28 0.83, 3.26 0.845'),
    fin: 0.75,
    pipes: [[0.56, 0.31, 0.032]],
  },
  mirrors: { foot: [1.72, 0.95, 0.83] },
  seats: { hip: 0.47, front: 2.42, rear: 3.2, dash: 1.86, dashTop: 0.95 },
  rim: { spokes: 5, split: 0.42 },
  tread: 0.215,
};

const estate = {
  ...saloon,
  form: {
    ...saloon.form,
    length: 4.7,
    deck: line('0 0.69, 0.3 0.77, 0.8 0.865, 1.5 0.93, 2.6 0.96, 3.8 1, 4.4 1.01, 4.7 0.99'),
    crown: line('0 0.03, 0.7 0.06, 1.4 0.075, 2.4 0.04, 4.7 0.03'),
    plan: line('0 0.955, 0.8 0.992, 1.6 0.985, 2.6 0.985, 3.6 1, 4.3 0.985, 4.7 0.955'),
    rear: { face: line('0 0.13, 0.15 0.04, 0.4 0, 0.62 0.03, 0.8 0.06, 1 0.07'), bow: 0.22, power: 2.9 },
  },
  cabin: {
    screen: [1.36, 2.1],
    back: [4.64, 4.12],
    roof: line('1.36 1.31, 2.1 1.405, 2.65 1.455, 3.4 1.45, 4.1 1.405, 4.64 1.33'),
    lean: 0.19,
    plan: line('1.3 0.94, 2 1, 2.7 1, 3.8 0.985, 4.65 0.93'),
    bow: [0.2, 0.16],
  },
  drawn: {
    ...saloon.drawn,
    lid: { low: 0.6, half: 0.68 },
    headlamp: line('0.5 0.615, 0.8 0.59, 1.18 0.625, 1.46 0.72, 1.42 0.752, 1.12 0.728, 0.8 0.695, 0.5 0.668'),
    beams: line('0.72 0.642 0.03, 0.96 0.664 0.03'),
    strips: [line('0.54 0.65, 0.8 0.676, 1.12 0.708, 1.4 0.733'), line('1.3 0.68, 1.4 0.733')],
    taillamp: line('0.46 0.86, 0.5 0.79, 0.9 0.765, 1.28 0.8, 1.4 0.93, 1.24 0.965, 0.9 0.925'),
    tails: [line('0.5 0.845, 0.54 0.805, 0.9 0.785, 1.24 0.815, 1.32 0.92, 1.2 0.945, 0.92 0.905')],
    brakes: [line('0.9 0.85, 1.16 0.87')],
    turns: [line('0.72 0.835, 0.84 0.84')],
    reverses: [line('0.57 0.828, 0.65 0.83')],
    grille: line('0 0.65, 0.42 0.64, 0.47 0.56, 0.4 0.5, 0 0.49'),
    plate: { front: 0.42, rear: 0.78 },
    glass: { pillar: [4.24, 3.98], quarter: 3.42, bright: true },
    rearGlass: { low: 0.15, high: 0.87, post: 0.1 },
    pipes: null,
    fin: 0.85,
    rails: [-0.42, 0.9, true],
    highBrake: [1.37, 0.32],
  },
  rim: { spokes: 10, thick: 0.1 },
};

const tall = {
  form: {
    length: 4.5,
    width: 1.86,
    foot: line('0 0.33, 0.3 0.27, 0.75 0.245, 3.7 0.25, 4.2 0.33, 4.5 0.43'),
    deck: line('0 0.88, 0.25 0.97, 0.7 1.045, 1.3 1.085, 2.4 1.1, 3.7 1.14, 4.5 1.12'),
    crown: line('0 0.03, 0.6 0.055, 1.25 0.065, 2.4 0.04, 4.5 0.03'),
    plan: line('0 0.965, 0.8 1, 1.6 0.985, 2.6 0.985, 3.6 1, 4.2 0.985, 4.5 0.96'),
    front: { face: line('0 0.12, 0.14 0.04, 0.34 0, 0.65 0.01, 0.86 0.05, 1 0.12'), bow: 0.3, power: 2.9 },
    rear: { face: line('0 0.15, 0.16 0.04, 0.38 0, 0.6 0.03, 0.8 0.06, 1 0.08'), bow: 0.2, power: 3 },
    tuck: 0.06,
    lean: 0.035,
    waist: 0.62,
    creases: [
      { at: 0.8, out: 0.018, up: 0.16, down: 0.36, over: line('0.4 0.2, 0.9 0.9, 1.6 1, 4 1, 4.4 0.4') },
      { at: 0.24, out: 0.022, up: 0.3, down: 0.12, over: line('1 0, 1.5 0.6, 2.7 1, 3.2 0.5') },
    ],
    ridge: { x: 0.55, out: 0.018, narrow: 0.1 },
    axles: [0.88, 3.56],
    radius: 0.36,
    arch: 0.055,
    flare: 0.018,
    round: [0.055, 0.05, 0.07],
  },
  cabin: {
    screen: [1.24, 1.94],
    back: [4.44, 4.0],
    roof: line('1.24 1.5, 1.94 1.605, 2.5 1.652, 3.3 1.64, 3.95 1.59, 4.44 1.51'),
    lean: 0.185,
    plan: line('1.2 0.95, 1.9 1, 2.6 1, 3.6 0.985, 4.45 0.93'),
    bow: [0.19, 0.15],
  },
  drawn: {
    doors: [1.36, 2.38, 3.3],
    cover: [0.44, 0.6],
    bonnet: { from: 0.12, nose: 0.62, half: 0.75 },
    lid: { low: 0.72, half: 0.7 },
    headlamp: line('0.52 0.79, 0.8 0.78, 1.14 0.8, 1.42 0.88, 1.38 0.91, 1.1 0.89, 0.8 0.865, 0.52 0.855'),
    beams: line('0.72 0.822 0.028, 0.88 0.83 0.028, 1.04 0.838 0.028'),
    strips: [line('0.56 0.844, 0.8 0.852, 1.1 0.876, 1.36 0.897'), line('0.56 0.844, 0.56 0.806')],
    taillamp: line('0.42 0.97, 0.45 0.9, 0.9 0.885, 1.24 0.92, 1.36 1.03, 1.2 1.055, 0.9 1.0'),
    tails: [line('0.47 0.935, 0.9 0.945, 1.28 1.02'), line('0.94 0.905, 1.2 0.94, 1.28 1.02')],
    brakes: [line('0.9 0.97, 1.18 1.015')],
    turns: [line('0.7 0.918, 0.84 0.915')],
    reverses: [line('0.53 0.91, 0.62 0.908')],
    grille: line('0 0.85, 0.46 0.84, 0.5 0.76, 0.4 0.62, 0 0.61'),
    intake: line('0 0.47, 0.55 0.47, 0.62 0.38, 0 0.365'),
    vent: line('0.86 0.63, 1.12 0.65, 1.1 0.5, 0.9 0.46'),
    diffuser: [0.72, 0.53],
    clad: 0.1,
    plate: { front: 0.545, rear: 0.82 },
    glass: { pillar: [3.98, 3.72], quarter: 3.3 },
    rearGlass: { low: 0.16, high: 0.86, post: 0.11 },
    handles: line('2.2 0.99, 3.12 1.01'),
    fin: 0.85,
    rails: [-0.4, 0.88, false],
    highBrake: [1.56, 0.34],
  },
  mirrors: { foot: [1.6, 1.095, 0.85] },
  seats: { hip: 0.66, front: 2.32, rear: 3.12, dash: 1.76, dashTop: 1.1 },
  rim: { spokes: 5, thick: 0.2, dish: 0.03 },
  tread: 0.235,
};

const taxi = { ...saloon, drawn: { ...saloon.drawn, roofSign: -0.25, fin: null, pipes: null }, rim: { spokes: 9, thick: 0.12 } };

const tallTaxi = { ...tall, drawn: { ...tall.drawn, roofSign: -0.2, fin: null, rails: null }, rim: { spokes: 9, thick: 0.12 } };

/** The engine's cars, by name ({@link geometry/vehicles/vehicle-kinds!VehicleKind}). */
export const CARS = Object.freeze({
  hatch: {
    title: 'Hatchback',
    recipe: motorRecipe(hatch),
    paint: 'car',
    street: { length: 4.06, width: 1.75, gains: 2.2, brakes: 2.6, pace: 13.5, often: 5, parks: true },
  },
  saloon: {
    title: 'Saloon car',
    recipe: motorRecipe(saloon),
    paint: 'car',
    street: { length: 4.68, width: 1.83, gains: 2.3, brakes: 2.6, pace: 13.9, often: 4, parks: true },
  },
  estate: {
    title: 'Estate car',
    recipe: motorRecipe(estate),
    paint: 'car',
    street: { length: 4.7, width: 1.83, gains: 2.2, brakes: 2.6, pace: 13.5, often: 3, parks: true },
  },
  tall: {
    title: 'Tall family car',
    recipe: motorRecipe(tall),
    paint: 'car',
    street: { length: 4.5, width: 1.86, gains: 2.2, brakes: 2.6, pace: 13.6, often: 4, parks: true },
  },
  taxi: {
    title: 'Taxi',
    recipe: motorRecipe(taxi),
    paint: 'taxi',
    street: { length: 4.68, width: 1.83, gains: 2.4, brakes: 2.8, pace: 13.9, often: 1.6 },
  },
  tallTaxi: {
    title: 'Tall taxi',
    recipe: motorRecipe(tallTaxi),
    paint: 'taxi',
    street: { length: 4.5, width: 1.86, gains: 2.3, brakes: 2.7, pace: 13.6, often: 1 },
    asked: true,
  },
});
