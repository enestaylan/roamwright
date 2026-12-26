/**
 * A blade drawn out of its sheath along its length, and put back the same way, as the acts draw and sheathe do it
 * (figure-acts.js, an act's `slide`). Drawing, the hand reaches to the hilt where it hangs and takes it, then pulls it out
 * along the scabbard's line, the blade running back through the mouth while any of it is inside; once the point is out it
 * turns into the hand's own line as the arm goes on to the guard. Sheathing, the hand brings the point to the mouth along that
 * line, and pushes the blade home. A blade drawn in part (`drawHalf`) stays in its scabbard's line, and goes back the way it came. A weapon slung on the back has no scabbard: the hand reaches over the shoulder, as near as
 * a hand gets, and the weapon comes up off the back into it and turns into its line. Each hand that draws keeps where its
 * weapon lies put away (geometry/people/figure-gear.js, the body's `sheaths`); the arm reaches (arm-reach.js), and the blade is
 * turned and moved on the bone of what the hand holds, about the middle of its grip. All of it follows the act's own clock; a
 * blade put away or taken out without such an act is there at once (figure-arms.js).
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { ITEM_L, ITEM_R, STOWED } from '../../geometry/bodies/figure-bones.js';
import { ONE_HAND_DRAGS } from './figure-limb-drags.js';
import { mirrorTurn } from '../bodies/body-side.js';
const _sheath = new THREE.Matrix4(), // scratch
  _held = new THREE.Matrix4(),
  _inv = new THREE.Matrix4(),
  _o = new THREE.Vector3(),
  _mouth = new THREE.Vector3(),
  _target = new THREE.Vector3(),
  _blade = new THREE.Vector3(),
  _way = new THREE.Vector3(),
  _at = new THREE.Vector3(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _q = new THREE.Quaternion(),
  _pq = new THREE.Quaternion(),
  _turn = new THREE.Quaternion(),
  ONE = new THREE.Vector3(1, 1, 1),
  PALM = new THREE.Vector3(0, -0.068, 0.012), // the middle of an open palm from the wrist, where no fingers close
  SPEAR_SUPPORT = 0.3, // how far up a spear's shaft from the fist the rear hand holds it in guard: a forearm's length
  SUPPORT_CLOSED = 0.5, // the share of the guard from which the rear hand is closed on the shaft
  FELT = 0.01,
  NONE = new THREE.Quaternion();

// The record of actor a's blades coming out and going back, made the first time it draws or sheathes by an act: for each hand that
// draws, its arm's bones, the bone of what it holds and where that rests, the frame of the weapon put away in the stowed bone's own
// space, and the middle of the hand's grip in the held bone's own space. Null for a figure with nothing worn to draw this way.
function slideOf(a) {
  if (a.slide !== undefined) return a.slide;
  const worn = a.sheaths,
    inverse = a.hi && a.hi.skeleton && a.hi.skeleton.boneInverses;
  if (!worn || !inverse || !a.sheath) return (a.slide = null);
  const hands = [];
  for (let hand = 0; hand < 2; hand++) {
    const put = worn.hands[hand];
    if (!put || (hand && !a.itemL)) continue;
    const item = hand ? a.itemL : a.itemR;
    hands.push({
      side: hand ? -1 : 1,
      arm: hand ? a.armL : a.armR,
      fore: hand ? a.foreL : a.foreR,
      hand: hand ? a.handL : a.handR,
      item,
      rest: item.position.clone(),
      frame: new THREE.Matrix4().fromArray(put.frame).premultiply(inverse[STOWED]),
      grip: new THREE.Vector3(...put.grip).applyMatrix4(inverse[hand ? ITEM_L : ITEM_R]),
    });
  }
  return (a.slide = { kind: worn.kind, mouth: worn.mouth, tip: worn.tip, hands, on: false, support: 0 });
}
/**
 * Whether actor a is drawing or sheathing by an act just now, which then shapes its arms and blade each frame (slideBlade).
 * @param {object} a - The actor (its `act`, `sheaths`, `sheath`, `hi`, arms and items; `slide` is kept on it).
 */
