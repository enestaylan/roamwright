/**
 * A horse's bit and saddle: things a hand is given that are no tools (props/tool-kinds.js), each a part with its grip at
 * the origin.
 *
 * ```js
 * looseSaddle(into, { at: new THREE.Matrix4().makeTranslation(0, 0.9, 0) });
 * ```
 *
 * @level whole
 * @need a saddle off its horse, or a bit, to lie about or be held
 * @module
 */

import { Matrix4 } from 'three';
import { TRS, plainUnitShapes, stick } from '../builder/primitives.js';
import { definePart, inFrame } from '../builder/assemble.js';
import { rod } from '../shapes/rod.js';
import { paint } from '../builder/stuff.js';
import { within } from './craft.js';
import { TAU } from '../../math/numbers/scalar.js';

const SHAPES = plainUnitShapes(),
  IRON = 0x454540,
  EDGE = 0x8b8982,
  LEATHER = 0x473127;

// The kit sizes stock by radius and the unit cylinder takes a diameter.
function segment(builder, color, radius, from, to) {
  stick(builder, from, to, radius * 2, color);
}

/** A horse's bit: a bar between two rings. */
export const horseBit = definePart('horseBit', { iron: [IRON], edge: [EDGE] }, (into, own) => {
  const iron = paint(into, own.iron),
    edge = paint(into, own.edge);
  inFrame(into, own, () => {
    segment(into, iron, 0.007, [-0.064, 0, 0], [0.064, 0, 0]);
    for (const side of [-1, 1]) {
      const at = turn => [side * 0.068, -0.023 + Math.cos(turn) * 0.025, Math.sin(turn) * 0.025];
      for (let i = 0; i < 12; i++) segment(into, edge, 0.004, at((i / 12) * TAU), at(((i + 1) / 12) * TAU));
      into.add(SHAPES.cyl6, iron, TRS(side * 0.072, -0.023, 0, 0.014, 0.008, 0.014, 0, 0, Math.PI / 2));
    }
  });
  return {};
});

/** A riding saddle with its stirrups, held by its pommel. */
export const looseSaddle = definePart('looseSaddle', { leather: [LEATHER], iron: [IRON] }, (kit, own) => {
  // one builder, or a house's kit, where it lies about: within the frame that stands in already
  within(kit, 'cloth', own, into => {
    const leather = paint(into, own.leather),
      iron = paint(into, own.iron),
      under = new Matrix4().makeTranslation(0, -0.19, 0);
    rod(
      into,
      { ...own, at: into.M ? under.premultiply(into.M) : under },
      [
        [-0.27, 0.07, 0.19, leather],
        [-0.19, 0.08, 0.22, leather],
        [0, 0.04, 0.17, leather],
        [0.17, 0.07, 0.18, leather],
        [0.24, 0.057, 0.15, leather],
      ],
      12,
    );
    for (const side of [-1, 1]) {
      into.add(SHAPES.sph, leather, TRS(side * 0.154, -0.25, 0, 0.09, 0.27, 0.3, 0, 0, side * 0.32));
      segment(into, leather, 0.014, [side * 0.17, -0.24, 0], [side * 0.18, -0.47, 0]);
      segment(into, iron, 0.009, [side * 0.18, -0.47, 0], [side * 0.18, -0.53, -0.05]);
      segment(into, iron, 0.009, [side * 0.18, -0.53, -0.05], [side * 0.18, -0.53, 0.05]);
      segment(into, iron, 0.009, [side * 0.18, -0.53, 0.05], [side * 0.18, -0.47, 0]);
    }
    segment(into, leather, 0.018, [0, -0.115, -0.17], [0, 0, -0.15]);
    segment(into, leather, 0.018, [0, 0, -0.15], [0, 0, -0.008]);
    segment(into, leather, 0.018, [0, 0, -0.008], [0, -0.115, 0.07]);
  });
  return {};
});
