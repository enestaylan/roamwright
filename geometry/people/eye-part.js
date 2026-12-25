/**
 * An eye by itself: the ball with its clear dome, its white, iris and pupil. It lies between the lids of a face (face-part.js), or in whatever
 * else has an eye: a doll, a mask, a third one in a brow, a beast of one's own.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { eye } from 'roamwright/geometry/people/eye-part.js';
 *
 * const into = new GeometryBuilder();
 * eye(into, { iris: 0xc9a13b, pupil: 'slit' }); // a cat's
 * ```
 *
 * @level part
 * @need an eye, in a face or by itself
 * @module
 */
import { Matrix4 } from 'three';
import { clamp, lerp, sstep } from '../../math/numbers/scalar.js';
import { definePart, jointAt } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { ballAt } from './person-eyes.js';

const BALL = 0.012, // the radius of a grown one (metres)
  LIMBUS = 0.519, // how far round from the middle of its gaze the iris reaches (radians)
  SEGMENTS = [28, 14, 8], // by the level of detail
  // Rings from the middle out: how far, as a share of the iris; from its edge on, of what is left of the ball
  RINGS = [
    { iris: [0.45, 0.62, 0.8, 0.92, 1], white: [0.03, 0.12, 0.3, 0.55, 0.8, 1] },
    { iris: [0.75, 1], white: [0.12, 0.45, 1] },
    { iris: [1], white: [0.4, 1] },
  ],
  IN_FACE = 1.5, // how far round it is made where it lies in a face (radians)
  DARK = 0.004,
  EDGE = 0.34, // how dark the iris is at its edge, and how much lighter than its colour within
  LIGHTER = 1.55,
  THREADS = [0.13, 7, 3.1], // how much the threads of the iris differ, and how many there are
  GLINT = { at: [-0.2, 0.2], half: 0.055, off: 1.006, colour: [0.92, 0.92, 0.94] }, // the light in it: where on the ball, half how broad, how far off its skin
  // a pupil that is no round: half its breadth and height as shares of the ball's radius
  PUPILS = { slit: [0.07, 0.38], bar: [0.34, 0.1] },
  LID = { from: 0.05, to: 0.42, dark: 0.45 }; // between which heights the upper lid shades the ball, and how much

const colourOf = colour => (Array.isArray(colour) ? colour : C(colour));

/**
 * The ball of an eye, its middle at the joint, looking along +z.
 *
 * `iris` and `white` are its colours. `pupil` is 'round', 'slit' or 'bar', and `wide` how much of the iris a round one takes. `radius` is in
 * metres; in a face it is as large as that face has it. `gaze` turns it aside (+x) and up, in radians. `glint` is the light that lies in it.
 *
 * Joint: `gaze`, before the pupil, going out the way it looks.
 */
