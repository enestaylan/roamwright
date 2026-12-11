import * as THREE from 'three';
import { placeAt, placement } from '../geometry/placement.js';

// ════════════════════════════════════════════════════════════════════════
//  A host of one creature drawn as instances of a few baked frames: its stance and the moments of its stride
//  (`bakeStrideFrames`), at levels of detail chosen by distance. The troop director's own beast kinds (`beastKinds`) take
//  it: a column of war-beasts, a pack, a brood of hundreds, each beast one instance and the whole host a few draw calls.
// ════════════════════════════════════════════════════════════════════════
const MOVING = 0.15, // m/s above which a beast draws from its stride's moments
  _white = new THREE.Color(1, 1, 1),
  _place = placement();

/**
 * One level of detail of a frame-baked creature.
 * @typedef {object} FrameBeastLevel
 * @property {THREE.BufferGeometry} stand - The stance.
 * @property {THREE.BufferGeometry[]} walk - The moments of one stride, in order.
 * @property {number} stride - Metres one full stride carries the creature at size 1.
 * @property {number} [from=0] - Metres from the camera at which this level takes over from the one before it.
 * @property {THREE.Material | (() => THREE.Material)} [material] - Optional material (or factory) overriding the host default for this level.
 */

function instanced(geometry, material, n, group, casts, name, receivesShadow) {
  const mesh = new THREE.InstancedMesh(geometry, material, n);
  mesh.frustumCulled = false;
  mesh.castShadow = casts;
  mesh.receiveShadow = receivesShadow;
  mesh.count = 0;
  mesh.visible = false;
  mesh.name = casts ? name : name + '-unshadowed';
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.setColorAt(0, _white);
  mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.userData.mirrorBounds = new THREE.Sphere(new THREE.Vector3(), -1);
  mesh.userData._box = [Infinity, -Infinity, Infinity, -Infinity, Infinity, -Infinity];
  group.add(mesh);
  return mesh;
}

function flush(mesh) {
  const count = mesh.count;
  mesh.visible = count > 0;
  const bounds = mesh.userData.mirrorBounds,
    box = mesh.userData._box;
  if (!count) {
    bounds.radius = -1;
    return;
  }
  if (box[1] >= box[0]) {
    const cx = (box[0] + box[1]) * 0.5,
      cy = (box[2] + box[3]) * 0.5,
      cz = (box[4] + box[5]) * 0.5;
    bounds.center.set(cx, cy, cz);
    bounds.radius = Math.hypot(box[1] - cx, box[3] - cy, box[5] - cz);
  } else {
    bounds.radius = -1;
  }
  mesh.instanceMatrix.clearUpdateRanges();
  mesh.instanceMatrix.addUpdateRange(0, count * 16);
  mesh.instanceColor.clearUpdateRanges();
  mesh.instanceColor.addUpdateRange(0, count * 3);
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}

/**
 * A maker of frame-baked beast hosts, in the shape the troop director's `beastKinds` takes: `makeBeasts(group, n)` returns
 * `{ ready, begin, beast, end }`, and `beast(x, y, z, yaw, speed, travel, tint, size, castsShadow)` draws one beast of the
 * frame (standing below 0.15 m/s, else at the moment of its stride that `travel` metres reach). Each level's frames are two
 * instanced meshes (shadow-casting and not) of up to `n` instances; nothing is allocated per frame. The levels' geometries are
 * shared by every host made; dispose them with the world.
 * @param {object} options
 * @param {FrameBeastLevel[]} options.levels - The levels, nearest first.
 * @param {() => THREE.Material} options.material - The material for a host's meshes (instance colours tint it).
 * @param {{ position: { x: number, z: number } }} options.camera - The camera whose distance picks the level.
 * @param {(mesh: THREE.Object3D) => Promise<void>} [options.warmShaders] - Readies a mesh's programs before it is shown.
 * @param {string} [options.name='frame-beasts'] - The meshes' name.
 * @param {boolean} [options.unshadowedReceivesShadow=true] - Whether the unshadowed (`castsShadow = false`) meshes receive shadows. Set false when `castsShadow = false` marks beasts outside the shadow frustum.
 * @returns {(group: THREE.Object3D, n: number) => { ready: () => boolean, begin: Function, beast: Function, end: Function }}
 */
export function createFrameBeasts({
  levels,
  material,
  camera,
  warmShaders = () => Promise.resolve(),
  name = 'frame-beasts',
  unshadowedReceivesShadow = true,
}) {
  const from2 = levels.map(level => (level.from || 0) * (level.from || 0));
  return function makeBeasts(group, n) {
    let defaultMat = null;
    const all = [],
      warmByMat = new Map(),
      resolveMat = levelMat => {
        if (!levelMat) return (defaultMat ??= material());
        return typeof levelMat === 'function' ? levelMat() : levelMat;
      },
      drawn = levels.map(level => {
        const mat = resolveMat(level.material),
          pair = geometry => [
            instanced(geometry, mat, n, group, false, name, unshadowedReceivesShadow),
            instanced(geometry, mat, n, group, true, name, true),
          ],
          stand = pair(level.stand);
        if (!warmByMat.has(mat)) warmByMat.set(mat, stand[1]);
        return { stand, walk: level.walk.map(pair), stride: level.stride };
      });
    for (const level of drawn) for (const meshes of [level.stand, ...level.walk]) all.push(...meshes);
    let warm = false,
      left = warmByMat.size;
    for (const mesh of warmByMat.values()) {
      warmShaders(mesh).then(() => {
        if (--left === 0) warm = true;
      });
    }
    return {
      ready: () => warm,
      begin() {
        for (let i = 0; i < all.length; i++) {
          all[i].count = 0;
          const b = all[i].userData._box;
          b[0] = b[2] = b[4] = Infinity;
          b[1] = b[3] = b[5] = -Infinity;
        }
      },
      beast(x, y, z, yaw, speed, travel, tint, size = 1, castsShadow = true) {
        if (!warm) return;
        const dx = x - camera.position.x,
          dz = z - camera.position.z,
          seen = dx * dx + dz * dz;
        let k = levels.length - 1;
        while (k > 0 && seen < from2[k]) k--;
        const level = drawn[k];
        let meshes = level.stand;
        if (speed > MOVING && level.walk.length) {
          const strides = travel / (level.stride * size);
          meshes = level.walk[Math.floor((strides - Math.floor(strides)) * level.walk.length)];
        }
        const mesh = meshes[castsShadow ? 1 : 0];
        if (mesh.count >= n) return;
        _place.x = x;
        _place.y = y;
        _place.z = z;
        _place.s = size;
        _place.ry = yaw;
        _place.rx = 0;
        placeAt(mesh.instanceMatrix.array, mesh.count * 16, _place);
        mesh.setColorAt(mesh.count++, tint);
        const pad = 3 * size,
          b = mesh.userData._box;
        if (x - pad < b[0]) b[0] = x - pad;
        if (x + pad > b[1]) b[1] = x + pad;
        if (y - 0.5 < b[2]) b[2] = y - 0.5;
        if (y + 3.5 * size > b[3]) b[3] = y + 3.5 * size;
        if (z - pad < b[4]) b[4] = z - pad;
        if (z + pad > b[5]) b[5] = z + pad;
      },
      end() {
        for (let i = 0; i < all.length; i++) flush(all[i]);
      },
    };
  };
}
