/**
 * Where a scripted film's props will be, hand, back and flight included, for shot-sight-moments.js: a prop's legs
 * (motion/films/prop-forecast.js) read against the bodies foretold for the same second, by the same rules as scene-props.js puts the
 * real ones where they are.
 * Metres, radians and seconds.
 *
 * @level world
 * @module
 */
import * as THREE from 'three';
import { clamp, lerp } from '../../math/numbers/scalar.js';
import { sampleBallisticArc } from '../../motion/physics/ballistic-arc.js';
import { FOREARM, UPPER_ARM } from '../../geometry/bodies/figure-bones.js';
import { handHoldOf } from '../../motion/people/pose-shapes.js';

const UP = new THREE.Vector3(0, 1, 0),
  ACROSS = new THREE.Vector3(1, 0, 0),
  TUMBLES = [10.5, 3.8], // radians a thrown thing turns over on its way, forward and to the side
  SLIDES = 0.34, // metres on that it comes to rest from where it was thrown to,
  RESTS = 0.035, // that high over the ground
  LIES = 0.55, // and turned so far from the way it flew
  PALM = 0.05; // from the wrist to the middle of what the hand holds, at full size
const JOINTS = {
  head: 'head',
  chest: 'chest',
  pelvis: 'hips',
  handR: 'rightHand',
  handL: 'leftHand',
  armR: 'right',
  armL: 'left',
  group: 'feet',
};

const _arm = new THREE.Quaternion(),
  _tip = new THREE.Quaternion(),
  _offset = new THREE.Vector3(),
  _euler = new THREE.Euler();

const turned = yaw => new THREE.Quaternion().setFromAxisAngle(UP, yaw);

/** How somebody's trunk is turned: the way they face, tipped as their hips and head have it. */
function trunkOf({ who, shape: { head, hips } }) {
  const ahead = (head[0] - hips[0]) * Math.sin(who.yaw) + (head[2] - hips[2]) * Math.cos(who.yaw);
  return turned(who.yaw).multiply(_tip.setFromAxisAngle(ACROSS, Math.atan2(ahead, head[1] - hips[1])));
}

/** Where a hand is: as the pose has it, or as far as an act has the arm, at the end of that. */
function handOf(body, left) {
  const { who, shape } = body,
    at = new THREE.Vector3().fromArray(shape[left ? 'leftHand' : 'rightHand']),
    [swing, out, turn, bends, held] = who.sway?.[left ? 'left' : 'right'] ?? [0, 0, 0, 0, 0];
  if (held < 0.02) return at;
  _arm
    .copy(trunkOf(body))
    .multiply(_tip.setFromEuler(_euler.set(swing, 0, out)))
    .multiply(_tip.setFromAxisAngle(UP, -turn));
  const reached = new THREE.Vector3(0, -UPPER_ARM * who.size, 0)
    .applyQuaternion(_arm)
    .add(_offset.fromArray(shape[left ? 'left' : 'right']));
  _arm.multiply(_tip.setFromAxisAngle(ACROSS, bends));
  return at.lerp(reached.add(_offset.set(0, -(FOREARM + PALM) * who.size, 0).applyQuaternion(_arm)), Math.min(1, held));
}

/**
 * @typedef {object} PropStance
 * @property {THREE.Vector3} at
 * @property {number} s - Its size.
 * @property {THREE.Quaternion | null} turn - Null: as it was made.
 */

/**
 * The props of one film.
 * @param {object} options
 * @param {(name: string) => object[] | undefined} options.legsOf - A prop's legs, of the scene's forecast.
 * @param {(id: string, t: number) => { who: object, shape: object, look?: number[] } | null} options.bodyAt - One of the cast at a
 *   second: what the forecast has of them, their `poseShapeAt` and which way their face looks; null when they are not to be seen.
 * @param {(x: number, z: number) => number} options.ground - The ground's height.
 * @param {Record<string, object>} [options.makes] - By prop, how it is held and worn: its object's `userData` (scene-props.js).
 * @returns {(name: string, t: number) => PropStance | null | undefined} Where a prop is at a second: null when it is not to be seen
 *   or nobody can say, undefined when no step has touched it yet.
 */
