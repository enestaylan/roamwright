/**
 * The form of a bare foot as one field of distances, by measure: the heel, the arch that is hollow on its inner side, the instep, the bones at the
 * ankle's two sides, the pads it stands on, and its toes, each with its root, its bend and its pad. foot-form.js draws a skin over it.
 *
 * It lies in metres as a grown man's right one does who faces +z: his great toe toward +x, the ground at y = 0 and his shin's line at z = 0.
 * @level part
 * @module
 */
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { createCreatureField } from '../bodies/creature-field.js';

const SOLE = [
    // the outer side, which bears the foot from the heel to the little toe
    {
      muscle: [
        [0.001, 0.031, -0.033, 0.0302],
        [-0.005, 0.0285, 0.004, 0.0275],
        [-0.014, 0.023, 0.05, 0.0225],
        [-0.022, 0.018, 0.092, 0.0178],
        [-0.026, 0.0145, 0.116, 0.0142],
      ],
      k: 0.02,
    },
    // the inner side, arched
    {
      muscle: [
        [0.004, 0.046, -0.012, 0.0265],
        [0.013, 0.05, 0.035, 0.0225],
        [0.0185, 0.037, 0.08, 0.0195],
        [0.0255, 0.0212, 0.126, 0.0195],
      ],
      k: 0.024,
    },
    // the instep's height
    {
      muscle: [
        [0, 0.08, 0.018, 0.029],
        [0.004, 0.062, 0.052, 0.0245],
        [0.005, 0.041, 0.09, 0.0195],
        [0.002, 0.0235, 0.126, 0.0155],
      ],
      k: 0.026,
    },
    // the web the toes grow out of
    {
      muscle: [
        [0.026, 0.018, 0.139, 0.0135],
        [0.006, 0.0172, 0.146, 0.0118],
        [-0.014, 0.016, 0.139, 0.0108],
        [-0.032, 0.0145, 0.124, 0.0105],
      ],
      k: 0.014,
    },
    // the shin's end and the heel's cord behind it
    {
      muscle: [
        [0, 0.18, 0.006, 0.0315],
        [0, 0.125, 0.004, 0.0285],
        [0, 0.075, 0.012, 0.0285],
      ],
      k: 0.028,
    },
    {
      muscle: [
        [0, 0.18, -0.028, 0.0175],
        [0, 0.115, -0.0385, 0.0125],
        [0, 0.066, -0.0445, 0.0155],
        [0, 0.032, -0.036, 0.0275],
      ],
      k: 0.024,
    },
    { ball: [0.0275, 0.094, 0.007], r: [0.0105, 0.015, 0.0135], k: 0.016 }, // the ankle's bones, the inner one higher and further forward
    { ball: [-0.028, 0.081, -0.006], r: [0.0095, 0.016, 0.0125], k: 0.016 },
    { ball: [0.026, 0.0125, 0.129], r: [0.0205, 0.0125, 0.0195], k: 0.012 }, // the pads under the ball
    { ball: [-0.006, 0.0115, 0.128], r: [0.026, 0.0112, 0.0165], k: 0.012 },
    { ball: [0, 0.013, -0.031], r: [0.0275, 0.013, 0.0285], k: 0.012 }, // and the heel's
  ],
  // The toes from the great one out: where each has its root and its end (across, forward), its thickness there, and how flat its nail's end is
  TOES = [
    { root: [0.027, 0.134], end: [0.0282, 0.199], thick: 0.0134 },
    { root: [0.0075, 0.132], end: [0.0068, 0.195], thick: 0.0086 },
    { root: [-0.0075, 0.128], end: [-0.0094, 0.187], thick: 0.0081 },
    { root: [-0.0215, 0.121], end: [-0.0246, 0.1755], thick: 0.0077 },
    { root: [-0.034, 0.111], end: [-0.0383, 0.161], thick: 0.0075 },
  ],
  MELTS = 0.011, // how far a toe's root melts into the foot
  TOUCHES = 0.006, // and how far one toe into the next, so that no hole is left between two that touch at their ends
  FAR = 0.03,
  TOP = 0.15; // how high the field is drawn

const melted = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

