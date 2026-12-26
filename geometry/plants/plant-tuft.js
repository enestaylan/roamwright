/**
 * What a sward is made of, a tuft to a cell: grass (leaves of several breadths and lengths standing up out of
 * their crowns, last year's thatch lying at their feet, flowering stalks that a place raises or not), the bunch grass of dry land
 * (wiry leaves in a few close crowns, bare soil between) and the litter of bare soil; and with them the tufts a sown field is made of
 * (`geometry/plants/plant-crop.js`). Drawn by `rendering/plants/plant-material.js`, planted by `rendering/plants/plant-tuft-patch.js`. Worker-safe.
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU, lerp } from '../../math/numbers/scalar.js';
import { CROP_DETAIL, CROP_GROWERS } from './plant-crop.js';
import { createPlantShape, linear, STALK_PARTS } from './plant-parts.js';

/** A tuft's own size, in tuft-local metres: an instance scales it to the height and breadth its place gives it. */
export const TUFT_SHAPE = Object.freeze({
  /** How far from its middle its feet stand. */
  spread: 0.56,
  /** Its tallest leaf. */
  tallest: 0.82,
});

/**
 * How many parts a tuft has by how near it is seen: 0 within some ten metres, where leaves are told apart, 1 to some twenty-five, 2 beyond.
 * `grass`: leaves, mat (the low growth in the shade under them, which closes the ground), thatch (dead leaves lying at the foot), stalks, bends (lengths a leaf is bent in);
 * `turf`: fine short leaves that stand, for grass a hand high and lower; `bunch`: the same without a mat, and its crowns; the crops' own are `CROP_DETAIL`'s.
 */
export const TUFT_DETAIL = Object.freeze({
  grass: Object.freeze([
    Object.freeze({ leaves: 92, mat: 46, thatch: 10, stalks: 5, bends: 3 }),
    Object.freeze({ leaves: 74, mat: 24, thatch: 5, stalks: 5, bends: 2 }),
    Object.freeze({ leaves: 64, mat: 14, thatch: 0, stalks: 5, bends: 1 }),
  ]),
  turf: Object.freeze([
    Object.freeze({ leaves: 170, bends: 2 }),
    Object.freeze({ leaves: 150, bends: 1, broad: 1.6 }),
    Object.freeze({ leaves: 84, bends: 1, broad: 3 }),
  ]),
  /** Bare soil's own litter, as large as it is in every ring: pebbles, dead leaves and straws, within `spread` metres. */
  litter: Object.freeze([
    Object.freeze({ stones: 7, straws: 9, spread: 0.3 }),
    Object.freeze({ stones: 8, straws: 6, spread: 0.6 }),
    null, // too small to see so far off
  ]),
  bunch: Object.freeze([
    Object.freeze({ crowns: 4, leaves: 108, thatch: 30, stalks: 7, bends: 3 }),
    Object.freeze({ crowns: 4, leaves: 72, thatch: 14, stalks: 6, bends: 2 }),
    Object.freeze({ crowns: 4, leaves: 40, thatch: 0, stalks: 5, bends: 1 }),
  ]),
  ...CROP_DETAIL,
});

// What a leaf's own colour does to the colour its place gives it: full green, fresh, yellowing, blue-green.
const LEAF_HUES = [
    [0.86, 1.08, 0.84],
    [1.02, 1.16, 0.84],
    [1.24, 1.18, 0.86],
    [0.78, 1.0, 1.04],
  ],
  // of dry land's grass, whose leaf is rolled and grey with wax: cured, dusty, grey-green
  WIRY_HUES = [
    [1.12, 1.04, 0.84],
    [1.02, 0.99, 0.88],
    [0.9, 1.0, 0.9],
  ],
  THATCH = [linear(0x8d7a55), linear(0x6f5f45), linear(0xa9966c)],
  SERE = [1, 0.86, 0.56], // a dead leaf still standing among live ones
  STALK = linear(0x9c9a5c),
  PANICLE = [linear(0xa08f63), linear(0xb7a679), linear(0x8c7a5a)],
  // Half-widths in metres. Leaves of meadow grasses are 1.5 to 8 mm across (an estimate from memory of the floras' ranges)
  LEAF_WIDTH = [0.0017, 0.0046],
  GRASS_STALK = 0.0008,
  // Turf's height as it stands, beside its breadth as it stands: a leaf's lean is reckoned by it
  TURF_HIGH = 0.42;

