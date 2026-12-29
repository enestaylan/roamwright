/**
 * A builder that leaves out what falls where nothing may lie: a way kept clear through litter, a floor kept free of stones. It is handed to whatever
 * strews or lays, in place of the builder itself.
 *
 * ```js
 * const kept = keptSink(into, (x, z) => Math.abs(x) > 1.2); // a way 2.4 m wide stays free
 * for (let i = -6; i < 6; i++) kept.add(geometry, [0.4, 0.38, 0.35], new THREE.Matrix4().makeTranslation(i / 2, 0.1, 0));
 * ```
 *
 * @level matter
 * @need litter, bones or stones strewn everywhere but on the way people walk
 * @module
 */

/**
 * Wraps a builder.
 *
 * @param {{ add: (shape: object, tone: number[], at: Matrix4) => void }} sink The builder that takes what is kept.
 * @param {(x: number, z: number) => boolean} keeps Whether a thing may lie at a place, metres.
 * @returns {{ add: (shape: object, tone: number[], at: Matrix4) => void }} The one to hand on.
 */
export const keptSink = (sink, keeps) => ({
  add(shape, tone, at) {
    if (keeps(at.elements[12], at.elements[14])) sink.add(shape, tone, at);
  },
});
