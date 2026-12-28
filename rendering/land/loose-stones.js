/**
 * The small stones that lie on a rock (`restStones`), drawn only as far as each is seen: a stone comes in over the last part of its reach, growing.
 *
 * ```js
 * import * as THREE from 'three';
 * import { createTornRock } from 'roamwright/geometry/land/torn-rock.js';
 * import { createLooseStones } from 'roamwright/rendering/land/loose-stones.js';
 * import { createNoise } from 'roamwright/math/numbers/noise.js';
 *
 * const { grit, stones } = createTornRock({}, { noise: createNoise(7), seed: 7 }).whole(), // its small stones, by kind
 *   group = new THREE.Group(),
 *   loose = createLooseStones({ grit, stones, material }); // the rock's own material
 * group.add(...loose.meshes);
 * loose.update(camera.position); // each frame: the camera's place in the group's frame
 * ```
 *
 * @level part
 * @need scree, grit and pebbles on a rock, seen from near by only
 * @module
 */
import { BufferAttribute, BufferGeometry, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { sstep } from '../../math/numbers/scalar.js';
import { STONE_NUMBERS } from '../../geometry/stones/broken-rock.js';

/** How far each is seen, metres for each metre of its size, and at most; from which share of that it comes in; how far the eye goes between two choices. */
export const LOOSE_STONES = Object.freeze({ reach: 210, most: 170, comesIn: 0.8, moved: 3, color: [0.05, 0.05, 0.054] });

const LOOSE_FACE = [128, 0, 128, 64]; // no joints of a column on them (column-rock-material.js)

// One kind of stone's geometry, all of one colour.
function stoneGeometry({ position, normal }, color) {
  const corners = position.length / 3,
    each = (Kind, numbers) => Kind.from({ length: corners * 4 }, (_, i) => numbers[i % 4]);
  return new BufferGeometry()
    .setAttribute('position', new BufferAttribute(position, 3))
    .setAttribute('normal', new BufferAttribute(normal, 3))
    .setAttribute('color', new BufferAttribute(each(Float32Array, [...color, 1]), 4))
    .setAttribute('aRock', new BufferAttribute(each(Uint8Array, LOOSE_FACE), 4, true));
}

/**
 * Makes the meshes, one to a kind of stone.
 *
 * @param {object} told
 * @param {Float32Array[]} told.grit Each kind's stones: x, y, z, size and the four numbers of its turn.
 * @param {{ position: Float32Array, normal: Float32Array }[]} told.stones The kinds.
 * @param {import('three').Material} told.material The rock's own.
 * @param {object} [told.look] Other numbers than LOOSE_STONES.
 * @returns {{ meshes: InstancedMesh[], update: (eye: Vector3) => void, solidFaces: (least: number) => number[] }} `solidFaces` gives the faces of those
 *   as large as `least`, laid as they lie, for the ground that is walked on.
 */
export function createLooseStones({ grit, stones, material, look = {} }) {
  const { reach, most, comesIn, moved, color } = { ...LOOSE_STONES, ...look },
    [where, matrix, turn, scale] = [new Vector3(), new Matrix4(), new Quaternion(), new Vector3()],
    last = new Vector3(Infinity, 0, 0),
    meshes = grit.map((list, kind) => {
      const mesh = new InstancedMesh(stoneGeometry(stones[kind], color), material, Math.max(1, list.length / STONE_NUMBERS));
      mesh.count = 0;
      mesh.frustumCulled = false; // chosen by the eye's place already
      mesh.castShadow = mesh.receiveShadow = true;
      return mesh;
    });
  function place(list, i, share) {
    where.set(list[i], list[i + 1], list[i + 2]);
    turn.set(list[i + 4], list[i + 5], list[i + 6], list[i + 7]);
    return matrix.compose(where, turn, scale.setScalar(list[i + 3] * share));
  }
  function choose(mesh, list, eye) {
    let count = 0;
    for (let i = 0; i < list.length; i += STONE_NUMBERS) {
      const seen = Math.min(most, list[i + 3] * reach),
        off2 = (list[i] - eye.x) ** 2 + (list[i + 1] - eye.y) ** 2 + (list[i + 2] - eye.z) ** 2;
      if (off2 < seen * seen) mesh.setMatrixAt(count++, place(list, i, sstep(seen, seen * comesIn, Math.sqrt(off2))));
    }
    mesh.count = count;
    mesh.instanceMatrix.clearUpdateRanges();
    mesh.instanceMatrix.addUpdateRange(0, count * 16);
    mesh.instanceMatrix.needsUpdate = count > 0;
  }
  return {
    meshes,
    solidFaces(least) {
      const faces = [],
        corner = new Vector3();
      grit.forEach((list, kind) => {
        const { position } = stones[kind];
        for (let i = 0; i < list.length; i += STONE_NUMBERS) {
          if (list[i + 3] < least) continue;
          place(list, i, 1);
          for (let k = 0; k < position.length; k += 3) faces.push(...corner.fromArray(position, k).applyMatrix4(matrix));
        }
      });
      return faces;
    },
    update(eye) {
      if (eye.distanceToSquared(last) < moved * moved) return;
      last.copy(eye);
      meshes.forEach((mesh, kind) => choose(mesh, grit[kind], eye));
    },
  };
}
