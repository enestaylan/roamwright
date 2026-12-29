/**
 * Coats and jackets nobody has on: one that hangs from a peg by its collar, its sleeves down its sides, and one thrown over the back of a chair.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { coatOver, hungCoat } from 'roamwright/geometry/props/coat-parts.js';
 *
 * hungCoat(new GeometryBuilder(), { cloth: 0x39424e, long: 1.05 }); // from a peg at the joint
 * hungCoat(new GeometryBuilder(), { cloth: 0xefece4, long: 0.95, hood: false, broad: 0.4 }); // a white one for the laboratory
 * hungCoat(new GeometryBuilder(), { folded: true, broad: 0.38 }); // put down on a table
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

const HOOD = [[0, 0.7, 0.6], [0.3, 1, 1], [0.75, 0.9, 0.8], [1, 0.4, 0.3]], // prettier-ignore
  DARKER = 0.88; // its sleeves and hood lie in its own shade

// How wide a coat on a peg is from its loop to its hem, a share of its breadth.
const HANGING = [[0, 0.1], [0.05, 0.34], [0.13, 0.72], [0.24, 0.86], [0.5, 0.88], [1, 1.02]]; // prettier-ignore
const shares = count => Array.from({ length: count + 1 }, (_, i) => i / count),
  between = (rows, v) => {
    const k = Math.max(1, rows.findIndex(([at]) => at >= v)),
      [[v0, a], [v1, b]] = [rows[k - 1], rows[k]]; // prettier-ignore
    return a + ((b - a) * (v - v0)) / (v1 - v0);
  };

// An empty sleeve: flat, a little bent at the elbow, creased there, and out of the shoulder at `x, y, z` without a seam.
function sleeve(builder, [x, y, z], { side, long, behind = 0, chance, detail, color }) {
  const [bend, swing, first] = [0.02 + 0.03 * chance(), (chance() - 0.3) * 0.05, chance() * TAU],
    dyed = color.map(value => value * DARKER);
  clothSheet(builder, {
    across: shares(detail ? 6 : 12),
    down: shares(detail ? 5 : 14),
    color: () => dyed,
    at(u, v) {
      const angle = -u * TAU,
        full = Math.sqrt(Math.min(1, v / 0.12)) * (1 - 0.3 * v) * (1 + 0.07 * Math.sin(v * 31 + first) * Math.sin(v * Math.PI)),
        middle = x + side * (0.028 * Math.min(1, v * 5) + bend * Math.sin(v * Math.PI) + swing * v * v);
      return [middle + Math.cos(angle) * 0.064 * full, y - v * long, z - behind * Math.min(1, v * 4) + Math.sin(angle) * 0.03 * full];
    },
  });
}

/** A coat on a peg, its collar's loop at the joint, or folded on a shelf. Joint: `hem`, the middle of its lower edge. */
export const hungCoat = definePart(
  'hungCoat',
  {
    long: [0.95, 0.3, 2, 'm'],
    broad: [0.46, 0.15, 1, 'm'],
    deep: [0.13, 0.04, 0.5, 'm'],
    sleeve: [0.58, 0, 1.2, 'm'], // how long they are; 0 for a waistcoat
    hood: [true],
    folded: [false], // doubled back at the waist and laid flat on the joint, sleeves across the front
    cloth: [0x39424e], // a colour, or a list of them of which its seed takes one
    there: [1, 0, 1], // the chance that one hangs there at all, for a rail of which some pegs are free
  },
  (into, own) => {
    const { long, broad, deep, sleeve: sleeveLong, hood, cloth, there, detail, seed } = own,
      chance = mulberry32(seed * 31 + 5),
      hue = C([cloth].flat()[Math.floor(chance() * [cloth].flat().length)]),
      first = chance() * TAU,
      z = deep * 0.5,
      // round it and down: in soft pleats that open towards the hem
      at = (u, v) => {
        const angle = -u * TAU,
          pleat = 1 + (0.02 + 0.13 * v) * Math.sin(angle * 7 + first) + 0.05 * v * Math.sin(angle * 3 - first),
          half = (broad / 2) * between(HANGING, v);
        return [
          Math.cos(angle) * half * (1 + (pleat - 1) * 0.25),
          -v * long * (1 + 0.008 * Math.sin(angle * 3 + first) * v),
          Math.max(0.004, z + Math.sin(angle) * (deep / 2) * (0.35 + 0.55 * Math.min(1, v * 5)) * pleat),
        ];
      };
    if (own.folded) {
      const length = long * 0.48;
      if (chance() < there)
        within(into, 'cloth', own, builder => {
          const around = [14, 9, 6][detail],
            bundle = (foot, size, shade) => softBody(builder, foot, size, { around, chance, crease: 0.09, color: hue.map(v => v * shade) });
          bundle([0, 0, 0], [broad, deep * 0.84, length], 1);
          if (hood) bundle([0, deep * 0.55, -length * 0.31], [broad * 0.69, deep * 0.64, length * 0.4], 0.84);
          if (sleeveLong)
            for (const side of [-1, 1])
              bundle(
                [side * broad * 0.09, deep * 0.69, length * (0.14 + side * 0.14)],
                [Math.min(broad * 0.8, sleeveLong), deep * 0.42, length * 0.27],
                0.92,
              );
        });
      return { hem: standAt(own, [0, deep * 0.42, length / 2], broad, deep) };
    }
    if (chance() < there)
      within(into, 'cloth', own, builder => {
        clothSheet(builder, { across: shares([28, 12, 6][detail]), down: detail ? shares(5) : [0, 0.03, 0.05, 0.09, 0.13, 0.18, 0.24, 0.36, 0.5, 0.64, 0.78, 0.9, 1], at, color: () => hue, tone: (u, v) => 0.95 + 0.07 * Math.sin(-u * TAU * 7 + first) * v }); // prettier-ignore
        for (const side of sleeveLong ? [-1, 1] : [])
          sleeve(builder, [side * broad * 0.34, -long * 0.1, z + deep * 0.12], { side, long: sleeveLong, chance, detail, color: hue });
        if (hood && detail < 2)
          softBody(builder, [0, -0.27, z + deep * 0.22], [broad * 0.44, 0.22, deep * 0.7], { rows: HOOD, around: detail ? 7 : 16, chance, crease: detail ? 0 : 0.06, color: hue.map(value => value * DARKER) }); // prettier-ignore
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
    folds: [0.012, 0, 0.1, 'm'],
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
        const past = v * all - before, // metres beyond the top
          out = u * 2 - 1,
          fallen = Math.max(0, past / long),
          x = (out / 2) * broad * (0.9 + 0.12 * Math.min(1, fallen * 4) - 0.05 * Math.sin(fallen * Math.PI)) + askew, // shoulders, waist, hem
          deepens = Math.min(1, Math.abs(past) / 0.3),
          wave = folds * (Math.sin(u * 9 + first + fallen) + 0.45 * Math.sin(u * 17 + second)) * deepens,
          round = 0.02 * Math.cos(Math.min(1, Math.abs(past) / 0.05) * (Math.PI / 2)), // it lies over the top and does not break there
          drop = Math.abs(past) * (1 + 0.02 * Math.sin(u * 7 + second)) + 0.055 * out * out * Math.min(1, 0.4 + Math.abs(past) / 0.1); // the shoulders sag at its sides
        return past < 0
          ? [x, up + round - drop, -behind + 0.022 + drop * Math.sin(lean) + wave * 0.3]
          : [x, up + round - drop, -behind - 0.022 - 0.03 * Math.min(1, past / 0.2) - 0.02 * (1 - out * out) * deepens - wave * 0.6];
      },
      many = [16, 8, 3][detail],
      tone = (u, v) => 0.94 + 0.07 * Math.sin(u * 9 + first) * v;
    within(into, 'cloth', own, builder => {
      clothSheet(builder, { across: shares(many), down: shares(many + 2), at: place, color: () => hue, tone });
      if (detail < 2)
        for (const side of [-1, 1])
          sleeve(builder, [side * broad * 0.42 + askew, up - 0.045, -behind - 0.052], { side, long: long * (0.8 + 0.12 * chance()), behind: 0.01, chance, detail, color: hue }); // prettier-ignore
    });
    return { top: standAt(own, [0, up, -behind], broad, 0.05) };
  },
);
