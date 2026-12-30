/**
 * An ear, sculpted as a relief on its own leaning plane: the rolled rim (helix) with the furrow inside it, the ridge that forks
 * above (antihelix), the bowl (concha) with the rim's root running into it, the two small flaps that guard the ear's hole, and
 * the lobe; behind, the shell that turns back to the head. Millimetres in the ear's plane: `e` back from where it joins the
 * head, `f` up from its middle. The same ear serves both sides.
 *
 * @level part
 * @module
 */
import { bell, clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { keptOnce } from '../../runtime/workers/kept-once.js';

// The outline, from the root of the rim up, over, down the back to the lobe and up its front edge.
const OUTLINE = [
    [0.5, 3],
    [-0.6, 11],
    [1.4, 20.5],
    [7.5, 27.8],
    [15.5, 31],
    [24, 29.6],
    [30.6, 24],
    [33.8, 15],
    [33.4, 5],
    [30.6, -4.6],
    [26, -13],
    [21.4, -20],
    [17, -26.4],
    [11.4, -30.8],
    [5.6, -31],
    [1.6, -27],
    [0, -20.5],
    [-1.2, -13.5],
    [-2.6, -7],
    [-2.2, -1.5],
  ],
  BOWL = [9.5, -4.5], // the middle of the bowl, from which the relief is laid out in rays
  RAYS = 54,
  RINGS = 17,
  LEAN = [0.08, 0.27, 0.2], // how far the ear stands off the head (radians) at its lobe, its middle and its top
  BACK = 0.2, // and leans back at its top
  THICK = 2.6;

function smoothLoop(points, t) {
  const n = points.length,
    s = (((t % 1) + 1) % 1) * n,
    i = Math.floor(s),
    u = s - i,
    p = k => points[(i + k + n) % n],
    out = [0, 0];
  for (let c = 0; c < 2; c++) {
    const [a, b, d, e] = [p(-1)[c], p(0)[c], p(1)[c], p(2)[c]];
    out[c] = 0.5 * (2 * b + (d - a) * u + (2 * a - 5 * b + 4 * d - e) * u * u + (3 * b - a - 3 * d + e) * u * u * u);
  }
  return out;
}
const fromLine = (line, e, f) => {
  let least = Infinity,
    along = 0,
    length = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1],
      [bx, by] = [line[i][0] - ax, line[i][1] - ay],
      l = Math.hypot(bx, by),
      t = clamp(((e - ax) * bx + (f - ay) * by) / (l * l), 0, 1),
      d = Math.hypot(e - ax - bx * t, f - ay - by * t);
    if (d < least) [least, along] = [d, length + l * t];
    length += l;
  }
  return [least, along / length];
};
const RIM = Array.from({ length: 121 }, (_, i) => smoothLoop(OUTLINE, i / 120)),
  RIDGE = [
    [15, -16.5],
    [21, -9.5],
    [23.4, 0],
    [21.6, 8.5],
    [18, 14.5],
  ],
  FORKS = [
    [
      [18, 14.5],
      [15.5, 19],
      [13.6, 23.5],
    ],
    [
      [18, 14.5],
      [12, 14.6],
      [5.5, 14],
    ],
  ],
  ROOT = [
    [1, 9],
    [2.4, 3.4],
    [7.4, 1.6],
    [13, 2.4],
  ];
