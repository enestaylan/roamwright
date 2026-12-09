/**
 * A window of instances round the eye: things stood many times alike over a wide ground (a camp's tents, a horde's shelters,
 * the stones strewn over trodden earth) drawn in full only within `range` of the eye, and beyond it as their far forms
 * (geometry/far-forms.js), a few triangles each, or not at all. Each look's instanced meshes are filled once with every
 * instance; the window keeps those matrices and writes into the meshes only the instances near the eye, and the rest into
 * one instanced far mesh for each far form, rewritten whenever the eye has moved `step` metres, without allocating.
 * @module
 */

import * as THREE from 'three';
import { farFormArrays } from '../geometry/far-forms.js';

const formGeometries = new Map();

/**
 * A far form's geometry (geometry/far-forms.js), made once and shared by every window, its vertex colours white so that a
 * material drawing vertex colours takes each instance's colour alone.
 * @param {string} form - One of `FAR_FORMS`.
 * @returns {THREE.BufferGeometry}
 */
export function farFormGeometry(form) {
  if (!formGeometries.has(form)) {
    const { position, normal } = farFormArrays(form),
      geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
    geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(position.length).fill(1), 3));
    formGeometries.set(form, geometry);
  }
  return formGeometries.get(form);
}

/**
 * Makes a window of instances.
 * @param {{ range: number, step?: number }} options - `range`: metres from the eye within which instances are drawn in
 *   full (the window's `range`, which may be changed: the window is drawn anew at its next update); `step`: metres the eye
 *   moves before the window is drawn again (a tenth of the first range).
 * @returns {{
 *   add: (meshes: THREE.InstancedMesh[], far?: { geometry: THREE.BufferGeometry, material: THREE.Material, matrix: ArrayLike<number>, color: number[] } | null, most?: number) => void,
 *   build: (parent: THREE.Object3D) => THREE.InstancedMesh[],
 *   update: (eye: { x: number, y: number, z: number }, again?: boolean) => boolean,
 *   range: number,
 * }} `add` a look: its instanced meshes (one to a material), each filled with all its instances (`count` of them, the same
 * in each), and how it is drawn beyond the range: a far form's geometry and material, the matrix that fits the unit form to
 * the look (geometry/far-forms.js farFormMatrix) and its colour, or nothing; and, where there are many more than are ever
 * near at once (stones strewn over a wide ground), the `most` drawn in full, so that the card holds no more. `build` makes the far meshes under a parent
 * once every look is added, and gives them. `update` draws the window round the eye if it has moved (or `again`: what it
 * draws was hidden while the eye moved) and says whether it drew it.
 */