export function createPropStances({ legsOf, bodyAt, ground, makes = {} }) {
  const begins = new Map(); // by leg, where the prop was as it began

  function heldBy(leg, t, make, size) {
    const body = bodyAt(leg.by, t);
    if (!body) return null;
    const { who, shape } = body;
    if (make.twoHanded && who.pose === 'carry') {
      const at = new THREE.Vector3().fromArray(shape.rightHand).lerp(_offset.fromArray(shape.leftHand), 0.5),
        [x, y, z] = make.carryOffset ?? [0, 0.025 / size, 0];
      at.add(_offset.set(x, y, z).multiplyScalar(size).applyAxisAngle(UP, who.yaw));
      return { at, s: size, turn: turned(who.yaw + (make.carryYaw ?? 0)) };
    }
    const at = handOf(body, leg.left);
    if (!make.blade) return { at, s: size, turn: turned(who.yaw) };
    const own = !leg.left && Boolean(make.replaces) && make.replaces === who.item,
      hold = handHoldOf(who.pose, own && who.couched);
    if (hold.at) at.fromArray(hold.at).multiplyScalar(who.size).applyAxisAngle(UP, who.yaw).add(_offset.fromArray(shape.stand));
    return { at, s: size, turn: turned(who.yaw).multiply(_tip.fromArray(hold.turn).normalize()) };
  }

  function wornBy(leg, t, make) {
    const body = bodyAt(leg.by, t),
      joint = body?.shape[JOINTS[leg.joint]];
    if (!joint) return null;
    const { who, look } = body,
      at = new THREE.Vector3().fromArray(joint);
    let turn;
    if (leg.joint === 'group') turn = turned(who.yaw);
    else if (leg.joint === 'head' && look)
      turn = turned(Math.atan2(look[0], look[2])).multiply(_tip.setFromAxisAngle(ACROSS, -Math.asin(look[1])));
    else turn = trunkOf(body);
    if (make.wearOffset) at.add(_offset.fromArray(make.wearOffset).multiplyScalar(who.size).applyQuaternion(turn));
    return { at, s: who.size, turn };
  }

  function flying(leg, t, make, from) {
    const catcher = leg.by ? heldBy({ by: leg.by }, t, make, from.s) : null;
    if (leg.by && (!catcher || t >= leg.t + leg.takes)) return catcher;
    const to = catcher?.at ?? new THREE.Vector3(leg.x, leg.y, leg.z),
      share = clamp((t - leg.t) / leg.takes, 0, 1),
      yaw = Math.atan2(to.x - from.at.x, to.z - from.at.z),
      at = sampleBallisticArc(new THREE.Vector3(), from.at, to, share, leg.takes);
    if (leg.by) return { at, s: from.s, turn: from.turn };
    if (share < 1 || !leg.falls) {
      return { at, s: from.s, turn: new THREE.Quaternion().setFromEuler(_euler.set(share * TUMBLES[0], yaw, share * TUMBLES[1])) };
    }
    if (make.foldOnLanding) return null; // a cloak lies flat
    at.x += Math.sin(yaw) * SLIDES;
    at.z += Math.cos(yaw) * SLIDES;
    at.y = ground(at.x, at.z) + RESTS;
    return { at, s: from.s, turn: turned(yaw + LIES) };
  }

  function beginOf(list, i, make) {
    const leg = list[i];
    if (!begins.has(leg)) begins.set(leg, i ? stanceOf(list, i - 1, leg.t, make) : null);
    return begins.get(leg);
  }

  function stanceOf(list, i, t, make) {
    const leg = list[i],
      before = beginOf(list, i, make);
    if (leg.does === 'hold') return heldBy(leg, t, make, leg.s ?? before?.s ?? 1);
    if (leg.does === 'wear') return wornBy(leg, t, make);
    if (leg.does === 'stay') return before;
    if (leg.does === 'fly') return before && flying(leg, t, make, before);
    if (leg.does !== 'stand') return null;
    const turn = leg.yaw === null ? (before?.turn ?? null) : turned(leg.yaw),
      s = leg.s ?? before?.s ?? 1,
      at = new THREE.Vector3(leg.x, leg.y, leg.z);
    if (!before || !(leg.takes > 0)) return { at, s, turn };
    const share = clamp((t - leg.t) / leg.takes, 0, 1),
      eased = share * share * (3 - 2 * share);
    return { at: at.lerpVectors(before.at, at, eased), s: lerp(before.s, s, eased), turn };
  }

  return function stanceAt(name, t) {
    const list = legsOf(name);
    if (!list?.length || list[0].t > t) return undefined;
    let i = 0;
    while (i < list.length - 1 && list[i + 1].t <= t) i++;
    return stanceOf(list, i, t, makes[name] ?? {});
  };
}
