/**
 * A fireplace against a wall: two piers with a mantel over them, a hood of stone drawing in to the flue, its back black with soot, and a pair of
 * iron dogs to lay the logs on. The fire itself, the pot over it and what stands on the mantel are parts of their own, on its joints.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { chimneyBreast } from 'roamwright/geometry/props/chimney-parts.js';
 * import { coals } from 'roamwright/geometry/props/fire-parts.js';
 *
 * const into = new GeometryBuilder();
 * const { hearth, shelf } = chimneyBreast(into, { wide: 2.9, high: 1.5, hood: 1.9, stone: 0xa89c84 });
 * coals(into, { at: hearth.at, wide: 0.7 });
 * ```
 *
 * @level part
 * @need a fireplace in a hall, a kitchen or an inn, with its mantel and its hood
 * @module
 */
import { dim } from '../../math/numbers/color.js';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { joinersBench, standAt, within } from './craft.js';
import { bentRod } from './turned.js';

const JOINT = 0.012, // metres between two stones
  SEAM = 0.55; // how bright the mortar is beside the stone

// A block that narrows upward, from a breadth and a depth to others, its back upright at z = 0.
function taper(builder, [low, wide0, deep0], [high, wide1, deep1], color) {
  const ring = (y, wide, deep) => [
      [-wide / 2, y, deep],
      [wide / 2, y, deep],
      [wide / 2, y, 0],
      [-wide / 2, y, 0],
    ],
    [under, over] = [ring(low, wide0, deep0), ring(high, wide1, deep1)];
  for (const i of [0, 1, 3]) {
    // its front and its two sides; the back is against the wall
    const next = (i + 1) % 4,
      [a, b, c, d] = [under[i], under[next], over[next], over[i]],
      [u, v] = [b, d].map(to => to.map((value, k) => value - a[k])),
      normal = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]],
      long = Math.hypot(...normal);
    for (const corner of [a, b, c, a, c, d]) builder.raw(...corner, ...normal.map(value => value / long), ...color);
  }
}

/**
 * The stonework of a fireplace, the wall at its back and its foot on the joint. Joints: `hearth`, on the hearthstone where the fire is laid;
 * `logs`, over it on the irons; `shelf`, the top of the mantel before the hood; and `hook`, under the flue, where a chain hangs from.
 */