export function createInstanceWindow({ range, step = range / 10 }) {
  const looks = [],
    farMeshes = new Map(), // geometry -> material -> { mesh, wanted, shown }
    held = new THREE.Matrix4(),
    fit = new THREE.Matrix4();
  let lastX = 0,
    lastY = 0,
    lastZ = 0,
    lastRange = 0;

  function add(meshes, far = null, most = Infinity) {
    const [first] = meshes,
      n = first.count,
      capacity = Math.min(n, most),
      matrices = first.instanceMatrix.array.slice(0, n * 16),
      colours = first.instanceColor ? first.instanceColor.array.slice(0, n * 3) : null;
    if (capacity < n) {
      first.instanceMatrix = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 16), 16);
      if (colours) first.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(capacity * 3), 3);
    }
    first.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    first.instanceColor?.setUsage(THREE.DynamicDrawUsage);
    // the look's meshes share their instances, so a window drawn is one upload for all of them
    for (const mesh of meshes) {
      mesh.instanceMatrix = first.instanceMatrix;
      if (colours) mesh.instanceColor = first.instanceColor;
      mesh.frustumCulled = false; // its instances change: their bounds are the window's
      mesh.count = 0;
      mesh.visible = false;
      if (capacity > 0) mesh.userData.warmWhenEmpty = true;
    }
    const look = { meshes, n, capacity, matrices, colours, far: null };
    if (far) {
      fit.fromArray(far.matrix);
      const farMatrices = new Float32Array(n * 16);
      for (let i = 0; i < n; i++)
        held
          .fromArray(matrices, i * 16)
          .multiply(fit)
          .toArray(farMatrices, i * 16);
      if (!farMeshes.has(far.geometry)) farMeshes.set(far.geometry, new Map());
      const byMaterial = farMeshes.get(far.geometry);
      if (!byMaterial.has(far.material)) byMaterial.set(far.material, { mesh: null, wanted: 0, shown: 0 });
      const target = byMaterial.get(far.material);
      target.wanted += n;
      look.far = { target, matrices: farMatrices, color: far.color };
    }
    looks.push(look);
  }

  function build(parent) {
    const made = [];
    for (const [geometry, byMaterial] of farMeshes)
      for (const [material, target] of byMaterial) {
        const mesh = new THREE.InstancedMesh(geometry, material, target.wanted);
        mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
        mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(target.wanted * 3), 3);
        mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
        mesh.frustumCulled = false;
        mesh.castShadow = false; // too far for the shadows' reach
        mesh.receiveShadow = true;
        mesh.count = 0;
        mesh.visible = false;
        if (target.wanted > 0) mesh.userData.warmWhenEmpty = true;
        target.mesh = mesh;
        parent.add(mesh);
        made.push(mesh);
      }
    return made;
  }

  function update(eye, again = false) {
    if (!again && lastRange === api.range && Math.hypot(eye.x - lastX, eye.y - lastY, eye.z - lastZ) < step) return false;
    lastRange = api.range;
    lastX = eye.x;
    lastY = eye.y;
    lastZ = eye.z;
    const reach = lastRange * lastRange;
    for (const byMaterial of farMeshes.values()) for (const target of byMaterial.values()) target.shown = 0;
    for (const { meshes, n, capacity, matrices, colours, far } of looks) {
      const into = meshes[0].instanceMatrix.array,
        tints = colours && meshes[0].instanceColor.array;
      let near = 0;
      for (let i = 0; i < n; i++) {
        const o = i * 16,
          dx = matrices[o + 12] - lastX,
          dy = matrices[o + 13] - lastY,
          dz = matrices[o + 14] - lastZ;
        if (near < capacity && dx * dx + dy * dy + dz * dz < reach) {
          into.set(matrices.subarray(o, o + 16), near * 16);
          if (tints) tints.set(colours.subarray(i * 3, i * 3 + 3), near * 3);
          near++;
        } else if (far) {
          const { mesh } = far.target,
            slot = far.target.shown++,
            tint = mesh.instanceColor.array;
          mesh.instanceMatrix.array.set(far.matrices.subarray(o, o + 16), slot * 16);
          tint[slot * 3] = far.color[0] * (tints ? colours[i * 3] : 1);
          tint[slot * 3 + 1] = far.color[1] * (tints ? colours[i * 3 + 1] : 1);
          tint[slot * 3 + 2] = far.color[2] * (tints ? colours[i * 3 + 2] : 1);
        }
      }
      for (const mesh of meshes) {
        mesh.count = near;
        mesh.visible = near > 0;
      }
      meshes[0].instanceMatrix.clearUpdateRanges();
      meshes[0].instanceMatrix.addUpdateRange(0, near * 16);
      meshes[0].instanceMatrix.needsUpdate = true;
      if (tints) {
        meshes[0].instanceColor.clearUpdateRanges();
        meshes[0].instanceColor.addUpdateRange(0, near * 3);
        meshes[0].instanceColor.needsUpdate = true;
      }
    }
    for (const byMaterial of farMeshes.values())
      for (const { mesh, shown } of byMaterial.values()) {
        if (!mesh) continue;
        mesh.count = shown;
        mesh.visible = shown > 0;
        for (const attribute of [mesh.instanceMatrix, mesh.instanceColor]) {
          attribute.clearUpdateRanges();
          attribute.addUpdateRange(0, shown * attribute.itemSize);
          attribute.needsUpdate = true;
        }
      }
    return true;
  }

  const api = { add, build, update, range };
  return api;
}
