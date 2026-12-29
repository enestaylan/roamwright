/**
 * A crowd of small animals that move their own bodies (rendering/bodies/crowd-motion.js): the near ones drawn from the full skin, the far ones
 * from a light one, the farthest from a speck, each kind one draw. Every frame the caller begins, puts down each animal that is to be seen, and ends.
 *
 * The meshes stand by the eye and each animal is put down from there (rendering/batches/eye-origin.js).
 *
 * ```js
 * const motion = swimMotion(SWIMS.tail),
 *   { form, colours } = fishKind('herring');
 * const fish = createMovingCrowd({ bodies: { near: smallFish(form, false, colours) }, material, motion, values: { aSwim: 4 }, count: 80 });
 * ```
 *
 * @level whole
 * @need crabs, snakes or small fish by the hundred that crawl and swim in one draw
 * @module
 */

import * as THREE from 'three';
import { geometryOf } from '../../geometry/meshes/geometry-view.js';
import { geometryView } from '../../geometry/meshes/geometry-view.js';
import { HIDE } from '../../geometry/animals/hide-tags.js';
import { createEyeOrigin } from '../batches/eye-origin.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(),
  _e = new THREE.Euler(0, 0, 0, 'YXZ');

/** The wings of a skin alone, in its own attributes; null where it has none. */
function wingsOf(geometry) {
  const { aHide, position } = geometry.attributes,
    index = geometry.index?.array,
    kept = [];
  if (!aHide) return null;
  for (let i = 0; i < (index?.length ?? position.count); i += 3) {
    const at = [0, 1, 2].map(k => (index ? index[i + k] : i + k));
    if (Math.floor(aHide.getZ(at[0]) + 0.5) === HIDE.wing) kept.push(...at);
  }
  if (!kept.length) return null;
  const wings = geometryView(geometry);
  wings.setIndex(kept);
  return wings;
}

/**
 * @param {object} o
 * @param {{ near: object, far?: object, speck?: object } | Promise<object>} o.bodies Arrays of the full skin, of the light one and of the
 *   least one (each may be left out for the one before it), or the promise of them: none is drawn until they come.
 * @param {THREE.Material} o.material The hide with this motion, for instances: the crowd's own, let go with it.
 * @param {THREE.Material} [o.film] The hide that draws clear wings (a motion's `film`), blended over what lies behind them: the crowd's own too.
 * @param {object} [o.motion] A motion of crowd-motion.js, for the shadows.
 * @param {Object<string, number>} [o.values] The attributes to each instance that the motion reads, and how many numbers each has.
 * @param {number} o.count The most there can be.
 * @param {number} [o.within] Metres from the eye within which an animal has its full skin; `o.shade` and casts a shadow, `o.beyond` past
 *   which it is a speck.
 * @param {string} [o.name]
 */
