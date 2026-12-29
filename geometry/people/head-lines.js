/**
 * Where the lines of a face lie, in millimetres from the level of the eyes: the rows of its grid along the lids, the meeting of the lips
 * and the furrows of the brow.
 *
 * @level matter
 * @module
 */

/**
 * Rounded horizontal slices close at the crown and shift forward toward the chin.
 * Sculpt features in millimetres relative to eye level, then return metres. The lids have four rows: `LID_ABOVE`, `LID_TOP`, `LID_LOW`, `LID_BELOW`.
 */
const HALF = 118, // from the middle up to the crown, and down to the underside of the chin
  CROWN = 45, // above this the slices close into the dome of the skull
  JAW = -85, // below this (the angle of the jaw) they close into the chin
  SEAM = -67, // where the lips meet
  LID_TOP = 3.2, // the rows of the face's grid that are laid along the edges of the upper and the lower lid,
  LID_LOW = -6, //   and the rows above and below them where the grid lies level again
  LID_ABOVE = 17,
  LID_BELOW = -16,
  FURROWS = [40, 49, 58]; // the heights of the furrows of an aged brow

export { CROWN, FURROWS, HALF, JAW, LID_ABOVE, LID_BELOW, LID_LOW, LID_TOP, SEAM };
