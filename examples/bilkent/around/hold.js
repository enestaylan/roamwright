/**
 * How far the campus's own land goes and the country round it: known to the page and to its workers.
 * @module
 */
const OWN = 640; // metres from the square to each side

/** The square the campus's own land fills, where the far land ends, its haze and how far one sees, all in metres, and the colour in which both lands meet. */
export const COUNTRY = Object.freeze({
  hole: Object.freeze({ x0: -OWN, z0: -OWN, x1: OWN, z1: OWN }),
  reach: 12800,
  softBorder: 45, // before the end of the walk, which nobody runs against
  colour: 0x858a4d, // of the campus's own land at its edge
  rim: 24000, // where its haze closes: past the last hills
  sees: 13000, // metres, by a clear summer's day
});
