/**
 * What stands over a bed or on it: a tilt of canvas on hoops, and a bench for whoever drives. Worker-safe.
 *
 * @level part
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { acrossAt, beam, jointOn, within, woodOf } from './part-stuffs.js';

const DIPS = 2, // how many pieces of canvas go from hoop to hoop, near by: one down to the middle of the dip, one up
  AROUND = 12; // how many pieces the canvas and its hoops bend in, near by

/**
 * A tilt: canvas over bent hoops, dipping between them, longer at the crown than at the foot and drawn in round its two ends, its hem tied down
 * to the sides. It stands on the upper edge of `sides` and is as wide and as long as those. `high` is from there to the crown. Joint:
 * `crown`.
 */
export const tilt = definePart(
  'tilt',
  {
    long: [null, 0.4, 14, 'm'],
    wide: [null, 0.3, 5, 'm'],
    high: [1.1, 0.2, 4, 'm'],
    hoops: [5, 2, 16],
    over: [0.24, 0, 1.2, 'm'],
    cloth: [0x9a968a],
    wood: [0x5a4632],
    rope: [0x8a7a58],
  },
  (into, own) => {
    const { fits, high, hoops, over, detail } = own,
      long = own.long ?? fits?.deep ?? 3.8,
      wide = own.wide ?? (fits?.wide ?? 1.6) + 0.08,
      canvas = C(own.cloth),
      hem = 0.18, // metres the canvas hangs down outside
      wall = 0.24, // the share of its height that goes straight up before it bends
      gaps = hoops - 1,
      rows = detail ? gaps : gaps + 2 / DIPS, // the canvas from hoop to hoop, and a piece past the last ones
      // round it, 0 at one hem to 1 at the other: up the side, over, and down
      section = u => {
        const a = Math.PI * u,
          side = Math.cos(a),
          up = Math.sin(a);
        return [Math.sign(side) * Math.abs(side) ** 0.72 * (wide / 2), up ** 0.86 * (1 - wall) + wall * Math.min(1, up * 4)];
      };
    const point = (u, v) => {
      const [x, y] = section(u),
        along = (v - 0.5) * (rows / gaps), // -0.5 and 0.5 at the last hoops, whatever the canvas does past them
        past = Math.max(0, Math.abs(along) - 0.5) * gaps * DIPS, // 0 there to 1 at the mouth, where it is gathered in
        z = Math.sign(along) * (Math.min(0.5, Math.abs(along)) * long + past * over * y),
        dip = past ? 0 : Math.abs(Math.sin((along + 0.5) * Math.PI * gaps)) * 0.035,
        rib = 1 - dip * Math.min(1, y * 2.5) - past * over * 0.12;
      return [x * rib, y * high * rib - hem * (1 - Math.min(1, y * 4)), z];
    };
    within(into, own, ['cloth', 'wood', 'trim'], (cloth, timber, trim) => {
      sampleSurface(
        cloth,
        detail ? 8 : AROUND,
        detail ? gaps : rows * DIPS,
        point,
        (u, v) => {
          const seam = 1 - 0.12 * Math.cos((v - 0.5) * rows * Math.PI + (Math.PI * gaps) / 2) ** 8,
            soiled = 0.8 + 0.2 * Math.min(1, section(u)[1] * 2.2);
          return dim(canvas, seam * soiled);
        },
        { blend: true, flip: true, back: dim(canvas, 0.42) },
      );
      if (detail) return;
      const bent = woodOf(own.wood, own.seed);
      for (const k of [0, gaps]) {
        const color = bent(),
          z = (k / gaps - 0.5) * (long - 0.1),
          at = i => {
            const [x, y] = section(i / AROUND);
            return [x * 0.95, y * high * 0.955, z];
          };
        for (let i = 0; i < AROUND; i++) beam(timber, [at(i), at(i + 1)], [0.034, 0.03], color, { ends: false, side: [0, 0, 1] });
      }
      const rope = C(own.rope);
      for (const side of [-1, 1])
        for (let i = 0; i < hoops; i++) {
          const z = (i / gaps - 0.5) * (long - 0.2);
          const tied = [side * (wide / 2 + 0.005), -hem * 0.7, z],
            fast = [side * (wide / 2 - 0.02), -hem - 0.16, z + 0.05];
          beam(trim, [tied, fast], [0.014, 0.014], rope, { ends: false });
        }
    });
    return { crown: jointOn(own, [0, high, 0], wide, long) };
  },
);

/**
 * A plank to sit on, across the front of the sides, `back` metres behind their front edge. Joint: `seat`, the middle of its top.
 */
export const bench = definePart(
  'bench',
  { wide: [null, 0.3, 4, 'm'], deep: [0.36, 0.1, 1.2, 'm'], back: [0.2, 0, 4, 'm'], high: [0.02, 0, 1, 'm'], wood: [0x5a4632] },
  (into, own) => {
    const { fits, deep, back, high } = own,
      wide = own.wide ?? (fits?.wide ?? 1.54) - 0.02,
      tone = woodOf(own.wood, own.seed);
    within(into, own, ['wood'], timber => {
      for (const side of [-1, 1])
        beam(
          timber,
          [
            [side * wide * 0.4, high / 2, -back - deep / 2],
            [side * wide * 0.4, high / 2, -back + deep / 2],
          ],
          [0.07, high],
          tone(),
        );
      beam(timber, acrossAt(wide / 2, high + 0.02, -back), [deep, 0.04], tone());
    });
    return { seat: jointOn(own, [0, high + 0.04, -back], wide, deep) };
  },
);