export const eye = definePart(
  'eye',
  {
    iris: [null],
    white: [0xe0dad5],
    pupil: ['round'],
    wide: [0.36, 0.1, 0.95, 'of the iris'],
    radius: [null, 0.0005, 5, 'm'],
    gaze: [[0, 0]],
    glint: [true],
  },
  (into, own) => {
    const { fits, detail, bone, pupil } = own;
    if (pupil !== 'round' && !Object.hasOwn(PUPILS, pupil))
      throw new Error(
        `eye: pupil is "${pupil}", and may be "round", ${Object.keys(PUPILS)
          .map(name => `"${name}"`)
          .join(' or ')}`,
      );
    const radius = own.radius ?? (fits?.wide ? fits.wide / 2 : BALL),
      iris = colourOf(own.iris ?? fits?.iris ?? 0x5b4124),
      white = colourOf(own.white),
      segments = SEGMENTS[detail],
      [aside, up] = own.gaze,
      turned = new Matrix4().makeRotationY(aside).multiply(new Matrix4().makeRotationX(-up)),
      frame = own.at ? own.at.clone().multiply(turned) : turned,
      whole = fits ? IN_FACE : Math.PI,
      lidded = way => (fits ? 1 - LID.dark * sstep(LID.from, LID.to, way[1]) - 0.3 * sstep(0.5, 0.95, Math.abs(way[0])) : 1),
      dark = [DARK, DARK, DARK],
      irisAt = (share, turn) => {
        const [differ, few, more] = THREADS,
          thread = detail ? 1 : 1 + differ * Math.sin(turn * few) * Math.sin(turn * more * few + share * 9),
          tone = lerp(LIGHTER, 1, sstep(own.wide, 0.8, share)) * lerp(1, EDGE, sstep(0.84, 1, share)) * thread;
        return iris.map(v => v * tone);
      },
      point = (polar, turn, colour, off = 1) => {
        const [reach, faces] = ballAt(polar),
          round = [Math.cos(turn), Math.sin(turn)],
          way = [Math.sin(polar) * round[0], Math.sin(polar) * round[1], Math.cos(polar)],
          lit = lidded(way);
        into.raw(
          ...way.map(v => v * reach * radius * off),
          Math.sin(faces) * round[0],
          Math.sin(faces) * round[1],
          Math.cos(faces),
          ...colour.map(v => clamp(v * lit, 0, 1)),
          bone,
        );
      },
      // a sheet of rings, each `[polar, colour(turn)]`, open or closed in the middle
      sheet = rings => {
        const from = into.count / 3,
          corners = [];
        rings.forEach(([polar, colour]) => {
          for (let j = 0; j < segments; j++) {
            const turn = ((j + 0.5) / segments) * 2 * Math.PI;
            point(polar, turn, colour(turn));
          }
        });
        for (let r = 1; r < rings.length; r++)
          for (let j = 0; j < segments; j++) {
            const k = (j + 1) % segments,
              [a, b, c, d] = [(r - 1) * segments + j, (r - 1) * segments + k, r * segments + k, r * segments + j];
            corners.push(a, d, c, a, c, b);
          }
        into.triangles(from, corners);
      },
      { iris: within, white: beyond } = RINGS[detail],
      begins = pupil === 'round' ? own.wide : 0.001;
    into.M = frame;
    if (pupil === 'round')
      sheet([
        [0, () => dark],
        [begins * LIMBUS, () => dark],
      ]);
    sheet([begins, ...within.filter(share => share > begins + 0.03)].map(share => [share * LIMBUS, turn => irisAt(share, turn)]));
    sheet(
      [0, ...beyond].map(share => [
        lerp(LIMBUS, whole, share),
        () => white.map((v, k) => v * lerp(1, [1, 0.86, 0.83][k], sstep(0.05, 0.5, share))),
      ]),
    );
    if (pupil !== 'round') {
      const [across, tall] = PUPILS[pupil],
        from = into.count / 3,
        count = Math.max(8, segments);
      point(0, 0, dark, 1.004);
      for (let j = 0; j < count; j++) {
        const turn = (j / count) * 2 * Math.PI,
          [x, y] = [Math.cos(turn) * across, Math.sin(turn) * tall];
        point(Math.asin(Math.hypot(x, y)), Math.atan2(y, x), dark, 1.004);
      }
      into.triangles(from, Array.from({ length: count }, (_, j) => [0, 1 + j, 1 + ((j + 1) % count)]).flat());
    }
    if (own.glint && detail < 2) {
      const { at, half, off, colour } = GLINT,
        from = into.count / 3;
      into.M = own.at;
      for (let j = 0; j < 5; j++) {
        const turn = (j / 5) * 2 * Math.PI,
          [x, y] = [at[0] + Math.cos(turn) * half, at[1] + Math.sin(turn) * half];
        point(Math.asin(Math.hypot(x, y)), Math.atan2(y, x), colour, off);
      }
      into.triangles(from, [0, 1, 2, 0, 2, 3, 0, 3, 4]);
    }
    into.M = null;
    return { gaze: jointAt({ at: frame, bone }, radius * ballAt(0)[0], 2 * radius * Math.sin(LIMBUS), 2 * radius * Math.sin(LIMBUS)) };
  },
);