// A row of `TOES` for a toe of a foot that has more or fewer: the great one is its own, the others share the breadth that four have.
function toeAt(toe, count) {
  if (!toe) return TOES[0];
  const others = count - 1,
    place = others === 1 ? 2 : 1 + ((toe - 1 + 0.5) / others) * 4 - 0.5,
    from = clamp(Math.floor(place), 1, 3),
    share = place - from,
    mix = (a, b) => a.map((v, k) => lerp(v, b[k], share)),
    [a, b] = [TOES[from], TOES[from + 1]];
  return { root: mix(a.root, b.root), end: mix(a.end, b.end), thick: lerp(a.thick, b.thick, share) * Math.min(1.7, 4 / others) };
}

/**
 * A toe's line: its root, over the bend in its middle, down to the pad at its end.
 *
 * @param {number} toe Which, from the great one.
 * @param {number} count How many there are.
 * @returns {number[][]} Places and how thick it is at each.
 */
function toeLine(toe, count) {
  const { root, end, thick } = toeAt(toe, count),
    tip = [end[0], end[1] - thick],
    on = t => [lerp(root[0], tip[0], t), lerp(root[1], tip[1], t)],
    [bend, low] = [on(0.5), on(0.8)],
    great = toe === 0;
  return [
    [root[0], great ? 0.02 : 0.0195, root[1], thick * (great ? 1.12 : 1.06)],
    [bend[0], great ? 0.0185 : 0.0205, bend[1], thick * (great ? 0.94 : 0.94)],
    [low[0], great ? 0.0148 : 0.0135, low[1], thick * (great ? 1 : 0.96)],
    [tip[0], thick * (great ? 0.98 : 1.02), tip[1], thick],
  ];
}

// A spindle through a line's places.
function spindle(line) {
  const smooth = [];
  for (let i = 0; i + 1 < line.length; i++)
    for (let s = 0; s < 4; s++) {
      const t = s / 4,
        [p, a, b, q] = [line[Math.max(0, i - 1)], line[i], line[i + 1], line[Math.min(line.length - 1, i + 2)]];
      smooth.push(
        a.map((v, k) => v + 0.5 * t * (b[k] - p[k] + t * (2 * p[k] - 5 * v + 4 * b[k] - q[k] + t * (3 * (v - b[k]) + q[k] - p[k])))),
      );
    }
  smooth.push(line[line.length - 1]);
  const box = [0, 1, 2].map(k => [Math.min(...smooth.map(p => p[k])), Math.max(...smooth.map(p => p[k]))]);
  return (x, y, z) => {
    const off = Math.hypot(...[x, y, z].map((v, k) => Math.max(0, box[k][0] - v, v - box[k][1])));
    if (off > FAR) return off - 0.014;
    let best = Infinity;
    for (let i = 0; i + 1 < smooth.length; i++) {
      const [a, b] = [smooth[i], smooth[i + 1]],
        d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]],
        t = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / (d[0] * d[0] + d[1] * d[1] + d[2] * d[2]), 0, 1);
      best = Math.min(best, Math.hypot(x - a[0] - d[0] * t, y - a[1] - d[1] * t, z - a[2] - d[2] * t) - lerp(a[3], b[3], t));
    }
    return best;
  };
}

/**
 * The field of a foot.
 *
 * @param {number} count How many toes it has.
 * @param {number} aside Added to x, so that the whole foot lies at x > 0 (creature-net.js draws that side alone).
 * @returns {{ at: (x: number, y: number, z: number) => number, box: number[], lines: number[][][] }} `at`: less than 0 within; `box`: round it, in pairs;
 *   `lines`: each toe's (`toeLine`).
 */
function footSolid(count, aside) {
  // the field's own twin on the other side of its middle plane is out of reach
  const moved = row => [row[0] + aside, ...row.slice(1)],
    body = createCreatureField(
      SOLE.map(part => (part.ball ? { ...part, ball: moved(part.ball) } : { ...part, muscle: part.muscle.map(moved) })),
      { axes: 3 },
    ),
    lines = Array.from({ length: count }, (_, toe) => toeLine(toe, count)),
    toes = lines.map(spindle);
  return {
    lines,
    box: [aside - 0.056, aside + 0.05, 0, TOP, -0.07, 0.205],
    at(x, y, z) {
      const foot = body.at(x, y, z);
      if (z < 0.08) return foot;
      let toe = Infinity;
      for (const distance of toes) toe = melted(toe, distance(x - aside, y, z), TOUCHES);
      // it stands: what would hang under the ground is pressed flat on it
      return Math.max(melted(foot, toe, MELTS), -y);
    },
  };
}

export { footSolid, toeLine };
