/**
 * A wing of skin moved as one thing: how far it is shut, and how far it has swung about the line of the body. Whoever flies says those two; here they
 * become the turns of its bones.
 *
 * ```js
 * const names = ['armL', 'foreL', 'handL', 'gripL'];
 * const bones = Object.fromEntries(names.map(name => [name, new THREE.Bone()]));
 * const folds = Object.fromEntries(names.map(name => [name, { open: [0, 0, 0, 1], closed: [0, 0.7, 0, 0.7] }]));
 * setWing(bindWing(bones, folds, 'L'), -1, { shut: 0.3, lift: 0.5 });
 * ```
 *
 * @level part
 * @need a bat's or a dragon's wing that folds and beats
 * @module
 */
import { lerp } from '../../math/numbers/scalar.js';

const LENGTHS = ['arm', 'fore', 'hand', 'grip'],
  GRIP = LENGTHS.indexOf('grip');

/**
 * The bones of one wing with the turn each has spread and shut.
 *
 * @param {Object<string, object>} bones The figure's bones by name.
 * @param {Object<string, { open: number[], closed: number[] }>} folds Every wing bone's turns (rendering/animals/wing-fold.js).
 * @param {'L' | 'R'} suffix Which wing.
 * @param {Object<string, string>} [named] What the bones `arm`, `fore`, `hand`, `grip` and the fingers, `wing1` and on, are called on this figure, without
 *   their side.
 * @returns {Array<[object, { open: number[], closed: number[] }]>} The wing, for `setWing`.
 */
function bindWing(bones, folds, suffix, named = {}) {
  const put = length => {
      const name = (named[length] ?? length) + suffix;
      return [bones[name], folds[name]];
    },
    wing = LENGTHS.map(put),
    // a beast with more than one pair names the fingers of each
    has = finger => (named.wing1 ? finger in named : finger + suffix in folds);
  for (let i = 1; has('wing' + i); i++) wing.push(put('wing' + i));
  return wing;
}

/**
 * Sets a wing.
 *
 * @param {ReturnType<typeof bindWing>} wing The wing.
 * @param {number} sign -1 for the left one, 1 for the right.
 * @param {object} held How it is held.
 * @param {number} [held.shut=0] 0 spread, 1 folded.
 * @param {number} [held.lift=0] How far the shoulder is raised, radians.
 * @param {number} [held.late=0] How far the hand is raised past that, radians: it comes after the shoulder.
 * @param {number} [held.gather=0.16] How much of the sheet to the flank is left to see when it is shut.
 */
function setWing(wing, sign, { shut = 0, lift = 0, late = 0, gather = 0.16 }) {
  for (let i = 0; i < wing.length; i++) {
    const [bone, { open, closed }] = wing[i];
    turnBetween(bone.quaternion, open, closed, shut);
    // the beat is about the line of the body: the shoulder leads, the hand comes after it
    const by = i === 0 ? lift : i === 1 ? late * 0.5 : i === 2 ? late : 0;
    if (by) aboutZ(bone.quaternion, sign * by);
  }
  wing[GRIP][0].scale.x = lerp(1, gather, shut); // the sheet to the flank draws in towards the finger it hangs from
}

// A turn a share of the way from a to b, both unit quaternions, into `turn`.
function turnBetween(turn, a, b, share) {
  const dot = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3],
    way = dot < 0 ? -1 : 1,
    angle = Math.acos(Math.min(1, Math.abs(dot))),
    sin = Math.sin(angle),
    u = sin < 1e-5 ? 1 - share : Math.sin((1 - share) * angle) / sin,
    v = (sin < 1e-5 ? share : Math.sin(share * angle) / sin) * way;
  turn.set(a[0] * u + b[0] * v, a[1] * u + b[1] * v, a[2] * u + b[2] * v, a[3] * u + b[3] * v);
}

// `turn` turned further, by `angle` about its parent's z.
function aboutZ(turn, angle) {
  const s = Math.sin(angle / 2),
    c = Math.cos(angle / 2),
    { x, y, z, w } = turn;
  turn.set(c * x - s * y, c * y + s * x, c * z + s * w, c * w - s * z);
}

export { bindWing, setWing };
