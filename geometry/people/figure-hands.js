/**
 * The hands of a body of the plain kind (figure-body.js), in the body's own skin: the hand everybody has (hand-part.js) at the end of each
 * arm, as finely as the body is built. The hands of the cast's people who hold something by a grip, or are handed something in a scene, have
 * fingers that bend: a bone to each bone of each finger, which the grip closes and opens (motion/people/figure-grip.js).
 *
 * @level part
 * @module
 */
import { Matrix4 } from 'three';
import { FORE_L, FORE_R, HAND_L, HAND_R, SHOULDERS } from '../bodies/figure-bones.js';
import { handSizeOf } from './figure-limbs.js';
import { hand, yearsOf } from './hand-part.js';
import { handGround, handsOf, stainHands } from './hand-poses.js';
import { JOINT } from './hand-skin.js';

/** Where a body's hands take over from its arms: how high, half the wrist's thickness and half its breadth. */
const WRIST = [-0.633, 0.0178, 0.0252];
const FITS = { deep: 2 * WRIST[1], wide: 2 * WRIST[2] },
  TAPERS = 0.17; // how much an arm of this kind narrows toward it, metres a metre

// The frame of a hanging arm's wrist, the hand going out of it downward with its thumb before it and its palm to the thigh. (The bones called
// the right ones are on +x, where a figure that faces +z has its left.)
const wristAt = (side, sx) => new Matrix4().set(0, side, 0, side * sx, 0, 0, -1, SHOULDERS + JOINT, -side, 0, 0, 0, 0, 0, 0, 1);

/**
 * Builds a figure's hands onto its arms.
 *
 * @param {object} fig The figure being built: its look, its builder and its measures.
 */
function buildHands(fig) {
  const { body, lod, sx, L: look } = fig;
  body.tv = 1;
  const skin = handGround(fig, fig.skin),
    from = body.count / 3;
  for (const { s: side, palm, first, pose } of handsOf(fig)) {
    const rings = lod ? null : look.fingerRings?.[side < 0 ? 'left' : 'right'];
    hand(body, {
      at: wristAt(side, sx),
      bone: palm,
      // (the fingers about a thing that is put away are on a bone of their own, which nothing above the wrist follows)
      fore: palm === HAND_L || palm === HAND_R ? (side < 0 ? FORE_L : FORE_R) : null,
      first,
      fits: FITS,
      tapers: TAPERS,
      bears: handSizeOf(look),
      detail: lod === 3 ? 0 : lod,
      fineness: look.ofCrowd && !lod ? 'crowd' : null,
      size: 1,
      side: side < 0 ? 'right' : 'left',
      skin,
      age: yearsOf(fig.age, look.child),
      fem: !!fig.fem,
      fingers: fig.hand.fingers,
      joints: fig.hand.joints,
      grip: pose,
      rings: rings ? fig.hand.root.map((_, finger) => rings[finger] ?? null) : null,
    });
  }
  stainHands(fig, from);
  body.tv = 0;
}

export { WRIST, buildHands };
