/**
 * The face of an eyeball, from the middle of its pupil to where the lids hide it (creature-eye.js sets it in its socket). A plain one is a disc on the
 * ball, for an eye seen from a few steps off. A deep one is what an eye is close to: the iris a shallow dish behind the clear front of the ball, which
 * alone takes the light, its fibres running out from the pupil, a dark ring at its edge, the shade of the upper lid across its top and light gathered at
 * its foot. Its pupil is drawn in rings, each a little wider and rounder than the last, and each ring's tag says how dark it has to be for the pupil to
 * reach it: the figure's material (rendering/materials/eye-dark.js) opens the pupil by the hour, with nothing posed for it.
 *
 * @level part
 * @module
 */
import { hashNumber } from '../../math/numbers/random.js';
import { lerp, sstep, TAU } from '../../math/numbers/scalar.js';
import { PUPIL_TAG } from '../bodies/eye-tags.js';

const BLACK = [0.0015, 0.0015, 0.002],
  EDGE = 0.985, // where the ball turns under the lids, in its radii
  OPENS = [0, 0.12, 0.3, 0.55, 0.8, 1], // how far open the pupil is at each ring
  BEYOND = [0.4, 0.76, 0.9, 1], // the rings between the widest pupil and the iris's edge, as shares of the way
  LENS = 0.9, // how sharply a slit runs out to its ends: 0 an ellipse
  FIBRES = 0.36; // how much lighter and darker the fibres are than one another

/**
 * @typedef {object} BallFrame How `socketEye` draws on its ball.
 * @property {(u: number, v: number, size: number) => number[]} ball A point of it, across and up from its middle in radii: its place, then the way out.
 * @property {(inner: object[], outer: object[]) => void} join Joins two rings of corners.
 * @property {number} segments Points to a ring.
 */

/**
 * An iris and its pupil flat on the ball.
 *
 * @param {import('./creature-eye.js').SocketEye} o
 * @param {BallFrame} frame
 */
function plainIris({ iris, irisColour, pupil, pupilColour, rim, wet, glint, tilt = 0, level }, { ball, join, segments: n }) {
  const round = make => Array.from({ length: n }, (_, j) => make((j / n) * TAU)),
    disc = (u, v, wide, high, size, col) => round(a => [ball(u + wide * Math.cos(a), v + high * Math.sin(a), size), col, wet]),
    dark = irisColour.map(v => v * 0.35),
    hole = pupilColour ?? BLACK,
    turn = tilt - (level ?? 0),
    cosTilt = Math.cos(turn),
    sinTilt = Math.sin(turn);
  join(disc(0, 0, 0, 0, 1, irisColour), disc(0, 0, iris * 0.6, iris * 0.6, 1, irisColour));
  join(disc(0, 0, iris * 0.6, iris * 0.6, 1, irisColour), disc(0, 0, iris, iris, 1, dark));
  join(disc(0, 0, iris, iris, 1, rim ?? dark), disc(0, 0, EDGE, EDGE, 1, rim ?? dark));
  if (level !== undefined || pupil[1] > pupil[0]) {
    // a slit stands upright and a bar lies level however the lids are tilted, and is long enough to need a ring half way to keep to the ball's round
    const slit = share =>
      round(a => {
        const u = share * pupil[0] * Math.cos(a),
          v = share * pupil[1] * Math.sin(a);
        return [ball(u * cosTilt + v * sinTilt, v * cosTilt - u * sinTilt, 1.006), hole, wet];
      });
    join(slit(0), slit(0.5));
    join(slit(0.5), slit(1));
  } else join(disc(0, 0, 0, 0, 1.004, hole), disc(0, 0, pupil[0], pupil[1], 1.004, hole));
  if (glint) join(disc(0.16, 0.17, 0, 0, 1.008, glint), disc(0.16, 0.17, 0.07, 0.05, 1.008, glint));
}

// A point of the ball a hair's breadth further out along its normal.
const lifted = ([x, y, z, ...n], by = 2e-5) => [x + n[0] * by, y + n[1] * by, z + n[2] * by, ...n];

