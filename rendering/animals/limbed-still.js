/**
 * A limbed beast held in one pose and drawn without its bones: bound, asleep, or dead where it fell. What moves by itself is motion/animals/limbed-pose.js's.
 *
 * ```js
 * const beast = createLimbedFigure({ build: PROWLER, manner: LIMBED_MANNERS.prowler, prepared: atOnce(limbedSkins(PROWLER, {})), material });
 * const dead = posedBeast(stillLimbed(beast, { turns: { neck: [0.6, 0, 0] } })); // plain geometry, its bones gone
 * ```
 *
 * @level whole
 * @need a monster that lies dead, sleeps or hangs in chains
 * @module
 */
import * as THREE from 'three';
import { setWing } from '../../motion/animals/wing-beat.js';
import { posedSkinGeometry } from '../bodies/posed-skin.js';

const point = new THREE.Vector3(),
  turn = new THREE.Quaternion(),
  angles = new THREE.Euler(),
  frame = new THREE.Matrix4(),
  size = new THREE.Vector3();

/**
 * @typedef {object} LimbedStill
 * @property {Object<string, number[]>} [turns] How far a bone is turned from how it was sculpted, by its name: radians about its x, y and z.
 * @property {Object<string, { palm: number[], hand?: number[], curl?: number }>} [limbs] Where a limb's palm lies, by the limb's name with its side after it:
 *   [x, y, z] in metres in the figure's own frame at size 1; how the hand is turned from flat on the ground, radians; and how far its digits are closed.
 * @property {Object<'L' | 'R', { shut?: number, lift?: number, late?: number, gather?: number }>} [wings] How each wing is held (`setWing`); one not named is as sculpted or as `turns` has it.
 */

/**
 * Puts a figure in a pose, from the trunk out to the hands.
 *
 * @param {object} figure The beast (`createLimbedFigure`), moved in place.
 * @param {LimbedStill} still The pose.
 * @returns {object} The figure.
 */
function stillLimbed(figure, { turns = {}, limbs = {}, wings = {} }) {
  const { group, bones, rig } = figure;
  for (const [name, [x, y, z]] of Object.entries(turns)) bones[name].rotation.set(x, y, z);
  group.updateMatrixWorld(true);
  const home = group.matrixWorld.clone().invert();
  for (const limb of rig.limbs) {
    const to = limbs[limb.name];
    if (!to) continue;
    const { palm, hand = [0, 0, 0], curl = 0 } = to;
    frame.multiplyMatrices(home, bones[limb.on].matrixWorld).decompose(point, turn, size);
    const root = point.set(...limb.root).applyMatrix4(frame);
    limb.chain.solve(
      root.toArray(),
      turn.toArray(),
      palm,
      new THREE.Quaternion().setFromEuler(angles.set(...hand)).toArray(),
      new THREE.Quaternion().setFromAxisAngle(point.set(...limb.across), curl).toArray(),
    );
  }
  for (const wing of rig.wings ?? []) {
    const held = wings[wing.sign < 0 ? 'L' : 'R'];
    if (held) setWing(wing.bones, wing.sign, held);
  }
  group.updateMatrixWorld(true);
  return figure;
}

/**
 * Its near skin as it now lies, with no bones: for a mesh in a `POSED_HIDE` (creature-hide.js).
 *
 * @param {object} figure The beast.
 * @param {THREE.Group} figure.group What it is moved by. @param {THREE.SkinnedMesh} figure.mesh Its near skin.
 * @returns {object} The skin's arrays by name, for `geometryOf`, where the figure's group puts it; a worker may hand them over.
 */
function posedBeast({ group, mesh }) {
  group.updateMatrixWorld(true);
  const { attributes, index } = posedSkinGeometry(mesh).applyMatrix4(group.matrixWorld),
    { position, normal, color, aHide, aBuilt } = attributes;
  return {
    position: position.array,
    normal: Int8Array.from(normal.array, v => Math.round(127 * v)),
    color: color.array,
    aHide: aHide.array,
    aBuilt: Float32Array.from(aBuilt.array),
    index: index.array,
  };
}

export { posedBeast, stillLimbed };
