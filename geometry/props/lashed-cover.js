/**
 * A cover of canvas drawn over cargo and lashed down: what is under it shows only as a swelling with creases across it. Two cords go over it, and its
 * hem has eyelets with their ends of line.
 *
 * ```js
 * import { GeometryBuilder } from 'roamwright';
 * import { lashedCover } from 'roamwright/geometry/props/lashed-cover.js';
 *
 * lashedCover(new GeometryBuilder(), { wide: 2.7, deep: 3, high: 0.8 });
 * ```
 *
 * @level part
 * @need cargo on a deck or a cart, covered and tied down
 * @module
 */
import { definePart } from '../builder/assemble.js';
import { C, stick } from '../builder/primitives.js';
import { sampleSurface } from '../shapes/sampled-surface.js';
import { standAt, within } from './craft.js';

/** The cover, lying on its joint, its breadth along x. Joint: `top`. */
export const lashedCover = definePart(
  'lashedCover',
  {
    wide: [2.7, 0.2, 60, 'm'],
    deep: [3, 0.2, 60, 'm'],
    high: [0.78, 0.02, 20, 'm'],
    creases: [1, 0, 3], // how deep its folds are
    cords: [[0.22, 0.76]], // where each cord goes over it, a share of its depth
    thick: [0.021, 0.002, 0.5, 'm'], // how thick they are
    fringe: [0.09, 0, 2, 'm'], // how long the line ends at its near hem hang, 0 for none
    cloth: [0x918068],
    lining: [0x6b604c],
    cord: [0x49392a],
  },
  (into, own) => {
    const { wide, deep, high, creases, cords, thick, fringe, cloth, lining, cord, detail, seed } = own,
      steps = [32, 18, 10][detail],
      point = (u, v) => {
        const [a, b] = [u * 2 - 1, v * 2 - 1],
          fold = creases * (0.037 * Math.sin(22 * a + 4 * b + seed) + 0.021 * Math.sin(35 * b + a));
        return [
          (a * wide) / 2,
          0.028 + high * (1 - a ** 4) * (1 - b ** 4) * (1 + fold) + creases * 0.012 * Math.sin(18 * a),
          (b * deep) / 2,
        ];
      };
    within(into, 'cloth', own, builder => sampleSurface(builder, steps, steps, point, C(cloth), { back: C(lining) }));
    within(into, 'cloth', own, builder => {
      for (const v of cords) for (let k = 0; k < steps; k++) stick(builder, point(k / steps, v), point((k + 1) / steps, v), thick, C(cord));
      if (!fringe || detail) return;
      for (let k = 0; k <= steps; k++) {
        const [x, y, z] = point(k / steps, 0);
        stick(
          builder,
          [x, y, z],
          [x + 0.04, y, z - fringe * (0.3 + Math.sin(k * 7) ** 2)],
          0.008,
          C(cord).map(value => value * 1.8),
        );
      }
    });
    return { top: standAt(own, [0, high, 0]) };
  },
);
