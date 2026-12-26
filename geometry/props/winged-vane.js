/**
 * A weather vane beaten into a grinning winged demon, bat's wings, horns and a barbed tail, that swings on the end of an old pike; and the pike itself,
 * clamped to the face of a wall. The vane is a thing by itself, so that a page can turn it after the wind.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright/geometry/builder/builder.js';
 * import { clampedStaff, wingedVane } from 'roamwright/geometry/props/winged-vane.js';
 *
 * const iron = new GeometryBuilder();
 * const { tip } = clampedStaff({ metal: iron }, { high: 3.15 }); // stands before the wall behind it
 * const vane = new GeometryBuilder(); // a mesh of its own, set down at `tip` and turned about y
 * wingedVane({ metal: vane }, { span: 1.5 });
 * ```
 *
 * @level part
 * @need a weather vane in the shape of a winged beast or a demon, on a pike at a parapet
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C, createUnitShapes, stick, TRS } from '../builder/primitives.js';
import { standAt, within } from './craft.js';

// The points of one wing from its wrist to its flank, for a vane 1 m from its middle to a wing's tip: three fingers, the web scalloped between them.
const WING = [
  [1, 0.85, -0.22],
  [0.72, 0.54, -0.33],
  [0.87, 0.46, -0.67],
  [0.54, 0.39, -0.54],
  [0.54, 0.22, -0.85],
  [0.33, 0.26, -0.5],
  [0.17, 0.11, -0.54],
];
const QUARTER = Math.PI / 2;
let unitShapes;
const shapesOf = into => into.shapes ?? (unitShapes ??= createUnitShapes());

/** The vane, its pivot at the joint, its head to the wind at +z. */
export const wingedVane = definePart(
  'wingedVane',
  {
    span: [1.84, 0.1, 20, 'm'], // from wing tip to wing tip
    teeth: [5, 0, 24], // in each jaw
    iron: [0x35343a],
    tooth: [0x7d7a74],
  },
  (into, own) => {
    const units = shapesOf(into),
      iron = C(own.iron),
      tooth = C(own.tooth),
      size = own.span / 1.84,
      put = (builder, shape, tone, x, y, z, wide, high, deep, ...turned) =>
        builder.add(shape, tone, TRS(x * size, y * size, z * size, wide * size, high * size, deep * size, ...turned));
    within(into, 'iron', own, builder => {
      put(builder, units.sph, iron, 0, 0.12, 0, 0.26, 0.34, 0.6); // its body lies along the wind
      put(builder, units.sph, iron, 0, 0.3, 0.36, 0.25, 0.25, 0.3);
      for (const [up, high, pitch] of [[0.325, 0.05, 0.3], [0.425, 0.05, -0.12]]) put(builder, units.box, iron, 0, up, 0.465, 0.2, high, 0.21, 0, pitch); // prettier-ignore
      for (let i = 0; i < own.teeth; i++) {
        const x = own.teeth > 1 ? -0.08 + (i / (own.teeth - 1)) * 0.16 : 0;
        put(builder, units.cone6, tooth, x, 0.345, 0.57, 0.024, 0.05, 0.024);
        put(builder, units.cone6, tooth, x * 0.9, 0.405, 0.575, 0.024, 0.05, 0.024, 0, Math.PI);
      }
      for (const side of [-1, 1]) {
        put(builder, units.cone6, iron, side * 0.08, 0.5, 0.3, 0.05, 0.2, 0.05, 0, -0.5, side * -0.3); // a horn
        const shoulder = [side * 0.1 * size, 0.3 * size, 0.08 * size],
          points = WING.map(([x, y, z]) => [side * x * 0.92 * size, y * 0.92 * size, z * 0.92 * size]);
        for (let i = 1; i < points.length; i++)
          for (const [x, y, z] of [shoulder, points[i - 1], points[i]]) builder.raw(x, y, z, 0, 1, 0, ...iron);
        for (const i of [0, 2, 4, 6]) stick(builder, shoulder, points[i], 0.035 * size, iron);
      }
      put(builder, units.taper, iron, 0, 0.26, -0.28, 0.1, 0.75, 0.1, 0, -QUARTER - 0.15);
      put(builder, units.cone6, iron, 0, 0.16, -0.98, 0.16, 0.26, 0.05, 0, -QUARTER - 0.15); // the barb of its tail
    });
    return { head: standAt(own, [0, 0.4 * size, 0.5 * size], 0.2 * size, 0.2 * size) };
  },
);

/** The pike it turns on, its foot at the joint, clamped to a wall behind it. Its joint: `tip`. */
export const clampedStaff = definePart(
  'clampedStaff',
  {
    high: [3.15, 0.2, 40, 'm'],
    thick: [0.085, 0.01, 1, 'm'],
    clamps: [[0.25, 1.15]], // how far up each is
    iron: [0x35343a],
  },
  (into, own) => {
    const units = shapesOf(into),
      { high, thick, clamps } = own,
      iron = C(own.iron);
    within(into, 'iron', own, builder => {
      builder.add(units.cyl6, iron, TRS(0, 0, 0, thick, high, thick));
      for (const up of clamps) {
        builder.box(0, up, -0.02, thick * 4, 0.09, 0.14, iron);
        for (const side of [-1, 1]) builder.add(units.cyl6, iron, TRS(side * thick * 1.4, up + 0.045, 0.06, 0.05, 0.03, 0.05, 0, QUARTER)); // a bolt's head
      }
    });
    return { tip: standAt(own, [0, high, 0], thick, thick) };
  },
);
