/**
 * Shadows of materials that cut or move their own shape, all through one shared shadow material to a kind.
 *
 * ```js
 * installShadowDepth(renderer); // once, before the first shadow is drawn
 * ```
 *
 * @level matter
 * @need shadows of leaves, cloth and crowds that have the shape they are drawn in
 * @module
 */

import * as THREE from 'three';
import { placeOf, stillCastersFor } from './still-casters.js';

const handlers = new WeakMap();
let installed = 0;
let previousBefore, previousAfter;

// Delegating to previous hooks also preserves application hooks installed before this extension.
function before(renderer, object, camera, shadowCamera, geometry, material, group) {
  previousBefore.call(this, renderer, object, camera, shadowCamera, geometry, material, group);
  handlers.get(renderer)?.begin(this, shadowCamera, geometry, material);
}
function after(renderer, object, camera, shadowCamera, geometry, material, group) {
  handlers.get(renderer)?.end(this, geometry);
  previousAfter.call(this, renderer, object, camera, shadowCamera, geometry, material, group);
}

function kindOf(object, cut) {
  const morph = object.geometry.morphAttributes;
  if (morph.position || morph.normal || morph.color) return null;
  if (object.isSkinnedMesh) return 'skinned';
  if (object.isInstancedMesh) return object.instanceColor ? 'tinted' : 'instanced';
  return cut ? 'plain' : null;
}

// Shadow cuts by name: `patch(depthMaterial)` patches a shared depth or distance material so it discards what its colour
// material discards, for every mesh whose material names the cut in `userData.shadowCut`.
const cuts = new Map();
/**
 * Registers a shadow cut: a material whose `userData.shadowCut` is `name` casts its shadow through a shared depth (and
 * distance) material that `patch` has made to discard the same fragments its colour pass does (leaf cards cut out of an
 * atlas, say), one to each kind of mesh (instanced, tinted, skinned, plain), so a cut-out surface casts a cut-out shadow.
 * A patch that moves vertices, as the colour pass does (cloth in the wind), says so (`moves`): the caster culling keeps its tight
 * bounds only for the others (`userData.keepsShape`). A mesh whose `userData.solidShadow` is set casts whole all the same,
 * through the plain shared depth of its kind.
 * @param {string} name - The name materials give in `userData.shadowCut` (a string, so it survives `material.clone()`).
 * @param {(material: THREE.MeshDepthMaterial | THREE.MeshDistanceMaterial) => void} patch - Patches a new shared material.
 * @param {object} [options]
 * @param {boolean} [options.moves=false] - The patch moves vertices.
 * @param {string|null} [options.attribute=null] - Only for geometry with this attribute: a mesh without it casts as if uncut.
 */
export function addShadowCut(name, patch, { moves = false, attribute = null } = {}) {
  cuts.set(name, { patch, moves, attribute });
}
// A mesh can cast whole through a cut material (`userData.solidShadow`): a far copy, whose cut-out shadow would be lost in the
// map's texels, then costs no texture read or discard in the shadow pass.
const cutOf = object => {
  const material = object.material;
  if (object.userData?.solidShadow || Array.isArray(material)) return null;
  const name = material?.userData?.shadowCut,
    cut = cuts.get(name);
  return cut && (!cut.attribute || object.geometry.attributes[cut.attribute]) ? name : null;
};

/**
 * The depth (or, for a point light's pass, distance) material the shadow pass of `renderer` will draw `object` with once
 * `installShadowDepth` hooks it: a shared one for instanced and skinned meshes and for meshes of a cut-out material
 * (`addShadowCut`), made now if it was not, or null where the pass keeps Three's own. Made only on first draw otherwise, its
 * program would link inside the frame that first casts the mesh's shadow (`createShaderWarmup`'s `warmShadowPass` asks here).
 * An object with no material of its own in that field is given the shared one now, so its first shadow is drawn with it.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Object3D} object - A mesh whose own `customDepthMaterial`/`customDistanceMaterial` is not set.
 * @param {boolean} [point=false] - The distance material of a point light's pass, not the depth material.
 * @returns {THREE.MeshDepthMaterial | THREE.MeshDistanceMaterial | null}
 */
export function shadowDepthFor(renderer, object, point = false) {
  return handlers.get(renderer)?.depthFor(object, point) ?? null;
}

