/**
 * What the years do to a pitched roof: a ridge that has settled between its gables, slopes hollowed where the rafters gave, eaves that
 * wander, and here and there a tile slipped or gone. Read from a house's own rolls (window-dress.js), never drawn from its random
 * stream, so a house keeps every other choice it had. Worker-safe.
 *
 * @level matter
 * @module
 */

import { dim } from '../../math/numbers/color.js';
import { clamp } from '../../math/numbers/scalar.js';

// The salts a roof's rolls are taken with (beside window-dress.js's DRESS_SALT, whose numbers end well under these).
const SALT = Object.freeze({
  tired: 201,
  lean: 202,
  hollow: 203,
  eave: 204,
  tone: 205,
  loose: 206,
  along: 207,
  down: 208,
  skew: 209,
  kind: 210,
});
/** How far a roof gives, in metres, and how finely its slopes are cut to show it. */
export const ROOF_AGE = Object.freeze({
  sag: 0.23, // the most a ridge has settled at its lowest
  perMetre: 0.031, // and at most this much to each metre of ridge: a short ridge hardly gives
  least: 0.3, // the share of that every roof has settled, however well kept
  hollow: 0.07, // the most a slope has sunk between ridge and eaves, besides the ridge's own settling
  plate: 0.82, // how far down the slope the wall carries it, as a share
  eave: 0.045, // how far a row of eaves tiles stands out or back from the line
  panel: 1.9, // metres of roof to a panel along the ridge
  rows: 3, // panels from ridge to eaves
  thick: 0.15, // the slope's thickness
  loose: 5, // the most tiles slipped or gone on a slope
});
const TILE = Object.freeze({ w: 0.31, l: 0.3, thick: 0.028 }); // one tile's face, as the roof's texture lays them

/**
 * How one house's roof has aged.
 * @param {{ fraction: Function }} dress - The house's rolls (`windowDress`).
 * @param {number} length - Metres of ridge between the gable walls.
 * @returns {{ tired: number, columns: number, lower: (u: number, v: number, side: number) => number, pick: Function }}
 *   `tired`, 0 a kept roof to 1 a worn-out one; `columns`, the panels along the ridge; `lower(u, v, side)`, metres the roof has
 *   sunk `u` metres along the ridge from its middle and the share `v` down the slope (0 ridge, 1 eaves) on `side` (1 or -1): none
 *   at the gables, which stand; `pick(salt, side, i)`, a roll of its own in 0..1.
 */
export function roofAge(dress, length) {
  const pick = (salt, side = 1, i = 0) => dress.fraction(side > 0 ? 5 : 6, 0, i, salt),
    tired = pick(SALT.tired) ** 2,
    sag = Math.min(ROOF_AGE.sag, length * ROOF_AGE.perMetre) * (ROOF_AGE.least + (1 - ROOF_AGE.least) * tired),
    bend = 0.72 + 0.7 * pick(SALT.lean), // where along the ridge it is lowest: rarely the middle
    hollows = [1, -1].map(side => ROOF_AGE.hollow * (0.15 + 0.85 * pick(SALT.hollow, side) * (0.4 + 0.6 * tired)));
  const lower = (u, v, side) => {
    const t = clamp(u / length + 0.5, 0, 1) ** bend,
      bow = 4 * t * (1 - t);
    const w = clamp(v / ROOF_AGE.plate, 0, 1); // the wall plate stands, and the rafters rest on it
    return bow * (sag * (1 - w) + hollows[side > 0 ? 0 : 1] * Math.sin(Math.PI * w));
  };
  return { tired, columns: clamp(Math.round(length / ROOF_AGE.panel), 3, 8), lower, pick };
}

const quad = (B, n, c, a, b, d, e, tones) => {
  const put = (p, k) => B.raw(p[0], p[1], p[2], n[0], n[1], n[2], c[0] * k, c[1] * k, c[2] * k);
  put(a, tones[0]);
  put(b, tones[1]);
  put(d, tones[2]);
  put(a, tones[0]);
  put(d, tones[2]);
  put(e, tones[3]);
};
const EVEN = [1, 1, 1, 1];

