/**
 * The shape of an ape on the wing, for a swarm of them (`createSwarm`): its own light body hung under a bat's open wings, its arms drawn up and its legs trailing.
 *
 * ```js
 * import { createFlierShapes, createSwarm } from 'roamwright/rendering/animals/flier-swarm.js';
 * import { primateFlierWork } from 'roamwright/rendering/animals/primate-flier.js';
 * import { atOnce } from 'roamwright/runtime/frames/in-steps.js';
 *
 * const shape = createFlierShapes({ build: () => atOnce(primateFlierWork({ breed: 'ape', h: 0.4 })) })('ape');
 * ```
 *
 * @level part
 * @need winged monkeys, or an ape with a bat's wings
 * @module
 */
import * as THREE from 'three';
import { NO_ANIMAL_OPTIONS } from '../../geometry/animals/animal-options.js';
import { canineRig, canineWork } from '../../geometry/animals/canine-body.js';
import { SKIN_FLIERS, skinWings } from '../../geometry/animals/skin-flier.js';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { BONE, LEGS, bindRig } from '../../motion/animals/quadruped-rig.js';
import { posedSkinGeometry } from '../bodies/posed-skin.js';

/** The wings of one that bears so round a body: a bat's hand on a longer arm, each point [out, ahead] of the shoulder in the arm's own measure. */
export const BROAD_WINGS = Object.freeze({
  ...SKIN_FLIERS.bat,
  elbow: [0.46, -0.06],
  wrist: [0.84, 0.42],
  tips: [
    [1.52, 0.4],
    [1.78, -0.22],
    [1.3, -0.78],
    [0.72, -1.0],
  ],
  foot: [0.16, -1.02],
});

/** How it holds itself in the air, radians from how it stands: each joint of an arm and of a leg from the trunk out, and its neck. */
export const PRIMATE_ALOFT = Object.freeze({ arm: [-0.5, 1.5, -1.7], leg: [1.15, 0.5, -0.4], neck: -0.25 });

// A skin's numbers are packed into shares of the greatest its array holds; a swarm's are plain.
const plain = packed =>
  packed instanceof Float32Array
    ? packed
    : Float32Array.from(packed, v => v / (2 ** (8 * packed.BYTES_PER_ELEMENT - (packed instanceof Int8Array ? 1 : 0)) - 1));

// The body as it hangs under its wings, in metres.
function* hangingBody(look, held, kit) {
  const [far] = yield* canineWork(look, 1, kit),
    { rig } = canineRig(look, kit),
    { bones } = rig,
    mesh = new THREE.SkinnedMesh(geometryOf(far));
  bindRig(mesh, rig);
  LEGS.forEach((first, i) => (i < 2 ? held.arm : held.leg).forEach((turn, k) => (bones[first + k].rotation.x += turn)));
  bones[BONE.neck].rotation.x += held.neck;
  bones[BONE.jaw].rotation.x = -(rig.gape ?? 0); // sculpted hanging open
  mesh.updateMatrixWorld(true);
  const size = look.h * (kit.canineGirth ?? 1),
    { position, normal, color } = posedSkinGeometry(mesh).attributes,
    back = bones[BONE.chest].getWorldPosition(new THREE.Vector3());
  for (let i = 0; i < position.count; i++)
    position.setXYZ(i, position.getX(i) * size, (position.getY(i) - back.y) * size, (position.getZ(i) - back.z) * size);
  return { position: position.array, normal: normal.array, color: plain(color.array) };
}

/**
 * Its arrays, in steps, nose to +z, in metres, its wings spread level: a worker hands them over.
 *
 * @param {object} look The ape's look: its `breed`, colours and `h`, its size.
 * @param {object} [options]
 * @param {number} [options.span=0.72] Metres from its middle to the tip of a wing.
 * @param {object} [options.wings=BROAD_WINGS] The kind of its wings (geometry/animals/skin-flier.js).
 * @param {{ back: number, belly: number, skin: number, bone: number }} [options.colours] The wings' colours; the kind's if not given.
 * @param {[number, number, number]} [options.on=[0, 0.05, -0.02]] Where the wings' own middle lies on it, metres from its shoulders.
 * @param {number} [options.hinge=0.045] Metres out from the middle, where a wing turns.
 * @param {typeof PRIMATE_ALOFT} [options.held=PRIMATE_ALOFT] How it holds its limbs.
 * @param {import('../../geometry/animals/animal-options.js').AnimalKitOptions} [options.kit] What the world tells the animal kit.
 * @yields {void} Between its steps.
 * @returns {{ position: Float32Array, normal: Float32Array, color: Float32Array, aW: Float32Array }} The arrays, as `createFlierShapes` binds them.
 */
export function* primateFlierWork(
  look,
  {
    span = 0.72,
    wings: kind = BROAD_WINGS,
    colours,
    on = [0, 0.05, -0.02],
    hinge = 0.045,
    held = PRIMATE_ALOFT,
    kit = NO_ANIMAL_OPTIONS,
  } = {},
) {
  const body = yield* hangingBody({ ...look, wings: 0 }, held, kit), // without those it folds on its back
    wings = skinWings(kind, { far: true, colours }),
    wide = Math.max(...wings.position.filter((_, i) => i % 3 === 0)),
    size = span / wide,
    [skinColour, skinNormal] = [plain(wings.color), plain(wings.normal)],
    corners = body.position.length / 3 + wings.index.length,
    whole = {
      position: new Float32Array(corners * 3),
      normal: new Float32Array(corners * 3),
      color: new Float32Array(corners * 3),
      aW: new Float32Array(corners),
    };
  for (const name of ['position', 'normal', 'color']) whole[name].set(body[name]);
  wings.index.forEach((from, i) => {
    const to = corners - wings.index.length + i;
    for (let c = 0; c < 3; c++) {
      whole.position[to * 3 + c] = wings.position[from * 3 + c] * size + on[c];
      whole.normal[to * 3 + c] = skinNormal[from * 3 + c];
      whole.color[to * 3 + c] = skinColour[from * 3 + c];
    }
    whole.aW[to] = Math.max(0, Math.abs(whole.position[to * 3]) - hinge);
  });
  return whole;
}
