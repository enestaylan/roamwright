/**
 * The tag of a coat of hair (rendering/materials/coat-hairs.js draws it), one number at each corner of a skin. It says which way the hair lies there, as an angle
 * in the body's upright plane (0 lies back along the body, a half straight down, 1 forward), and how long it is: short hair is drawn fine and
 * sleek, long hair in broad locks, and a coat that grows longer from one part to the next passes over with no edge. A tuft of hair that stands off the
 * skin (geometry/animals/creature-locks.js) says besides which corner of the tuft it is, so that its sheet can be cut into hairs. A sheep's fleece has a tag of
 * its own. A figure's own material alone reads all this; a crowd's bodies, whose tags are whole steps, are too far to show a coat's hairs and carry
 * its smoothness, `COAT_FAR`, instead.
 *
 * ```js
 * const code = COAT_CODE.longest; // metres: no hair of a tag is longer
 * ```
 *
 * @level matter
 * @need hair that lies along the body, wool that stands, or a tuft at the tail's end
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';

/**
 * The tags of hair, which a hide's material reads to draw its strands. `COAT_TAG` and `WOOL_TAG` are hair and fleece near the eye, `TUFT_TAG` a tuft
 * of hair and `TUFT_TAG` + 1 one of fleece, each with what else it says added to it; `COAT_FAR`, `LONG_COAT_FAR` and `WOOL_FAR` are short hair, long
 * hair and fleece seen from too far to draw a hair.
 */
const COAT_TAG = 7, // above the skin patterns' band
  WOOL_TAG = 9, // a fleece
  TUFT_TAG = 10, // a tuft standing off the skin
  COAT_FAR = 0.88, // drawn with no hairs, for it is seen from too far; none of the light goes through it as it does through bare skin
  LONG_COAT_FAR = 0.6, // a long one catches it at its outline, and far off its tufts are drawn as a crowd's are
  WOOL_FAR = 0.62;

/**
 * How a tag holds its numbers, for the shader to read them by. `lies`: how many ways of lying are told apart; `shortest` and `longest`: the lengths of
 * hair it can hold, metres; `full`: how much of the last step a number may fill, so that it never reads as the next one; `lengths`, `rows` and `kinds`: how
 * many lengths, places along it and patterns of its hairs a tuft can have.
 */
const COAT_CODE = Object.freeze({ lies: 48, shortest: 0.0015, longest: 0.12, full: 0.98, lengths: 16, rows: 3, kinds: 8 });

const SLEEK = 0.007, // the hair of a horse's coat, metres
  FLEECE = 0.04; // a sheep's wool some months after it is shorn

/** How far a length lies from the shortest hair to the longest, 0 to 1, each doubling an equal step. */
const lengthShare = length =>
  clamp(Math.log(Math.max(length, COAT_CODE.shortest) / COAT_CODE.shortest) / Math.log(COAT_CODE.longest / COAT_CODE.shortest), 0, 1);
const lieStep = angle => Math.round(clamp(angle / Math.PI, 0, 1) * (COAT_CODE.lies - 1));

/**
 * The tag of hair on the skin.
 *
 * @param {number} angle Which way it lies: radians round from straight back (0) through straight down to straight forward (pi).
 * @param {number} [length=0.007] How long the hair is, in the lengths the body is built in (metres for a beast of its own size).
 * @returns {number} The tag.
 */
const coatTag = (angle, length = SLEEK) => COAT_TAG + (lieStep(angle) + COAT_CODE.full * lengthShare(length)) / COAT_CODE.lies;

/**
 * The tag of a fleece near the eye, whose curls lie no one way.
 *
 * @param {number} [length=0.04] How deep the wool is, in the lengths the body is built in.
 * @returns {number} The tag.
 */
const woolTag = (length = FLEECE) => WOOL_TAG + COAT_CODE.full * lengthShare(length);

/**
 * The tag of one corner of a tuft of hair, a sheet the shader cuts into single hairs.
 *
 * @param {object} tuft
 * @param {number} tuft.angle Which way it lies, as `coatTag` takes it.
 * @param {number} tuft.length How long it is.
 * @param {number} tuft.kind Which of the patterns its hairs are cut in, a whole number from 0.
 * @param {boolean} [tuft.wool=false] Whether it is a fleece's.
 * @param {number} side Which edge of the sheet the corner is on, 0 or 1.
 * @param {number} along How far along the tuft it is, 0 at the root to 1 at the tips, in halves.
 * @returns {number} The tag.
 */
function tuftTag({ angle, length, kind, wool = false }, side, along) {
  const { lies, lengths, rows, kinds } = COAT_CODE;
  let packed = lieStep(angle);
  packed = packed * lengths + Math.round(lengthShare(length) * (lengths - 1));
  packed = packed * kinds + (kind % kinds);
  packed = packed * 2 + side;
  packed = packed * rows + Math.round(along * (rows - 1));
  return TUFT_TAG + (wool ? 1 : 0) + (packed + 0.5) / (lies * lengths * kinds * 2 * rows);
}

/** Whether a corner with this tag stands out along a tuft, off the root it grows from. A tuft's corners are drawn root first. */
const offRoot = tag =>
  tag >= TUFT_TAG && Math.floor((tag % 1) * COAT_CODE.lies * COAT_CODE.lengths * COAT_CODE.kinds * 2 * COAT_CODE.rows) % COAT_CODE.rows > 0;

/** Whether a tag is a coat's, drawn hair by hair. */
const isCoat = tag => tag >= COAT_TAG - 0.5 && tag < TUFT_TAG + 2;

export { COAT_CODE, COAT_FAR, COAT_TAG, LONG_COAT_FAR, TUFT_TAG, WOOL_FAR, WOOL_TAG, coatTag, isCoat, offRoot, tuftTag, woolTag };
