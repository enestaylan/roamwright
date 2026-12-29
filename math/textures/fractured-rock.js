/**
 * The tile of a broken rock face: what a hammer or a frost leaves. Flat facets of many sizes meet in creases, ledges run a little way along
 * the bed and die out, and the odd crease between two facets stands open; nowhere is there a net of lines drawn over something smooth. It holds how the face slopes rather
 * than how high it stands, so that a surface can be lit by it at any distance: far off, the card's own smaller copies of the tile average
 * the slopes away instead of turning them into a stipple.
 *
 * ```js
 * const pixels = fillPixels({ size: 64, make: fracturedRock({ noise: createNoise(7), hash2: createHash(7) }) });
 * ```
 *
 * @level matter
 * @need freshly broken rock, with flat faces, ledges and cracks
 * @module
 */
import { clamp, sstep } from '../numbers/scalar.js';

/** The steepest slope the tile can hold, up or down, in tile sides of rise to a side of run. */
export const STEEPEST = 1.6;

// The facets a face has broken to, broad and small: how many to a side of the tile (fewer up it than along it would lie on edge), how
// far each may lean, how strongly it is hollowed (as little as keeps it in its place: more makes cushions), and how much deeper one may
// lie than another, which is what makes them unlike in size (tile sides).
const FACETS = [
  { across: 5, up: 7, lean: 0.72, hollow: 0.98, deep: 0.03, seed: 2101 },
  { across: 13, up: 19, lean: 0.5, hollow: 2.5, deep: 0.008, seed: 2131 },
];
const REACH = 2; // how many facets off one may still show
const OPEN_EDGES = 0.11; // how many of the creases between broad facets stand open as cracks

/**
 * Makes the tile's fill, for `fillPixels` (surface-textures.js).
 *
 * @param {object} o
 * @param {{ tfbm: Function, tnoise: Function }} o.noise Seeded noise that repeats over the tile.
 * @param {(x: number, y: number, seed: number) => number} o.hash2 A seeded hash.
 * @returns {() => (u: number, v: number, out: number[]) => void} For the place (u, v) it writes the slope along u and along v (128 is
 *   level, 0 and 255 are {@link STEEPEST}) and the stone's own tone, 128 on the average and darker in its cracks.
 */
export const fracturedRock =
  ({ noise: { tfbm, tnoise }, hash2 }) =>
  () => {
    // The face as the lowest of many leaning planes, each a little hollowed: two neighbours meet in a crease, and neither has an outline.
    // `edge` is how near the crease is (tile sides of height between the two), `pair` a lot for the two that meet there.
    const edge = { near: 0, pair: 0 };
    const faceted = (u, v, { across, up, lean, hollow, deep, seed }) => {
      const column = Math.floor(u * across),
        row = Math.floor(v * up);
      let first = Infinity,
        second = Infinity,
        one = 0,
        two = 0;
      for (let j = -REACH; j <= REACH; j++)
        for (let i = -REACH; i <= REACH; i++) {
          const kx = (((column + i) % across) + across) % across,
            ky = (((row + j) % up) + up) % up,
            du = u - (column + i + hash2(kx, ky, seed)) / across,
            dv = v - (row + j + hash2(kx, ky, seed + 1)) / up,
            h =
              deep * hash2(kx, ky, seed + 2) +
              lean * ((hash2(kx, ky, seed + 3) - 0.5) * du + (hash2(kx, ky, seed + 4) - 0.5) * dv) +
              hollow * (du * du + dv * dv * 2.2);
          if (h < first) [second, two, first, one] = [first, one, h, kx * 61 + ky];
          else if (h < second) [second, two] = [h, kx * 61 + ky];
        }
      edge.near = second - first;
      edge.pair = hash2(Math.min(one, two), Math.max(one, two), seed + 6);
      return first;
    };
    let crack = 0;
    const height = (u, v) => {
      const worn = sstep(0.4, 0.62, tfbm(u, v, 3, 3, 2155)), // where weather has rounded the small flakes off
        slow = tfbm(u, v, 3, 3, 2151) - 0.5,
        bed = v + 0.05 * slow,
        // an edge is ragged, as nothing in stone is ruled, but it does not wind
        fu = u + 0.03 * slow + 0.04 * (tfbm(u, v, 11, 5, 2153) - 0.5),
        fv = v + 0.035 * (tfbm(u, v, 13, 5, 2154) - 0.5),
        broad = faceted(fu, fv, FACETS[0]);
      // a crack gapes at one place, closes at the next and runs out
      const gape = edge.pair < OPEN_EDGES ? sstep(0.44, 0.7, tfbm(u, v, 9, 3, 2165)) : 0;
      crack = gape ? (1 - sstep(0.0008 * gape, 0.0003 + 0.0026 * gape, edge.near)) * Math.min(1, 2.5 * gape) : 0;
      let h = broad + 0.65 * (1 - 0.85 * worn) * faceted(fu, fv, FACETS[1]);
      h += 0.05 * (tfbm(u, v, 5, 5, 2152) - 0.5) + 0.0035 * tfbm(u, v, 41, 3, 2161) + 0.0011 * tnoise(u * 150, v * 150, 150, 2162);
      // ledges: the face steps out by a little under some beds, for a part of their length
      const run = sstep(0.5, 0.64, tfbm(u, v, 4, 2, 2163)),
        step = bed * 5 + 0.9 * (tfbm(u, v, 3, 6, 2164) - 0.5);
      h += 0.018 * run * (sstep(0.86, 1, step - Math.floor(step)) - (step - Math.floor(step)));
      return h - 0.007 * crack;
    };
    const E = 1 / 700; // tile sides

    return (u, v, out) => {
      const h = height(u, v),
        open = crack,
        su = (height(u + E, v) - h) / E,
        sv = (height(u, v + E) - h) / E,
        broad = tfbm(u, v, 4, 5, 2156) - 0.5,
        crystal = tnoise(u * 190, v * 190, 190, 2157) - 0.5,
        speck = tfbm(u, v, 61, 2, 2158) - 0.5;
      out[0] = clamp(127.5 * (1 + su / STEEPEST), 0, 255);
      out[1] = clamp(127.5 * (1 + sv / STEEPEST), 0, 255);
      out[2] = clamp((130 + 70 * broad + 18 * crystal + 40 * speck) * (1 - 0.55 * open), 0, 255);
    };
  };
