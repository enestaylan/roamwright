/**
 * A limbed beast with wings (geometry/animals/limbed-wing.js) as one of a flock seen from afar (rendering/animals/flocks.js): its own skin, light, with its wings spread and
 * its legs laid back, in place of a shape drawn for the distance.
 *
 * ```js
 * const shape = atOnce(limbedFlier(DRAKE, { manner: DRAKE_MANNER })); // for a flock: `createFlock`
 * ```
 *
 * @level place
 * @need winged monsters far off in the sky, light enough for a whole flock
 * @module
 */
import * as THREE from 'three';
import { limbedWork } from '../../geometry/animals/limbed-body.js';
import { limbedBones } from '../../geometry/animals/limbed-landmarks.js';
import { wingBones } from '../../geometry/animals/limbed-wing.js';
import { limbedPose } from '../../motion/animals/limbed-pose.js';
import { setWing } from '../../motion/animals/wing-beat.js';
import { FLOCK_SPAN } from './flocks.js';
import { createLimbedFigure } from './limbed-figure.js';
import { posedSkinGeometry } from '../bodies/posed-skin.js';

const HIGH = 1000; // hip heights over the ground, where its legs have nothing to stand on

/**
 * The shape of a flock's beast, made in steps.
 *
 * @param {import('../../geometry/animals/limbed-landmarks.js').LimbedBuild} build The beast as numbers, with a `wing`.
 * @param {object} options
 * @param {import('../../motion/animals/limbed-pose.js').LimbedManner} options.manner How it moves.
 * @param {object} [options.colours] sRGB hex over the build's own.
 * @param {Function} [options.dress] What it wears (`limbedWork`).
 * @param {number} [options.level=0] 0 some hundreds of triangles, 1 about a thousand.
 * @returns {Generator<undefined, { position: Float32Array, normal: Float32Array, color: Float32Array, aW: Float32Array, index: Uint32Array,
 *   hinges: [number, number] }>} Gives at its end what a flock's look takes as its `shape`: the arrays, as wide across the wings as every bird of a flock, and
 *   how far out its shoulders and its wrists are. A worker may hand them over.
 */
export function* limbedFlier(build, { manner, colours, dress, level = 0 }) {
  const skin = yield* limbedWork(build, { colours, dress, level }),
    figure = createLimbedFigure({ build, manner, prepared: [skin, skin], material: new THREE.MeshBasicMaterial() }),
    { wings, hip } = build,
    [wing] = wings,
    names = limbedBones(build),
    own = wings.flatMap((one, pair) => Object.values(wingBones(one, pair))),
    onWing = new Set(['L', 'R'].flatMap(side => own.map(name => names.indexOf(name + side)))),
    scale = FLOCK_SPAN / 2 / (hip * Math.max(...wings.flatMap(({ tips }) => tips.map(([across]) => across)))),
    hinges = [wing.arm.at[0][0], wing.arm.at[2][0]].map(across => across * hip * scale);
  limbedPose(figure.rig, { x: 0, y: HIGH * hip, z: 0 }, { fly: 1 }, { dt: 1, t: 0, ground: () => 0 });
  for (const one of figure.rig.wings) setWing(one.bones, one.sign, {});
  figure.group.updateMatrixWorld(true);
  const { position, normal } = posedSkinGeometry(figure.mesh).attributes,
    { skinIndex, skinWeight } = skin,
    middle = build.joints.chest[0] * hip,
    wingPart = new Float32Array(position.count);
  for (let i = 0; i < position.count; i++) {
    position.setXYZ(i, position.getX(i) * scale, (position.getY(i) - middle) * scale, position.getZ(i) * scale);
    let held = 0,
      all = 0;
    for (let k = 4 * i; k < 4 * i + 4; k++) {
      all += skinWeight[k];
      if (onWing.has(skinIndex[k])) held += skinWeight[k];
    }
    const out = Math.abs(position.getX(i));
    if (out > hinges[0] && held > 0.02 * all) wingPart[i] = out > hinges[1] ? 2 : 1;
  }
  return { position: position.array, normal: normal.array, color: skin.color, aW: wingPart, index: skin.index, hinges };
}
