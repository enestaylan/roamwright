/**
 * How far the campus's own land goes and the country round it: known to the page and to its workers.
 * @module
 */
const OWN = 640; // metres from the square to each side

/** The square the campus's own land fills, where the far land ends, its haze and how far one sees, all in metres, and the colour in which both lands meet. */
export const COUNTRY = Object.freeze({
  hole: Object.freeze({ x0: -OWN, z0: -OWN, x1: OWN, z1: OWN }),
  reach: 12800,
  walk: 470, // metres from the square to each side: the end of the walk
  softBorder: 45, // before it, so that nobody runs against it
  colour: 0x888a51, // of the campus's own land at its edge
  rim: 24000, // where its haze closes: past the last hills
  sees: 13000, // metres, by a clear summer's day
});
