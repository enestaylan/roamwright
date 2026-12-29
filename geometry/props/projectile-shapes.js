/**
 * Procedural ballistic projectile meshes: broadhead arrows, steel-bodied crossbow quarrels,
 * and double-edged throwing knives. Local origin sits right behind the striking point with `+z`
 * pointing forward into the target and `-z` extending back along the shaft or grip.
 *
 * ```js
 * const arrow = buildArrowGeometry();
 * const knife = buildKnifeGeometry();
 * ```
 *
 * @level whole
 * @need an arrow, a crossbow bolt or a throwing knife
 * @module
 */

import { TAU } from '../../math/numbers/scalar.js';
import { GB } from '../builder/builder.js';
import { C, TRS, createUnitShapes, stick } from '../builder/primitives.js';

let defaultShapes = null;
const shapesOf = shapes => shapes || (defaultShapes ??= createUnitShapes());

/**
 * Builds a feathered broadhead arrow `BufferGeometry` with vertex colours.
 * @param {object} [shapes] Optional shared unit shape table from {@link geometry/builder/primitives!createUnitShapes | createUnitShapes}.
 * @returns {import('three').BufferGeometry} Built arrow geometry.
 */
export function buildArrowGeometry(shapes) {
  const unitShapes = shapesOf(shapes),
    builder = new GB(),
    shaft = C(0xd4b886),
    fletch = C(0xf4eee0),
    steel = C(0xdfe4ea),
    binding = C(0x2e241c);
  stick(builder, [0, 0, -0.84], [0, 0, -0.01], 0.0105, shaft);
  stick(builder, [0, 0, -0.05], [0, 0, -0.01], 0.0125, binding);
  stick(builder, [0, 0, -0.84], [0, 0, -0.81], 0.0115, binding);
  builder.add(unitShapes.box, steel, TRS(0, -0.005, 0.036, 0.034, 0.01, 0.082));
  builder.add(unitShapes.pyr, steel, TRS(0, 0.062, 0.012, 0.032, 0.052, 0.011, 0, Math.PI / 2));
  for (let k = 0; k < 3; k++) {
    const a = (k * TAU) / 3;
    builder.add(unitShapes.box, fletch, TRS(Math.cos(a) * 0.014, Math.sin(a) * 0.014 - 0.014, -0.71, 0.003, 0.028, 0.16, 0, 0, a));
  }
  const geo = builder.build();
  builder.release();
  return geo;
}

/**
 * Builds a heavy steel-pointed crossbow quarrel `BufferGeometry` with vertex colours.
 * @param {object} [shapes] Optional shared unit shape table from {@link geometry/builder/primitives!createUnitShapes | createUnitShapes}.
 * @returns {import('three').BufferGeometry} Built quarrel geometry.
 */
export function buildQuarrelGeometry(shapes) {
  const unitShapes = shapesOf(shapes),
    builder = new GB(),
    shaft = C(0xcca974),
    flight = C(0xefe7d4),
    steel = C(0xe0e5eb),
    ferrule = C(0x36322e);
  stick(builder, [0, 0, -0.52], [0, 0, -0.015], 0.0118, shaft);
  stick(builder, [0, 0, -0.055], [0, 0, -0.012], 0.0138, ferrule);
  builder.add(unitShapes.box, steel, TRS(0, -0.011, 0.026, 0.025, 0.022, 0.07));
  builder.add(unitShapes.pyr, steel, TRS(0, 0.055, 0.01, 0.026, 0.05, 0.026, Math.PI / 4, Math.PI / 2));
  for (const side of [-1, 1]) {
    builder.add(unitShapes.box, flight, TRS(side * 0.015, -0.014, -0.41, 0.0032, 0.028, 0.135));
  }
  const geo = builder.build();
  builder.release();
  return geo;
}

/**
 * Builds a balanced double-edged throwing knife `BufferGeometry` with cross-guard, grip, and pommel.
 * @param {object} [shapes] Optional shared unit shape table from {@link geometry/builder/primitives!createUnitShapes | createUnitShapes}.
 * @returns {import('three').BufferGeometry} Built throwing knife geometry.
 */
export function buildKnifeGeometry(shapes) {
  const unitShapes = shapesOf(shapes),
    builder = new GB(),
    steel = C(0xe2e8ea),
    guard = C(0x322e2a),
    grip = C(0x664734),
    pommel = C(0x94999e);
  builder.add(unitShapes.box, steel, TRS(0, -0.004, 0.0, 0.042, 0.008, 0.18));
  builder.add(unitShapes.pyr, steel, TRS(0, 0.088, 0.002, 0.042, 0.062, 0.009, 0, Math.PI / 2));
  builder.add(unitShapes.box, guard, TRS(0, -0.046, -0.095, 0.018, 0.092, 0.016, 0, 0, Math.PI / 2));
  stick(builder, [0, 0, -0.22], [0, 0, -0.1], 0.013, grip);
  builder.add(unitShapes.sph, pommel, TRS(0, 0, -0.23, 0.03, 0.03, 0.028));
  const geo = builder.build();
  builder.release();
  return geo;
}
