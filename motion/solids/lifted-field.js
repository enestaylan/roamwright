/**
 * A field of solids that goes up and down as one: the cabin of a lift, the platform of a stage. What stands on it is borne at its height now.
 *
 * ```js
 * import { liftedField } from 'roamwright/motion/solids/lifted-field.js';
 * import { createPrismField } from 'roamwright/motion/solids/prism-field.js';
 *
 * const floor = createPrismField([{ points: [[0, 0], [0, 2], [2, 2], [2, 0]], y0: -0.1, y1: 0, floor: true }]),
 *   cabin = liftedField(floor, { up: () => 3.2, low: 0, high: 7.2 });
 * console.log(cabin.ground(1, 1, 5)); // 3.2
 * ```
 *
 * @level part
 * @need a floor with walls that carries whoever stands on it up and down
 * @module
 */

/**
 * @param {ReturnType<import('./prism-field.js').createPrismField>} field As it stands at the height nought.
 * @param {{ up: () => number, low: number, high: number }} o `up` is how high it is now, metres; it never goes under `low` or over `high`.
 * @returns {ReturnType<import('./prism-field.js').createPrismField>} For `spaces.addOverhead` and `spaces.solids.add`.
 */
export function liftedField(field, { up, low, high }) {
  const { x, y, z, r } = field.bounds;
  return {
    ...field,
    ground: (px, pz, limit) => field.ground(px, pz, limit - up()) + up(),
    push: (px, pz, feet, radius, hit) => field.push(px, pz, feet - up(), radius, hit),
    clear: (px, pz, feet, radius) => field.clear(px, pz, feet - up(), radius),
    distance: (px, py, pz) => field.distance(px, py - up(), pz),
    bounds: { x, y: y + (low + high) / 2, z, r: r + (high - low) / 2 },
  };
}