// How far the ear's face stands out of its plane at a place.
function relief(behind, above) {
  const [rim, along] = fromLine(RIM, behind, above),
    lobe = sstep(-15, -23, above),
    // the rolled rim runs from the root (0) round to the lobe, and is widest above
    rolled = sstep(0, 0.05, along) * sstep(0.66, 0.5, along),
    [ridge] = fromLine(RIDGE, behind, above),
    upper = fromLine(FORKS[0], behind, above)[0],
    lower = fromLine(FORKS[1], behind, above)[0],
    [root, down] = fromLine(ROOT, behind, above);
  let height = 0;
  height += rolled * (4.4 * bell(rim - 2.1, 2.3) - 1.6 * bell(rim - 6, 2.4)); // the rim, and the furrow under it
  height += 3.4 * bell(ridge, 3.6) * (1 - 0.6 * lobe);
  height += 2.4 * bell(upper, 3) + 2 * bell(lower, 2.4);
  // the bowl, deepest toward the hole, parted by the rim's root
  const bowl = Math.hypot((behind - 9.6) / 11, (above + 3.2) / 13);
  height -= 11 * sstep(1.12, 0.3, bowl) + 5 * bell(Math.hypot((behind - 4) / 5, (above + 5) / 5), 1);
  height += 4.6 * bell(root, 2.4) * (1 - 0.8 * sstep(0.6, 1, down));
  height += 5.6 * bell(Math.hypot((behind + 0.4) / 4.4, (above + 7) / 6), 1); // the flap before the hole
  height += 3 * bell(Math.hypot((behind - 13) / 4.4, (above + 14.6) / 3.6), 1); // and the one below it
  height -= 2.4 * bell(Math.hypot((behind - 6.4) / 3, (above + 14.6) / 4), 1); // the notch between them
  height += lobe * 1.9 * sstep(0, 5, rim);
  return height;
}

/**
 * The ear's points: its face in rings from the bowl out to the rim, then the rim's back and the shell to the head. `e`, `f` and
 * `h` of each (its plane, and how far out of it), and three points a triangle, wound to face out on the left side of a head.
 * @param {number} [coarse=1]
 * @returns {{ at: Float64Array, index: Uint32Array, back: number }} `back`: the first point that is behind the rim.
 */
