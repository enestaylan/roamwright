/**
 * A shield by itself, to lean on a wall, lie on a table or hang in a hall: a board, round, oblong or drawn out to a point, bent a little about the
 * arm behind it, in one colour or in the fields of a device, with its rim, its boss and the grip and strap at its back.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { shield } from 'roamwright/geometry/props/shield-parts.js';
 *
 * const into = new GeometryBuilder();
 * shield(into, { wide: 0.85, fields: [0x7a2f26, 0xc9b98a], leans: 0.25 }); // round, in halves, leaning on what is behind it
 * shield(into, { wide: 0.6, high: 1.05, shape: 'kite' });
 * ```
 *
 * @level part
 * @need a shield, to lean, lie or hang by itself
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { TAU } from '../../math/numbers/scalar.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';
import { bentRod } from './turned.js';

// How far its edge lies from its middle at an angle from the top, as a share of its half breadth and half height.
const OUTLINES = {
  round: angle => [Math.sin(angle), Math.cos(angle)],
  oblong: angle => [Math.sin(angle), Math.cos(angle)].map(v => Math.sign(v) * Math.abs(v) ** 0.42),
  kite: angle => [
    Math.sin(angle) * (Math.cos(angle) < 0 ? 1 - 0.35 * Math.cos(angle) ** 2 : 1),
    Math.cos(angle) * (Math.cos(angle) < 0 ? 1.18 : 0.82),
  ],
};

/** One shield, its foot on the joint and its face to +z. Its joints: `boss`, before its middle, and `grip`, behind it. */
export const shield = definePart(
  'shield',
  {
    wide: [0.8, 0.1, 6, 'm'],
    high: [null, 0.1, 8, 'm'], // null, as wide as it is
    shape: ['round'], // or `oblong` or `kite`
    bent: [0.09, 0, 2, 'm'], // how far its middle stands before its rim
    thick: [0.014, 0.002, 0.3, 'm'],
    leans: [0, -1.6, 1.6, 'rad'], // back, on what is behind it; about -1.5 lays it on its face, 1.5 on its back
    fields: [[0x6a4a32]], // its colours, one after another round its middle: two are halves, four are quarters
    turned: [0, -7, 7, 'rad'], // the first of them from the top
    rim: [0.03, 0, 0.3, 'm'], // how broad, 0 for none
    boss: [0.17, 0, 2, 'm'], // across, 0 for none
    iron: [0x57534e],
    wear: [0.4, 0, 1],
    back: [0x5a4632],
  },
  (into, own) => {
    const { wide, bent, leans, fields, turned, rim, boss, thick, wear, detail, seed } = own,
      high = own.high ?? wide,
      outline = OUTLINES[own.shape];
    if (!outline) throw new Error(`A shield is ${Object.keys(OUTLINES).join(', ')}, not "${own.shape}"`);
    const chance = mulberry32(seed),
      around = ([32, 16, 10][detail] ?? 10) + (fields.length % 3 ? 0 : fields.length),
      rings = [5, 3, 1][detail] ?? 1,
      colors = fields.map(field => C(field)),
      low = -Math.min(...Array.from({ length: 48 }, (_, i) => outline((i / 48) * TAU)[1])) * (high / 2) + thick * 1.1,
      frame = new Matrix4()
        .makeRotationX(-leans)
        .premultiply(new Matrix4().makeTranslation(0, 0.002, 0))
        .multiply(new Matrix4().makeTranslation(0, low, 0)),
      placed = { ...own, at: own.at ? frame.clone().premultiply(own.at) : frame },
      // a point of its face: `out` from the middle to the rim, `round` about it
      point = (out, round, behind = 0) => {
        const [x, y] = outline(round * TAU);
        return [(x * out * wide) / 2, (y * out * high) / 2, bent * (1 - out * out) - behind];
      },
      field = round => colors[Math.floor((((round * TAU - turned) / TAU + 2) % 1) * colors.length) % colors.length],
      scuffed = color => color.map(v => v * (1 - wear * 0.35 * chance()));
    within(into, 'wood', placed, builder => {
      sampleSurface(
        builder,
        rings,
        around,
        (u, v) => point(u, v),
        (u, v) => scuffed(field(v)),
      );
      sampleSurface(builder, rings, around, (u, v) => point(u, v, thick), C(own.back), { flip: true });
      if (detail > 1) return;
      // the bar one grips behind the boss, and the strap for the arm
      const across = [[-wide * 0.3, 0, bent * 0.6 - thick], [0, 0, bent - thick - 0.05], [wide * 0.3, 0, bent * 0.6 - thick]]; // prettier-ignore
      bentRod(builder, across, { thick: 0.022, wide: 0.03, sides: 4, across: [0, 1, 0] }, C(own.back));
    });
    within(into, 'iron', placed, builder => {
      const iron = C(own.iron);
      if (rim) {
        const edge = Array.from({ length: around }, (_, i) => point(1, i / around, thick / 2));
        bentRod(builder, edge, { thick: thick * 2.2, wide: rim, sides: detail ? 4 : 6, closed: true, across: [0, 0, 1] }, iron);
      }
      if (boss) {
        const sides = [14, 8, 6][detail] ?? 6,
          tall = boss * 0.32;
        sampleSurface(
          builder,
          detail ? 2 : 4,
          sides,
          (u, v) => [
            (Math.sin(v * TAU) * u * boss) / 2,
            (Math.cos(v * TAU) * u * boss) / 2,
            bent - (u * boss * bent) / wide + tall * Math.sqrt(Math.max(0, 1 - u * u)),
          ],
          iron,
        );
      }
    });
    return { boss: standAt(placed, [0, 0, bent + boss * 0.32], boss, boss), grip: standAt(placed, [0, 0, bent - thick - 0.05]) };
  },
);
