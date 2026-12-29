/**
 * Boats far off on a title's water (the `boats` of `TITLE_LAYERS`), each drawn once from the side on a canvas of its own: a lateen under
 * sail, a galley with its oars, a ferry with her decks, a rowing boat.
 *
 * ```js
 * const boat = paintBoat(120, mulberry32(4), { form: 'lateen', hulls: ['#4a3626', '#a03c2c'], sails: ['#f0e4cc', '#c8b48c'] });
 * ```
 *
 * @level page
 * @need a sail or a galley far out on a title's water
 * @module
 */
import { createCanvasSprite } from './title-backdrop-sprites.js';

function shape(pen, corners, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  corners.forEach(([x, y], i) => (i ? pen.lineTo(x, y) : pen.moveTo(x, y)));
  pen.closePath();
  pen.fill();
}

// A hull from its stern, at the left, to its stem, both rising out of the water.
function hull(pen, wide, water, deep, sheer, colour) {
  pen.fillStyle = colour;
  pen.beginPath();
  pen.moveTo(wide * 0.04, water - deep - sheer);
  pen.quadraticCurveTo(wide * 0.45, water - deep + sheer * 0.3, wide * 0.97, water - deep - sheer * 1.25);
  pen.quadraticCurveTo(wide * 0.9, water, wide * 0.78, water);
  pen.lineTo(wide * 0.16, water);
  pen.quadraticCurveTo(wide * 0.07, water, wide * 0.04, water - deep - sheer);
  pen.fill();
}

// A three-cornered sail on a long slanting yard, full of wind.
function lateen(pen, [x, foot], tall, [sail, shade], spar) {
  shape(pen, [[x - tall * 0.012, foot], [x - tall * 0.012, foot - tall * 0.8], [x + tall * 0.012, foot - tall * 0.8], [x + tall * 0.012, foot]], spar); // prettier-ignore
  const [low, peak, clew] = [
    [x + tall * 0.34, foot - tall * 0.16],
    [x - tall * 0.2, foot - tall],
    [x - tall * 0.42, foot - tall * 0.2],
  ];
  for (const [colour, belly] of [
    [sail, 0.16],
    [shade, 0.02],
  ]) {
    // prettier-ignore
    pen.fillStyle = colour;
    pen.beginPath();
    pen.moveTo(...low);
    pen.lineTo(...peak);
    pen.quadraticCurveTo(x - tall * (0.32 + belly), foot - tall * 0.55, ...clew);
    pen.quadraticCurveTo(x - tall * 0.02, foot - tall * (0.2 - belly * 0.4), ...low);
    if (colour === shade) pen.quadraticCurveTo(x + tall * 0.02, foot - tall * 0.6, ...peak);
    pen.fill();
  }
  pen.strokeStyle = spar;
  pen.lineWidth = Math.max(1, tall * 0.016);
  pen.beginPath();
  pen.moveTo(...low);
  pen.lineTo(...peak);
  pen.stroke();
}

