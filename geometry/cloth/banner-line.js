/**
 * Banners for a festival street: a line strung across a street between two walls or posts, sagging under the dyed cloths hung
 * along it, and a banner hung from a short bracket on a lamp post. Each gives the line's points and its banners as parts (a
 * unit box's foot, size, turn and colour), so a world sends them to its own builder. Worker-safe: no Three.js.
 *
 * ```js
 * const { points, banners } = bannersAlong([0, 6, 0], [12, 6.5, 0], mulberry32(4));
 * ```
 *
 * @level part
 * @need festival banners on a line across the street, or hung from a lamp post
 * @module
 */

import { pickR } from '../../math/numbers/random.js';
import { lerp } from '../../math/numbers/scalar.js';

/**
 * A banner: a thin unit box standing on its foot's middle (x, y, z), `sx` wide along its line, `sy` its drop and `sz` its
 * thickness, turned `ry` about the vertical and swung `rz` in its own plane, in a dye (sRGB hex); `slack` how freely its line
 * swings where it hangs, 0 at the line's ends to 1.
 * @typedef {{ kind: 'box', x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number, rz: number,
 *   col: number, slack?: number }} BannerPart
 */

/**
 * A banner line's defaults: the sag in metres a line takes with nothing on it and for each metre of its span; the gap between
 * banners and their least width and drop, each with the share of a draw added (`widthJitter`, `dropJitter`); a cloth's
 * thickness, and how far it swings in the air, radians either way; the dyes (sRGB hex), muted as cloth dyed with plants and
 * earths is.
 */
export const BANNER_LINE = Object.freeze({
  sag: 0.25,
  sagPerMetre: 0.06,
  gap: 0.35,
  width: 0.45,
  widthJitter: 0.25,
  drop: 0.7,
  dropJitter: 0.5,
  thick: 0.025,
  swing: 0.12,
  dyes: Object.freeze([0x8a3b2c, 0x3f5c7a, 0xb8923c, 0x5a6a3a, 0x6a4a68, 0xc2b394, 0x9a5a2a]),
});

/**
 * Points along a line hung between two ends, sagging as a parabola whose lowest point is `sag` metres below the straight line
 * at mid-span.
 * @param {number[]} a - One end (x, y, z).
 * @param {number[]} b - The other end (x, y, z).
 * @param {number} sag - Metres the middle hangs below the straight line.
 * @param {number} n - Lengths the line is cut into.
 * @returns {number[][]} `n + 1` points, the first at `a` and the last at `b`.
 */
export function sagPoints(a, b, sag, n) {
  const points = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n;
    points.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t) - sag * 4 * t * (1 - t), lerp(a[2], b[2], t)]);
  }
  return points;
}

/**
 * A line of banners strung from `from` to `to`: the line's points, sagging by its span, and dyed cloths hung from it at intervals,
 * each from the line's height where it hangs, kept clear of the ends.
 * @param {number[]} from - One end (x, y, z).
 * @param {number[]} to - The other end (x, y, z).
 * @param {() => number} random - Seeded random generator; its draws come in a fixed order, so a line is the same on every build.
 * @param {object} [options] - The line, over {@link BANNER_LINE}; `options.n` the lengths its points cut it into (8).
 * @returns {{ points: number[][], banners: BannerPart[] }} The line's points and its banners.
 */
export function bannersAlong(from, to, random, options = {}) {
  const { sag, sagPerMetre, gap, width, widthJitter, drop, dropJitter, thick, swing, dyes, n = 8 } = { ...BANNER_LINE, ...options };
  const span = Math.hypot(to[0] - from[0], to[2] - from[2]),
    hang = sag + span * sagPerMetre,
    points = sagPoints(from, to, hang, n),
    ry = Math.atan2(-(to[2] - from[2]), to[0] - from[0]),
    banners = [];
  if (span <= 0) return { points, banners };
  // Cloths start a gap in from the first end and stop a gap short of the other, so none hangs against a wall or post.
  for (let along = gap + width / 2; along < span - gap - width / 2; ) {
    const clothWidth = width * (1 + widthJitter * random()),
      t = Math.min(1, (along + clothWidth / 2) / span),
      y = lerp(from[1], to[1], t) - hang * 4 * t * (1 - t),
      clothDrop = drop * (1 + dropJitter * random()),
      rz = (random() * 2 - 1) * swing,
      // A cloth swings about its top on the line, not its foot: its foot moves out along the line as it swings.
      out = clothDrop * Math.sin(rz);
    banners.push({
      kind: 'box',
      x: lerp(from[0], to[0], t) + out * Math.cos(ry),
      y: y - clothDrop * Math.cos(rz),
      z: lerp(from[2], to[2], t) - out * Math.sin(ry),
      sx: clothWidth,
      sy: clothDrop,
      sz: thick,
      ry,
      rz,
      col: pickR(random, dyes),
      slack: 4 * t * (1 - t),
    });
    along += clothWidth + gap;
  }
  return { points, banners };
}

/**
 * A lamp banner's defaults: metres below the post's top its bracket stands, the bracket's reach, section and colour (sRGB hex,
 * dark iron), and the banner's width, drop and thickness.
 */
export const LAMP_BANNER = Object.freeze({
  below: 0.6,
  reach: 0.7,
  bracket: 0.06,
  bracketColor: 0x3a3632,
  width: 0.5,
  drop: 1.5,
  thick: 0.025,
});

/**
 * A banner hung from a short bracket that juts from a lamp post below its head: the iron bracket and the cloth, in one of
 * `dyes`.
 * @param {{ x: number, y: number, z: number, h: number, yaw?: number }} post - The post's foot (x, y, z), its height in metres
 *   and the way the bracket juts (radians about the vertical, 0 east, a quarter turn north).
 * @param {() => number} random - Seeded random generator.
 * @param {object} [options] - The banner, over {@link LAMP_BANNER}; `options.dyes` the dyes, {@link BANNER_LINE}'s by default.
 * @returns {BannerPart[]} The bracket and the banner.
 */
export function lampBanner(post, random, options = {}) {
  const { below, reach, bracket, bracketColor, width, drop, thick, dyes = BANNER_LINE.dyes } = { ...LAMP_BANNER, ...options };
  const yaw = post.yaw ?? 0,
    out = [Math.cos(yaw), -Math.sin(yaw)],
    top = post.y + post.h - below,
    mid = reach / 2 + bracket;
  // The cloth hangs flat along the bracket, so it is turned the bracket's way, as a sign on an arm is.
  return [
    {
      kind: 'box',
      x: post.x + out[0] * mid,
      y: top - bracket,
      z: post.z + out[1] * mid,
      sx: reach,
      sy: bracket,
      sz: bracket,
      ry: yaw,
      rz: 0,
      col: bracketColor,
    },
    {
      kind: 'box',
      x: post.x + out[0] * mid,
      y: top - bracket - drop,
      z: post.z + out[1] * mid,
      sx: width,
      sy: drop,
      sz: thick,
      ry: yaw,
      rz: 0,
      col: pickR(random, dyes),
    },
  ];
}
