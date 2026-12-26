/**
 * Ragged outlines for the soft shapes a world lays on its ground as ellipses: a lake's shore, a patch of snow, a field of ice.
 * {@link raggedReach} warps an ellipse's edge into lobes and inlets at several scales, partly in and out and partly sideways,
 * so lobes lean and inlets hook and no shape reads as drawn with compasses. {@link createRaggedPatches} lays snow or ice on a
 * set of such shapes: a whole body inside, a band at its edge where the snow thins, dirties and breaks into patches over the
 * ground, and broken bits lying off the body beyond it. Pure arithmetic over a value noise the world passes in: worker-safe,
 * deterministic for a seed.
 *
 * ```js
 * const lake = { x: 0, z: 0, rx: 120, rz: 80 },
 *   within = lakeReach(lake, 100, 20, { noise: createNoise(7).vnoise, ragged: 0.3 }) < 1;
 * ```
 *
 * @level matter
 * @need a lake, a snowfield or a patch of ice whose edge is not drawn with compasses
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';

/** How an outline wanders: scales as shares of the shape's mean radius unless said. */
export const RAGGED_OUTLINE = Object.freeze({
  /** The broadest lobes' size, as a share of the shape's mean radius. */
  lobe: 0.75,
  /** The scales the edge wanders at, each [its size as a share of `lobe`, its share of the wander]: broad lobes, the bays
   *  and points on them, and the small inlets on those. */
  scales: Object.freeze([Object.freeze([1, 0.55]), Object.freeze([0.38, 0.3]), Object.freeze([0.15, 0.15])]),
  /** Share of the wander given as a sideways shift of the place read, the rest moving the edge in and out: lobes lean,
   *  and inlets hook round rather than only notch the edge. */
  curl: 0.45,
  /** Metres: no scale is finer than this (the ground's grid reads nothing finer). */
  finest: 8,
});

/** How snow and ice lie on ragged patches (createRaggedPatches): metres unless said. */
export const RAGGED_PATCH = Object.freeze({
  /** How far each patch's edge wanders, as a share of its radii; and for small patches, further: below `small[0]` metres of
   *  mean radius the wander grows, to `small[1]` by half that size, so a drift a few tens of metres across is all ragged edge
   *  and never a round puff. */
  wander: 0.3,
  small: Object.freeze([80, 0.55]),
  /** The band at a patch's edge where its snow thins, dirties and breaks into patches: metres inside and outside the edge,
   *  and the most share of the patch's mean radius either may take (a small drift is mostly melt band). */
  melt: Object.freeze([40, 10]),
  meltShare: 0.45,
  /** Metres between the patches of thin snow in the melt band (two or three of the ground's grid), and the noise's level
   *  (0 to 1) the snow is cut at by the band's inner edge and by its outer one: rising, so fewer patches lie further out. */
  speck: 11,
  meltLevels: Object.freeze([0.2, 0.8]),
  /** Broken bits lying off a patch: how far out from its edge they reach (metres, at most a share of its mean radius), the
   *  size of the bits in metres, and the noise's level they are cut at by the edge and at their reach's end (rising: about a
   *  quarter of the ground by the edge, a few scattered bits at the end). */
  bits: 70,
  bitsShare: 0.6,
  chunk: 20,
  bitsLevels: Object.freeze([0.61, 0.79]),
});

/** Noise seed strides, so each scale and each patch reads its own noise. */
const SCALE_SEED = 37,
  CURL_SEED = [101, 211],
  PATCH_SEED = 59,
  SPECK_SEED = 401,
  CHUNK_SEED = 503;
/** Half the width of the step from bare ground to snow across a noise threshold: the patches' own soft edge. */
const SPECK_SOFT = 0.07;
/** Value noise strays only a little from its middle: its swings are steepened through tanh by this much, so the edge uses its
 *  whole wander often, yet softly, never sitting flat against its bound. */
const SWING_GAIN = 4.4;
/** A noise sample about its middle, steepened into -1..1. */
const swingOf = n => Math.tanh(SWING_GAIN * (n - 0.5));

