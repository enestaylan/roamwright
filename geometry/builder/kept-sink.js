/**
 * A builder that leaves out what falls where nothing may lie: a way kept clear through litter, a floor kept free of stones. It is handed to whatever
 * strews or lays, in place of the builder itself.
 *
 * ```js
 * import { keptSink } from 'roamwright/geometry/builder/kept-sink.js';
 *
 * strewBones(keptSink(builder, (x, z) => Math.abs(x) > 1.2), shapes, { count: 300, groundAt, random });
 * ```
 *
 * @level matter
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
