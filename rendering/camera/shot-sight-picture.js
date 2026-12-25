/**
 * Whom a film's shot has in its picture and what a move of its camera takes from it, for shot-sight-solver.js: those the shot is
 * about, everybody else whose face is large enough, and how much of each face is turned to the lens. A camera that frees one face
 * and leaves another out, or walks round behind it, has gained nothing.
 * Lengths are metres. Pure: no Three.js objects.
 *
 * @level world
 * @module
 */
import { clamp } from '../../math/numbers/scalar.js';
import { inPicture } from './shot-sight-lines.js';

const FACE_TALL = 0.23, // metres
  PICTURE = 720, // lines: the face heights below are pixels in a picture this tall
  SPEAKER_TALL = 14,
  CUT_TALL = 60, // a face this tall is of one whom nobody overlooks
  NEAR_AIM = 2.6, // metres from what the camera looks at to those it is about
  SUBJECT_TALL = 18,
  FACING_TALL = 34,
  BEHIND = 0.35, // the cosine between the way somebody looks and the way to the lens from which on nothing of the face is seen, and all of it
  BACK = 0.25; // what somebody is worth to a picture from behind, of what they are from before

const _place = [0, 0, 0];

/**
 * What one of those a shot is about is worth to it.
 * @param {{ kind: string, speaking?: boolean }} target - Of `targetsOf`.
 * @returns {number} 1 for a face, more for one who speaks, less for the point it looks at.
 */
export const weightOf = target => (target.kind === 'aim' ? 0.6 : target.speaking ? 1.5 : 1);

const tallOf = ({ large = 1 }, ahead, look) => (FACE_TALL * large * PICTURE) / (2 * ahead * look.halfY);

/**
 * Those a shot is about as a camera sees them: whoever speaks, whoever it follows, whoever stands where it looks or faces it
 * close by, and the point it looks at.
 * @param {object} moment - One of `solveShot`'s.
 * @param {number[]} eye - Where the camera stands.
 * @param {object} look - Its `lookFrom`.
 * @param {number[]} [aim] - What it looks at.
 * @returns {object[]} The moment's heads that count, and the aim, as `blockersOf` takes them.
 */
export function targetsOf(moment, eye, look, aim = moment.aim) {
  const far = Math.hypot(aim[0] - eye[0], aim[1] - eye[1], aim[2] - eye[2]),
    targets = [];
  for (const head of moment.heads) {
    const p = head.point,
      [x, y, ahead] = inPicture(eye, look, p, _place);
    if (ahead <= 0.35 || Math.abs(x) > 0.92 || Math.abs(y) > 0.92) continue;
    const tall = tallOf(head, ahead, look);
    if (tall < (head.speaking ? SPEAKER_TALL : SUBJECT_TALL)) continue;
    if (!head.speaking && !head.followed) {
      const off = Math.hypot(p[0] - aim[0], p[1] - aim[1], p[2] - aim[2]),
        looked = off <= Math.max(NEAR_AIM, 0.2 * Math.min(far, 25)) && Math.abs(x) <= 0.72 && Math.abs(y) <= 0.72;
      if (!looked && !(towards(head, eye) > 0 && tall >= FACING_TALL && Math.abs(x) <= 0.58 && Math.abs(y) <= 0.58)) continue;
    }
    targets.push(head);
  }
  if (far >= 0.8) targets.push({ kind: 'aim', id: 'aim', point: aim });
  return targets;
}

/** The cosine between the way somebody looks and the way from them to a camera; 0 for one whose face has no way. */
function towards({ point, facing }, eye) {
  const x = eye[0] - point[0],
    y = eye[1] - point[1],
    z = eye[2] - point[2];
  return (facing[0] * x + facing[1] * y + facing[2] * z) / (Math.hypot(x, y, z) || 1);
}

/** What somebody is worth to a picture for the side of them that it sees: 1 from before, BACK from behind. */
const sideShown = (head, eye) => BACK + (1 - BACK) * clamp((towards(head, eye) + BEHIND) / (2 * BEHIND), 0, 1);

const isIn = (eye, look, point, edge) => {
  const [x, y, ahead] = inPicture(eye, look, point, _place);
  return ahead > 0.5 && Math.abs(x) <= edge && Math.abs(y) <= edge ? ahead : 0;
};