export const chimneyBreast = definePart(
  'chimneyBreast',
  {
    wide: [2.4, 0.5, 12, 'm'], // over its piers
    high: [1.4, 0.3, 6, 'm'], // of its opening
    deep: [0.75, 0.2, 4, 'm'],
    pier: [0.42, 0.1, 3, 'm'], // the breadth of each
    mantel: [0.3, 0.03, 2, 'm'], // how thick it is
    past: [0.12, 0, 2, 'm'], // and how far it reaches past the piers
    hood: [1.6, 0, 12, 'm'], // how high the hood is over it, 0 for none
    drawn: [0.55, 0.05, 1.2], // how broad that is at its top, beside its foot
    slab: [0.12, 0, 1, 'm'], // the hearthstone, 0 for none, and how far it reaches out
    out: [0.45, 0, 4, 'm'],
    course: [0.32, 0.05, 2, 'm'],
    dogs: [true], // the irons the logs lie on
    stone: [0xa89c84],
    vary: [0.12, 0, 1],
    beam: [null], // the wood of its mantel, where that is not of stone
    soot: [0x16120f],
    iron: [0x2e2b28],
    wear: [0.4, 0, 1],
  },
  (into, own) => {
    const { wide, high, deep, pier, mantel, past, hood, drawn, slab, out, course, dogs, vary, detail } = own,
      chance = mulberry32(own.seed),
      stone = C(own.stone),
      soot = C(own.soot),
      tone = (bright = 1) => dim(stone, bright * (1 + (chance() - 0.5) * 2 * vary)),
      open = wide - pier * 2,
      shelf = high + mantel,
      broad = wide + past * 2,
      reach = deep + past * 0.6;
    if (open <= 0) throw new Error(`Its piers, ${pier} m each, leave no opening in a chimney breast ${wide} m wide`);
    within(into, 'stone', own, builder => {
      const seam = dim(stone, SEAM);
      if (slab) builder.box(0, 0, (deep + out) / 2, wide * 0.96, slab, deep + out, tone(0.78));
      const rows = Math.max(1, Math.round(high / course)),
        each = high / rows;
      for (const side of [-1, 1]) {
        const x = (side * (wide - pier)) / 2;
        builder.box(x, 0, deep / 2, pier - JOINT * 2, high, deep - JOINT * 2, seam);
        for (let row = 0; row < rows; row++) {
          // headers and stretchers by turns: one stone, then two
          const split = !detail && row % 2 ? 2 : 1;
          for (let k = 0; k < split; k++)
            builder.box(
              x,
              row * each + JOINT / 2,
              (deep * (k + 0.5)) / split,
              pier,
              each - JOINT,
              deep / split - JOINT * (split - 1),
              tone(),
            );
        }
      }
      if (own.beam === null) {
        // a flat arch: its middle stone let in wider at the top, and a shelf over all
        const count = detail ? 1 : 3;
        for (let k = 0; k < count; k++)
          builder.box(
            ((k + 0.5) / count - 0.5) * broad,
            high,
            reach / 2,
            broad / count - JOINT * (count - 1),
            mantel * 0.72,
            reach,
            tone(1.02),
          );
        builder.box(0, high + mantel * 0.72, reach / 2 + past * 0.2, broad + past * 0.5, mantel * 0.28, reach + past * 0.4, tone(1.08));
      }
      if (hood) {
        const count = detail ? 1 : Math.max(2, Math.round(hood / (course * 1.2))),
          foot = [wide * 0.94, deep * 0.94],
          size = share => foot.map((value, i) => value * (1 + ((i ? Math.max(drawn, 0.45) : drawn) - 1) * share));
        for (let k = 0; k < count; k++) taper(builder, [shelf + (hood * k) / count, ...size(k / count)], [shelf + (hood * (k + 1)) / count, ...size((k + 1) / count)], tone(0.96)); // prettier-ignore
      }
    });
    if (own.beam !== null)
      within(
        into,
        'wood',
        own,
        builder =>
        joinersBench(builder, own, own.beam).board([-broad / 2, high + mantel / 2, reach / 2], [broad / 2, high + mantel / 2, reach / 2], reach, mantel, { ease: 0.018 }), // prettier-ignore
      );
    within(into, 'cloth', own, builder => {
      // black behind the fire and on the inner sides of the piers, thinning towards the front
      const face = (corners, normal, shades) => {
        for (const i of [0, 1, 2, 0, 2, 3])
          builder.raw(...corners[i], ...normal, ...soot.map((value, k) => value + (stone[k] * 0.8 - value) * shades[i]));
      };
      const [x, from, top] = [open / 2, slab, high];
      face([[-x, from, 0.02], [x, from, 0.02], [x, top, 0.02], [-x, top, 0.02]], [0, 0, 1], [0.05, 0.05, 0, 0]); // prettier-ignore
      for (const side of [-1, 1]) {
        const at = side * (x - 0.004),
          sides = [[at, from, 0.02], [at, from, deep * 0.97], [at, top, deep * 0.97], [at, top, 0.02]]; // prettier-ignore
        face(
          side > 0 ? sides : [sides[1], sides[0], sides[3], sides[2]],
          [-side, 0, 0],
          side > 0 ? [0.04, 0.8, 0.35, 0] : [0.8, 0.04, 0, 0.35],
        );
      }
      face([[-x, top - 0.004, 0.02], [x, top - 0.004, 0.02], [x, top - 0.004, deep], [-x, top - 0.004, deep]], [0, -1, 0], [0, 0, 0.1, 0.1]); // prettier-ignore
      if (hood) {
        const high1 = Math.min(0.34, hood * 0.3),
          z = deep * 0.94 + 0.006,
          tilt = (deep * 0.94 * (1 - Math.max(drawn, 0.45)) * high1) / hood;
        face([[-open * 0.42, shelf, z], [open * 0.42, shelf, z], [open * 0.2, shelf + high1, z - tilt], [-open * 0.2, shelf + high1, z - tilt]], [0, 0, 1], [0.45, 0.45, 1, 1]); // prettier-ignore
      }
    });
    if (dogs)
      within(into, 'iron', own, builder => {
        const shade = C(own.iron),
          thick = 0.024,
          [back, front] = [deep * 0.2, deep * 0.98];
        for (const side of [-1, 1]) {
          const x = side * Math.min(0.32, open * 0.3);
          bentRod(builder, [[x, slab + 0.1, back], [x, slab + 0.1, front]], { thick, across: [1, 0, 0], sides: 4 }, shade); // prettier-ignore
          bentRod(builder, [[x, slab, front], [x, slab + 0.34, front], [x + side * 0.03, slab + 0.38, front + 0.03]], { thick: thick * 1.2, across: [1, 0, 0], sides: detail ? 4 : 6 }, shade); // prettier-ignore
          bentRod(builder, [[x - 0.09, slab, front], [x, slab + 0.07, front], [x + 0.09, slab, front]], { thick, across: [0, 0, 1], sides: 4 }, shade); // prettier-ignore
        }
      });
    return {
      hearth: standAt(own, [0, slab, deep * 0.52], open * 0.8, deep * 0.7),
      logs: standAt(own, [0, slab + (dogs ? 0.112 : 0), deep * 0.55], open * 0.8, deep * 0.7),
      shelf: standAt(own, [0, shelf, reach - (reach - deep * 0.94) / 2 - 0.05], broad, Math.max(0.1, reach - deep * 0.94 + 0.1)),
      hook: standAt(own, [0, high, deep * 0.52]),
    };
  },
);
