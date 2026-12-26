/**
 * The shape of a nose, and of the one eye of a being that has but one, for `geometry/people/head-shape.js`.
 *
 * @level part
 * @module
 */

/**
 * Where a wound has torn the nose away, the opening into the skull's nose left in its place: a pear-shaped hollow down the
 * middle of the face. A head's `noseHole` feature may change any of these. Millimetres from the head's middle (the eyes' level).
 * @typedef {object} NoseHole
 * @property {number} top - The height its top lies at.
 * @property {number} foot - The height its foot lies at.
 * @property {number} wide - Its half width at the foot.
 * @property {number} deep - How deep it sinks, fresh.
 * @property {number} dark - How dark it is within (0 to 1), fresh.
 * @property {number} healedDeep - How deep it sinks once healed.
 * @property {number} healedDark - How dark it is within once healed.
 */
/** The default {@link NoseHole}. */
export const NOSE_HOLE = Object.freeze({ top: -19, foot: -46, wide: 9.5, deep: 6, dark: 0.78, healedDeep: 3.5, healedDark: 0.6 });
/**
 * A single large eye in the middle of the brow in place of two (whose sockets are closed over), under a jutting ridge: a
 * creature's or a giant's. A head's `oneEye` feature is `true` (or 1) for this shape, or an object that changes any of it.
 * Millimetres from the head's middle.
 * @typedef {object} OneEye
 * @property {number} y - The height of the eye's middle.
 * @property {number} r - The radius of its ball.
 * @property {number} wide - Half the width of its lids' opening.
 * @property {number} high - Half the height of its lids' opening.
 * @property {number} out - How far its ball stands out of the brow.
 * @property {number} ridge - How far the ridge over it juts.
 */
/** The default {@link OneEye}. */
export const ONE_EYE = Object.freeze({ y: 16.5, r: 17.5, wide: 16.5, high: 10.5, out: 7, ridge: 7 });
