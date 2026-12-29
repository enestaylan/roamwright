/**
 * A picture fired on square tiles: the grout between them, a glaze that thins towards each tile's edge, no two tiles quite one
 * colour, crazing, chipped corners and lost faces that show the clay, grime low down and streaks where rain runs. Worker-safe.
 *
 * ```js
 * const picture = createOutlinedPainting({ width: 128, height: 128 });
 * picture.ellipse(64, 64, 40, 30, { colour: [40, 90, 160] });
 * const tiles = glazedTiles(picture, { noise: createNoise(3), hash: createHash(3), tile: 32 });
 * ```
 *
 * @level matter
 * @need a picture on a wall of glazed tiles, crazed and chipped with age
 * @module
 */
import { sstep } from '../numbers/scalar.js';

/**
 * Cuts a square picture into tiles, as a pixel fill.
 *
 * @param {{ width: number, pixels: ArrayLike<number> }} picture The picture, as wide as it is high, three bytes a pixel from the
 * top (`createOutlinedPainting`'s).
 * @param {object} options
 * @param {{ tfbm: Function, tnoise: Function }} options.noise The world's noise (`createNoise`), of which it takes the two kinds
 * that repeat: layered and single.
 * @param {(x: number, y: number, seed: number) => number} options.hash A number from 0 to 1 for each tile (`createHash`).
 * @param {number} [options.tile=32] Pixels a tile's side.
 * @param {number} [options.panel] Pixels from the top of one panel to the next, each grimy at its own foot; the whole sheet if
 * left out.
 * @param {number[]} [options.grout=[186, 178, 160]] The joints, sRGB 0 to 255.
 * @param {number[]} [options.clay=[150, 94, 66]] What a chipped tile shows.
 * @param {number} [options.wear=1] How many tiles are chipped or have lost their face: 0 none, 1 about one in twenty-five.
 * @param {number} [options.grime=1] How dirty the feet of the panels and the streaks are, 0 clean.
 * @param {number} [options.seed=901] Which tiles wear how.
 * @returns {(u: number, v: number, out: number[]) => void} The sheet at `u` across and `v` down, 0 to 1, into `out`, sRGB 0 to
 * 255.
 */
export function glazedTiles(
  { width: size, pixels },
  { noise, hash, tile = 32, panel = size, grout = [186, 178, 160], clay = [150, 94, 66], wear = 1, grime = 1, seed = 901 },
) {
  const { tfbm, tnoise } = noise;
  return (u, v, out) => {
    const x = Math.min(size - 1, Math.floor(u * size)),
      y = Math.min(size - 1, Math.floor(v * size)),
      column = Math.floor(x / tile),
      row = Math.floor(y / tile),
      inX = x - column * tile + 0.5,
      inY = y - row * tile + 0.5,
      toEdge = Math.min(inX, inY, tile - inX, tile - inY),
      across = x / size,
      down = (y % panel) / panel,
      i = (y * size + x) * 3,
      firing = hash(column, row, seed),
      chip = hash(column, row, seed + 1),
      corner = (hash(column, row, seed + 2) * 4) | 0,
      fromCorner = (corner & 1 ? tile - inX : inX) + (corner & 2 ? tile - inY : inY),
      grain = tfbm(across * 4, v * 4, 64, 2, seed + 4);
    let colour = null, // the picture's own
      shade = 0.9 + firing * 0.13;
    shade *= 1 + 0.09 * (1 - sstep(1.2, 4.5, toEdge));
    if (Math.abs(tnoise(across * 96, v * 96, 96, seed + 5) - 0.5) < 0.014) shade *= 0.88; // crazing
    const lost = chip < 0.006 * wear;
    if (lost || (chip < 0.04 * wear && fromCorner < 7 + 6 * grain)) {
      colour = clay;
      shade = (lost ? 0.72 : 0.92) * (0.8 + 0.4 * grain);
    }
    if (toEdge < 0.7) {
      colour = grout;
      shade = 0.7 + 0.25 * grain;
    }
    shade *= 1 - 0.16 * grime * sstep(0.55, 1, down);
    shade *= 1 - 0.12 * grime * sstep(0.56, 0.78, tfbm(across * 6, down * 0.6, 12, 3, seed + 6));
    for (let channel = 0; channel < 3; channel++) out[channel] = (colour ? colour[channel] : pixels[i + channel]) * shade;
  };
}
