/**
 * What is too fine on a horse's muzzle for its skin's own net (horse-skull.js): the two nostrils, each a soft comma with a rolled rim
 * round a dark inside, and the line of the mouth from one corner round the lips to the other. Both run out into the skin round them
 * and wear what it wears, so that nothing shows where they end.
 *
 * @level part
 * @module
 */

import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { cross, mixed, unit } from '../../math/numbers/vectors.js';
import { reachSkin } from './creature-drape.js';
import { joinRows, seatCorners, shadeRows, skinSeeker } from './creature-patch.js';
import { NOSTRIL } from './horse-landmarks.js';
import { BONE } from '../../motion/animals/quadruped-rig.js';

const INSIDE = [0.006, 0.0035, 0.0035], // the dark of the nostril and between the lips,
  LINING = [0.05, 0.022, 0.02], // and the wet skin just within the rim
  WET = 1.1, // tags: the lining and the lips' edge,
  SKIN = 1, // bare skin,
  DARK = 0.2, // and the inside, which no light shows
  ROUND = [0, 8, 24], // points round a nostril, and along half the mouth, by the detail
  ALONG = [0, 3, 16],
  LEAN = -0.62, // how far the nostril's length leans back from square to the face's line, radians
  LONG = 0.0195, // half its length, and half its breadth where it is widest, in the head's own lengths
  WIDE = 0.0087,
  // the rings from the dark out: how much of the outline's size each is, how far past it, how far off the skin, how much of the lining's colour and
  // how much of the skin's it has (the rest is the dark)
  RINGS = [
    [0.0, 0, -0.012, 0, 0],
    [0.62, 0, -0.0105, 0.05, 0],
    [0.92, 0, -0.0035, 0.6, 0],
    [1, 0.0008, 0.0008, 0.55, 0.45],
    [1, 0.0028, 0.0021, 0.1, 0.9],
    [1, 0.0065, 0.0012, 0, 1],
    [1, 0.0115, 0.0001, 0, 1],
  ],
  // the mouth's line, from the middle of the lips back to its corner: [across, out from the face, along]
  LINE = [
    [0, -0.0445, 0.424],
    [0.015, -0.0445, 0.42],
    [0.0275, -0.044, 0.405],
    [0.033, -0.043, 0.382],
    [0.0345, -0.0415, 0.356],
    [0.0345, -0.0385, 0.334],
  ];

// The nostril's outline at an angle round it, (u, v) across and up its own length: broad and round below and in front, drawn up behind into a narrow
// tail that curls back over itself, as a comma does.
function outline(a) {
  const v = Math.sin(a),
    up = sstep(-0.5, 1, v);
  return [WIDE * Math.cos(a) * lerp(1.12, 0.42, up) - 0.007 * up * up + 0.0018, LONG * v];
}

/**
 * The nostrils and the line of the mouth.
 *
 * @param {import('../builder/builder.js').GB} builder The horse being built, its frame in withers heights.
 * @param {object} options
 * @param {object} options.field The body's field.
 * @param {Function} options.head The head's frame (`headFrame`).
 * @param {number} options.size The head's size.
 * @param {number} options.detail The detail.
 * @param {(p: number[], n: number[]) => number[]} options.skin The coat at a point of the head: [r, g, b, tag].
 * @returns {Generator<void, void>} Drawn in steps (`runtime/frames/in-steps.js`).
 */
