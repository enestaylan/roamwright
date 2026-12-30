/**
 * Copies that stand round a middle, as the chairs of a theatre or of a stadium: cut into pieces by ring and by angle, each drawn whole while the eye is near
 * it and in few faces beyond. A piece holds its places once, whatever is drawn at them.
 *
 * ```js
 * import * as THREE from 'three';
 * import { standRounds } from 'roamwright/rendering/batches/copies-in-rounds.js';
 *
 * const places = new Float32Array([0, -1, -0.5, 0, 0.5, 1].flatMap(angle => [-9 * Math.cos(angle), 0, 9 * Math.sin(angle), angle])),
 *   material = new THREE.MeshStandardMaterial(),
 *   whole = [{ geometry: new THREE.SphereGeometry(0.4, 24, 16), material }],
 *   show = standRounds(places, { whole, plain: { geometry: new THREE.SphereGeometry(0.4, 6, 4), material } }, { parent: new THREE.Scene(), rings: [0, 20], wedges: 4 });
 * show(new THREE.Vector3(-9, 1.7, 0), { within: 14 }); // once a frame
 * ```
 *
 * @level part
 * @need thousands of chairs in the round, each whole near the eye and plain from far off
 * @module
 */
import { InstancedMesh, Object3D } from 'three';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';

/**
 * @param {Float32Array} places Four numbers to a copy: `x, y, z`, metres from the middle, and its turn about the upright, radians.
 * @param {object} models
 * @param {{ geometry: import('three').BufferGeometry, material: import('three').Material }[]} models.whole All a copy is drawn with near by.
 * @param {{ geometry: import('three').BufferGeometry, material: import('three').Material }} models.plain What is drawn beyond, and throws its shadow.
 * @param {object} o
 * @param {import('three').Object3D} o.parent Its origin is the middle.
 * @param {number[]} o.rings How far out from the middle each ring of pieces begins, and where the last ends, metres.
 * @param {number} [o.wedges=16] The pieces of a ring. @param {number} [o.half=1.75] How far round the copies go to each side of `-x`, radians: π for a whole round.
 * @returns {(eye: import('three').Vector3, o?: { within?: number, isShown?: boolean }) => void} Shows them for an eye told from the middle, once a frame: whole in the pieces
 *   that come `within` so many metres (14) of it, else plain; none unless `isShown`.
 */
export function standRounds(places, { whole, plain }, { parent, rings, wedges = 16, half = 1.75 }) {
  const pieces = new Map(),
    turn = new Object3D();
  for (let i = 0; i < places.length; i += 4) {
    const [x, , z] = places.subarray(i, i + 3),
      out = Math.hypot(x, z),
      ring = Math.max(0, rings.findLastIndex((from, k) => out >= from && k < rings.length - 1)), // prettier-ignore
      wedge = Math.floor(((Math.atan2(z, -x) + half) / (2 * half)) * wedges),
      key = ring * wedges + Math.min(wedges - 1, Math.max(0, wedge));
    if (!pieces.has(key)) pieces.set(key, []);
    pieces.get(key).push(i);
  }
  const stood = [...pieces.values()].map(own => {
    const [far, ...near] = [plain, ...whole].map(({ geometry, material }) => new InstancedMesh(geometry, material, own.length));
    own.forEach((i, k) => {
      turn.position.set(places[i], places[i + 1], places[i + 2]);
      turn.rotation.y = places[i + 3];
      turn.updateMatrix();
      far.setMatrixAt(k, turn.matrix);
    });
    far.instanceMatrix.onUpload(releaseArray);
    for (const mesh of [far, ...near]) {
      mesh.instanceMatrix = far.instanceMatrix;
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      parent.add(mesh);
    }
    far.castShadow = true;
    return { near, far };
  });
  return function show(eye, { within = 14, isShown = true } = {}) {
    for (const { near, far } of stood) {
      const { center, radius } = far.boundingSphere,
        isWhole = isShown && center.distanceTo(eye) - radius < within;
      for (const mesh of near) mesh.visible = isWhole;
      far.visible = isShown && !isWhole;
    }
  };
}
