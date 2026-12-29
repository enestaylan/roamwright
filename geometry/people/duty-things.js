/**
 * What those on duty have about them, for the figures of a crowd (carried-today.js): a broad belt with its pouches, a torch and a holster, and a radio whose cord goes up to the shoulder.
 *
 * ```js
 * import { carriedToday } from 'roamwright/geometry/people/carried-today.js';
 *
 * const parts = carriedToday([['duty belt', 0x15161a], ['service cap', 0x1b2233]], 0.2); // for `crowdArrays`
 * const guard = { name: 'guard', does: ['guard'], waist: 0.02, wears: [], has: [['duty belt', 0x3a2a1c, { pouches: 3, radio: false }]] }; // a look, its belt of brown hide
 * ```
 *
 * @level part
 * @need a police officer's or a guard's belt with pouches, holster and radio
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { TAU } from '../../math/numbers/scalar.js';
import { C, TRS, stick } from '../builder/primitives.js';
import { ring } from './carried-parts.js';
import { loft } from './figure-sculpt.js';

const STEEL = C(0x9a9da0),
  AT = 0.985, // metres over the ground: a belt so laden hangs lower than the waist
  HALF = [0.158, 0.124]; // half the breadth and the depth it goes round, over a shirt

/** Each is given the builder and its kit (carried-today.js), half the breadth of the shoulders, its colour, the eyes and what is told of it. */
export const DUTY_THINGS = Object.freeze({
  /** A belt of hide with `pouches` round it, `holster` on the right hip, and a `radio` with its cord. */
  'duty belt'({ made, shapes, low, hide }, sx, colour, _eyes, { pouches = 5, holster = true, radio = true } = {}) {
    const [half, deep] = [(HALF[0] * sx) / 0.2, HALF[1]],
      // a box against the belt at an angle from before, x > 0 its left
      hang = (turn, [wide, high, thick], drop, tint = colour) => {
        const [x, z] = [Math.sin(turn) * (half + thick / 2), Math.cos(turn) * (deep + thick / 2)];
        made.add(
          shapes.box,
          tint,
          TRS(x, AT - high / 2 - drop, z, wide, high, thick, 0, Math.atan2(Math.sin(turn) / half, Math.cos(turn) / deep)),
        );
      };
    made.tv = hide;
    loft(
      made,
      0,
      0,
      0,
      [
        ring(AT - 0.027, [half - 0.012, deep - 0.012], [0, 0], dim(colour, 0.6)),
        ring(AT - 0.027, [half + 0.004, deep + 0.004], [0, 0], colour),
        ring(AT + 0.027, [half + 0.004, deep + 0.004], [0, 0], colour),
        ring(AT + 0.027, [half - 0.012, deep - 0.012], [0, 0], dim(colour, 0.6)),
      ],
      low ? 10 : 30,
    );
    if (holster) {
      hang(-1.5, [0.058, 0.17, 0.045], 0.06);
      hang(-1.5, [0.03, 0.07, 0.036], -0.02, dim(colour, 0.6));
    }
    if (low) return;
    for (let i = 0; i < pouches; i++) hang(0.62 + ((i + 0.5) / pouches) * (TAU - 2.4) * 0.62, [0.056 + 0.022 * (i % 2), 0.085 + 0.02 * ((i + 1) % 2), 0.034], 0.01 + 0.012 * (i % 3), dim(colour, 0.85 + 0.15 * (i % 2))); // prettier-ignore
    made.tv = 0;
    made.add(shapes.box, STEEL, TRS(0, AT - 0.024, deep + 0.008, 0.06, 0.048, 0.006));
    if (!radio) return;
    hang(2.35, [0.056, 0.13, 0.034], -0.03, dim(colour, 0.7));
    const at = [[0.075, AT + 0.06, -0.12], [0.1, 1.24, -0.135], [0.12, 1.44, -0.06], [0.112, 1.42, 0.075]]; // prettier-ignore
    at.slice(1).forEach((to, i) => stick(made, at[i], to, 0.006, dim(colour, 0.5)));
    made.add(shapes.box, dim(colour, 0.7), TRS(0.112, 1.36, 0.108, 0.036, 0.062, 0.022));
  },
});
