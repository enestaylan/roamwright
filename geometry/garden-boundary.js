// Street face of an old kitchen garden, in the house kit's frame. The plaster breaks away over the
// coursed footing; joints between capstones drain onto the limewash below them.
import { dim } from '../math/color.js';
import { facePut } from './house-kit-frame.js';
import { kitSmudge, kitStain } from './house-kit-marks.js';

/** Builds the street-facing wall of a planted plot in its local frame, along x with the street on +z. */
export function gardenBoundary(kit, { length, height, drop, plaster, stone, rng, shapes, facing = kit.wall }) {
  const face = facePut(0, length / 2, 0.3),
    weatherFace = facePut(0, length / 2, 0.36);
  const damp = dim(plaster, 0.77);
  kit.rubble.box(0, -drop - 0.6, 0, length, drop + height + 0.6, 0.58, dim(stone, 0.83));
  const bays = Math.ceil(length / 0.78);
  let lip = 0.48;
  for (let i = 0; i < bays; i++) {
    const left = length * (i / bays - 0.5);
    const right = left + length / bays;
    const next = 0.31 + 0.32 * rng() + 0.23 * Math.sin(i * 0.68);
    const mid = (left + right) / 2;
    // A trowelled face reaches a ragged lower edge. Its metre-sized facets carry subtle undulations in the wash.
    const bottom = [left, lip, 0.322],
      corner = [right, next, 0.322];
    const top = [left, height, 0.322],
      end = [right, height, 0.322];
    const centre = [mid, 0.55 * height + 0.35 * rng(), 0.331 + rng() * 0.028];
    const wash = dim(plaster, 0.88 + rng() * 0.1);
    for (const [a, b] of [
      [bottom, corner],
      [corner, end],
      [end, top],
      [top, bottom],
    ]) {
      for (const p of [a, b, centre]) {
        const tone = p === centre ? wash : p[1] < 1 ? damp : plaster;
        facing.raw(...p, 0, 0, 1, ...tone);
      }
    }
    // Lime repairs feather out around the irregular edge of a hand-sized spall.
    if (i % 4 === 1) {
      const y = 0.85 + rng() * 1.25,
        w = 0.2 + 0.18 * rng(),
        h = w * (0.55 + rng());
      const patched = dim(plaster, 0.95 + rng() * 0.12);
      const rim = [
        [-1, 0.2],
        [-0.7, -0.75],
        [0.26, -0.58],
        [0.84, -0.28],
        [1, 0.41],
        [0.29, 0.88],
        [-0.41, 0.69],
      ];
      for (let j = 0; j < rim.length; j++) {
        for (const [dx, dy] of [rim[j], rim[(j + 1) % rim.length]]) facing.raw(mid + dx * w, y + dy * h, 0.364, 0, 0, 1, ...wash);
        facing.raw(mid, y, 0.372, 0, 0, 1, ...patched);
      }
    }
    // Lower courses show through the ragged edge. Only the outer skin of each stone projects from the rubble bed.
    const courses = Math.ceil(Math.max(lip, next) / 0.24);
    for (let row = 0; row < courses; row++) {
      const split = left + (right - left) * (0.23 + 0.48 * rng());
      for (const [a, b] of [
        [left, split],
        [split, right],
      ]) {
        const base = 0.23 * row - 0.04;
        const h = Math.min(0.215, lip + ((next - lip) * ((a + b) / 2 - left)) / (right - left) - base);
        if (h > 0.06) face(kit.stone, shapes.boxF, dim(stone, 0.68 + 0.21 * rng()), (a + b) / 2, base, 0.002, b - a - 0.018, h, 0.035);
      }
    }
    const cap = dim(stone, 0.88 + 0.13 * rng());
    kit.stone.box(mid, height - 0.012, 0, right - left - 0.009, 0.16 + 0.025 * rng(), 0.8, cap);
    // Cap runoff varies independently of the plaster's repeating surface texture.
    if (i % 3 === 1) kitStain(kit, weatherFace, left, height, 0.22 + 0.37 * rng(), 0.6 + 1.25 * rng(), rng());
    if (i % 4 === 2) kitSmudge(kit, weatherFace, mid, next, 1.1, 0.5 + 0.35 * rng());
    lip = next;
  }
}
