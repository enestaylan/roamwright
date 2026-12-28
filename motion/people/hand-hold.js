/**
 * What a scene puts in a figure's hands: a hand closes round it, opens again, and says where the middle of its grip is, unless it
 * holds its owner's own gear (figure-own-gear.js). The hands' fingers are figure-grip.js's.
 *
 * @level part
 * @module
 */
import { gripOn, gripPlace } from './figure-grip.js';

/**
 * The hold of a world's people on what is handed to them.
 * @param {function(object, boolean): *} ownGrip - Whether an actor's hand, the left one or the right, holds its own gear now.
 * @returns {{ closeHand: Function, openHand: Function, inHand: Function }} As figure-arms.js gives them on.
 */
export function createHandHold(ownGrip) {
  // Closes the right hand of actor a round a thing of radius r (metres) that a scene has put in it, if the hand has fingers that
  // bend and holds nothing of its own; `atOnce` for a figure built with the thing already in its hand. Returns whether the hand
  // could take it yet (a figure not yet built has no hand).
  function closeHand(a, r, atOnce, left = false) {
    const grip = left ? a.gripL : a.gripR;
    if (!grip) return false;
    if (!ownGrip(a, left)) gripOn(grip, r / a.group.scale.y, atOnce);
    return true;
  }
  // Opens the hand unless it still holds its own equipment.
  function openHand(a, left = false) {
    const grip = left ? a.gripL : a.gripR;
    if (grip && !ownGrip(a, left)) gripOn(grip, 0);
  }
  // The grip centre in world metres, or the wrist for a creature with rigid fingers.
  function inHand(a, r, out, left = false) {
    const grip = left ? a.gripL : a.gripR,
      wrist = left ? a.handL : a.handR;
    if (grip) return gripPlace(grip, wrist, r / a.group.scale.y, out);
    return wrist ? wrist.getWorldPosition(out) : out.copy(a.group.position);
  }
  return { closeHand, inHand, openHand };
}
