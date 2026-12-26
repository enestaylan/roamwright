/**
 * How something to drink from is held (scene-props.js): a cup level in the hand that carries it, a vessel turned to the mouth.
 *
 * @level part
 * @module
 */
import * as THREE from 'three';
import { cupShare, levelCups, cupTaken } from '../../motion/people/cup-in-hand.js';

const MOUTH = new THREE.Vector3(0, 0.1, 0.09), // mouth offset from head bone in figure units
  BEFORE_PALM = 0.5,
  UP = new THREE.Vector3(0, 1, 0);
const _mouth = new THREE.Vector3(),
  _palm = new THREE.Vector3(),
  _arm = new THREE.Vector3(),
  _neck = new THREE.Vector3(),
  _wide = new THREE.Vector3(),
  _turn = new THREE.Matrix4();

/**
 * A cup stands in the hand along the way from its little finger to its thumb, its handle, if it has one, out of the palm.
 *
 * @param {object} prop A record of the scene's props, its `cup` told.
 * @param {(actor: object, radius: number, out: THREE.Vector3, left?: boolean) => void} inHand Writes the place in the actor's hand.
 */
export function cupInHand(prop, inHand) {
  const wrist = prop.left ? prop.hand.handL : prop.hand.handR,
    hand = wrist.matrixWorld;
  levelCups(prop.hand, 0); // (a hand that reaches has moved since its figure was posed)
  inHand(prop.hand, prop.grip * prop.s, prop.obj.position, prop.left);
  _neck
    .setFromMatrixColumn(hand, 2)
    .normalize()
    .lerp(UP, 1 - cupShare(prop.hand, prop.left))
    .normalize();
  _palm.setFromMatrixColumn(hand, 0).multiplyScalar(prop.left ? 1 : -1);
  _palm.addScaledVector(_neck, -_palm.dot(_neck)).normalize();
  _wide.crossVectors(_palm, _neck);
  prop.obj.quaternion.setFromRotationMatrix(_turn.makeBasis(_palm, _neck, _wide));
  prop.obj.position.addScaledVector(_neck, -prop.cup.held * prop.s);
}

/**
 * A vessel is held upright against the palm, its near side turned to the drinker's mouth.
 *
 * @param {object} prop A record of the scene's props, its `vessel` told. @param {object} a The actor who holds it.
 */
export function vesselInHand(prop, a) {
  const hand = a.handR.matrixWorld,
    object = prop.obj,
    { wide, tall, thin } = prop.vessel;
  _palm.setFromMatrixColumn(hand, 0).normalize().negate();
  _arm.setFromMatrixColumn(hand, 1).normalize();
  a.head.updateWorldMatrix(false, false);
  a.head.localToWorld(_mouth.copy(MOUTH)).sub(object.position).normalize();
  _neck.copy(_mouth).addScaledVector(_palm, -_mouth.dot(_palm));
  const aside = _neck.length();
  if (aside < BEFORE_PALM) _neck.addScaledVector(_wide.setFromMatrixColumn(hand, 2).normalize(), BEFORE_PALM - aside);
  _neck.normalize();
  _wide.crossVectors(_neck, _palm);
  object.quaternion.setFromRotationMatrix(_turn.makeBasis(_wide, _neck, _palm));
  const below = Math.hypot(tall * _neck.dot(_arm), wide * _wide.dot(_arm));
  object.position.addScaledVector(_arm, (below - thin) * prop.s);
}

/**
 * Tells a hand which cup it holds, and the hand before it that it holds it no more.
 *
 * @param {ReturnType<typeof import('./prop-record.js').propRecord>} prop The cup, or a prop that is none.
 */
export function tellHand(prop) {
  if (!prop.cup) return;
  const holder = prop.obj.visible && !prop.onForearm ? prop.hand : null;
  if (prop.cupWith && (prop.cupWith !== holder || prop.cupLeft !== prop.left)) cupTaken(prop.cupWith, prop.cupLeft, null);
  prop.cupWith = holder;
  prop.cupLeft = prop.left;
  if (holder) cupTaken(holder, prop.left, (prop.cup.held - prop.cup.foot) * prop.s);
}
