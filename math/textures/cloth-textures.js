/**
 * Tiles for woven cloth, worked out in code: the weave itself, the long folds of a hanging garment, and the crumple of worn cloth.
 *
 * ```js
 * const { weave, folds } = createClothTextures({ seed: 3 });
 * const pixels = fillPixels({ size: 64, make: weave });
 * ```
 *
 * @level matter
 * @need woven cloth with threads, folds and creases, with no image file
 * @module
 */

import { clamp } from '../numbers/scalar.js';
import { createNoise } from '../numbers/noise.js';
import { createHash, mulberry32 } from '../numbers/random.js';
import { fillPixels } from './surface-textures.js';

/**
 * The steepest slope a full byte stands for, `[folds, crumple]`, in heights for each width of the tile. A shader multiplies what it
 * reads from a tile by its number.
 */
const FOLD_SLOPES = [110, 30];
// The long folds: how many, and each one's half-width, how far it wanders, how tall it is, and how much of the tile's height
// it lasts, all as [least, most] (widths and wanders in tiles: shares of the way round the body); and the shade at a fold's
// foot: how far out from the fold it reaches (of its half-width) and how much of it lies on the fold's own flanks.
const PIPES = { n: 46, half: [0.009, 0.024], wander: [0.005, 0.016], tall: [0.45, 1], lasts: [0.07, 0.2], foot: 2.3, flank: 0.5 },
  CRUMPLE = { per: 6, octaves: 2, seed: 83, full: 1.6 }, // the crumple's noise: cells a tile, and how far from its middle value it is at its full height
  STEP = 1 / 512; // how far apart a field is read to find its slope (tiles)
const around = offset => offset - Math.round(offset), // the nearest way round a tile
  byte = slope => clamp(127.5 + 127.5 * slope, 0, 255);
// The long folds' fill: a pixel's bytes from its place in the tile.
function garmentFolds(foldSeed) {
  const rand = mulberry32(foldSeed),
    between = ([minimum, maximum]) => minimum + (maximum - minimum) * rand(),
    pipes = [];
  for (let k = 0; k < PIPES.n; k++)
    pipes.push({
      u: (k + 0.15 + 0.7 * rand()) / PIPES.n,
      v: rand(),
      half: between(PIPES.half),
      wander: between(PIPES.wander),
      turns: 2 + Math.floor(rand() * 4),
      phase: rand() * Math.PI * 2,
      tall: between(PIPES.tall),
      lasts: between(PIPES.lasts),
    });
  // the folds' height at a place, or (shaded) how much of its light their feet and flanks take there
  const field = (u, v, shaded) => {
    let sum = 0;
    for (const p of pipes) {
      const along = Math.abs(around(v - p.v)) / p.lasts;
      if (along >= 1) continue;
      const t = Math.abs(around(u - p.u - p.wander * Math.sin(Math.PI * 2 * p.turns * v + p.phase)) / p.half),
        full = p.tall * (1 - along * along);
      if (!shaded) sum += t < 1 ? full * (1 - t * t) * (1 - t * t) : 0;
      else if (t < 1) sum += full * PIPES.flank * t * t;
      else if (t < PIPES.foot) sum += full * (PIPES.flank + (1 - PIPES.flank) * (1 - (t - 1) / (PIPES.foot - 1)) ** 2);
    }
    return Math.min(1, sum);
  };
  return (u, v, o) => {
    o[0] = byte((field(u + STEP, v) - field(u - STEP, v)) / (2 * STEP) / FOLD_SLOPES[0]);
    o[1] = 255 * (1 - field(u, v, true));
    o[2] = 0;
  };
}
// The crumple's fill.
function garmentCrumple(tfbm) {
  const crumple = (u, v) => Math.min(1, CRUMPLE.full * Math.abs(2 * tfbm(u, v, CRUMPLE.per, CRUMPLE.octaves, CRUMPLE.seed) - 1));
  return (u, v, o) => {
    o[0] = byte((crumple(u + STEP, v) - crumple(u - STEP, v)) / (2 * STEP) / FOLD_SLOPES[1]);
    o[1] = byte((crumple(u, v + STEP) - crumple(u, v - STEP)) / (2 * STEP) / FOLD_SLOPES[1]);
    o[2] = 255 * crumple(u, v);
  };
}

