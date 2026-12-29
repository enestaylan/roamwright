/**
 * A sofa and an armchair of today: a stuffed body on short feet, a cushion to sit on and one to lean against for each who sits there, arms or none.
 *
 * ```js
 * import { buildThing } from 'roamwright/geometry/props/thing-kinds.js';
 *
 * buildThing(into, 'sofa', { seats: 2, cloth: 0xb08a58 });
 * buildThing(into, 'sofa', { seats: 1, cloth: 0x4d5a3a, arms: 0 }); // a chair without arms
 * ```
 *
 * @level part
 * @need a sofa, an upholstered armchair, a seat with a high soft back
 * @module
 */
import { Matrix4 } from 'three';
import { mulberry32 } from '../../math/numbers/random.js';
import { definePart } from '../builder/assemble.js';
import { C } from '../builder/primitives.js';
import { standAt, within } from './craft.js';
import { softBox } from './soft-box.js';
import { turned } from './turned.js';

const TIPS = [0, 0.004]; // radians two cushions beside each other lie apart, for they are never set square

/** A stuffed seat for one or more, its front +z, its joint in the middle of its foot. Joints: `seats`. */
export const sofa = definePart(
  'sofa',
  {
    seats: [2, 1, 8],
    each: [0.62, 0.35, 1.2, 'm'], // the breadth of one's cushion
    deep: [0.82, 0.4, 1.4, 'm'], // the whole of it
    high: [0.43, 0.2, 0.7, 'm'], // of the seat
    back: [0.4, 0, 1.2, 'm'], // over the seat; 0 for a bench
    lean: [0.2, 0, 0.6], // radians its back leans
    arms: [0.17, 0, 0.5, 'm'], // how broad; 0 for none
    rest: [0.17, 0, 0.5, 'm'], // how high they stand over the seat
    legs: [0.12, 0.01, 0.4, 'm'],
    tufted: [0, 0, 6], // buttons across each back cushion
    cloth: [0xa98455],
    pad: [null], // its cushions; null, as the rest
    marks: [null], // the colours of a small pattern woven into it
    wood: [0x3a2417],
  },
  (into, own) => {
    const { seats, each, deep, high, back, lean, arms, rest, legs, tufted, cloth, pad, marks, wood, detail, seed } = own,
      wide = seats * each + arms * 2,
      chance = mulberry32(seed * 311 + 7),
      thick = 0.15, // of a seat's cushion
      behind = back ? 0.2 : 0, // of the back at its foot
      floor = legs,
      [body, soft] = [C(cloth), C(pad ?? cloth)],
      laid = (place, turn = 0, tip = 0) => {
        const frame = new Matrix4()
          .makeRotationY(turn)
          .multiply(new Matrix4().makeRotationX(tip))
          .setPosition(...place);
        return { ...own, at: own.at ? own.at.clone().multiply(frame) : frame };
      },
      xOf = i => -wide / 2 + arms + each * (i + 0.5);
    within(into, 'cloth', own, builder => {
      softBox(
        builder,
        [0, floor, 0],
        [wide - 0.02, high - thick - floor + 0.02, deep - 0.04],
        { round: 0.06, soft: 0.03, crown: 0, detail },
        body,
      );
      if (arms)
        for (const side of [-1, 1])
          softBox(builder, [side * (wide - arms) * 0.5, floor + 0.01, 0.01], [arms, high + rest - floor, deep - 0.02], { round: Math.min(0.075, arms / 2.2), soft: Math.min(0.08, arms / 2.1), crown: 0.012, detail }, body); // prettier-ignore
    });
    if (back)
      within(into, 'cloth', laid([0, high - thick, -deep / 2 + behind / 2], 0, -lean), builder =>
        softBox(
          builder,
          [0, -0.02, 0],
          [wide - 0.03 - (arms ? 0 : 0.02), back + thick, behind * 0.72],
          { round: 0.055, soft: 0.055, crown: 0.01, detail },
          body,
        ),
      );
    for (let i = 0; i < seats; i++) {
      const turn = (chance() - 0.5) * TIPS[1] * 6;
      within(into, 'cloth', laid([xOf(i), high - thick, behind * 0.35], turn), builder => {
        softBox(
          builder,
          [0, 0, 0],
          [each - 0.012, thick, deep - behind - 0.03],
          { round: 0.06, soft: 0.055, crown: 0.028, belly: 0.012, detail },
          soft,
        );
        if (marks && detail < 2)
          sprinkle(builder, {
            chance,
            marks,
            wide: each - 0.14,
            deep: deep - behind - 0.18,
            at: (x, z) => [x, thick + 0.026 - 0.05 * Math.hypot(x, z) ** 2, z],
          });
      });
      if (!back) continue;
      const tip = laid([xOf(i), high + 0.02, -deep / 2 + behind * 0.86], -turn, -lean - 0.06);
      within(into, 'cloth', tip, builder => {
        softBox(
          builder,
          [0, 0, 0],
          [each - 0.014, back - 0.03, 0.15],
          { round: 0.065, soft: 0.065, crown: 0.012, belly: 0.016, detail },
          soft,
        );
        if (marks && detail < 2)
          sprinkle(builder, {
            chance,
            marks,
            wide: each - 0.14,
            deep: back - 0.16,
            at: (x, y) => [x, back / 2 + y - 0.01, 0.075 + 0.014],
            up: true,
          });
        for (let k = 0; k < tufted && detail < 2; k++)
          for (const up of [0.34, 0.68])
            builder.box(((k + 0.5) / tufted - 0.5) * (each - 0.1), back * up - 0.009, 0.086, 0.018, 0.018, 0.008, soft.map(value => value * 0.55)); // prettier-ignore
      });
    }
    within(into, 'wood', own, builder => {
      for (const x of [-1, 1])
        for (const z of [-1, 1])
          turned(
            builder,
            [
              [0.017, 0, 0.8],
              [0.026, legs + 0.01],
            ],
            { sides: detail ? 6 : 10, at: [x * (wide / 2 - 0.09), 0, z * (deep / 2 - 0.09)] },
            C(wood),
          );
    });
    return { seats: Array.from({ length: seats }, (_, i) => standAt(own, [xOf(i), high + 0.02, behind * 0.3], each, deep - behind)) };
  },
);

// Small leaves woven into a cloth, in rows that are set off against each other.
function sprinkle(builder, { chance, marks, wide, deep, at, up = false }) {
  const [every, long, broad] = [0.062, 0.017, 0.006],
    colours = marks.map(hue => C(hue)),
    rows = Math.floor(deep / every),
    across = Math.floor(wide / every);
  for (let row = 0; row <= rows; row++)
    for (let i = 0; i <= across; i++) {
      const u = (i - across / 2 + (row % 2) / 2) * every,
        v = (row - rows / 2) * every;
      if (Math.abs(u) > wide / 2) continue;
      const first = builder.count / 3,
        hue = colours[Math.floor(chance() * colours.length)],
        normal = up ? [0, 0, 1] : [0, 1, 0];
      for (const [du, dv] of [
        [0, up ? -long : long],
        [broad, 0],
        [0, up ? long : -long],
        [-broad, 0],
      ]) {
        const [x, y, z] = at(u + du, v + dv);
        builder.raw(x, y + (up ? 0 : 0.003), z + (up ? 0.003 : 0), ...normal, ...hue);
      }
      builder.triangles(first, [0, 1, 2, 0, 2, 3]);
    }
}