/**
 * An iris behind the clear front of the ball.
 *
 * @param {import('./creature-eye.js').SocketEye} o Its `deep` is how far the iris's middle lies behind the ball's front, in radii.
 * @param {BallFrame} frame
 */
function deepIris({ iris, irisColour, pupil, night = 0.8, deep, open, rim, wet, glint, tilt = 0, level }, { ball, join, segments: n }) {
  const turn = tilt - (level ?? 0),
    cosTilt = Math.cos(turn),
    sinTilt = Math.sin(turn),
    lidward = level === undefined ? (u, v) => v : (u, v) => v * cosTilt - u * sinTilt, // how near the upper lid a point is
    dark = rim ?? irisColour.map(v => v * 0.12),
    slit = pupil[1] > 1.5 * pupil[0] ? LENS : 0,
    warm = [1.12, 0.9, 0.7], // the iris is yellower towards its edge and greener at the pupil
    round = make => Array.from({ length: n }, (_, j) => make((j / n) * TAU, j)),
    // the pupil's outline when it is `wide` open, as a slit stands: upright however the lids are tilted
    outline = (wide, a) => {
      const c = Math.cos(a);
      return [
        lerp(pupil[0], night * iris, wide) * c * Math.abs(c) ** (slit * (1 - wide)),
        lerp(pupil[1], night * iris, wide) * Math.sin(a),
      ];
    },
    at = (u, v) => ball(u * cosTilt + v * sinTilt, v * cosTilt - u * sinTilt, 1 - deep * Math.max(0, 1 - (u * u + v * v) / (iris * iris))),
    paint = (u, v, j) => {
      const r = Math.hypot(u, v) / iris,
        fibre =
          1 +
          FIBRES * (hashNumber(j * 7.31 + 3.7) - 0.5) * sstep(0.1, 0.4, r) +
          0.4 * FIBRES * (hashNumber(j * 3.1 + Math.round(r * 9) * 5.7) - 0.5),
        ring = sstep(0.8, 0.99, r), // the dark ring where the iris meets the white
        lid = 1 - 0.62 * sstep(open[1] - 0.42, open[1] + 0.02, lidward(u, v)), // in the upper lid's shade
        foot = 1 + 0.35 * sstep(0.1, -0.6, lidward(u, v)) * (1 - 0.5 * r),
        light = fibre * lid * foot * lerp(0.86, 1.06, sstep(0.15, 0.7, r));
      return irisColour.map((c, i) => lerp(c * light * lerp(1, warm[i], sstep(0.3, 0.85, r)), dark[i], 0.93 * ring));
    },
    reaches = wide => (typeof wet === 'number' ? wet + PUPIL_TAG.from + PUPIL_TAG.span * wide : wet),
    hole = (wide, share = 1) =>
      round(a => {
        const [u, v] = outline(wide, a);
        return [at(u * share, v * share), BLACK, reaches(0)];
      }),
    band = wide =>
      round((a, j) => {
        const [u, v] = outline(wide, a);
        return [at(u, v), paint(u, v, j), reaches(wide)];
      }),
    outer = share =>
      round((a, j) => {
        const [u0, v0] = outline(1, a),
          u = lerp(u0, iris * Math.cos(a), share),
          v = lerp(v0, iris * Math.sin(a), share);
        return [at(u, v), paint(u, v, j), reaches(1)];
      });
  join(hole(0, 0), hole(0, 0.5));
  join(hole(0, 0.5), hole(0));
  const rings = [...OPENS.map(band), ...BEYOND.map(outer)];
  for (let i = 1; i < rings.length; i++) join(rings[i - 1], rings[i]);
  const flat = share => round(a => [ball(lerp(iris, EDGE, share) * Math.cos(a), lerp(iris, EDGE, share) * Math.sin(a), 1), dark, wet]);
  join(flat(0), flat(1));
  // a small light, close on the iris so that it throws no shadow there
  if (glint) {
    const spark = share => round(a => [lifted(at(0.2 + 0.04 * share * Math.cos(a), 0.26 + 0.033 * share * Math.sin(a))), glint, wet]);
    join(spark(0), spark(1));
  }
}

export { deepIris, plainIris };