const FORMS = {
  lateen(pen, wide, high, { hulls, sails, spar }, random) {
    const water = high * 0.94;
    if (random() < 0.5) lateen(pen, [wide * 0.72, water - high * 0.1], high * 0.52, sails, spar);
    lateen(pen, [wide * 0.46, water - high * 0.08], high * 0.8, sails, spar);
    hull(pen, wide, water, high * 0.1, high * 0.05, hulls[0]);
  },
  galley(pen, wide, high, { hulls, sails, spar }) {
    const water = high * 0.9;
    lateen(pen, [wide * 0.42, water - high * 0.06], high * 0.6, sails, spar);
    hull(pen, wide, water, high * 0.075, high * 0.045, hulls[0]);
    shape(pen, [[wide * 0.05, water - high * 0.1], [wide * 0.07, water - high * 0.22], [wide * 0.2, water - high * 0.2], [wide * 0.21, water - high * 0.09]], hulls[1]); // prettier-ignore
    pen.strokeStyle = spar;
    pen.lineWidth = Math.max(0.6, wide * 0.003);
    for (let i = 0; i < 17; i++) {
      const x = wide * (0.25 + i * 0.032);
      pen.beginPath();
      pen.moveTo(x, water - high * 0.06);
      pen.lineTo(x - wide * 0.035, water + high * 0.05);
      pen.stroke();
    }
  },
  ferry(pen, wide, high, { hulls, decks, glass, funnel }) {
    const water = high * 0.95,
      [low, tall] = [water - high * 0.24, high * 0.17];
    shape(pen, [[wide * 0.03, low], [wide * 0.98, low - high * 0.03], [wide * 0.91, water], [wide * 0.08, water]], hulls[0]); // prettier-ignore
    pen.fillStyle = hulls[1];
    pen.fillRect(wide * 0.05, low + high * 0.02, wide * 0.89, high * 0.035);
    for (const [from, to, deck] of [
      [0.07, 0.9, 0],
      [0.13, 0.82, 1],
      [0.6, 0.74, 2],
    ]) {
      // prettier-ignore
      const y = low - tall * (deck + 1);
      pen.fillStyle = decks;
      pen.fillRect(wide * from, y, wide * (to - from), tall);
      pen.fillStyle = glass;
      const count = Math.round((to - from) / 0.045);
      for (let i = 0; i < count; i++) pen.fillRect(wide * (from + 0.014 + i * 0.045), y + tall * 0.28, wide * 0.027, tall * 0.42);
      pen.fillStyle = decks;
      pen.fillRect(wide * (from - 0.015), y - tall * 0.08, wide * (to - from + 0.03), tall * 0.14);
    }
    shape(pen, [[wide * 0.4, low - tall * 2], [wide * 0.41, low - tall * 3.3], [wide * 0.49, low - tall * 3.3], [wide * 0.51, low - tall * 2]], funnel[0]); // prettier-ignore
    pen.fillStyle = funnel[1];
    pen.fillRect(wide * 0.408, low - tall * 3, wide * 0.087, tall * 0.34);
  },
  row(pen, wide, high, { hulls, spar }) {
    const water = high * 0.8;
    hull(pen, wide, water, high * 0.13, high * 0.1, hulls[0]);
    pen.fillStyle = spar;
    pen.fillRect(wide * 0.42, water - high * 0.42, wide * 0.09, high * 0.28);
    pen.beginPath();
    pen.arc(wide * 0.465, water - high * 0.48, wide * 0.035, 0, Math.PI * 2);
    pen.fill();
    pen.strokeStyle = spar;
    pen.lineWidth = Math.max(0.8, wide * 0.014);
    pen.beginPath();
    pen.moveTo(wide * 0.48, water - high * 0.28);
    pen.lineTo(wide * 0.2, water + high * 0.05);
    pen.stroke();
  },
};
const HIGH = { lateen: 1.05, galley: 0.6, ferry: 0.36, row: 0.4 }; // shares of a boat's length

/**
 * Draws one boat.
 *
 * @param {number} wide Its length, pixels.
 * @param {() => number} random Its random stream.
 * @param {object} row
 * @param {'lateen' | 'galley' | 'ferry' | 'row'} row.form
 * @param {string[]} row.hulls The hull's colour and that of its stripe or its cabin.
 * @param {string[]} row.sails A sail's colour in the light and the shade laid over it.
 * @param {string} row.spar Of masts, oars and whoever rows.
 * @param {string} row.decks Of a ferry's decks, `glass` of her windows, and `funnel`, its colour and its band's.
 * @param {string} row.glass
 * @param {string[]} row.funnel
 * @param {Function} [row.createSprite] Makes the canvas: `(width, height, paint)`.
 * @returns {HTMLCanvasElement} It floats a little over its lower edge.
 */
export function paintBoat(wide, random, { form, createSprite = createCanvasSprite, ...colours }) {
  if (!FORMS[form]) throw new TypeError(`title: there is no boat "${form}", only: ${Object.keys(FORMS).join(', ')}`);
  return createSprite(wide, wide * HIGH[form], (pen, across, high) => FORMS[form](pen, across, high, colours, random));
}