/**
 * One slope of an aged roof, in the frame of its ridge (along x, `rise` up): a slab of panels that follows the roof's sinking,
 * its eaves uneven, with a few tiles slipped or gone. Its normals stay the plain slope's, so the tiles laid on it by the
 * material run on unbroken from panel to panel; the material reads the lie of each panel from the surface itself.
 * @param {object} builder - The builder the roof goes in.
 * @param {ReturnType<typeof roofAge>} age - How the roof has aged.
 * @param {object} o
 * @param {number} o.side - 1 for the slope facing +z, -1 for -z.
 * @param {number} o.length - Metres of ridge between the gable walls.
 * @param {number} o.over - Metres the roof reaches past each gable.
 * @param {number} o.rise - The ridge's height.
 * @param {number} o.slope - Metres from ridge to eaves down the slope.
 * @param {number} o.pitch - The slope's angle from level, in radians.
 * @param {number[]} o.color - The tiles' colour, linear.
 */
export function agedSlope(builder, age, { side, length, over, rise, slope, pitch, color }) {
  const { columns, lower, pick, tired } = age,
    { rows, thick } = ROOF_AGE,
    sin = Math.sin(pitch),
    cos = Math.cos(pitch),
    up = [0, cos, side * sin],
    out = [0, -sin, side * cos], // down the slope
    alongX = i => (i / columns - 0.5) * (length + over * 2),
    eaves = i => (i === 0 || i === columns ? 0 : ROOF_AGE.eave * (pick(SALT.eave, side, i) * 2 - 1)),
    // a point u along the ridge, s metres down the slope, h off its middle layer
    at = (u, s, h) => [u, rise - sin * s + cos * h - lower(u, s / slope, side), side * (cos * s + sin * h)],
    // the same point on the flat panel over it, where a tile lies
    onPanel = (u, s, h) => {
      const i = clamp(Math.floor((u / (length + over * 2) + 0.5) * columns), 0, columns - 1),
        r = clamp(Math.floor((s / slope) * rows), 0, rows - 1),
        fu = (u / (length + over * 2) + 0.5) * columns - i,
        fr = (s / slope) * rows - r,
        low = (a, b) => lower(alongX(i + a), (r + b) / rows, side),
        sunk = (low(0, 0) * (1 - fu) + low(1, 0) * fu) * (1 - fr) + (low(0, 1) * (1 - fu) + low(1, 1) * fu) * fr;
      return [u, rise - sin * s + cos * h - sunk, side * (cos * s + sin * h)];
    },
    point = (i, r, h) => at(alongX(i), (slope + (r === rows ? eaves(i) : 0)) * (r / rows), h),
    tone = (i, r) => 0.93 + 0.14 * pick(SALT.tone, side, i * (rows + 1) + r),
    // a face through four corners given round its edge from the left, seen from outside, for either slope
    face = (n, a, b, c, d, tones = EVEN) =>
      side > 0 ? quad(builder, n, color, a, b, c, d, tones) : quad(builder, n, color, b, a, d, c, [tones[1], tones[0], tones[3], tones[2]]);
  const t = thick / 2,
    under = up.map(x => -x);
  for (let i = 0; i < columns; i++) {
    for (let r = 0; r < rows; r++)
      face(up, point(i, r + 1, t), point(i + 1, r + 1, t), point(i + 1, r, t), point(i, r, t), [
        tone(i, r + 1),
        tone(i + 1, r + 1),
        tone(i + 1, r),
        tone(i, r),
      ]);
    face(out, point(i, rows, -t), point(i + 1, rows, -t), point(i + 1, rows, t), point(i, rows, t));
    face(under, point(i + 1, rows, -t), point(i, rows, -t), point(i, 0, -t), point(i + 1, 0, -t));
  }
  for (const [i, way] of [
    [0, -1],
    [columns, 1],
  ])
    for (let r = 0; r < rows; r++) {
      const corners = [point(i, r + 1, -t), point(i, r, -t), point(i, r, t), point(i, r + 1, t)];
      if (way < 0) corners.reverse();
      face([way, 0, 0], corners[0], corners[1], corners[2], corners[3]);
    }
  const loose = Math.round(ROOF_AGE.loose * tired * (0.5 + pick(SALT.loose, side)) + 0.4);
  for (let k = 0; k < loose; k++) looseTile(k);

  // A tile out of its place: slid down a little and skewed over its neighbours, some as far as over the eaves; or gone, with the
  // dark of the battens where it lay.
  function looseTile(k) {
    const u = (pick(SALT.along, side, k) - 0.5) * (length - 0.8),
      gone = pick(SALT.kind, side, k) < 0.4,
      s = 0.5 + pick(SALT.down, side, k) * (slope - (gone ? 1 : 0.52)),
      turn = gone ? 0 : (pick(SALT.skew, side, k) - 0.5) * 0.9,
      cu = Math.cos(turn) / 2,
      su = Math.sin(turn) / 2,
      low = t + 0.014, // clear of the slope under it as far off as a tile is still seen
      high = low + (gone ? 0 : TILE.thick),
      corner = (x, y, h) => onPanel(u + x * TILE.w * cu - y * TILE.l * su, s + x * TILE.w * su + y * TILE.l * cu, h),
      col = dim(color, gone ? 0.2 : 0.82 + 0.5 * pick(SALT.tone, side, 90 + k)),
      lay = (n, a, b, c, d) => (side > 0 ? quad(builder, n, col, a, b, c, d, EVEN) : quad(builder, n, col, b, a, d, c, EVEN));
    lay(up, corner(-1, 1, high + (gone ? 0 : 0.012)), corner(1, 1, high + (gone ? 0 : 0.012)), corner(1, -1, high), corner(-1, -1, high));
    if (gone) return;
    lay(out, corner(-1, 1, low), corner(1, 1, low), corner(1, 1, high + 0.012), corner(-1, 1, high + 0.012));
    lay([1, 0, 0], corner(1, 1, low), corner(1, -1, low), corner(1, -1, high), corner(1, 1, high + 0.012));
    lay([-1, 0, 0], corner(-1, -1, low), corner(-1, 1, low), corner(-1, 1, high + 0.012), corner(-1, -1, high));
  }
}

