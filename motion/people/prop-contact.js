/**
 * Contact-transition IK for scene props: guides one or two actors' hands to a shared handoff
 * point, a tabletop slide elevation, or a world resting point before transferring grip ownership.
 *
 * ```js
 * const jug = { hand: null, left: false, grip: 0.03, s: 1, obj: new THREE.Object3D() };
 * const hands = { inHand() {}, closeHand() {}, openHand() {}, reachArm() {}, groundAt };
 * const contact = createPropContact(jug, 1.2, { to: actor, at: new THREE.Vector3(0.3, 0.8, 0.4) }, hands); // taken from a table
 * contact.advance(dt); // each frame
 * ```
 *
 * @level part
 * @need a thing set down on a table or taken from another's hand
 * @module
 */

import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { sendArm } from './arm-at-edge.js';
import { createContactTransition } from './contact-transition.js';

const _grip = new THREE.Vector3(),
  _origin = new THREE.Vector3(),
  _meeting = new THREE.Vector3(),
  _shoulder = new THREE.Vector3();

/**
 * Starts a timed handoff or placement contact transition for `prop`.
 * @param {object} prop Prop registry entry (`hand`, `bone`, `left`, `grip`, `s`, `obj`, `taken`).
 * @param {number} seconds Duration of the reach-and-transfer transition in seconds.
 * @param {object} options
 * @param {object | null} [options.to] Receiving actor, or `null` when laying the prop down.
 * @param {boolean} [options.toLeft] True when transferring into the receiver's left hand.
 * @param {THREE.Vector3 | null} [options.at] World target point when picking up or laying down (read each step, so it may be a moving one).
 * @param {THREE.Quaternion | null} [options.turn] Target world orientation when laying down or handing a blade.
 * @param {number | null} [options.slideHeight] Optional tabletop height above ground for sliding handoffs.
 * @param {object} helpers Actor hand/IK/ground hooks.
 * @param {(actor: object, radius: number, out: THREE.Vector3, left: boolean) => void} helpers.inHand Computes world grip point inside an actor's hand.
 * @param {(actor: object, radius: number, snap: boolean, left: boolean) => boolean} helpers.closeHand Closes an actor's fingers around `radius`.
 * @param {(actor: object, left: boolean) => void} helpers.openHand Opens an actor's hand.
 * @param {Function} helpers.reachArm Two-bone arm IK solver.
 * @param {(x: number, z: number) => number} helpers.groundAt Ground height sampler.
 * @returns {{ from: object | null, to: object | null, turn: THREE.Quaternion | null, phase: number, approach: number, advance: (dt: number) => boolean }} Active contact controller.
 */
export function createPropContact(
  prop,
  seconds,
  { to = null, toLeft = false, at = null, turn = null, slideHeight = null },
  { inHand, closeHand, openHand, reachArm, groundAt },
) {
  const from = prop.hand,
    fromLeft = prop.left,
    radius = prop.grip * prop.s,
    contact = { from, to, turn, phase: 0, approach: 0, advance: null };

  function guideGrip(actor, weight, left) {
    if (!actor || !weight) return;
    const wrist = left ? actor.handL : actor.handR,
      fore = left ? actor.foreL : actor.foreR;
    if (!fore || !wrist) return;
    sendArm(actor, left);
    wrist.updateWorldMatrix(true, false);
    inHand(actor, radius, _grip, left);
    wrist.worldToLocal(_grip);
    reachArm(left ? actor.armL : actor.armR, fore, wrist, _grip, _origin, _meeting, left ? -1 : 1, weight);
  }

  contact.advance = createContactTransition({
    duration: seconds,
    pose(weight, approach, phase) {
      contact.phase = phase;
      contact.approach = approach;
      if (from && to) {
        const giverArm = fromLeft ? from.armL : from.armR,
          receiverArm = toLeft ? to.armL : to.armR;
        if (!giverArm || !receiverArm) return;
        giverArm.getWorldPosition(_meeting);
        receiverArm.getWorldPosition(_shoulder);
        _meeting.lerp(_shoulder, 0.5);
        if (slideHeight != null) {
          _meeting.lerp(_shoulder, 0.18 * sstep(0.18, 0.54, phase));
          _meeting.y = groundAt(_meeting.x, _meeting.z) + slideHeight;
        } else _meeting.y -= 0.24;
      } else {
        _meeting.copy(at);
        if (prop.cup) _meeting.y += prop.cup.held * prop.s; // a cup is held higher than where it stands
      }
      guideGrip(from, weight, fromLeft);
      guideGrip(to, weight, toLeft);
    },
    transfer() {
      if (from && !prop.onForearm) openHand(from, fromLeft);
      prop.onForearm = false;
      prop.bone = null; // a worn piece leaves the joint it was on
      prop.left = toLeft;
      prop.hand = to;
      if (to) prop.taken = closeHand(to, radius, false, toLeft);
      else {
        prop.obj.position.copy(at);
        prop.obj.quaternion.copy(turn);
      }
    },
  });
  return contact;
}