function followAct(a) {
  const run = a.act,
    s = run && run.A.slide ? slideOf(a) : null;
  if (s) s.on = true;
  else endSlide(a);
}
/**
 * The blade is wholly in the hand, or put away: the bones of what the hands hold are back as they rest.
 * @param {object} a - The actor.
 */
function endSlide(a) {
  const slide = a.slide;
  if (!slide || !slide.on) return;
  slide.on = false;
  for (let i = 0; i < slide.hands.length; i++) {
    const hand = slide.hands[i];
    hand.item.position.copy(hand.rest);
    hand.item.quaternion.identity();
  }
}

/**
 * Blades drawn and sheathed by the arms of a world's people.
 * @param {object} options
 * @param {function(...*): void} options.reachArm - The figure's arm solver (arm-reach.js createArmReach).
 * @returns {{followAct: Function, endSlide: Function, slideBlade: function(object): void, supportBlade: function(object, Function, number): void}} slideBlade(a): a frame of actor a's
 *   drawing or sheathing, once its whole figure is posed and placed.
 */
function createBladeSlide({ reachArm }) {
  // A frame of actor a's drawing or sheathing, once its whole figure is posed and placed (figure-pose.js). The act's
  // `slide` says which it is (`out`: 1 drawing, -1 sheathing) and when, as shares of its time (`at`: [from, grip, out, free]): the
  // arm reaches from `from`; at `grip` the hand is on the hilt where it hangs (drawing), or the point is at the scabbard's mouth
  // (sheathing); by `out` the blade is out of its scabbard (or home); by `free` the arm is the act's own again, and a drawn blade
  // lies in the hand's line.
  function slideBlade(a) {
    const slide = a.slide,
      run = a.act;
    if (!slide || !slide.on || !run || !run.A.slide) return;
    const { at, most = 1, home } = run.A.slide,
      [from, grip, out, free] = at,
      drawing = run.A.slide.out > 0,
      u = Math.max(0, run.t / run.A.seconds),
      letGo = home ? home[1] : out, // when the hand begins to leave the scabbard's line
      reach = u < letGo ? sstep(from, grip, u) : 1 - sstep(letGo, free, u), // how far the arm reaches rather than keeps the act's pose
      passed = drawing ? most * sstep(grip, out, u) * (home ? 1 - sstep(home[0], home[1], u) : 1) : 1 - sstep(grip, out, u), // how far the blade is out of its scabbard
      back = slide.kind === 'back',
      along = back ? 0 : slide.tip * passed, // how far up the scabbard's line the hilt is
      follow = back ? passed : 1, // how far the blade is the hand's rather than where it lies on the back, which no hand quite reaches
      lie = drawing ? 1 - sstep(letGo, free, u) : sstep(from, grip, u), // how far the blade lies along the sheath, not the hand
      stowed = a.sheath;
    stowed.parent.updateWorldMatrix(true, false);
    for (let i = 0; i < slide.hands.length; i++) {
      const hand = slide.hands[i],
        item = hand.item;
      // the weapon's frame where it is worn, in the world (the stowed bone is hidden by its size, which is left out)
      _sheath.compose(stowed.position, stowed.quaternion, ONE).premultiply(stowed.parent.matrixWorld).multiply(hand.frame);
      _mouth.set(0, 0, slide.mouth).applyMatrix4(_sheath);
      // the hand reaches to the hilt, up the scabbard's line as far as the blade is out
      _target.set(0, 0, -along).applyMatrix4(_sheath);
      item.position.copy(hand.rest);
      item.quaternion.identity();
      reachArm(hand.arm, hand.fore, hand.hand, hand.rest, hand.grip, _target, hand.side, reach);
      // the hand's own line for the blade, and the middle of its grip (as the held bone rests, at its shown size)
      hand.hand.updateWorldMatrix(true, false);
      _held.compose(hand.rest, NONE, _s.setScalar(1 / hand.hand.scale.x)).premultiply(hand.hand.matrixWorld);
      _o.copy(hand.grip).applyMatrix4(_held);
      _blade.setFromMatrixColumn(_held, 2).normalize();
      // the sheath's line: from the hilt back through the mouth while the blade is in its scabbard, or the back's
      if (!back && passed < 1) _way.subVectors(_mouth, _o).normalize();
      else _way.setFromMatrixColumn(_sheath, 2).normalize();
      // turned about the middle of the grip from the hand's line to the sheath's, as far as it lies along it, and moved from the
      // hand to where it lies as far as it is not yet the hand's
      const k = sstep(0, 1, lie);
      if (k > 0 || follow < 1) {
        _turn.slerpQuaternions(NONE, _q.setFromUnitVectors(_blade, _way), k);
        hand.hand.matrixWorld.decompose(_p, _pq, _s);
        _at.setFromMatrixPosition(_held).sub(_o).applyQuaternion(_turn).add(_o);
        _at.addScaledVector(_target.sub(_o), 1 - follow);
        _inv.copy(hand.hand.matrixWorld).invert();
        item.position.copy(_at.applyMatrix4(_inv));
        item.quaternion.copy(_q.copy(_pq).invert().multiply(_turn).multiply(_pq));
        if (a.rightHanded) mirrorTurn(item.quaternion);
      }
    }
  }

  // The rear hand meets a second point on the same hilt once the drawing hand has cleared the sheath.
  function supportBlade(a, inHand, dt) {
    const held = a.hold;
    if (!a.armed || a.mount || a.drop || a.carryingProp || ONE_HAND_DRAGS[a.hosting?.kind] || a.act || !a.gripL || a.def?.look.onearm) {
      if (a.slide) a.slide.support = 0;
      return;
    }
    const slide = slideOf(a),
      leading = slide?.hands[0];
    if (!leading) return;
    slide.support = Math.min(1, slide.support + 4 * dt);
    const weight = sstep(0, 1, slide.support);
    a.armR.rotation.z -= 0.46 * weight; // bring the hilt across the chest, within reach of the opposite shoulder
    _target.copy(leading.grip).z -= held.supportGrip;
    a.itemR.localToWorld(_target);
    inHand(a, held.r * a.group.scale.y, _at, true);
    a.handL.worldToLocal(_at);
    reachArm(a.armL, a.foreL, a.handL, _at, _o.set(0, 0, 0), _target, -1, weight);
  }

  // A spear held in guard (figure-arms.js, spearHeld) by as much as `weight`: the rear hand reaches up the shaft a forearm's length
  // from the fist and closes on it, and lets go as the guard does.
  function supportSpear(a, weight, hands) {
    const on = weight > SUPPORT_CLOSED;
    if (on !== !!a.spearSupport) {
      a.spearSupport = on;
      if (on) hands.closeHand(a, a.hold.r, false, true);
      else hands.openHand(a, true);
    }
    if (weight <= FELT || !a.foreL) return;
    a.itemR.updateWorldMatrix(true, false);
    _target.set(0, 0, SPEAR_SUPPORT).applyMatrix4(a.itemR.matrixWorld);
    a.armL.parent.updateWorldMatrix(true, false);
    if (a.gripL) {
      hands.inHand(a, a.hold.r * a.group.scale.y, _at, true);
      a.handL.worldToLocal(_at);
      reachArm(a.armL, a.foreL, a.handL, _at, _o.set(0, 0, 0), _target, -1, weight);
    } else reachArm(a.armL, a.foreL, a.handL, _o.set(0, 0, 0), PALM, _target, -1, weight);
  }

  return { endSlide, followAct, slideBlade, supportBlade, supportSpear };
}

export { createBladeSlide };
