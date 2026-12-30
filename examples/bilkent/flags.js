/**
 * The flag of the republic as figures for a cloth: a white crescent open to the fly and a star with one point towards the hoist, in the shares the law
 * of 1983 tells (the crescent's outer ring half the hoist across, its inner one 0.4, the star's 0.25).
 *
 * @module
 */
import { FIGURES } from 'roamwright/geometry/props/cloth-sheet.js';

// Shares of the hoist, x to the fly and y down.
const WHITE = 0xf6f4ef,
  RED = 0xc4202b,
  CRESCENT = FIGURES.lune({ wide: 0.5, high: 0.5, inner: 0.8, offset: 0.0625 }),
  STAR = FIGURES.star({ wide: 0.25, high: 0.25, first: Math.PI, inner: 0.382 }),
  HOIST = 1.6;
const onPole = (outline, fromPole) => ({
  outline: outline.map(([x, y]) => [x * HOIST, y * HOIST]),
  at: [fromPole / 1.5, 0.5],
  color: WHITE,
});

/** The flag outside the rectorate, flown from its pole. */
export const flown = {
  cloth: RED,
  flag: { high: HOIST, long: HOIST * 1.5, figures: [onPole(CRESCENT, 0.5), onPole(STAR, 0.8208)] },
};

/** Hanging still on a stand indoors, its fly down: what `standingFlag` is told. The cloth widens downward, so its figures are drawn narrower than they are seen. */
export const hung = {
  cloth: RED,
  figures: [
    { outline: CRESCENT.map(([x, y]) => [-y * 0.3, x * 0.78]), at: [0.5, 0.36], color: WHITE },
    { outline: STAR.map(([x, y]) => [-y * 0.32, x * 0.95]), at: [0.5, 0.6], color: WHITE },
  ],
};
