/**
 * A snake one length long, its snout at the origin and its body straight back along -z on its belly, for a shader to lay along its path
 * (rendering/bodies/crowd-motion.js `serpentMotion`), or laid along a path of its own that never moves. Rows of overlapping scales on its back,
 * one wide shield after another under it, a head of large plates with its jaw line, and a forked tongue.
 *
 * ```js
 * const cobra = geometryOf(serpentBody(SNAKES.cobra)); // one long; its size is how long it is drawn
 * ```
 *
 * @level whole
 * @need a cobra, a viper or a slim quick snake that lies along any path
 * @module
 */

import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { unit } from '../../math/numbers/vectors.js';
import { HideBuilder } from './hide-builder.js';
import { blend, mottle, shade } from './hide-colours.js';
import { HIDE, PUPIL } from './hide-tags.js';
import { C } from '../builder/primitives.js';

/**
 * Kinds of snake as numbers, in shares of the length (estimated from photographs): `girth` its half-thickness, `head` how much wider the
 * head is than the neck, `scales` round it and along it, `marks` what is drawn on its back.
 */
export const SNAKES = {
  /** A cobra: slim, smooth, dark, its neck bones long. */
  cobra: {
    girth: 0.0155,
    neck: 0.8,
    head: 1.18,
    hood: true,
    scales: [21, 230],
    marks: 'plain',
    pupil: PUPIL.round,
    wet: 0.62,
    colours: { back: 0x4b3c2c, mark: 0x2a2119, belly: 0xb8a582, eye: 0x20180f },
  },
  /** A viper of the sand: thick, rough, saddled, its head broad and its pupils slits. */
  viper: {
    girth: 0.027,
    neck: 0.55,
    head: 1.5,
    scales: [27, 150],
    marks: 'saddled',
    pupil: PUPIL.upright,
    wet: 0.2,
    colours: { back: 0xa88e65, mark: 0x5e4a32, belly: 0xd0c09b, eye: 0x9a7a3a },
  },
  /** A grass or rat snake: long and thin, striped. */
  racer: {
    girth: 0.012,
    neck: 0.85,
    head: 1.25,
    scales: [19, 260],
    marks: 'striped',
    pupil: PUPIL.round,
    wet: 0.5,
    colours: { back: 0x8a7a55, mark: 0x3d3524, belly: 0xcabd98, eye: 0x4a3514 },
  },
};

/** The outline: [how far back, half-width, up, down] with the thickest of the body 1. */
function outline({ girth, neck, head }) {
  const thick = girth,
    h = thick * neck * head;
  return [
    [0, 0.3 * h, 0.16 * h, 0.12 * h],
    [0.0035, 0.62 * h, 0.36 * h, 0.26 * h],
    [0.011, 0.84 * h, 0.58 * h, 0.4 * h],
    [0.021, 1.06 * h, 0.66 * h, 0.5 * h],
    [0.031, 1.0 * h, 0.62 * h, 0.52 * h],
    [0.042, thick * neck, 0.72 * thick * neck, 0.6 * thick * neck],
    [0.08, thick * neck, 0.86 * thick * neck, 0.6 * thick * neck],
    [0.2, thick * lerp(neck, 1, 0.6), 0.86 * thick * lerp(neck, 1, 0.6), 0.56 * thick],
    [0.4, thick, 0.9 * thick, 0.55 * thick],
    [0.62, thick * 0.98, 0.88 * thick, 0.55 * thick],
    [0.8, thick * 0.72, 0.66 * thick, 0.42 * thick],
    [0.92, thick * 0.38, 0.36 * thick, 0.26 * thick],
    [0.985, thick * 0.12, 0.12 * thick, 0.1 * thick],
    [1, thick * 0.02, 0.02 * thick, 0.02 * thick],
  ];
}

/**
 * How far up its middle line lies when its belly is on the ground.
 *
 * @param {object} snake Its row.
 * @param {number} s How far along it, 0 the nose to 1 the tail.
 * @returns {number} The height, in its own lengths.
 */