/**
 * How far out of a ragged ellipse a place lies, in its radii: under 1 inside its warped edge, 1 on it, over 1 outside. With
 * no wander it is the plain ellipse's.
 * @param {{ x: number, z: number, rx: number, rz: number }} shape - The ellipse: its middle and radii in metres.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {number} wander - How far the edge wanders in and out, as a share of the radii.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - A smooth value noise in [0, 1].
 * @param {number} [options.seed] - The shape's own noise seed.
 * @param {number} [options.far] - The distance past which the caller reads nothing: a place sure to lie further out than this
 *   is given back unwarped (still further out than `far`), so far places cost no noise.
 * @param {Partial<typeof RAGGED_OUTLINE>} [options.outline] - Changes to {@link RAGGED_OUTLINE}.
 * @returns {number} The warped distance in radii.
 */
export function raggedReach(shape, x, z, wander, { noise, seed = 0, far = Infinity, outline = RAGGED_OUTLINE }) {
  const plainU = (x - shape.x) / shape.rx,
    plainV = (z - shape.z) / shape.rz,
    plain = Math.hypot(plainU, plainV);
  if (!(wander > 0)) return plain;
  const settings = outline === RAGGED_OUTLINE ? outline : { ...RAGGED_OUTLINE, ...outline },
    mean = Math.sqrt(shape.rx * shape.rz),
    shift = settings.curl * wander * mean, // metres the place read moves sideways at the most
    inOut = (1 - settings.curl) * wander; // share the edge moves in and out at the most
  if (far !== Infinity && (plain - shift / Math.min(shape.rx, shape.rz)) * (1 - inOut) > far) return plain;
  const broad = Math.max(settings.finest, settings.lobe * mean);
  // sideways: the place read moves on the broadest scale, so whole lobes lean
  const dx = swingOf(noise(x / broad, z / broad, seed + CURL_SEED[0])) * shift,
    dz = swingOf(noise(x / broad, z / broad, seed + CURL_SEED[1])) * shift;
  // in and out: the scales' shares sum to one, so the swing stays within -1..1
  let swing = 0;
  for (let i = 0; i < settings.scales.length; i++) {
    const [size, share] = settings.scales[i],
      s = Math.max(settings.finest, broad * size);
    swing += share * swingOf(noise(x / s, z / s, seed + i * SCALE_SEED));
  }
  return Math.hypot((x + dx - shape.x) / shape.rx, (z + dz - shape.z) / shape.rz) * (1 + inOut * swing);
}

/**
 * The furthest a ragged ellipse's warped distance can be under `reach` while its plain one is not, in its radii: a caller
 * reading places within `reach` of its edge need look no further out than this.
 * @param {{ rx: number, rz: number }} shape - The ellipse's radii.
 * @param {number} reach - The warped distance read up to.
 * @param {number} wander - How far the edge wanders, as a share of the radii.
 * @param {Partial<typeof RAGGED_OUTLINE>} [outline] - Changes to {@link RAGGED_OUTLINE}.
 * @returns {number} The plain distance in radii.
 */
export function raggedBound(shape, reach, wander, outline = RAGGED_OUTLINE) {
  const curl = outline.curl ?? RAGGED_OUTLINE.curl,
    mean = Math.sqrt(shape.rx * shape.rz);
  return reach / (1 - (1 - curl) * wander) + (curl * wander * mean) / Math.min(shape.rx, shape.rz);
}

/** The noise seed of every lake's shore: lakes lie apart, so each reads its own stretch of the noise. */
const LAKE_SEED = 306;

/**
 * How far out of a lake a place lies, in the lake's radii, its shore ragged: under 1 in its water, 1 at its shore. A land's basins
 * are cut by it (`land-waters.js`), and a world fades the lake's sheet of water by it (`still-water.js` `lakeSheet`), so the water
 * ends under the same shore.
 * @param {{ x: number, z: number, rx: number, rz: number, ragged?: number }} lake - The lake: its middle, radii and how far its
 *   shore wanders, as a share of its radii.
 * @param {number} x - World X.
 * @param {number} z - World Z.
 * @param {object} options
 * @param {(x: number, z: number, seed: number) => number} options.noise - The same seeded value noise the land's waters take.
 * @param {number} options.ragged - How far a shore wanders when the lake does not say (`land-waters.js` `LAND_WATERS_SHAPE.lakeRagged`).
 * @param {number} [options.far] - Past this the caller reads nothing: a place surely further out is given back unwarped.
 * @returns {number} The distance in radii.
 */
export function lakeReach(lake, x, z, { noise, ragged, far = Infinity }) {
  return raggedReach(lake, x, z, lake.ragged ?? ragged, { noise, seed: LAKE_SEED, far });
}