const PLANTS = {
  grass(shape, { leaves, mat, thatch, stalks, bends }, rng, { spread, tallest }) {
    const crowns = Array.from({ length: 8 }, () => foot(rng, spread)),
      // most leaves spring from a crown, a third from anywhere between: a sward closes over, but in bunches
      place = () => {
        if (rng() < 0.36) return foot(rng, spread);
        const crown = crowns[(rng() * crowns.length) | 0],
          [x, , z] = foot(rng, 0.09);
        return [crown[0] + x, 0, crown[2] + z];
      };
    for (let i = 0; i < leaves; i++) {
      const long = rng(),
        high = tallest * lerp(0.3, 0.96, long ** 1.1),
        hue = LEAF_HUES[(rng() * LEAF_HUES.length) | 0],
        drooping = rng() < 0.34;
      shape.blade({
        at: place(),
        heading: rng() * TAU,
        high: drooping ? high * 0.8 : high,
        out: high * lerp(0.1, drooping ? 0.75 : 0.42, rng()),
        droop: drooping && bends > 1 ? lerp(0.1, 0.4, rng()) : 0,
        width: lerp(LEAF_WIDTH[0], LEAF_WIDTH[1], rng() ** 1.4) * (bends === 1 ? 1.4 : 1),
        bends,
        colour: hue,
        tipColour: hue.map((v, k) => v * [1.12, 1.04, 0.86][k]), // a leaf dies back from its point
        // far off a tuft stands for the ground between its leaves too, and so is not dark at its foot
        light: [bends === 1 ? 0.34 : 0.04, 0.35 + 0.63 * (high / tallest)],
      });
    }
    for (let i = 0; i < mat; i++) {
      const hue = LEAF_HUES[(rng() * LEAF_HUES.length) | 0];
      shape.blade({
        at: foot(rng, spread),
        heading: rng() * TAU,
        high: lerp(0.1, 0.3, rng()),
        out: lerp(0.05, 0.15, rng()), // short, or where the grass is low they would lie on the soil like cut straw
        width: lerp(0.0035, 0.0085, rng()) * [9.4, 3.2, 1][bends - 1], // the wider the cell, the broader what closes it
        bends: Math.min(bends, 2),
        colour: hue.map(v => v * 0.9),
        light: [0.24, [0.62, 0.52, 0.46][bends - 1]],
        soft: 0.2,
      });
    }
    for (let i = 0; i < thatch; i++)
      shape.blade({
        at: place(),
        heading: rng() * TAU,
        high: lerp(0.015, 0.08, rng()),
        out: lerp(0.12, 0.34, rng()),
        width: lerp(0.0012, 0.003, rng()),
        bends: Math.min(bends, 2),
        colour: THATCH[(rng() * 3) | 0],
        tint: 0,
        light: [0.3, 0.45],
        slack: 0,
      });
    for (let i = 0; i < stalks; i++) panicle(shape, place(), rng, tallest, i, bends);
  },
  // Cropped or starved grass: a stand scales it to a hand's height or less, so that how far a leaf leans is told in its height, and
  // none lies longer than it is tall as a tall sward's low growth would.
  turf(shape, { leaves, bends, broad = 1 }, rng, { spread, tallest }) {
    const tufts = Array.from({ length: 13 }, () => [...foot(rng, spread), lerp(0.55, 1, rng())]);
    for (let i = 0; i < leaves; i++) {
      const [mx, , mz, vigour] = tufts[(rng() * tufts.length) | 0],
        [x, , z] = foot(rng, 0.045),
        alone = rng() < 0.25,
        high = tallest * vigour * lerp(0.35, 1, rng()),
        sere = rng() < 0.28,
        hue = sere ? SERE : LEAF_HUES[(rng() * LEAF_HUES.length) | 0];
      shape.blade({
        at: alone ? foot(rng, spread) : [mx + x, 0, mz + z],
        heading: alone ? rng() * TAU : Math.atan2(x, z) + (rng() - 0.5) * 1.2,
        high,
        out: high * TURF_HIGH * lerp(0.05, 0.75, rng()),
        width: lerp(0.0014, 0.0034, rng()) * broad,
        bends,
        colour: hue,
        tipColour: hue.map((v, k) => v * [1.16, 1.04, 0.84][k]),
        light: [0.3, 0.5 + 0.45 * vigour],
      });
    }
  },
  bunch(shape, { crowns, leaves, thatch, stalks, bends }, rng, { spread, tallest }) {
    // no two bunches of a size: each has fewer leaves, and shorter, than the one before it
    const middles = Array.from({ length: crowns }, () => foot(rng, spread)),
      bunchOf = () => (rng() ** 1.8 * crowns) | 0,
      sizeOf = k => lerp(1, 0.42, k / (crowns - 1));
    for (let i = 0; i < leaves; i++) {
      const bunch = bunchOf(),
        middle = middles[bunch],
        [x, , z] = foot(rng, 0.055 * sizeOf(bunch)),
        long = rng(),
        high = tallest * lerp(0.35, 1, long ** 0.9) * sizeOf(bunch),
        hue = WIRY_HUES[(rng() * WIRY_HUES.length) | 0],
        // the outer leaves of a bunch lean out from its middle, the inner ones stand
        out = Math.hypot(x, z) / (0.055 * sizeOf(bunch));
      shape.blade({
        at: [middle[0] + x, 0, middle[2] + z],
        heading: Math.atan2(x, z) + (rng() - 0.5) * 0.9,
        high: high * lerp(1, 0.72, out),
        out: high * lerp(0.08, 0.72, out * rng() ** 0.6),
        droop: bends > 1 ? 0.3 * out * rng() : 0,
        width: lerp(0.0011, 0.0024, rng()) * [2.6, 1.5, 1][bends - 1],
        bends,
        colour: hue,
        tipColour: hue.map((v, k) => v * [1.2, 1.08, 0.88][k]),
        light: [bends === 1 ? 0.5 : 0.3, 0.55 + 0.43 * long],
      });
    }
    // the dead leaves of other years, matted round each crown
    for (let i = 0; i < thatch; i++) {
      const middle = middles[bunchOf()],
        [x, , z] = foot(rng, 0.07);
      shape.blade({
        at: [middle[0] + x, 0, middle[2] + z],
        heading: Math.atan2(x, z) + (rng() - 0.5),
        high: tallest * lerp(0.03, 0.22, rng()),
        out: lerp(0.06, 0.2, rng()),
        width: lerp(0.001, 0.0024, rng()),
        bends: 2,
        colour: THATCH[(rng() * 3) | 0],
        tint: 0,
        light: [0.25, 0.6],
      });
    }
    for (let i = 0; i < stalks; i++) {
      const middle = middles[bunchOf()],
        [x, , z] = foot(rng, 0.04);
      panicle(shape, [middle[0] + x, 0, middle[2] + z], rng, tallest, i, bends);
    }
  },
  litter(shape, { stones, straws }, rng, { spread }) {
    for (let i = 0; i < stones; i++) {
      const at = foot(rng, spread),
        size = lerp(0.006, 0.026, rng() ** 2),
        hue = [0.8, 1, 1.25][i % 3],
        colour = [hue, hue * 0.97, hue * 0.93],
        part = shape.newPart(),
        turn = rng() * TAU,
        flat = lerp(0.45, 0.8, rng()),
        rim = Array.from({ length: 5 }, (_, k) => {
          const a = turn + (k / 5) * TAU,
            r = size * lerp(0.75, 1.2, rng());
          return shape.vertex(
            [at[0] + Math.sin(a) * r, 0.002, at[2] + Math.cos(a) * r],
            [Math.sin(a) * 0.8, 0.6, Math.cos(a) * 0.8],
            colour,
            { part, light: 0.35 },
          );
        }),
        crown = shape.vertex([at[0] + size * 0.2, size * flat + 0.002, at[2] - size * 0.1], [0, 1, 0], colour, { part, light: 0.75 });
      for (let k = 0; k < 5; k++) shape.triangle(crown, rim[k], rim[(k + 1) % 5]);
    }
    for (let i = 0; i < straws; i++)
      shape.blade({
        at: foot(rng, spread),
        heading: rng() * TAU,
        high: lerp(0.004, 0.02, rng()),
        out: lerp(0.05, 0.16, rng()),
        width: i % 3 ? lerp(0.0008, 0.0018, rng()) : 0.006,
        bends: 2,
        colour: THATCH[(rng() * 3) | 0],
        tint: 0,
        light: [0.55, 0.65],
        slack: 0,
      });
  },
  ...CROP_GROWERS,
};
/**
 * A place within a tuft, where one of its stalks stands.
 *
 * @param {() => number} rng Draws from 0 to 1.
 * @param {number} spread Metres from its middle.
 * @returns {number[]} `[x, 0, z]` from there.
 */