const shadowSides = [THREE.BackSide, THREE.FrontSide, THREE.DoubleSide];
/**
 * Sets on `shadowMaterial` what Three's shadow pass sets on the depth (or distance) material it draws a caster of `material`
 * with, before that draw: its side, maps, alpha test, displacement and clipping. A warm-up that compiles or draws a caster's
 * shadow sets them first, so it gets the program (and the pipeline) the pass will use, not a variant of its own.
 * @param {THREE.WebGLRenderer} renderer
 * @param {THREE.Material} shadowMaterial - The depth or distance material the caster's shadow is drawn with.
 * @param {THREE.Material} material - The caster's own material.
 * @returns {THREE.Material} `shadowMaterial`.
 */
export function setAsShadowPass(renderer, shadowMaterial, material) {
  shadowMaterial.wireframe = material.wireframe;
  shadowMaterial.side =
    material.shadowSide ?? (renderer.shadowMap.type === THREE.VSMShadowMap ? material.side : shadowSides[material.side]);
  shadowMaterial.alphaMap = material.alphaMap;
  shadowMaterial.alphaTest = material.alphaToCoverage ? 0.5 : material.alphaTest; // as Three approximates alpha to coverage
  shadowMaterial.map = material.map;
  shadowMaterial.clipShadows = material.clipShadows;
  shadowMaterial.clippingPlanes = material.clippingPlanes;
  shadowMaterial.clipIntersection = material.clipIntersection;
  shadowMaterial.displacementMap = material.displacementMap;
  shadowMaterial.displacementScale = material.displacementScale;
  shadowMaterial.displacementBias = material.displacementBias;
  return shadowMaterial;
}

/**
 * Install per-renderer shadow depth hooks so instanced and skinned meshes share compact shadow
 * materials and skip out-of-range shadow updates, and meshes of a cut-out material (`addShadowCut`) cast cut-out shadows.
 * Meshes with custom shadow hooks keep their own.
 *
 * @param {THREE.WebGLRenderer} renderer Target renderer to opt in.
 * @param {object} [options]
 * @param {object} [options.stillCasters] Optional still-caster registry from `stillCastersFor(renderer)` or `createStillCasters`.
 * @returns {{ dispose: () => void }} Cleanup handle that uninstalls this renderer's hooks and frees shared materials.
 */
