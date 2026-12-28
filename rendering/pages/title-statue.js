/**
 * A statue on a title's picture: someone in a coat on a stepped plinth, with shoulders, arms and legs in a person's proportions, and, where
 * asked for, a pillar with books beside them under one hand.
 *
 * @level page
 * @module
 */
import { box, modelled, rect, round, shape } from './title-shapes.js';

/** What a statue is unless its row says otherwise; the sizes as shares of the picture's measure. */
export const STATUE_ROW = Object.freeze({
  ...{ x: 0.5, high: 0.12, foot: 0.004, plinth: 0.36, pillar: 0 },
  ...{ stone: '#cfc6b6', figure: '#5d5a52', shirt: '#7c786c' },
});

// One side of the figure from the foot up, the other is its mirror: `[across, up]`, of its height.
const LEG = [[0.012, 0.02], [0.018, 0.46], [0.108, 0.46], [0.098, 0.02]], // prettier-ignore
  SHOE = [[0.008, 0], [0.012, 0.028], [0.1, 0.028], [0.122, 0.008], [0.12, 0]], // prettier-ignore
  COAT = [[0, 0.4], [0.122, 0.4], [0.112, 0.56], [0.118, 0.7], [0.142, 0.795], [0.12, 0.832], [0.045, 0.86], [0, 0.86]], // prettier-ignore
  HANGING = [[0.108, 0.8], [0.148, 0.79], [0.17, 0.62], [0.162, 0.44], [0.122, 0.44], [0.122, 0.62]], // prettier-ignore
  RESTING = [[0.108, 0.8], [0.148, 0.79], [0.208, 0.645], [0.262, 0.572], [0.238, 0.536], [0.16, 0.6]]; // prettier-ignore

/**
 * Draws it.
 *
 * @param {object} frame The picture's: `pen`, `size`, `width`, `groundAt`, `light`.
 * @param {typeof STATUE_ROW} row
 */
export function paintStatue({ pen, size, width, groundAt, light }, row) {
  const x = row.x * width,
    y = groundAt(x) + size * row.foot,
    high = row.high * size,
    plinth = high * row.plinth,
    tall = high - plinth,
    half = tall * (row.pillar ? 0.34 : 0.24);
  const block = (wide, top, bottom) => {
    rect(pen, [x - wide, y - top, wide * 2, top - bottom], row.stone);
    modelled(pen, box(x - wide, y - top, wide * 2, top - bottom), light, [x - wide, x + wide]);
  };
  block(half * 1.7, plinth * 0.12, 0);
  block(half * 1.36, plinth * 0.24, plinth * 0.12);
  block(half, plinth * 0.93, plinth * 0.24);
  block(half * 1.1, plinth, plinth * 0.93);

  const stand = y - plinth,
    side = (corners, way) => corners.map(([across, up]) => [x + way * across * tall, stand - up * tall]),
    lay = (corners, way, colour = row.figure) => shape(pen, side(corners, way), colour);
  if (row.pillar) {
    const [at, wide, top] = [x - tall * 0.25, tall * 0.085, tall * row.pillar];
    rect(pen, [at - wide, stand - top, wide * 2, top], row.figure);
    rect(pen, [at - wide * 1.12, stand - top - tall * 0.026, wide * 2.24, tall * 0.026], row.shirt); // two books on it
    rect(pen, [at - wide * 0.95, stand - top - tall * 0.048, wide * 1.9, tall * 0.022], row.figure);
    modelled(pen, box(at - wide, stand - top, wide * 2, top), light, [at - wide, at + wide]);
  }
  for (const way of [-1, 1]) {
    lay(LEG, way);
    lay(SHOE, way);
    lay(COAT, way);
    lay(way < 0 && row.pillar ? RESTING : HANGING, way);
  }
  // the shirt between the lapels, the neck and the head
  shape(pen, [[-0.035, 0.855], [0, 0.66], [0.035, 0.855]].map(([across, up]) => [x + across * tall, stand - up * tall]), row.shirt); // prettier-ignore
  rect(pen, [x - tall * 0.03, stand - tall * 0.885, tall * 0.06, tall * 0.05], row.figure);
  round(pen, [x, stand - tall * 0.932, tall * 0.05, tall * 0.066], row.figure);
  round(pen, [x - tall * 0.016, stand - tall * 0.936, tall * 0.026, tall * 0.045], light.lit);
  for (const way of [-1, 1]) for (const part of [COAT, LEG]) modelled(pen, side(part, way), light, [x - tall * 0.16, x + tall * 0.16]);
}