/**
 * Whether a picture still shows somebody, whether or not it is about them.
 * @param {object} head - One of a moment's.
 * @param {number[]} eye - Where the camera stands.
 * @param {object} look - Its `lookFrom`.
 * @returns {boolean} Whether their face is in it and large enough to be made out.
 */
export function isShown(head, eye, look) {
  const ahead = isIn(eye, look, head.point, 0.92);
  return ahead > 0 && tallOf(head, ahead, look) >= SUBJECT_TALL;
}

/**
 * Whether the edge of a picture cuts somebody's head off: their chest is well within it and they are large in it, and the face is not in it.
 * @param {object} head - One of a moment's, with its `chest`.
 * @param {number[]} eye - Where the camera stands.
 * @param {object} look - Its `lookFrom`.
 * @param {number[]} aim - What it looks at.
 * @returns {boolean} False for one so small that nobody looks at them, unless they speak or stand where the camera looks.
 */
export function isCut(head, eye, look, aim) {
  const { chest, point } = head;
  if (!chest) return false;
  const [x, y, ahead] = inPicture(eye, look, chest, _place);
  if (ahead <= 0.35 || Math.abs(x) > 0.72 || Math.abs(y) > 0.9) return false;
  const tall = tallOf(head, ahead, look);
  if (tall < CUT_TALL) {
    const off = Math.hypot(chest[0] - aim[0], chest[1] - aim[1], chest[2] - aim[2]);
    if (tall < SUBJECT_TALL || !(head.speaking || head.followed || off <= NEAR_AIM)) return false;
  }
  const [faceX, faceY, faceAhead] = inPicture(eye, look, point, _place);
  return faceAhead <= 0.1 || Math.abs(faceX) > 1 || Math.abs(faceY) > 1;
}

/**
 * Everybody a picture shows: those whose face is large enough and well within it.
 * @param {object} moment - One of `solveShot`'s.
 * @param {number[]} eye - Where the camera stands.
 * @param {object} look - Its `lookFrom`.
 * @param {{ edge: number, about: object[], others: number, leftOut: Set<string> }} of - The share of the picture's half width or height a face must stay
 *   within, whom the shot is about (`targetsOf`), the least anybody else is worth to it, and the ids of those who do not count: they stand in the way.
 * @returns {Array<{ head: object, shown: number, worth: number, large: boolean }>} Each with how much of them is seen, what they are worth, and whether nobody overlooks them.
 */
export function companyOf(moment, eye, look, { edge, about, others, leftOut }) {
  const company = [];
  for (const head of moment.heads) {
    if (leftOut.has(head.actorId)) continue;
    const ahead = isIn(eye, look, head.point, edge);
    const tall = ahead ? tallOf(head, ahead, look) : 0;
    if (tall < SUBJECT_TALL) continue;
    // the larger somebody stands in it the more they are what the picture shows, whether the shot is about them or not
    const worth = about.includes(head) ? weightOf(head) : clamp((2 * tall) / CUT_TALL - 1, others, 1);
    company.push({ head, shown: sideShown(head, eye), worth, large: tall >= CUT_TALL });
  }
  return company;
}

/**
 * What a camera moved to another place loses of the company its picture had, written into `out`.
 * @param {ReturnType<typeof companyOf>} company - As the shot is written.
 * @param {number[]} eye - Where the camera stands now.
 * @param {object} look - Its `lookFrom`.
 * @param {number} edge - As `companyOf` takes it.
 * @param {{ sum: number, most: number, gone: object[] }} out - All of it, each by their worth; the most that is lost of any one:
 *   1 for somebody who has left the picture, or how much less of them is seen; and those whom nobody overlooked, seen from before, who are wholly out of it.
 * @returns {{ sum: number, most: number, gone: object[] }} `out`.
 */
export function lossOf(company, eye, look, edge, out) {
  out.sum = out.most = 0;
  out.gone.length = 0;
  for (const { head, shown, worth, large } of company) {
    const stays = isIn(eye, look, head.point, edge),
      lost = stays ? shown - sideShown(head, eye) : shown;
    if (lost <= 0) continue;
    out.sum += worth * lost;
    out.most = Math.max(out.most, stays ? lost : 1);
    if (!stays && large && shown > 0.5 && !isIn(eye, look, head.point, 1)) out.gone.push(head);
  }
  return out;
}