export function foot(rng, spread) {
  const angle = rng() * TAU,
    reach = Math.sqrt(rng()) * spread;
  return [Math.cos(angle) * reach, 0, Math.sin(angle) * reach];
}
// A flowering stalk of grass, overtopping the leaves: by turns an open panicle (cocksfoot, meadow grass) and a close spike
// (timothy, foxtail). The part numbers over STALK_PARTS make it one of those a place shows only a share of.
function panicle(shape, at, rng, tallest, i, bends) {
  const heading = rng() * TAU,
    way = [Math.sin(heading), Math.cos(heading)],
    high = tallest * lerp(1.1, 1.5, rng()),
    lean = lerp(0.05, 0.2, rng()),
    part = STALK_PARTS + i,
    stemAt = t => [at[0] + way[0] * lean * t * t, high * (t - 0.06 * t * t * t), at[2] + way[1] * lean * t * t],
    hue = PANICLE[i % 3];
  shape.stalk(
    bends > 1 ? [stemAt(0), stemAt(0.5), stemAt(0.84)] : [stemAt(0), stemAt(0.84)],
    bends > 1 ? [GRASS_STALK * 1.4, GRASS_STALK, GRASS_STALK * 0.7] : [GRASS_STALK * 1.6, GRASS_STALK],
    {
      colour: STALK,
      tint: 0.6,
      part,
      light: [0.1, 0.9],
    },
  );
  if (i % 2 || bends < 2) {
    const wide = bends < 2 ? 0.0036 : 0.0028;
    shape.stalk([stemAt(0.8), stemAt(0.87), stemAt(0.95), stemAt(1.02)], [0.001, wide, wide * 0.85, 0], {
      colour: hue,
      tint: 0.45,
      part,
      light: 0.85,
    });
    return;
  }
  // an open one: short branches by turns to either side, each with its tuft of spikelets
  for (let k = 0; k < 6; k++) {
    const t = 0.78 + k * 0.045,
      from = stemAt(t),
      side = heading + (k % 2 ? 1.7 : -1.4) + (rng() - 0.5),
      reach = 0.034 * (1 - k * 0.13),
      end = [from[0] + Math.sin(side) * reach, from[1] + reach * 0.55, from[2] + Math.cos(side) * reach],
      over = [end[0] + Math.sin(side) * 0.006, end[1] + 0.017, end[2] + Math.cos(side) * 0.006];
    shape.stalk(
      [from, end, [lerp(end[0], over[0], 0.5), lerp(end[1], over[1], 0.5), lerp(end[2], over[2], 0.5)], over],
      [0.0004, 0.0008, 0.0034, 0],
      {
        colour: hue,
        tint: 0.25,
        part,
        light: 0.95,
      },
    );
  }
}

