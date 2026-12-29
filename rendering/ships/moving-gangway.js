/**
 * A boarding bridge with a fixed hinge and a shoe that follows a rolling deck.
 *
 * ```js
 * const bridge = createMovingGangway({ shore: new THREE.Matrix4().setPosition(0, 1.5, 0), shoe: new THREE.Matrix4().setPosition(0, 1.8, 0), length: 4 });
 * scene.add(bridge.mesh);
 * bridge.update(new THREE.Matrix4().setPosition(0, 0, 4)); // each frame: where the hull is
 * ```
 *
 * @level whole
 * @need a gangway from the quay to a ship that rolls
 * @module
 */
import * as THREE from 'three';
import { GB } from '../../geometry/builder/builder.js';
import { buildGangway } from '../../geometry/towns/harbour-gangway.js';
import { flattenInPlace } from '../../geometry/meshes/part-ops.js';

/**
 * Place a single span between two level or gently inclined landings. Supply rigid transforms
 * in metres, +Z along the crossing toward the vessel and +X across. Add mesh to the world,
 * then call update(shipMatrix) before posing passengers. The sliding planks share the
 * same coordinates as the feet. A stance stores a station and lateral offset, never a
 * world point. sample(out, station, across, height) also continues onto either landing.
 * @param {object} options
 * @param {THREE.Matrix4} options.shore Pier hinge in world space.
 * @param {THREE.Matrix4} options.shoe Deck edge relative to the hull.
 * @param {number} options.length Nominal gap in metres. Keep the actual gap close to this.
 * @param {number} [options.width] Clear span including both handrails.
 * @param {number} [options.railHeight] Centre of the handrail above the boards.
 * @param {number[]} [options.boards] Linear timber colour.
 * @param {number[]} [options.rail] Linear rail colour.
 */
export function createMovingGangway({
  shore,
  shoe,
  length,
  width = 2.3,
  railHeight = 0.98,
  boards = [0.26, 0.17, 0.1],
  rail = [0.16, 0.1, 0.06],
}) {
  if (!(Number.isFinite(length) && length > 0 && Number.isFinite(width) && width > 0.2)) throw new RangeError('Invalid gangway dimensions');
  const deck = new THREE.Matrix4(),
    end = new THREE.Vector3(),
    point = new THREE.Vector3();
  function sample(out, station, across = 0, height = 0) {
    if (station <= 0) return out.set(across, height, station).applyMatrix4(shore);
    if (station >= length) return out.set(across, height, station - length).applyMatrix4(deck);
    // Interpolate across corresponding hinge points, not just the centreline. A roll
    // can raise the outboard corner while the opposite corner is going down.
    end.set(across, height, 0).applyMatrix4(deck);
    return out
      .set(across, height, 0)
      .applyMatrix4(shore)
      .lerp(end, station / length);
  }
  const railRadius = 0.022;
  const wood = new GB();
  buildGangway(wood, { world: (x, z) => [x, -z] }, [], {
    x: 0,
    width,
    profile: [
      [0, 0],
      [length, 0],
    ],
    boards,
    rail,
    railHeight,
    railSize: 2 * railRadius,
  });
  const geometry = wood.build(false),
    { position, normal } = geometry.attributes,
    rest = position.array.slice();
  wood.release();
  for (const attr of [position, normal]) attr.setUsage(THREE.DynamicDrawUsage).onUpload(() => {});
  const mesh = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.frustumCulled = false;
  function update(shipMatrix) {
    deck.multiplyMatrices(shipMatrix, shoe);
    for (let i = 0; i < rest.length; i += 3) {
      sample(point, rest[i + 2], rest[i], rest[i + 1]).toArray(position.array, i);
    }
    flattenInPlace(position.array, normal.array, null, rest.length);
    position.needsUpdate = normal.needsUpdate = true;
  }
  return { mesh, length, width, railHeight, railRadius, sample, update };
}
