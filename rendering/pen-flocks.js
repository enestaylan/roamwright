/**
 * Instanced near/far LOD livestock flocks for village and city pens: packs standing and grazing animal transforms and coat tints
 * into paired instanced meshes, warms their shaders, hands them to the GPU without hitching, and streams pens in on approach.
 * @module
 */

import * as THREE from 'three';
import { geometryView as defaultGeometryView } from '../geometry/builder.js';
import { TRS } from '../geometry/primitives.js';
import { instanceArrays, instancedMesh, instancedTwin, putInstance } from '../geometry/instances.js';
import { markStill } from './still-casters.js';

const _tint = new THREE.Color();

/**
 * Packs a pen's animals matching `grazing` (`[x, y, z, yaw, size, coatHex, grazing]`) into instance transform and colour buffers.
 *
 * @param {Array<[number, number, number, number, number, number, boolean]>} animals Animal tuples in world coordinates.
 * @param {boolean} grazing Whether to select grazing (`true`) or standing (`false`) animals.
 * @returns {{ count: number, matrices: Float32Array, colors: Float32Array } | null} Packed arrays, or `null` if none matched.
 */
export function packPenAnimals(animals, grazing) {
  const matched = animals.filter(animal => animal[6] === grazing);
  if (!matched.length) return null;
  const copies = instanceArrays(matched.length);
  for (let i = 0; i < matched.length; i++) {
    const [x, y, z, yaw, size, coat] = matched[i];
    _tint.setHex(coat);
    putInstance(copies, i, TRS(x, y, z, size, size, size, yaw), _tint.r, _tint.g, _tint.b);
  }
  return copies;
}

/**
 * Creates a pen-flock streamer that casts shared near/far animal poses once per land and raises each pen on approach via
 * `nearGroups`.
 *
 * @param {object} options
 * @param {() => THREE.Material} options.material Returns the tinted material shared by pen instances.
 * @param {() => Promise<THREE.BufferGeometry[]>} options.castShapes Async loader returning `[standingNear, standingFar, grazingNear, grazingFar]`.
 * @param {(geometry: THREE.BufferGeometry) => THREE.BufferGeometry} options.geometryView Creates a view over a shared geometry without duplicating buffers.
 * @param {(root: THREE.Object3D) => Promise<void>} options.warmShaders Compiles shaders before meshes join the visible scene.
 * @param {(meshes: THREE.Object3D[]) => Promise<void>} options.handToCard Uploads meshes across frames once rendering has begun.
 * @param {() => boolean} [options.anyFrameDrawn] Whether the page has already drawn a frame.
 * @param {number} [options.reach=260] Distance in metres at which a pen is raised and shown.
 * @param {number} [options.full=55] Distance in metres within which the fuller near mesh replaces the far LOD.
 * @param {[string, string]} [options.names=['standing livestock', 'feeding livestock']] Mesh names for `[standing, grazing]`.
 * @param {string} [options.cacheKey='penShapes'] Property name on `sp` caching the shared shapes promise.
 * @returns {{ layPen: (sp: object, pen: object, holder: THREE.Group, shapes: THREE.BufferGeometry[]) => Promise<void>, addPenFlocks: (sp: object, pens: object[]) => void }}
 */
export function createPenFlocks({
  material: getMaterial,
  castShapes,
  geometryView = defaultGeometryView,
  warmShaders,
  handToCard,
  anyFrameDrawn = () => false,
  reach = 260,
  full = 55,
  names = ['standing livestock', 'feeding livestock'],
  cacheKey = 'penShapes',
}) {
  async function layPen(sp, pen, holder, shapes) {
    const material = getMaterial(),
      staged = [],
      entries = [];
    for (const [pose, grazing] of [false, true].entries()) {
      const copies = packPenAnimals(pen.animals, grazing);
      if (!copies) continue;
      const near = instancedMesh(geometryView(shapes[pose * 2]), material, copies);
      near.computeBoundingSphere();
      if (near.geometry.boundingBox || near.geometry.attributes?.position?.array) near.computeBoundingBox();
      const far = instancedTwin(geometryView(shapes[pose * 2 + 1]), material, near);
      near.name = far.name = grazing ? names[1] : names[0];
      near.castShadow = true;
      markStill(near);
      near.receiveShadow = far.receiveShadow = true;
      near.matrixAutoUpdate = far.matrixAutoUpdate = false;
      near.visible = far.visible = false;
      staged.push(near, far);
      entries.push({ group: near, far, x: pen.x, y: pen.y, z: pen.z, range: full });
    }
    if (!staged.length) return;
    const temp = new THREE.Group();
    temp.add(...staged);
    await warmShaders(temp);
    if (!holder.parent) return;
    for (const m of staged) {
      m.visible = false;
      holder.add(m);
    }
    if (anyFrameDrawn()) await handToCard(staged);
    if (!holder.parent) return;
    for (const entry of entries) {
      entry.group.visible = true;
      sp.nearGroups.push(entry);
    }
  }

  function addPenFlocks(sp, pens) {
    for (const pen of pens) {
      const { x, y, z } = pen;
      sp.nearGroups.push({
        x,
        y,
        z,
        range: reach,
        raise: () => {
          const holder = new THREE.Group();
          sp.group.add(holder);
          (sp[cacheKey] ??= castShapes()).then(shapes => layPen(sp, pen, holder, shapes));
          return holder;
        },
      });
    }
  }

  return { layPen, addPenFlocks };
}
