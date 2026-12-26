/**
 * The plates of a helmet that lie before a face, beaten to the round of the head they guard: over the cheeks, and down the nose.
 *
 * @level part
 * @module
 */
import { HEAD } from '../bodies/figure-bones.js';
import { SKULL } from './head-presets.js';
import { dressedNear } from './outfit.js';

const OUT = 1.13, // how far out from the skull they lie, as a share,
  THICK = 0.0025, // and how thick they are (metres)
  STEP = 0.01, // how far apart two directions are that a plate's slope is taken from
  // each plate: between which heights it lies (as a direction from the middle of the head), from which angle round from the nose to
  // which at a share `t` of the way down, how far it stands off the face besides (metres), and how many steps of a near one go down it and across
  CHEEK = {
    from: 0.21,
    to: -0.66,
    round: t => [0.72 + 0.34 * t ** 3 - 0.1 * Math.sin(Math.PI * t), 1.72 - 0.62 * t ** 2],
    off: 0.004,
    steps: [10, 6],
  },
  // a cheek plate that comes round nearly to the nose and mouth, and whose foot hangs below the jaw by so many metres
  HUNG = {
    from: 0.21,
    to: -0.66,
    round: t => [0.62 - 0.36 * t ** 0.6 + 0.08 * t ** 4, 1.72 - 0.5 * t ** 2],
    off: 0.009,
    hang: 0.05,
    steps: [12, 7],
  },
  // a visor let down before the face, in two plates with a slit to see through between them
  VISOR = [
    { from: 0.2, to: 0.075, round: () => [-1.02, 1.02], off: 0.009, steps: [3, 12] },
    { from: -0.045, to: -0.74, round: t => [-1.05 + 0.32 * t * t, 1.05 - 0.32 * t * t], off: 0.012, beak: 0.016, steps: [8, 12] },
  ],
  NOSE = { from: 0.21, to: -0.17, round: t => [-0.075 - 0.03 * t, 0.075 + 0.03 * t], off: 0.009, steps: [6, 3] };

// How much further a visor's plate stands out over the nose, metres, at a height and an angle round: a ridge that falls away to the chin and cheeks.
const ridgeAt = (beak, y, a) => beak * Math.exp(-(((y + 0.24) / 0.26) ** 2) - (a / 0.34) ** 2);

/** The point of a plate at a height and an angle round, a little further out for its outer face. */
function pointAt(y, a, off) {
  const flat = Math.sqrt(1 - y * y),
    o = { x: 0, y: 0, z: 0, set: (x, y, z) => Object.assign(o, { x, y, z }) },
    d = { x: flat * Math.sin(a), y, z: flat * Math.cos(a) };
  SKULL.skull(d, o);
  const k = OUT + off / Math.hypot(o.x, o.y, o.z);
  return [o.x * k, o.y * k, o.z * k];
}

function slopeAt(y, a, off, beak) {
  const [p, q, r] = [
      [y, a],
      [y + STEP, a],
      [y, a + STEP],
    ].map(([high, round]) => pointAt(high, round, off + ridgeAt(beak, high, round))),
    [u, v] = [q.map((c, k) => c - p[k]), r.map((c, k) => c - p[k])],
    n = [v[1] * u[2] - v[2] * u[1], v[2] * u[0] - v[0] * u[2], v[0] * u[1] - v[1] * u[0]],
    long = Math.hypot(...n) || 1,
    out = n[0] * p[0] + n[1] * p[1] + n[2] * p[2] < 0 ? -1 : 1;
  return n.map(c => (c * out) / long);
}

function plate(fig, { from, to, round, off, beak = 0, hang = 0, steps }, side, colour) {
  const { body, HY: headHeight, lod } = fig,
    [down, across] = dressedNear(lod) ? steps : steps.map(n => Math.max(2, Math.ceil(n / 3))),
    row = across + 1;
  for (const face of [1, -1]) {
    const first = body.count / 3,
      index = [];
    for (let i = 0; i <= down; i++) {
      const t = i / down,
        [near, away] = round(t),
        y = from + (to - from) * t;
      for (let j = 0; j <= across; j++) {
        const a = near + ((away - near) * j) / across,
          // its rim is turned in, so that the two faces meet there
          rim = i === 0 || i === down || j === 0 || j === across,
          stands = off + ridgeAt(beak, y, a),
          [x, up, z] = pointAt(y, a, stands + (rim ? 0 : (face * THICK) / 2)),
          n = slopeAt(y, a, off, beak);
        body.raw(side * x, headHeight + up - hang * t ** 2, z, side * n[0] * face, n[1] * face, n[2] * face, ...colour, HEAD, HEAD, 1);
        if (i === down || j === across) continue;
        const at = i * row + j,
          // (a corner's quad is parted from its corner inward: a triangle all of the rim would lie in both faces at once)
          inward = (i === 0 && j === 0) || (i === down - 1 && j === across - 1),
          corners = inward
            ? [at, at + row, at + row + 1, at, at + row + 1, at + 1]
            : [at, at + row, at + 1, at + 1, at + row, at + row + 1];
        index.push(...(side * face > 0 ? corners : corners.toReversed()));
      }
    }
    body.triangles(first, index);
  }
}

/**
 * A visor, shut.
 * @param {object} fig - The figure being built, its surface tag set to the metal's.
 * @param {number[]} colour
 */
function addVisor(fig, colour) {
  for (const half of VISOR) plate(fig, half, 1, colour);
}

/**
 * @param {object} fig - The figure being built, its surface tag set to the metal's.
 * @param {number[]} colour
 * @param {boolean} nose - Whether a bar guards the nose.
 */
function addFaceGuards(fig, colour, nose) {
  for (const side of [-1, 1]) plate(fig, CHEEK, side, colour);
  if (nose) plate(fig, NOSE, 1, colour);
}

/**
 * Cheek plates that leave little of the face to be seen, and hang past the jaw.
 * @param {object} fig - The figure being built, its surface tag set to the metal's.
 * @param {number[]} colour
 */
function addHungGuards(fig, colour) {
  for (const side of [-1, 1]) plate(fig, HUNG, side, colour);
  plate(fig, NOSE, 1, colour);
}

export { addFaceGuards, addHungGuards, addVisor };