const earForm = (coarse = 1) => keptOnce(`ear ${coarse}`, () => earMade(coarse));
function earMade(coarse) {
  const rays = Math.max(12, Math.round(RAYS / coarse)),
    rings = Math.max(4, Math.round(RINGS / coarse)),
    at = [],
    index = [];
  // the rays end at places as far apart as one another along the outline (which runs the way of the clock: taken backward)
  const STEPS = 480,
    walk = [0];
  for (let k = 1; k <= STEPS; k++) {
    const [a, b] = [smoothLoop(OUTLINE, (k - 1) / STEPS), smoothLoop(OUTLINE, k / STEPS)];
    walk.push(walk[k - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const edge = Array.from({ length: rays }, (_, i) => {
    const s = walk[STEPS] * (1 - i / rays);
    let k = 1;
    while (k < STEPS && walk[k] < s) k++;
    return smoothLoop(OUTLINE, (k - 1 + (s - walk[k - 1]) / (walk[k] - walk[k - 1])) / STEPS);
  });
  at.push(BOWL[0], BOWL[1], relief(...BOWL));
  for (let r = 1; r <= rings; r++)
    for (let i = 0; i < rays; i++) {
      const s = Math.pow(r / rings, 0.86),
        e = lerp(BOWL[0], edge[i][0], s),
        f = lerp(BOWL[1], edge[i][1], s);
      at.push(e, f, relief(e, f) - (r === rings ? 0.8 : 0));
    }
  const back = at.length / 3;
  // behind the rim: round the edge, across the back, and in to the head
  for (const [inward, deep] of [
    [0.02, 1.5],
    [0.1, THICK],
    [0.32, THICK + 2.2],
    [0.62, THICK + 9],
    [0.7, THICK + 24],
  ])
    for (let i = 0; i < rays; i++) {
      const e = lerp(edge[i][0], 5, inward),
        f = lerp(edge[i][1], -1, inward * 0.85);
      at.push(e, f, relief(...edge[i]) * (1 - inward) - 0.8 - deep);
    }
  const row = r => 1 + (r - 1) * rays,
    rows = rings + 5;
  for (let i = 0; i < rays; i++) {
    const j = (i + 1) % rays;
    index.push(0, row(1) + i, row(1) + j);
    for (let r = 1; r < rows; r++) index.push(row(r) + i, row(r + 1) + j, row(r) + j, row(r) + i, row(r + 1) + i, row(r + 1) + j);
  }
  return { at: Float64Array.from(at), index: Uint32Array.from(index), back };
}

// A pointed ear: from which height of its rim to which it is drawn up, how far behind its front that is strongest and how broad it is there,
// and which way and how far (millimetres: out, up, forward)
const POINTED = { from: 2, to: 30, behind: 17, wide: 11, way: [7, 30, -15] };

/**
 * Where a point of the ear lies on the left side of the sculpted head (millimetres).
 *
 * @param {number} behind
 * @param {number} above
 * @param {number} height
 * @param {{ size?: number, flare?: number, lobe?: number, point?: number, x: (f: number) => number }} own - The ear's size (1), how far it
 *   stands off besides (radians), how much longer its lobe is, how far its rim is drawn up to a point (0 to 1), and the head's surface at a height of the ear.
 * @param {number[]} out
 * @returns {number[]} `out`.
 */
function placeEar(behind, above, height, { size = 1, flare = 0, lobe = 0, point = 0, x }, out) {
  const down = above < -14 ? 1 + lobe * 0.5 : 1,
    bentAbove = above < -14 ? -14 + (above + 14) * down : above,
    lean = (above < 0 ? lerp(LEAN[1], LEAN[0], sstep(0, -26, above)) : lerp(LEAN[1], LEAN[2], sstep(0, 28, above))) + flare,
    [ce, se] = [Math.cos(lean), Math.sin(lean)],
    [cb, sb] = [Math.cos(BACK), Math.sin(BACK)],
    e1 = behind * size,
    h1 = height * size,
    back = e1 * ce - h1 * se,
    up = bentAbove * size,
    side = e1 * se + h1 * ce,
    join = sstep(14, 0, behind); // the front of the ear lies on the head; the rest stands on its own plane
  out[0] = lerp(x(0), x(bentAbove), join) + side - 0.4;
  out[1] = EAR_AT[0] + up * cb - back * sb;
  out[2] = EAR_AT[1] - back * cb - up * sb;
  if (point) {
    const drawn = point * sstep(POINTED.from, POINTED.to, above) * Math.exp(-(((behind - POINTED.behind) / POINTED.wide) ** 2));
    for (let k = 0; k < 3; k++) out[k] += POINTED.way[k] * drawn;
  }
  return out;
}
/** Where the ear's own middle lies on the head, in millimetres: up, forward. */
const EAR_AT = [-11, -1];

// What of the head an ear stands before, from where it joins
const BEFORE = { up: 2, tall: 26, back: 13, long: 13, beside: 45 };
/**
 * Whether a place of the sculpted head lies under an ear, where hair laid on the skin would come up through it.
 *
 * @param {number[]} place Its x, y and z: across, up and forward, millimetres.
 * @returns {boolean} Whether it does.
 */
const underEar = ([x, y, z]) =>
  Math.abs(x) > BEFORE.beside && Math.hypot((y - EAR_AT[0] - BEFORE.up) / BEFORE.tall, (z - EAR_AT[1] + BEFORE.back) / BEFORE.long) < 1;

// The same with what lies just before and below it, where a lock from the temple would hang across it
const ACROSS = { up: -8, tall: 44, back: 11, long: 14 };
/**
 * Whether a place lies where hair that is cut or combed clear of the ears does not hang: over an ear, or down past it.
 *
 * @param {number[]} place Its x, y and z: across, up and forward, millimetres.
 * @returns {boolean} Whether it does.
 */
const acrossEar = ([x, y, z]) =>
  Math.abs(x) > BEFORE.beside && Math.hypot((y - EAR_AT[0] - ACROSS.up) / ACROSS.tall, (z - EAR_AT[1] + ACROSS.back) / ACROSS.long) < 1;

export { EAR_AT, acrossEar, earForm, placeEar, underEar };
