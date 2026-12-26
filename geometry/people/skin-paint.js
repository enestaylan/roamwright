/**
 * Colour laid on the bare skin of a body that is built already: a paler front, the grain of bark, coils drawn round the arms, hands of another stuff. It goes into the
 * colours of the points, so it costs a frame nothing, and it is as fine as the points are; what must be fine near by is a pattern of the skin's own material
 * (skin-pattern-tags.js).
 *
 * ```js
 * import { createFigureBuilder } from 'roamwright/geometry/people/figure-body.js';
 * import { frontShare, mixSkin } from 'roamwright/geometry/people/skin-paint.js';
 *
 * const { buildBody } = createFigureBuilder({ finish: parts => mixSkin(parts, 0xd8c38e, frontShare({ breadth: 1 })) });
 * const swimmer = buildBody({ bare: 1, skin: 0x2f4a78 }, 3, 0);
 * ```
 *
 * A pattern is a function of a point of the body at rest (metres on one of size 1, facing +z): one that gives a share is for `mixSkin`, one that gives a factor for `tintSkin`.
 *
 * @level part
 * @need paint, tattoos or a pattern on the skin of a body
 * @module
 */
import { sstep } from '../../math/numbers/scalar.js';
import { FORE_L, FORE_R, HAND_L, HAND_R } from '../bodies/figure-bones.js';
import { C } from '../builder/primitives.js';
import { PLAIN_SKIN_TAG, skinPatternTag } from './skin-pattern-tags.js';

const FULL = 255, // a colour's channel at its brightest
  HANDS = new Set([HAND_L, HAND_R]),
  FOREARMS = new Set([FORE_L, FORE_R]);

/**
 * The arrays of a body, as `finish` of `createFigureBuilder` is told them, changed in place.
 * @typedef {{ position: Float32Array, color: Uint8Array, aTag: Float32Array, skinIndex: ArrayLike<number> }} BodyArrays
 */

/** Calls `paint(at, x, y, z)` for each point of plain skin, `at` where its three numbers begin. */
function onSkin({ position, aTag }, paint) {
  for (let v = 0; v < aTag.length; v++)
    if (aTag[v] === PLAIN_SKIN_TAG) paint(v * 3, position[v * 3], position[v * 3 + 1], position[v * 3 + 2]);
}

/**
 * Lays a colour over the skin.
 *
 * @param {BodyArrays} parts
 * @param {number | number[]} colour 0xrrggbb, or linear.
 * @param {(x: number, y: number, z: number) => number} share How much of it there is at a point, 0 to 1.
 */
export function mixSkin(parts, colour, share) {
  const { color } = parts,
    over = C(colour);
  onSkin(parts, (at, x, y, z) => {
    const k = share(x, y, z);
    if (k > 0) for (let c = 0; c < 3; c++) color[at + c] = Math.round(color[at + c] * (1 - k) + over[c] * FULL * k);
  });
}

/**
 * Makes the skin lighter and darker in its own colour.
 *
 * @param {BodyArrays} parts
 * @param {(x: number, y: number, z: number) => number} factor What its colour is multiplied by at a point.
 */
export function tintSkin(parts, factor) {
  const { color } = parts;
  onSkin(parts, (at, x, y, z) => {
    const k = factor(x, y, z);
    for (let c = 0; c < 3; c++) color[at + c] = Math.min(FULL, Math.round(color[at + c] * k));
  });
}

/**
 * A front of another colour than the back, as many beasts have it: full down the middle of the trunk from belt to chin, fading round the sides.
 *
 * @param {object} [options] Each pair is where the fade begins and where it ends.
 * @param {number} [options.breadth=1] How broad the body is, times a common one (a look's `w`).
 * @param {[number, number]} [options.belt] The height it begins at, metres.
 * @param {[number, number]} [options.chin] The height it ends at.
 * @param {[number, number]} [options.across] How far from the middle it fades, for a breadth of 1.
 * @param {[number, number]} [options.forward] How far before the spine a point lies that is of the front.
 * @returns {(x: number, y: number, z: number) => number} The share, for `mixSkin`.
 */