/**
 * A tuft's geometry in the layout of `geometry/plants/plant-parts.js`: feet at y = 0 within `TUFT_SHAPE.spread` of its middle.
 * @param {object} [options]
 * @param {'grass' | 'turf' | 'bunch' | 'corn' | 'barley' | 'flax' | 'stubble' | 'litter'} [options.plant='grass'] - What grows in it.
 * @param {number} [options.detail=0] - Which of its `TUFT_DETAIL`: 0 close by, 2 far off.
 * @param {() => number} [options.random] - Deterministic stream in `[0, 1)` (defaults to `mulberry32(seed)`).
 * @param {number} [options.seed=5] - Seed used when `random` is omitted.
 * @param {object} [options.shape] - Overrides to the detail's counts and to `TUFT_SHAPE`.
 * @returns {import('three').BufferGeometry | null} Null for what is not seen so far off.
 */
export function tuftGeometry({ plant = 'grass', detail = 0, seed = 5, random = mulberry32(seed), shape = {} } = {}) {
  if (!TUFT_DETAIL[plant][detail]) return null;
  const made = createPlantShape(),
    size = { ...TUFT_SHAPE, ...TUFT_DETAIL[plant][detail], ...shape };
  PLANTS[plant](made, size, random, size);
  return made.geometry(size.tallest);
}