/**
 * The ridge of an aged roof: caps bedded one after another along it, each a little up or down, following its settling.
 * @param {object} builder - The builder the roof goes in.
 * @param {ReturnType<typeof roofAge>} age - How the roof has aged.
 * @param {{ length: number, over: number, rise: number, color: number[] }} o - As `agedSlope`'s; `color`, the caps'.
 */
export function agedRidge(builder, age, { length, over, rise, color }) {
  const { columns, lower, pick } = age,
    n = Math.round(columns * 1.5),
    half = (length + over * 2 + 0.05) / 2,
    y0 = rise + 0.05,
    width = 0.18;
  const lifted = i => (i < 0 || i >= n ? -1 : 0.1 + 0.05 * pick(SALT.eave, 1, 32 + i)); // none past the ends, which stand open
  for (let i = 0; i < n; i++) {
    const u0 = -half + (i / n) * half * 2,
      u1 = -half + ((i + 1) / n) * half * 2,
      lift = lifted(i),
      col = dim(color, 0.88 + 0.26 * pick(SALT.tone, 1, 64 + i)),
      lowAt = u => y0 - lower(u, 0, 1),
      [a, highEnd] = [lowAt(u0), lowAt(u1)],
      top = width * 0.42;
    for (const s of [1, -1]) {
      const n1 = [0, 0.62, s * 0.785],
        foot0 = [u0, a - 0.05, s * width],
        foot1 = [u1, highEnd - 0.05, s * width],
        head0 = [u0, a + lift, s * top],
        head1 = [u1, highEnd + lift, s * top];
      if (s > 0) quad(builder, n1, col, foot0, foot1, head1, head0, EVEN);
      else quad(builder, n1, col, foot1, foot0, head0, head1, EVEN);
    }
    quad(builder, [0, 1, 0], col, [u0, a + lift, top], [u1, highEnd + lift, top], [u1, highEnd + lift, -top], [u0, a + lift, -top], EVEN);
    // a cap's end is seen where it stands proud of a lower neighbour, and at the ridge's two ends
    if (lift > lifted(i + 1))
      quad(
        builder,
        [1, 0, 0],
        col,
        [u1, highEnd - 0.05, width],
        [u1, highEnd - 0.05, -width],
        [u1, highEnd + lift, -top],
        [u1, highEnd + lift, top],
        EVEN,
      );
    if (lift > lifted(i - 1))
      quad(builder, [-1, 0, 0], col, [u0, a - 0.05, -width], [u0, a - 0.05, width], [u0, a + lift, top], [u0, a + lift, -top], EVEN);
  }
}