export function frontShare({
  breadth = 1,
  belt = [0.97, 1.03],
  chin = [1.555, 1.595],
  across = [0.04, 0.2],
  forward = [-0.02, 0.15],
} = {}) {
  const [inner, outer] = across.map(x => x * breadth);
  return (x, y, z) =>
    sstep(belt[0], belt[1], y) *
    (1 - sstep(chin[0], chin[1], y)) *
    (1 - sstep(inner, outer, Math.abs(x))) *
    sstep(forward[0], forward[1], z);
}

/**
 * Coils drawn round both arms, by how a point lies round the body's own axis and how high.
 *
 * @param {object} [options]
 * @param {number} [options.strength=0.72] The share of the colour in a line.
 * @param {number} [options.lines=5] How many lines go round.
 * @param {number} [options.climb=31] How steeply they rise, radians a metre.
 * @param {number} [options.thin=0.3] How thin a line is: 0 as broad as what is between, near 1 a hair.
 * @param {number} [options.beyond=0.16] How far from the middle the arms begin, metres.
 * @param {number} [options.under=1.52] Below which height.
 * @returns {(x: number, y: number, z: number) => number} The share, for `mixSkin`.
 */
export function coilShare({ strength = 0.72, lines = 5, climb = 31, thin = 0.3, beyond = 0.16, under = 1.52 } = {}) {
  return (x, y, z) => (Math.abs(x) > beyond && y < under && Math.sin(Math.atan2(z, x) * lines + y * climb) > thin ? strength : 0);
}

/**
 * Bark or old wood: long dark cracks that wander up the body, and the ridges between them lighter.
 *
 * @param {object} [options]
 * @param {number} [options.crack=0.5] What the colour in a crack is multiplied by.
 * @param {number} [options.ridge=1.14] What it is between them.
 * @param {number} [options.thin=0.62] How thin the cracks are, 0 to 1.
 * @param {[number, number]} [options.across=[53, 37]] How close they stand, radians a metre, to the side and forward.
 * @param {number} [options.wander=2.8] How far they stray from straight, radians.
 * @returns {(x: number, y: number, z: number) => number} The factor, for `tintSkin`.
 */
export function barkTint({ crack = 0.5, ridge = 1.14, thin = 0.62, across = [53, 37], wander = 2.8 } = {}) {
  return (x, y, z) => (Math.cos(across[0] * x + across[1] * z + wander * Math.sin(y * 4 + z * 8)) > thin ? crack : ridge);
}

/**
 * Hands of another stuff than the rest: stone, jade, wax. Veins run through it.
 *
 * @param {BodyArrays} parts
 * @param {object} options
 * @param {number | number[]} options.colour 0xrrggbb, or linear.
 * @param {number} [options.shade=0.85] How bright it is, of that colour.
 * @param {number} [options.veins=0.14] How much lighter and darker its veins are.
 * @param {boolean} [options.patterned=false] Whether the hands and the bare skin of the forearms bear the pattern of the skin's material (skin-pattern-tags.js) as well.
 */
export function dyeHands(parts, { colour, shade = 0.85, veins = 0.14, patterned = false }) {
  const { position, color, aTag, skinIndex } = parts,
    stuff = C(colour);
  for (let v = 0; v < aTag.length; v++) {
    const bone = skinIndex[v * 4], // the first of the four bones it follows
      hand = HANDS.has(bone);
    if (!hand && !(patterned && FOREARMS.has(bone) && aTag[v] === PLAIN_SKIN_TAG)) continue;
    if (patterned) aTag[v] = skinPatternTag();
    if (!hand) continue;
    const at = v * 3,
      y = position[at + 1],
      z = position[at + 2],
      vein = Math.cos(105 * y + 42 * z + 1.8 * Math.sin(34 * z)); // a hand's breadth holds a dozen, none of them straight
    for (let c = 0; c < 3; c++) color[at + c] = Math.round(FULL * stuff[c] * (shade + veins * vein));
  }
}