/**
 * Snow or ice lying on ragged patches: where a place lies in them and how thin and dirty its snow is there.
 * @param {object} options
 * @param {{ x: number, z: number, rx: number, rz: number }[]} options.patches - The patches as ellipses, in metres.
 * @param {(x: number, z: number, seed: number) => number} options.noise - A smooth value noise in [0, 1].
 * @param {number} [options.seed] - The patches' noise seed; each patch reads its own from it.
 * @param {Partial<typeof RAGGED_PATCH>} [options.look] - Changes to {@link RAGGED_PATCH}.
 * @param {Partial<typeof RAGGED_OUTLINE>} [options.outline] - Changes to {@link RAGGED_OUTLINE}.
 * @returns {(x: number, z: number, out: { cover: number, melt: number }) => { cover: number, melt: number }} Fills and gives back
 *   `out`: `cover`, how much of the place the snow covers (0 to 1), and `melt`, how thin and dirty it is there (0 whole snow,
 *   1 the last of it on the ground).
 */
export function createRaggedPatches({ patches, noise, seed = 0, look = {}, outline = {} }) {
  const settings = { ...RAGGED_PATCH, ...look },
    shape = { ...RAGGED_OUTLINE, ...outline },
    laid = patches.map((p, i) => {
      const mean = Math.sqrt(p.rx * p.rz),
        wander = lerp(settings.small[1], settings.wander, sstep(settings.small[0] * 0.5, settings.small[0], mean)),
        inner = Math.min(settings.melt[0], settings.meltShare * mean) / mean, // the melt band inside the edge, in radii
        outer = Math.min(settings.melt[1], settings.meltShare * mean) / mean, // and outside it
        bits = Math.min(settings.bits, settings.bitsShare * mean) / mean, // the broken bits' reach past the edge, in radii
        reach = 1 + Math.max(outer, bits);
      return { p, seed: seed + i * PATCH_SEED, wander, inner, outer, bits, reach, bound: raggedBound(p, reach, wander, shape) };
    });
  // the thin patches of the melt band and the broken bits are each a field of noise cut at a level; two octaves, so they are
  // neither round blobs nor grid squares
  const field = (x, z, size, s) => 0.65 * noise(x / size, z / size, s) + 0.35 * noise((x * 2.3) / size, (z * 2.3) / size, s + 1);
  return (x, z, out) => {
    out.cover = 0;
    out.melt = 0;
    for (let i = 0; i < laid.length; i++) {
      const lie = laid[i],
        p = lie.p,
        u = (x - p.x) / p.rx,
        v = (z - p.z) / p.rz;
      if (Math.abs(u) > lie.bound || Math.abs(v) > lie.bound) continue;
      const distance = raggedReach(p, x, z, lie.wander, { noise, seed: lie.seed, far: lie.reach, outline: shape });
      if (distance >= lie.reach) continue;
      let cover = 0,
        melt = 0;
      const band = (distance - (1 - lie.inner)) / (lie.inner + lie.outer); // across the melt band, 0 to 1
      if (band <= 0) {
        cover = 1;
      } else if (band < 1) {
        // thinning out: fewer and fewer patches of snow, thinner and dirtier, towards the band's outer edge
        const level = lerp(settings.meltLevels[0], settings.meltLevels[1], band);
        cover = sstep(level - SPECK_SOFT, level + SPECK_SOFT, field(x, z, settings.speck, lie.seed + SPECK_SEED));
        melt = band;
      }
      if (distance > 1 && lie.bits > 0) {
        // broken bits off the body: their share of the ground falls with distance from the edge
        const out01 = clamp((distance - 1) / lie.bits, 0, 1),
          level = lerp(settings.bitsLevels[0], settings.bitsLevels[1], out01),
          bit = out01 < 1 ? sstep(level - SPECK_SOFT, level + SPECK_SOFT, field(x, z, settings.chunk, lie.seed + CHUNK_SEED)) : 0;
        if (bit > cover) {
          cover = bit;
          melt = lerp(0.45, 0.85, out01);
        }
      }
      if (cover > out.cover || (cover === out.cover && cover > 0 && melt < out.melt)) {
        out.cover = cover;
        out.melt = melt;
      }
      if (out.cover >= 1 && out.melt === 0) break;
    }
    return out;
  };
}
