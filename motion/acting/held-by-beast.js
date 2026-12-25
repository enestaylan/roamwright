/**
 * Somebody in the grip of a beast of a film's cast: hanging from the claw of one that carries him, or limp in the jaws of one that bears him off. Given to
 * `createLimbedActing` as `holds` and `hangs`.
 *
 * ```js
 * import { createClawHold } from 'roamwright/motion/acting/held-by-beast.js';
 * import { createLimbedActing } from 'roamwright/motion/acting/limbed-acting.js';
 *
 * const caught = new Map(); // whom each beast holds
 * const holds = createClawHold({ whom: beast => caught.get(beast), palm: beast => beast.rig.bones.forePalmR });
 * const acting = createLimbedActing({ ground: (x, z) => 0, holds });
 * ```
 *
 * @level part
 * @need a beast of a film that carries somebody in its claw or its jaws
 * @module
 */
import * as THREE from 'three';
import { sstep } from '../../math/numbers/scalar.js';

const together = (a, b) => !!(a.inScene && b?.inScene && a.space === b.space);

/**
 * The one a beast holds in its claw: cupped at the waist, he hangs inward with his face to its chest.
 *
 * @param {object} options
 * @param {(beast: object) => ?object} options.whom The actor it holds; asked once of each beast.
 * @param {(beast: object) => THREE.Object3D} options.palm The bone of its claw.
 * @param {string} [options.pose='suspended'] The pose of one who hangs so: in any other he is let go.
 * @param {number} [options.waist=0.8] How far under the claw his feet are, at size 1, metres.
 * @param {number} [options.clear=0.07] How far before the claw he hangs, metres.
 * @returns {(beast: object) => boolean} Called each frame before the beast moves: puts him in his place, and tells whether it holds him.
 */
export function createClawHold({ whom, palm, pose = 'suspended', waist = 0.8, clear = 0.07 }) {
  const held = new WeakMap(),
    grasp = new THREE.Vector3();
  return beast => {
    if (!held.has(beast)) held.set(beast, whom(beast));
    const one = held.get(beast);
    if (!(one && together(beast, one) && one.active && one.pose === pose)) return false;
    const { position } = beast.group;
    palm(beast).getWorldPosition(grasp);
    one.x = beast.x + grasp.x - position.x + Math.sin(beast.yaw) * clear;
    one.z = beast.z + grasp.z - position.z + Math.cos(beast.yaw) * clear;
    one.yaw = beast.yaw + Math.PI;
    one.fixY = beast.y + grasp.y - position.y - waist * one.group.scale.y;
    one.move = null;
    return true;
  };
}

/**
 * How far one in the jaws of another is lifted, so that it rises and falls with the bite.
 *
 * @param {object} options
 * @param {(limp: object) => ?object} options.bearer The actor whose jaws it is in.
 * @param {(bearer: object) => THREE.Object3D} options.jaw The bone of that one's jaw.
 * @param {(limp: object) => THREE.Object3D} options.trunk The bone of the limp one's own trunk that the teeth close on.
 * @param {number} [options.bite=0.1] Metres from the hinge of the jaw down to where the teeth meet.
 * @param {[number, number]} [options.letsGo=[1.8, 2.6]] Metres between the two at which it is held whole, and no more.
 * @returns {(limp: object) => number} Metres it is lifted in this frame; 0 where the other is not there.
 */
export function createJawHang({ bearer, jaw, trunk, bite = 0.1, letsGo = [1.8, 2.6] }) {
  const at = new THREE.Vector3();
  return limp => {
    const by = bearer(limp),
      mouth = by?.inScene && by.space === limp.space && by.rig ? jaw(by) : null;
    if (!mouth) return 0;
    const teeth = mouth.getWorldPosition(at).y - bite,
      middle = trunk(limp).getWorldPosition(at).y - limp.group.position.y, // over its feet
      held = 1 - sstep(...letsGo, Math.hypot(by.x - limp.x, by.z - limp.z));
    return held * (teeth - middle - limp.y);
  };
}
