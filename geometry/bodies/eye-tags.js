/**
 * The tags a deep eye (creature-iris.js) carries for the figure's material to read (rendering/materials/eye-dark.js).
 *
 * @level matter
 * @module
 */

/**
 * How a tag says how dark it has to be for the pupil to reach a point of the iris: past the tag of any wet eye by `from`, and by `span` more where only a
 * pupil as wide as it goes would reach. The band ends below where the tags of hair begin (hair-tags.js).
 */
export const PUPIL_TAG = Object.freeze({ from: 0.04, span: 0.4 });