export function installShadowDepth(renderer, { stillCasters } = {}) {
  if (handlers.has(renderer)) throw new Error('Shadow depth hooks already installed for this renderer');
  const casters = stillCasters ?? stillCastersFor(renderer);
  const { isStill, keptAway, still, layer: stillLayer } = casters;
  const materials = { customDepthMaterial: {}, customDistanceMaterial: {} },
    entries = new WeakMap();
  const world = new THREE.Matrix4(),
    instance = new THREE.Matrix4(),
    sphere = new THREE.Sphere();
  function noneNear(object, at, reach, entry) {
    const matrix = object.instanceMatrix;
    const geometry = object.geometry;
    if (!geometry.boundingSphere) geometry.computeBoundingSphere();
    const bounds = geometry.boundingSphere;
    if (
      entry.matrix === matrix &&
      entry.version === matrix.version &&
      entry.count === object.count &&
      entry.reach === reach &&
      entry.x === at.x &&
      entry.y === at.y &&
      entry.z === at.z &&
      entry.bounds.equals(bounds) &&
      entry.world.equals(object.matrixWorld)
    )
      return entry.away;
    entry.matrix = matrix;
    entry.version = matrix.version;
    entry.count = object.count;
    entry.reach = reach;
    entry.x = at.x;
    entry.y = at.y;
    entry.z = at.z;
    (entry.world ??= new THREE.Matrix4()).copy(object.matrixWorld);
    (entry.bounds ??= new THREE.Sphere()).copy(bounds);
    entry.away = true;
    for (let i = 0; i < object.count; ++i) {
      object.getMatrixAt(i, instance);
      world.multiplyMatrices(object.matrixWorld, instance);
      sphere.copy(bounds).applyMatrix4(world);
      if (sphere.center.distanceToSquared(at) <= (reach + sphere.radius) ** 2) {
        entry.away = false;
        break;
      }
    }
    return entry.away;
  }
  function begin(object, shadowCamera, geometry, material) {
    const point = material.isMeshDistanceMaterial;
    let entry = entries.get(object);
    if (point && isStill(object)) {
      const at = placeOf(object.matrixWorld.elements);
      if (still.kept && object.keptIn === still.round && object.keptAs !== at) object.layers.disable(stillLayer);
      if (keptAway(object, at)) {
        if (!entry) entries.set(object, (entry = {}));
        entry.range = geometry.drawRange.count;
        geometry.drawRange.count = -1;
      }
      return;
    }
    const cut = cutOf(object);
    if (!(object.isInstancedMesh || object.isSkinnedMesh || cut)) return;
    if (!entry) entries.set(object, (entry = {}));
    if (object.isInstancedMesh && point && noneNear(object, shadowCamera.position, shadowCamera.far, entry)) {
      entry.countAside = object.count;
      object.count = 0;
    }
    const field = point ? 'customDistanceMaterial' : 'customDepthMaterial';
    if (object[field] !== undefined && object[field] !== entry[field]) return;
    const shared = sharedFor(object, cut, point);
    if (!shared) {
      if (entry[field] && object[field] === entry[field]) object[field] = undefined;
      return;
    }
    object[field] = entry[field] = shared;
  }
  // The shared depth (or distance) material this renderer's shadow pass draws `object` with, made on first asking, or null
  // when the object keeps Three's own (a morphed or alpha-tested material, an array of materials).
  function sharedFor(object, cut, point) {
    const field = point ? 'customDistanceMaterial' : 'customDepthMaterial';
    const skin = object.material;
    const kind = kindOf(object, cut);
    if (!kind || Array.isArray(skin) || skin.alphaTest > 0 || skin.alphaToCoverage || skin.displacementMap || skin.clippingPlanes?.length)
      return null;
    const slot = cut ? `${kind}:${cut}` : kind;
    let shared = materials[field][slot];
    if (!shared) {
      shared = point ? new THREE.MeshDistanceMaterial() : new THREE.MeshDepthMaterial();
      if (cut) {
        const { patch, moves } = cuts.get(cut);
        patch(shared);
        shared.userData.keepsShape = !moves;
      }
      materials[field][slot] = shared;
    }
    return shared;
  }
  // What the pass will draw `object` with, for a warm-up that compiles it first (shadowDepthFor). A still caster in a point
  // light's pass and a plain mesh of no cut keep Three's own; so does one given a custom material of its own. The shared one is
  // given to the object now: Three picks a caster's depth material before `onBeforeShadow` runs, so a caster given it only there
  // would cast its first shadow through Three's own, a program the warm-up never compiled, linked in that frame.
  function depthFor(object, point) {
    const cut = cutOf(object);
    if (!(object.isInstancedMesh || object.isSkinnedMesh || cut)) return null;
    if (point && isStill(object)) return null;
    const shared = sharedFor(object, cut, point),
      field = point ? 'customDistanceMaterial' : 'customDepthMaterial';
    if (shared && object[field] === undefined) {
      let entry = entries.get(object);
      if (!entry) entries.set(object, (entry = {}));
      object[field] = entry[field] = shared;
    }
    return shared;
  }
  function end(object, geometry) {
    const entry = entries.get(object);
    if (!entry) return;
    if (entry.range !== undefined) {
      geometry.drawRange.count = entry.range;
      entry.range = undefined;
    }
    if (entry.countAside !== undefined) {
      object.count = entry.countAside;
      entry.countAside = undefined;
    }
  }
  if (installed++ === 0) {
    previousBefore = THREE.Object3D.prototype.onBeforeShadow;
    previousAfter = THREE.Object3D.prototype.onAfterShadow;
    THREE.Object3D.prototype.onBeforeShadow = before;
    THREE.Object3D.prototype.onAfterShadow = after;
  }
  handlers.set(renderer, { begin, end, depthFor });
  function dispose(root) {
    if (!handlers.delete(renderer)) return;
    root?.traverse(object => {
      const entry = entries.get(object);
      if (!entry) return;
      for (const field of ['customDepthMaterial', 'customDistanceMaterial']) {
        if (entry[field] && object[field] === entry[field]) object[field] = undefined;
      }
    });
    for (const group of Object.values(materials)) for (const material of Object.values(group)) material.dispose();
    if (--installed === 0) {
      if (THREE.Object3D.prototype.onBeforeShadow === before) THREE.Object3D.prototype.onBeforeShadow = previousBefore;
      if (THREE.Object3D.prototype.onAfterShadow === after) THREE.Object3D.prototype.onAfterShadow = previousAfter;
    }
  }
  return { dispose };
}
