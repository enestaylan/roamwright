/**
 * Coats and jackets nobody has on: one that hangs from a peg by its collar, its sleeves down its sides, and one thrown over the back of a chair.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { coatOver, hungCoat } from 'roamwright/geometry/props/coat-parts.js';
 *
 * hungCoat(new GeometryBuilder(), { cloth: 0x39424e, long: 1.05 }); // from a peg at the joint
 * hungCoat(new GeometryBuilder(), { cloth: 0xefece4, long: 0.95, hood: false, broad: 0.4 }); // a white one for the laboratory
 * coatOver(new GeometryBuilder(), { cloth: 0x6b2f2a, up: 0.42, behind: 0.22 }); // over a chair whose seat is at the joint
 * ```
 *
 * @level part
 * @need a coat on a peg, a jacket over the back of a chair
 * @module
 */
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { clothSheet } from './cloth-sheet.js';
import { standAt, within } from './craft.js';
import { softBody } from './pack-parts.js';

// From the hem up to the collar, as `softBody` takes it.
const COAT = [[0, 1, 0.9], [0.05, 0.98, 1], [0.35, 0.88, 0.92], [0.62, 0.86, 0.95], [0.84, 0.8, 0.9], [0.93, 0.52, 0.72], [1, 0.16, 0.34]], // prettier-ignore
  SLEEVE = [[0, 0.78, 0.8], [0.06, 0.9, 0.9], [0.5, 0.95, 1], [0.9, 1, 1], [1, 0.5, 0.6]], // prettier-ignore
  HOOD = [[0, 0.7, 0.6], [0.3, 1, 1], [0.75, 0.9, 0.8], [1, 0.4, 0.3]], // prettier-ignore
  DARKER = 0.88; // its sleeves and hood lie in its own shade

/** A coat on a peg, its collar's loop at the joint. Joint: `hem`, the middle of its lower edge. */
export const hungCoat = definePart(
  'hungCoat',
  {
    long: [0.95, 0.3, 2, 'm'],
    broad: [0.46, 0.15, 1, 'm'],
    deep: [0.13, 0.04, 0.5, 'm'],
    sleeve: [0.58, 0, 1.2, 'm'], // how long they are; 0 for a waistcoat
    hood: [true],
    cloth: [0x39424e], // a colour, or a list of them of which its seed takes one
    there: [1, 0, 1], // the chance that one hangs there at all, for a rail of which some pegs are free
  },
  (into, own) => {
    const { long, broad, deep, sleeve, hood, cloth, there, detail, seed } = own,
      chance = mulberry32(seed * 31 + 5),
      hue = C([cloth].flat()[Math.floor(chance() * [cloth].flat().length)]),
      made = { around: detail ? 7 : 14, chance, crease: detail ? 0 : 0.06 },
      z = deep * 0.5;
    if (chance() < there)
      within(into, 'cloth', own, builder => {
        softBody(builder, [0, -long, z], [broad, long, deep], { ...made, rows: COAT, color: hue });
        for (const side of sleeve ? [-1, 1] : [])
          softBody(builder, [side * broad * 0.44, -long * 0.09 - sleeve, z + deep * 0.18], [0.12, sleeve, 0.1], {
            ...made,
            rows: SLEEVE,
            color: hue.map(value => value * DARKER),
          });
        if (hood && detail < 2)
          softBody(builder, [0, -0.3, z + deep * 0.3], [broad * 0.5, 0.26, deep * 0.8], { ...made, rows: HOOD, color: hue.map(value => value * DARKER) }); // prettier-ignore
      });
    return { hem: standAt(own, [0, -long, z], broad, deep) };
  },
);

/** A jacket over the back of a chair whose seat has its middle at the joint: over the top of the back and down behind it. Joint: `top`. */
export const coatOver = definePart(
  'coatOver',
  {
    up: [0.42, 0.1, 1.2, 'm'], // how high the back is over the seat
    behind: [0.22, 0, 0.8, 'm'], // how far behind the middle of the seat its top is
    lean: [0.2, 0, 0.9, 'radians'], // how far the back leans
    broad: [0.46, 0.15, 1.4, 'm'],
    long: [0.62, 0.1, 1.4, 'm'], // how far it falls behind
    before: [0.12, 0, 0.8, 'm'], // and before the back
    folds: [0.014, 0, 0.1, 'm'],
    cloth: [0x4a3f38], // a colour, or a list of them
  },
  (into, own) => {
    const { up, behind, lean, broad, long, before, folds, cloth, detail, seed } = own,
      chance = mulberry32(seed * 17 + 3),
      hue = C([cloth].flat()[Math.floor(chance() * [cloth].flat().length)]),
      [first, second, askew] = [chance() * TAU, chance() * TAU, (chance() - 0.5) * 0.06],
      all = before + long,
      // up before the back, over its rounded top, and straight down behind it
      place = (u, v) => {
        const s = v * all - before, // metres past the top
          x = (u - 0.5) * broad * (1 + 0.06 * Math.max(0, s / long)) + askew,
          wave = folds * (Math.sin(u * 19 + first) + 0.6 * Math.sin(u * 33 + second)) * Math.min(1, Math.abs(s) / 0.15),
          round = 0.02 * Math.cos(Math.min(1, Math.abs(s) / 0.05) * (Math.PI / 2)), // it lies over the top and does not break there
          drop = Math.abs(s) + 0.05 * Math.abs(u - 0.5) ** 3; // the shoulders hang a little at the sides
        return s < 0
          ? [x, up + round - drop, -behind + 0.022 + drop * Math.sin(lean) + wave * 0.4]
          : [x, up + round - drop, -behind - 0.022 - 0.02 * Math.min(1, s / 0.2) - Math.abs(wave)];
      },
      many = [14, 7, 3][detail],
      shares = count => Array.from({ length: count + 1 }, (_, i) => i / count);
    within(into, 'cloth', own, builder => {
      clothSheet(builder, { across: shares(many), down: shares(many + 2), at: place, color: () => hue, tone: (u, v) => 0.94 + 0.08 * Math.sin(u * 19 + first) * v }); // prettier-ignore
      if (detail < 2)
        for (const side of [-1, 1])
          softBody(builder, [side * broad * 0.46 + askew, up - 0.06 - long * 0.86, -behind - 0.05], [0.11, long * 0.86, 0.08], {
            rows: SLEEVE,
            around: detail ? 7 : 12,
            chance,
            crease: detail ? 0 : 0.05,
            color: hue.map(value => value * DARKER),
          });
    });
    return { top: standAt(own, [0, up, -behind], broad, 0.05) };
  },
);
