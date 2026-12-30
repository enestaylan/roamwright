/**
 * The flag of the republic as figures for a cloth: a white crescent open to the fly and a star with one point towards the hoist, in the shares the law
 * of 1983 tells (the crescent's outer ring half the hoist across, its inner one 0.4, the star's 0.25).
 *
 * @module
 */
const WHITE = 0xf6f4ef,
  RED = 0xc4202b,
  ring = (count, at) => Array.from({ length: count }, (_, i) => at(i / (count - 1))),
  // where the two rings meet, as an angle at the middle of each
  APART = 0.0625,
  [OUTER, INNER] = [0.25, 0.2],
  MEET = (OUTER ** 2 - INNER ** 2 + APART ** 2) / (2 * APART),
  [WIDE, NARROW] = [Math.acos(MEET / OUTER), Math.acos((MEET - APART) / INNER)];

// Shares of the hoist, x to the fly and y down, about the middle of the outer ring and of the star.
const CRESCENT = [
    ...ring(25, t => WIDE + t * 2 * (Math.PI - WIDE)).map(a => [Math.cos(a) * OUTER, Math.sin(a) * OUTER]),
    ...ring(21, t => 2 * Math.PI - NARROW - t * 2 * (Math.PI - NARROW))
      .slice(1, -1)
      .map(a => [APART + Math.cos(a) * INNER, Math.sin(a) * INNER]),
  ],
  STAR = Array.from({ length: 10 }, (_, i) => {
    const a = Math.PI + (i * Math.PI) / 5,
      out = i % 2 ? 0.125 * 0.382 : 0.125;
    return [Math.cos(a) * out, Math.sin(a) * out];
  }),
  STAR_AT = 0.8208;

/** Flown from a pole: what `flagpole` is told, `high` metres of its hoist. */
export const flown = high => ({
  cloth: RED,
  flag: {
    ...{ high, long: high * 1.5 },
    figures: [
      { outline: CRESCENT.map(([x, y]) => [x * high, y * high]), at: [0.5 / 1.5, 0.5], color: WHITE },
      { outline: STAR.map(([x, y]) => [x * high, y * high]), at: [STAR_AT / 1.5, 0.5], color: WHITE },
    ],
  },
});

/** Hanging still on a stand indoors, its fly down: what `standingFlag` is told. The cloth widens downward, so its figures are drawn narrower than they are seen. */
export const hung = {
  cloth: RED,
  figures: [
    { outline: CRESCENT.map(([x, y]) => [-y * 0.3, x * 0.78]), at: [0.5, 0.36], color: WHITE },
    { outline: STAR.map(([x, y]) => [-y * 0.32, x * 0.95]), at: [0.5, 0.6], color: WHITE },
  ],
};
