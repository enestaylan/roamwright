/**
 * Contact-transition IK for scene props: guides one or two actors' hands to a shared handoff
 * point, a tabletop slide elevation, or a world resting point before transferring grip ownership.
 * @module
 */

import * as THREE from 'three';
import { sstep } from '../math/scalar.js';
import { createContactTransition } from './contact-transition.js';

const _grip = new THREE.Vector3(),
  _origin = new THREE.Vector3(),
  _meeting = new THREE.Vector3(),
  _shoulder = new THREE.Vector3();

/**
 * Starts a timed handoff or placement contact transition for prop `p`.
 * @param {object} p Prop registry entry (`hand`, `left`, `grip`, `s`, `obj`, `taken`).
 * @param {number} seconds Duration of the reach-and-transfer transition in seconds.
 * @param {object} options
 * @param {object | null} [options.to] Receiving actor, or `null` when laying the prop down.
 * @param {boolean} [options.toLeft] True when transferring into the receiver's left hand.
 * @param {THREE.Vector3 | null} [options.at] World target point when picking up or laying down.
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
  p,
  seconds,
  { to = null, toLeft = false, at = null, turn = null, slideHeight = null },
  { inHand, closeHand, openHand, reachArm, groundAt },
) {
  const from = p.hand,
    fromLeft = p.left,
    radius = p.grip * p.s,
    contact = { from, to, turn, phase: 0, approach: 0, advance: null };

  function guideGrip(actor, weight, left) {
    if (!actor || !weight) return;
    const wrist = left ? actor.handL : actor.handR,
      fore = left ? actor.foreL : actor.foreR;
    if (!fore || !wrist) return;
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
      } else _meeting.copy(at);
      guideGrip(from, weight, fromLeft);
      guideGrip(to, weight, toLeft);
    },
    transfer() {
      if (from && !p.onForearm) openHand(from, fromLeft);
      p.onForearm = false;
      p.left = toLeft;
      p.hand = to;
      if (to) p.taken = closeHand(to, radius, false, toLeft);
      else {
        p.obj.position.copy(at);
        p.obj.quaternion.copy(turn);
      }
    },
  });
  return contact;
}