export function createMovingCrowd({
  bodies,
  material,
  film = null,
  motion,
  values = {},
  count,
  within = 6,
  shade = within,
  beyond = within * 2.5,
  name = 'Small animals',
}) {
  const group = new THREE.Group(),
    names = Object.entries(values),
    width = names.reduce((sum, [, n]) => sum + n, 0),
    levels = [],
    meshes = [],
    origin = createEyeOrigin(),
    { base, eye: viewer } = origin,
    nearest = within * within,
    farthest = beyond * beyond;
  let gone = false,
    magnified = 1;
  if (film) Object.assign(film, { transparent: true, depthWrite: false, forceSinglePass: true });
  /** Whoever lets a mesh of it go (disposeMeshRoots) lets go of what only it draws with. */
  const letGo = () => {
    if (gone) return;
    gone = true;
    material.dispose();
    film?.dispose();
    for (const { mesh } of levels) {
      mesh.customDepthMaterial?.dispose();
      mesh.customDistanceMaterial?.dispose();
    }
  };
  const take = skins => {
    if (gone) return;
    [skins.near, skins.far, skins.speck].filter(Boolean).forEach((parts, level) => {
      const geometry = geometryOf(parts),
        mesh = new THREE.InstancedMesh(geometry, material, count);
      mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3).fill(1), 3);
      mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
      const held = names.map(([key, n]) => {
        const attribute = new THREE.InstancedBufferAttribute(new Float32Array(count * n), n);
        attribute.setUsage(THREE.DynamicDrawUsage);
        geometry.setAttribute(key, attribute);
        return attribute;
      });
      if (motion) {
        mesh.customDepthMaterial = motion.shadow();
        mesh.customDistanceMaterial = motion.pointShadow();
      }
      mesh.castShadow = level === 0 && shade > 0;
      mesh.receiveShadow = level < 2;
      mesh.frustumCulled = false; // its own bounds are one animal's
      mesh.count = 0;
      mesh.visible = false;
      mesh.layers.mask = group.layers.mask; // a caller sets the group's before the skins have come
      mesh.addEventListener('dispose', letGo);
      group.add(mesh);
      const wings = film && wingsOf(geometry),
        sheer = wings && new THREE.InstancedMesh(wings, film, 0);
      if (sheer) {
        sheer.instanceMatrix = mesh.instanceMatrix; // one place for body and wings
        sheer.instanceColor = mesh.instanceColor;
        sheer.receiveShadow = mesh.receiveShadow;
        sheer.frustumCulled = sheer.visible = false;
        sheer.layers.mask = mesh.layers.mask;
        group.add(sheer);
        meshes.push(sheer);
      }
      levels.push({ mesh, held, sheer });
      meshes.push(mesh);
    });
  };
  group.name = name;
  if (typeof bodies.then === 'function') bodies.then(take);
  else take(bodies);

  /** Starts a frame: the eye in the world, and how much nearer its lens brings things (detail-range.js, `detailLens`). */
  function begin(eye, lens = 1) {
    origin.stand(group, eye, meshes);
    magnified = lens * lens;
    for (const mesh of meshes) mesh.count = 0;
  }
  /** Puts one animal down by its matrix, with its numbers one after another and its tint. */
  function put(matrix, numbers, tint) {
    if (!levels.length) return;
    const elements = matrix.elements,
      far2 = (elements[12] - viewer.x) ** 2 + (elements[13] - viewer.y) ** 2 + (elements[14] - viewer.z) ** 2,
      { mesh, held } = levels[Math.min(levels.length - 1, far2 > farthest * magnified ? 2 : far2 > nearest * magnified ? 1 : 0)],
      i = mesh.count;
    if (i >= count) return;
    mesh.count = i + 1;
    const { array } = mesh.instanceMatrix;
    matrix.toArray(array, i * 16);
    array[i * 16 + 12] = elements[12] - base.x;
    array[i * 16 + 13] = elements[13] - base.y;
    array[i * 16 + 14] = elements[14] - base.z;
    if (tint) mesh.instanceColor.array.set(tint, i * 3);
    for (let k = 0, at = 0; k < held.length; k++) {
      const { array, itemSize } = held[k];
      for (let n = 0; n < itemSize; n++) array[i * itemSize + n] = numbers[at + n];
      at += itemSize;
    }
  }
  /** The same by where it stands, its yaw, pitch and roll (radians) and its size. */
  function place(x, y, z, yaw, size, numbers, tint, pitch = 0, roll = 0) {
    _m.compose(_p.set(x, y, z), _q.setFromEuler(_e.set(pitch, yaw, roll)), _s.setScalar(size));
    put(_m, numbers, tint);
  }
  function end() {
    for (const { mesh, held, sheer } of levels) {
      mesh.visible = mesh.count > 0;
      if (sheer) {
        sheer.count = mesh.count;
        sheer.visible = mesh.visible;
      }
      if (!mesh.visible) continue;
      for (const a of [mesh.instanceMatrix, mesh.instanceColor, ...held]) {
        a.clearUpdateRanges();
        a.addUpdateRange(0, mesh.count * a.itemSize);
        a.needsUpdate = true;
      }
    }
  }
  function dispose() {
    letGo();
    for (const { mesh, sheer } of levels) {
      mesh.geometry.dispose();
      mesh.dispose();
      sheer?.geometry.dispose();
      sheer?.dispose();
    }
  }
  return { group, width, begin, put, place, end, dispose, levels };
}
