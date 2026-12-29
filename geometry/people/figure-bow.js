/**
 * An archer's bow: a recurved stave with a bound grip, its string in two halves, each on a bone at a tip of the stave so
 * that it can run to wherever the string is drawn, an arrow nocked on the string, and the same bow
 * slung across the back while it is not in the hand. Built in the frame of the bow hand's grip (the left): z runs up the
 * stave, y back toward the archer. Plain arithmetic, for the pool's workers; the skeleton and the pose read its measures.
 * Lengths are figure units (a figure of full size stands 1.8 m).
 *
 * ```js
 * const grip = bowGrip(0.2, 0.018); // where it lies in the left hand, metres
 * ```
 *
 * @level part
 * @need an archer's bow of my own size, its string drawn by the hand
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { C, stick } from '../builder/primitives.js';
import { loft } from './figure-sculpt.js';
import { heldAt } from '../../motion/people/hand-grasp.js';
import { ITEM_L, ITEM_R, STOWED, STRING_DOWN, STRING_UP } from '../bodies/figure-bones.js';

/** The measures of a bow, metres: from the grip to a tip, how far it is bent, how thick its stave and its string are. */
const BOW = {
  half: 0.62, //     from the grip to a tip
  belly: 0.2, //     how far the tips stand back from the grip, before their recurve takes this much of it away
  recurve: 0.04,
  wide: 0.017, //    half the stave's width at the grip, and half its depth; both taper to the tips
  deep: 0.0105,
  string: 0.0042, // the string's thickness
  arrow: 0.76, //    an arrow's length, and its shaft's thickness
  shaft: 0.0075,
  rest: [0.017, 0, 0.012], // where an arrow lies on the bow hand, from the grip's middle
};
const HORIZ = new THREE.Matrix4().makeRotationX(Math.PI / 2), // turns a loft's rings along y into rings along z (its z then runs back along -y)
  STAVE_RINGS = [16, 6], // rings along the stave, near and far
  GRIP = 0.1, // the share of a limb, from the middle, that the grip's binding covers
  WOOD = 0x6a4a2a,
  BINDING = 0x2c2018,
  STRING = 0xcfc4a4,
  SHAFT = 0x9a7c50,
  FLETCH = 0xb8b0a0,
  HEAD = 0x5a5c60,
  SLUNG = { at: [0.03, 1.2], lean: [0.34, 0.94] }; // across the back: where its grip lies (across, up), and the way its stave runs
// How far back toward the archer the stave lies at share s of a limb from the grip (-1 the lower tip, 1 the upper).
const bend = s => BOW.belly * s * s - BOW.recurve * sstep(0.7, 1, Math.abs(s));
/** How far behind the grip the tips of a bow lie, and the string at rest between them, metres. */
const TIP_BACK = bend(1); // the tips, and the string at rest between them, lie this far back from the grip
/**
 * The middle of the bow hand's grip in the figure, for arms hung `sx` from the middle and a grip of radius R.
 *
 * @param {number} R The grip's radius, metres.
 * @returns {number[]} The point.
 */
const bowGrip = (sx, R) => heldAt(sx, -1, R);

// The stave on `bone`, in the frame M.
function stave(body, bone, frame, lod) {
  const wood = C(WOOD),
    binding = C(BINDING),
    n = STAVE_RINGS[lod ? 1 : 0],
    rings = [];
  for (let i = 0; i <= n; i++) {
    const s = -1 + (2 * i) / n,
      out = Math.abs(s),
      thin = 1 - 0.55 * out,
      held = out < GRIP;
    rings.push([
      s * BOW.half,
      BOW.wide * thin * (held ? 1.12 : 1),
      BOW.deep * thin * (held ? 1.3 : 1),
      0,
      -bend(s),
      held ? binding : wood,
      bone,
    ]);
  }
  body.M = frame.clone().multiply(HORIZ);
  loft(body, 0, 0, 0, rings, 6);
  body.M = null;
}
/**
 * The bow in the left hand with its string's halves and an arrow on the string, and the same bow slung across the back at
 * `backZ`. `fig`: the figure being built (figure-body.js); R: the radius the bow hand closes round.
 */
function bowGear(fig, R, backZ) {
  const { body, lod, sx } = fig,
    string = C(STRING),
    inHand = new THREE.Matrix4().makeTranslation(...bowGrip(sx, R)),
    nock = [0, TIP_BACK, 0];
  stave(body, ITEM_L, inHand, lod);
  // each half of the string from its tip to the middle, on the bone at that tip
  body.M = inHand;
  body.bone = STRING_UP;
  stick(body, [0, TIP_BACK, BOW.half], nock, BOW.string, string);
  body.bone = STRING_DOWN;
  stick(body, [0, TIP_BACK, -BOW.half], nock, BOW.string, string);
  // the arrow from its nock on the string, away from the archer: shaft, head and three vanes
  body.bone = ITEM_R;
  const point = [0, TIP_BACK - BOW.arrow, 0];
  stick(body, nock, point, BOW.shaft, C(SHAFT));
  stick(body, [0, point[1] + 0.035, 0], [0, point[1] - 0.012, 0], BOW.shaft * 2.1, C(HEAD), undefined);
  if (!lod)
    for (let k = 0; k < 3; k++) {
      const a = (k * Math.PI * 2) / 3;
      body.box(Math.cos(a) * 0.009, TIP_BACK - 0.075, Math.sin(a) * 0.009, 0.016, 0.085, 0.0016, C(FLETCH), -a);
    }
  // slung across the back, its belly outward and its string behind it
  const along = new THREE.Vector3(SLUNG.lean[0], SLUNG.lean[1], 0).normalize(),
    outward = new THREE.Vector3(0, 0, -1),
    across = new THREE.Vector3().crossVectors(outward, along),
    slung = new THREE.Matrix4().makeBasis(across, outward, along).setPosition(SLUNG.at[0], SLUNG.at[1], backZ - 0.02);
  stave(body, STOWED, slung, lod);
  body.M = slung;
  body.bone = STOWED;
  stick(body, [0, TIP_BACK, BOW.half], [0, TIP_BACK, -BOW.half], BOW.string, string);
  body.M = null;
  body.bone = 0;
}

export { BOW, TIP_BACK, bowGear, bowGrip };