export const riseOf = (snake, s) => {
  const rows = outline(snake);
  let i = 1;
  while (i < rows.length - 1 && rows[i][0] < s) i++;
  return lerp(rows[i - 1][3], rows[i][3], clamp((s - rows[i - 1][0]) / (rows[i][0] - rows[i - 1][0]), 0, 1));
};

/**
 * @param {object} snake One of `SNAKES`.
 * @param {object} [o]
 * @param {boolean} [o.far] A few triangles.
 * @param {object} [o.colours] sRGB hex, over the snake's.
 * @param {(s: number) => number[]} [o.path] Where its middle line lies at `s` of its length, for one that stays as it is made; its
 *   lengths are the path's own. Left out, it is straight, its belly on y = 0.
 * @param {number} [o.length] The path's length, for its thickness.
 * @returns {object} Arrays for `geometryOf`, with `aLimb` (its tongue is -1).
 */
export function serpentBody(snake, { far = false, colours, path, length = 1 } = {}) {
  const builder = new HideBuilder(),
    paint = Object.fromEntries(Object.entries({ ...snake.colours, ...colours }).map(([k, v]) => [k, C(v)])),
    [round, along] = snake.scales,
    line = path ?? (s => [0, riseOf(snake, s), -s]),
    rows = [],
    shape = outline(snake),
    spans = far ? 1 : 3,
    hooded = !!snake.hood && !far;
  // more rows where it bends or spreads a hood; on a hooded snake, most on the hood, the rest close enough to bend without corners
  for (let i = 0; i < shape.length - 1; i++) {
    const [a, b2] = [shape[i], shape[i + 1]],
      step = far ? 0.055 : hooded ? (b2[0] <= 0.21 ? 0.0108 : 0.034) : 0.018,
      n = Math.max(1, Math.round(((b2[0] - a[0]) / step) * (path ? 1.4 : 1)), a[0] < 0.04 ? (hooded ? 2 : spans) : 1);
    for (let k = 0; k < n; k++) {
      const t = k / n,
        s = lerp(a[0], b2[0], t);
      rows.push([s, ...line(s), ...[1, 2, 3].map(q => lerp(a[q], b2[q], n > 1 ? t * t * (3 - 2 * t) * 0.5 + t * 0.5 : t) * length)]);
    }
  }
  rows.push([
    1,
    ...line(1),
    ...shape
      .at(-1)
      .slice(1)
      .map(v => v * length),
  ]);
  const places = rows.map(r => r[0]);
  builder.loft(
    rows.map(r => r.slice(1)),
    {
      steps: 1,
      sides: far ? 6 : hooded ? 18 : 12,
      square: hooded ? 2 : 2.15,
      hide: (u, a) => {
        const s = places[Math.round(u * (places.length - 1))],
          v = Math.sin(a * Math.PI * 2);
        if (v < -0.7) return [0, s * along * 0.72, HIDE.shields, 0.5];
        // the head is covered by a few large plates, drawn as great scales; on a hooded neck the scale rows sweep obliquely along the ribs
        const fan = hooded ? sstep(0.032, 0.075, s) * sstep(0.205, 0.1, s) * Math.abs(Math.cos(a * Math.PI * 2)) : 0;
        return s < 0.03 ? [a * 9, s * 160, HIDE.scales, snake.wet] : [a * round * 1.35, s * along - fan * 3.2, HIDE.scales, snake.wet];
      },
      color: (u, a) => {
        const along = places[Math.round(u * (places.length - 1))],
          v = Math.sin(a * Math.PI * 2),
          side = Math.abs(a - 0.25) * 4, // 0 on the back, 1 at the flank
          blot = mottle(along * 34, a * 9, 4),
          tail = 1 - 0.35 * sstep(0.75, 1, along);
        let col = shade(paint.back, 0.82 + 0.4 * mottle(along * 130, a * 24, 1));
        if (snake.marks === 'saddled') {
          const saddle = Math.sin(along * 128 + 1.6 * mottle(along * 20, 3, 3));
          col = blend(col, paint.mark, 0.9 * sstep(-0.1, 0.35, saddle - side * 1.1 + 0.3) * sstep(0.04, 0.06, along));
          col = blend(
            col,
            paint.mark,
            0.8 * sstep(0.75, 0.95, Math.sin(along * 128 + 2.6)) * sstep(0.75, 0.95, side) * sstep(1.25, 1.1, side),
          );
        } else if (snake.marks === 'striped') {
          col = blend(col, paint.mark, 0.85 * sstep(0.12, 0.05, Math.abs(side - 0.62)));
          col = blend(col, shade(paint.back, 1.35), 0.6 * sstep(0.16, 0.05, side));
        } else {
          col = blend(col, paint.mark, 0.6 * sstep(0.4, 0.75, blot) + 0.25 * sstep(0.6, 0, side));
          col = blend(col, shade(paint.back, 1.5), 0.55 * sstep(0.85, 1, Math.sin(along * 150)) * sstep(0.2, 0.5, along) * (1 - side));
          // a hooded snake carries a darker margin along the dorsal hood
          if (hooded) {
            const hood = sstep(0.04, 0.08, along) * sstep(0.18, 0.11, along);
            col = blend(col, paint.mark, 0.32 * hood * sstep(0.4, 0.95, side));
          }
        }
        // a dark band from the eye to the corner of the jaw, a pale lip under it
        const cheek = sstep(0.028, 0.018, along) * sstep(0.004, 0.01, along);
        col = blend(col, paint.mark, 0.75 * cheek * sstep(0.36, 0.12, Math.abs(v - 0.14)));
        col = blend(col, paint.belly, sstep(-0.12, -0.5, v));
        if (hooded && v < -0.25) {
          // two subtle dark cross-bands across the raised throat shields
          const throat = sstep(0.065, 0.085, along) * sstep(0.155, 0.135, along) * sstep(0.3, 0.75, Math.sin(along * 130));
          col = blend(col, paint.mark, 0.5 * throat);
        }
        if (!far && along < 0.03) col = blend(col, [0.02, 0.015, 0.012], 0.85 * sstep(0.1, 0.03, Math.abs(v + 0.24)));
        return shade(col, tail);
      },
      limb: 0,
    },
  );
  if (far) return builder.parts({ skinned: false, limbs: true });
  // the eyes and the tongue sit on the frame of the head
  const at = line(0.0125),
    ahead = unit(line(0.004).map((v, k) => v - line(0.02)[k])),
    side = unit([ahead[2], 0, -ahead[0]]),
    up = [ahead[1] * side[2] - ahead[2] * side[1], ahead[2] * side[0] - ahead[0] * side[2], ahead[0] * side[1] - ahead[1] * side[0]],
    h = snake.girth * snake.neck * snake.head * length,
    place = (x, y, z) => at.map((v, k) => v + (side[k] * x + up[k] * y) * h + ahead[k] * z * length),
    turned = (x, y, z) => unit([0, 1, 2].map(k => side[k] * x + up[k] * y + ahead[k] * z));
  for (const s of [-1, 1])
    builder.eye({
      at: place(s * 0.66, 0.3, 0),
      r: 0.24 * h,
      face: turned(s, 0.25, 0.35),
      iris: paint.eye,
      pupil: snake.pupil,
      rings: 4,
      sides: 10,
      disc: 1.15,
    });
  const flesh = [0.05, 0.012, 0.014],
    root = [0, -0.05, 0.0125];
  builder.leg = -1;
  for (const s of [-1, 1])
    builder.grid(
      [
        [root, [0, 0, 0.028], [s * 0.1, 0.03, 0.034], [s * 0.34, 0.12, 0.042]].map(([x, y, z], i) => place(x - 0.05 + 0.02 * i, y, z)),
        [root, [0, 0, 0.028], [s * 0.1, 0.03, 0.034], [s * 0.34, 0.12, 0.042]].map(([x, y, z], i) => place(x + 0.05 - 0.02 * i, y, z)),
      ],
      { color: () => flesh, hide: () => [1, 0, HIDE.slick, 0.9] },
    );
  builder.leg = 0;
  return builder.parts({ skinned: false, limbs: true });
}