function* muzzle(builder, { field, head, size, detail, skin }) {
  const o = head(0, 0, 0),
    way = (x, up, along) => unit(head(x, up, along).map((c, i) => c - o[i])),
    n = ROUND[detail];
  for (const side of [1, -1]) {
    yield;
    // looking out to the side, a little forward and up
    const face = way(side * 0.9, 0.2, 0.3),
      long = unit(way(0, Math.cos(LEAN), Math.sin(LEAN)).map((v, i, w) => v - face[i] * w.reduce((sum, c, j) => sum + c * face[j], 0))),
      over = cross(long, face).map(v => v * side), // towards the lips' front
      from = head(side * NOSTRIL[0] * 0.3, NOSTRIL[1] - 0.0055, NOSTRIL[2] - 0.0085),
      place = (u, v) => from.map((c, i) => c + (over[i] * u + long[i] * v) * size),
      outs = Array.from({ length: n }, (_, j) => {
        const a = (j / n) * TAU,
          [u, v] = outline(a),
          [u0, v0] = outline(a - 0.05),
          [u1, v1] = outline(a + 0.05),
          l = Math.hypot(u1 - u0, v1 - v0) || 1;
        return { u, v, du: (v1 - v0) / l, dv: -(u1 - u0) / l };
      }),
      seek = skinSeeker(field),
      last = RINGS[RINGS.length - 1][1],
      reach = (u, v) => reachSkin(field, place(u, v), face, 0.12),
      // how far out the skin is about the nostril; within it, where the field is hollow, as far as those about it
      far = outs.map(({ u, v, du, dv }) => seek(place(u + du * last, v + dv * last), face, 0.12)),
      middle = far.reduce((sum, d) => sum + d, 0) / n,
      grid = RINGS.map(([broad, past, off, wet, bare], i) =>
        outs.map(({ u, v, du, dv }, j) => {
          const pu = u * broad + du * past,
            pv = v * broad + dv * past,
            at = place(pu, pv),
            share = Math.min(1, (Math.hypot(u, v) * broad + past) / (Math.hypot(u, v) + last)),
            level = lerp(middle, far[j], share),
            // the wing before the nostril stands out over the one behind it
            wing = off > 0 ? 1 + 0.9 * du : 1,
            deep = (past === last ? far[j] : past ? Math.max(level, reach(pu, pv)) : level) + off * wing * size,
            p = at.map((c, m) => c + face[m] * deep);
          const coat = bare ? skin(p, face) : null,
            inside = mixed(INSIDE, LINING, wet / Math.max(1e-6, 1 - bare) > 1 ? 1 : wet);
          return [p, face, coat ? mixed(inside, coat, bare) : inside, i > 3 ? coat[3] : i > 2 ? SKIN : i > 1 ? WET : DARK];
        }),
      );
    shadeRows(grid, true, side);
    seatCorners(grid[grid.length - 1], field);
    joinRows(builder, grid, true, side, [BONE.lip, BONE.lip, 1]);
  }
  yield* lips(builder, field, head, way, size, detail, skin);
}

// The seam of the lips: a dark line in the groove the field leaves between them, the wet edge of either lip beside it.
function* lips(builder, field, head, way, k, detail, skin) {
  const n = ALONG[detail],
    at = t => {
      const f = t * (LINE.length - 1),
        i = Math.min(LINE.length - 2, Math.floor(f));
      return mixed(LINE[i], LINE[i + 1], f - i);
    },
    // the rows across the seam: how far above it, how far off the skin, how much of the skin's colour
    across = [
      [0.0095, -0.0002, 1],
      [0.0055, 0.0003, 1],
      [0.0018, 0.0004, 0.6],
      [0.0, -0.002, 0],
      [-0.0018, 0.0003, 0.6],
      [-0.005, 0.0003, 1],
      [-0.0085, -0.0002, 1],
    ];
  for (const side of [1, -1]) {
    yield;
    const seek = skinSeeker(field),
      coats = [[], []], // of the upper lip and of the lower, each as at the edge of its strip
      grid = across.map(([above, off, bare]) =>
        Array.from({ length: n + 1 }, (_, j) => {
          const t = j / n,
            [x, up, along] = at(t),
            thin = lerp(1, 0.12, sstep(0.7, 1, t)), // it closes at the corner
            out = way(side * lerp(0.05, 1, sstep(0, 0.45, t)), -0.05, lerp(1, 0.05, sstep(0.05, 0.6, t))),
            from = head(side * x * 0.4, up + above * thin, along - 0.02),
            d = seek(from, out, 0.12) + (off - 0.0006 * sstep(0.85, 1, t)) * thin * k,
            p = from.map((c, i) => c + out[i] * d),
            coat = bare ? (coats[above > 0 ? 0 : 1][j] ??= skin(p, out)) : INSIDE;
          return [p, out, bare ? mixed(mixed(INSIDE, LINING, 0.6), coat, bare) : INSIDE, bare > 0.9 ? coat[3] : WET];
        }),
      );
    shadeRows(grid, false, side);
    seatCorners(
      [0, 1, 5, 6].flatMap(i => grid[i]),
      field,
    );
    joinRows(builder, grid, false, side, [BONE.lip, BONE.lip, 1]);
  }
}

export { muzzle };