const cloth = (threads, hash2, tfbm) => (u, v, out) => {
  const i = Math.floor(u * threads),
    j = Math.floor(v * threads),
    over = (i + j) % 2, // which thread lies on top at this crossing
    along = over ? (v * threads) % 1 : (u * threads) % 1,
    thread = Math.sin(Math.PI * along), // round across the thread on top, darker where it dips under
    tone = over ? hash2(i, 0, 69) : hash2(j, 1, 69), // one thread spun a little thicker or paler than the next
    wear = tfbm(u, v, 4, 4, 70);
  const brightness = clamp(158 + wear * 56 + (thread - 0.64) * 20 + (tone - 0.5) * 12, 0, 255);
  out[0] = brightness;
  out[1] = brightness * 0.99;
  out[2] = brightness * 0.975;
};

const CREASES = { across: 34, along: 26, long: [0.1, 0.26], wide: [0.011, 0.03], lean: 0.5 };

// Creases as they lie in cloth that bends or hangs: long soft ridges, each thinning out at both ends. Those that run across a limb in the
// first number, those that run down in the second, and the unevenness of the stuff in the third.
function clothCreases(seed, tfbm) {
  const chance = mulberry32(seed),
    drawn = [CREASES.across, CREASES.along].map((count, down) =>
      Array.from({ length: count }, () => {
        const lean = (chance() - 0.5) * 2 * CREASES.lean + (down ? Math.PI / 2 : 0);
        return {
          u: chance(),
          v: chance(),
          way: [Math.cos(lean), Math.sin(lean)],
          long: CREASES.long[0] + (CREASES.long[1] - CREASES.long[0]) * chance(),
          wide: CREASES.wide[0] + (CREASES.wide[1] - CREASES.wide[0]) * chance(),
          bend: (chance() - 0.5) * 2.4,
          tall: 0.4 + 0.6 * chance(),
        };
      }),
    ),
    apart = (a, b) => ((((a - b) % 1) + 1.5) % 1) - 0.5;
  return (u, v, texel) => {
    drawn.forEach((list, k) => {
      let sum = 0;
      for (const c of list) {
        const [du, dv] = [apart(u, c.u), apart(v, c.v)],
          run = (du * c.way[0] + dv * c.way[1]) / c.long;
        if (run > 1 || run < -1) continue;
        const off = (dv * c.way[0] - du * c.way[1] + c.bend * run * run * c.long * 0.3) / (c.wide * (1 - 0.5 * run * run));
        sum += c.tall * (1 - run * run) ** 2 * Math.exp(-off * off);
      }
      texel[k] = 255 * (1 - Math.exp(-1.1 * sum));
    });
    texel[2] = 255 * tfbm(u, v, 5, 5, 91);
  };
}

/**
 * Makers of the tiles of cloth. Each returns a fill for a texture maker (`dataTexture`, `fillPixels`), so nothing is worked out until
 * a tile is asked for.
 *
 * @param {object} [options]
 * @param {number} [options.seed=0] Seed of the weave and the crumple.
 * @param {number} [options.foldSeed=seed] Seed of the folds, so that they can change while the weave stays.
 * @param {number} [options.threads=64] Threads along a side of the weave tile.
 * @returns {{ weave: () => Function, folds: () => Function, crumple: () => Function, creases: () => Function }} Each fill is called as `fill(u, v, out)` and
 *   writes bytes from 0 to 255.
 */
function createClothTextures({ seed = 0, foldSeed = seed, threads = 64 } = {}) {
  const { tfbm } = createNoise(seed);
  const hash2 = createHash(seed);
  return {
    weave: () => cloth(threads, hash2, tfbm),
    folds: () => garmentFolds(foldSeed),
    crumple: () => garmentCrumple(tfbm),
    creases: () => clothCreases(foldSeed, tfbm),
  };
}
/** The tile of creases that a crowd's clothes have: how many pixels along a side, and its seed. */
const CREASE_TILE = Object.freeze({ size: 256, seed: 4127 });

/** @returns {Uint8Array} The bytes of that tile, four to a pixel: some tenths of a second's work, for a worker where there is one. */
const creasePixels = () =>
  new Uint8Array(fillPixels({ size: CREASE_TILE.size, make: createClothTextures({ seed: CREASE_TILE.seed }).creases }).buffer);

export { CREASE_TILE, creasePixels, FOLD_SLOPES, createClothTextures };
