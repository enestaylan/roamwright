/**
 * The tags a deep eye (creature-iris.js) carries for the figure's material to read (rendering/materials/eye-dark.js).
 *
 * ```js
 * const open = PUPIL_TAG.from + 0.5 * PUPIL_TAG.span; // the tag of a point it reaches at half dark
 * ```
 *
 * @level matter
 * @need a pupil that opens in the dark on an eye I built myself
 * @module
 */

/**
 * How a tag says how dark it has to be for the pupil to reach a point of the iris: past the tag of any wet eye by `from`, and by `span` more where only a
 * pupil as wide as it goes would reach. The band ends below where the tags of hair begin (hair-tags.js).
 */
export const PUPIL_TAG = Object.freeze({ from: 0.04, span: 0.4 });
