/**
 * Draws a whole cast's skins from one texture of bones, so that a crowded scene sends its bones once a frame and not once a figure.
 *
 * ```js
 * const cast = [0, 1].map(() => createJointedFigure({ joints: { body: [[0, 1, 0], null] }, geometry, material }).group);
 * const atlas = createBoneAtlas(cast, () => Math.floor(seconds * 60)); // null for a single one, which needs none
 * ```
 *
 * @level matter
 * @need a scene with a large cast that sends all its bones to the card at once
 * @module
 */

import { DataTexture, FloatType, Material, MeshDepthMaterial, MeshDistanceMaterial, RGBAFormat, ShaderChunk } from 'three';

const patched = new WeakMap();
const enrolled = new WeakSet();

const atlasSkin = ShaderChunk.skinbase_vertex.replaceAll('getBoneMatrix( ', 'getBoneMatrix( bindMatrixInverse[0].w + ');

function retainMaterial(material) {
  const existing = patched.get(material);
  if (existing) {
    existing.users++;
    return;
  }
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey;
  // Three uploads bindMatrixInverse for every skinned draw, including consecutive users of one material.
  // Stock skinning consumes only the upper three result components. Its unused affine bottom row can
  // carry the first bone for this draw without a material per skeleton or changes to the skin indices.
  material.onBeforeCompile = function (shader, renderer) {
    compile.call(this, shader, renderer);
    shader.vertexShader = shader.vertexShader.replace('#include <skinbase_vertex>', atlasSkin);
  };
  material.customProgramCacheKey = function () {
    const source = key === Material.prototype.customProgramCacheKey ? compile.toString() : key.call(this);
    return source + ':bone-atlas';
  };
  material.needsUpdate = true;
  patched.set(material, { users: 1, compile, key });
}

function releaseMaterial(material) {
  const entry = patched.get(material);
  if (--entry.users) return;
  material.onBeforeCompile = entry.compile;
  material.customProgramCacheKey = entry.key;
  material.needsUpdate = true;
  patched.delete(material);
}

// The shadow materials a skin casts through while it is in an atlas, when it has none of its own. Three's shadow pass draws such
// a skin with its own shared depth (or distance) material, the one every plain caster of the scene is drawn with: patched for the
// atlas, it would give each of them a program of a new key, linked in the frame that next draws its shadow. One pair for every
// atlas, so the programs an atlas links once serve the next.
let shadowOfSkins = null;
const shadowFields = ['customDepthMaterial', 'customDistanceMaterial'];
function skinShadows() {
  if (!shadowOfSkins) {
    const depth = new MeshDepthMaterial(),
      distance = new MeshDistanceMaterial();
    depth.name = 'Bone atlas skin depth';
    distance.name = 'Bone atlas skin distance';
    shadowOfSkins = { customDepthMaterial: depth, customDistanceMaterial: distance };
  }
  return shadowOfSkins;
}

// Gives `mesh` the atlas's shadow materials where it has none of its own.
function giveShadows(mesh) {
  for (const field of shadowFields) if (mesh[field] === undefined) mesh[field] = skinShadows()[field];
}

// Every material an atlas skin is drawn with: its colour material (or each of an array) and its shadow materials.
function materialsOf(mesh) {
  const own = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
  return [...own, mesh.customDepthMaterial, mesh.customDistanceMaterial].filter(Boolean);
}

// The skins under `roots` that one texture can hold, each skeleton once with the first bone of its slice, or null when fewer
// than two independent skeletons would share it or the texture would pass `maxTextureSize`.
function atlasPlan(roots, maxTextureSize) {
  const meshes = new Set(),
    members = new Map();
  let count = 0;
  for (const root of roots)
    root.traverse(mesh => {
      const skeleton = mesh.skeleton;
      if (!mesh.isSkinnedMesh || !skeleton?.bones.length || enrolled.has(skeleton)) return;
      meshes.add(mesh);
      if (members.has(skeleton)) return;
      members.set(skeleton, { skeleton, first: count, write: skeleton.update, generation: -1 });
      count += skeleton.bones.length;
    });
  if (members.size < 2) return null;
  const width = Math.ceil(Math.sqrt(count * 4) / 4) * 4,
    height = Math.ceil((count * 4) / width);
  if (width > maxTextureSize || height > maxTextureSize) return null;
  return { meshes, members, width, height };
}

/**
 * Readies, before an atlas over `roots` is made, the programs that atlas will draw its skins with and (with `draw`) their
 * pipelines, so its first frames link and build none (a phone took 300 to 600 ms over each link, and 100 to 250 ms more over
 * the pipelines, in the first frame that drew a skin). Every skin `createBoneAtlas` would take is given the shadow materials it
 * would give it (they stay: drawn unpatched they are Three's own). Its colour and shadow materials are patched as the atlas
 * patches them, and it casts a shadow whatever it did, only for the length of each synchronous call below, never across a
 * frame: a frame drawn meanwhile (a scene prepared without a curtain) draws every material as it was, with programs linked.
 *
 * 1. `compile(roots)` hands the programs to the driver (a shader warm-up's `compiled` and `warmShadowPass` do); the promise it
 *    returns is awaited with the patches back, while the driver links them (KHR_parallel_shader_compile).
 * 2. Once they are linked, `draw(roots)` draws each skin once where nothing shows (a pipeline warm-up's `drawNow` draws hidden
 *    objects into a pixel), so the card builds each program's pipeline; the promise it returns (the card passed the draws)
 *    is awaited too. Three keeps every program of a material by its key, so the second patching finds the programs the
 *    first made, and the atlas made afterwards finds both.
 *
 * @param {Iterable<import('three').Object3D>} roots The cast groups the atlas will be made over.
 * @param {object} steps
 * @param {(roots: import('three').Object3D[]) => (Promise<unknown> | unknown)} steps.compile Hands the roots' programs (and their
 *   shadows') to the driver before it returns; may return a promise kept once they are linked.
 * @param {(roots: import('three').Object3D[]) => (Promise<unknown> | unknown)} [steps.draw] Draws the roots, hidden as they
 *   are, so their pipelines are built; may return a promise kept once the card has drawn them.
 * @param {number} [steps.maxTextureSize=2048] As for `createBoneAtlas`: when it would make no atlas, nothing is done.
 * @returns {Promise<boolean>} Kept once both steps are done: whether an atlas would be made (and so anything was done).
 */
export async function compileBoneAtlasAhead(roots, { compile, draw, maxTextureSize = 2048 }) {
  roots = [...roots];
  const plan = atlasPlan(roots, maxTextureSize);
  if (!plan) return false;
  for (const mesh of plan.meshes) giveShadows(mesh);
  await lendPatches(plan, roots, compile);
  if (draw) await lendPatches(plan, roots, draw);
  return true;
}

// Runs `work(roots)` with every material of the plan's skins patched (those an atlas holds already stay as they are) and every
// skin casting, puts them back as soon as it returns, and gives back what it returned.
function lendPatches(plan, roots, work) {
  const lent = new Set(),
    casting = [];
  for (const mesh of plan.meshes) {
    casting.push([mesh, mesh.castShadow]);
    mesh.castShadow = true;
    for (const material of materialsOf(mesh)) if (!patched.has(material)) lent.add(material);
  }
  for (const material of lent) retainMaterial(material);
  try {
    return work(roots);
  } finally {
    for (const material of lent) releaseMaterial(material);
    for (const [mesh, casts] of casting) mesh.castShadow = casts;
  }
}

/**
 * Pack the standard Three.js WebGL skins under the given cast roots into one float texture. A skeleton shared
 * by several skins occupies one slice. Pass every skin of each participating skeleton and use standard skinning
 * chunks in their colour, override and shadow materials. Existing mesh-space skeleton writers are preserved.
 * A skin with no shadow material of its own is given one the atlas patches (and keeps it after), so no material another
 * object draws with changes its program. Call `compileBoneAtlasAhead` over the same roots first to link the programs early.
 *
 * @param {Iterable<import('three').Object3D>} roots Cast groups, including any mounts.
 * @param {() => number} frame A pose generation, advanced before drawing changed world matrices. All passes
 * of that pose share one upload. Native CPU calls to skeleton.update still refresh its local matrices.
 * @param {number} [maxTextureSize=2048] Renderer's maximum texture dimension. Oversize casts use ordinary textures.
 * @returns {{texture: DataTexture, dispose: () => void}|null} Release before dropping or rebinding the cast.
 * Returns null when fewer than two independent skeletons can share the texture.
 */
export function createBoneAtlas(roots, frame, maxTextureSize = 2048) {
  const plan = atlasPlan(roots, maxTextureSize);
  if (!plan) return null;
  const { meshes, members, width, height } = plan,
    materials = new Set();
  const data = new Float32Array(width * height * 4),
    texture = new DataTexture(data, width, height, RGBAFormat, FloatType),
    rows = Array.from(members.values()),
    cleanups = [];
  texture.name = 'Cast bone atlas';
  for (const member of rows) {
    const { skeleton, first, write } = member,
      slice = data.subarray(first * 16, (first + skeleton.bones.length) * 16);
    slice.set(skeleton.boneMatrices.subarray(0, slice.length));
    skeleton.boneTexture?.dispose();
    skeleton.boneMatrices = slice;
    skeleton.boneTexture = texture;
    enrolled.add(skeleton);
    skeleton.update = function () {
      // The writer also serves CPU skinning and keeps its own local bone numbering. The whole
      // texture is marked once, after all its writers have finished for this pose.
      this.boneTexture = null;
      try {
        write.call(this);
        member.generation = frame();
      } finally {
        this.boneTexture = texture;
      }
    };
  }
  let uploaded = null;
  function prepareMaterial(material) {
    if (materials.has(material)) return;
    retainMaterial(material);
    materials.add(material);
  }
  function prepare(material) {
    prepareMaterial(material); // a material given to a skin after the atlas was made
    const generation = frame();
    if (uploaded === generation) return;
    // Three collects the colour list before drawing shadows. A caster outside that list can
    // first be visited midway through the shadow pass, after the atlas has already been bound.
    for (let i = 0; i < rows.length; i++) if (rows[i].generation !== generation) rows[i].skeleton.update();
    texture.needsUpdate = true;
    uploaded = generation;
  }
  // Patched now rather than on first draw: the programs are then those compileBoneAtlasAhead made, and a skin's shadow is drawn
  // with its own patched material, never with Three's shared one.
  for (const mesh of meshes) {
    giveShadows(mesh);
    for (const material of materialsOf(mesh)) prepareMaterial(material);
  }
  for (const mesh of meshes) {
    const { first } = members.get(mesh.skeleton),
      after = mesh.onAfterRender,
      beforeShadow = mesh.onBeforeShadow,
      afterShadow = mesh.onAfterShadow;
    let saved,
      before = mesh.onBeforeRender;
    function select(material) {
      prepare(material);
      saved = mesh.bindMatrixInverse.elements[3];
      mesh.bindMatrixInverse.elements[3] = first;
    }
    mesh.onBeforeRender = function atlasBeforeRender(renderer, scene, camera, geometry, material, group) {
      before.call(this, renderer, scene, camera, geometry, material, group);
      // A one-use upload hook may remove itself after the first draw. Keep its successor.
      if (mesh.onBeforeRender !== atlasBeforeRender) {
        before = mesh.onBeforeRender;
        mesh.onBeforeRender = atlasBeforeRender;
      }
      select(material);
    };
    mesh.onBeforeShadow = function (renderer, object, camera, shadowCamera, geometry, material, group) {
      beforeShadow.call(this, renderer, object, camera, shadowCamera, geometry, material, group);
      select(material);
    };
    mesh.onAfterRender = function (renderer, scene, camera, geometry, material, group) {
      mesh.bindMatrixInverse.elements[3] = saved;
      after.call(this, renderer, scene, camera, geometry, material, group);
    };
    mesh.onAfterShadow = function (renderer, object, camera, shadowCamera, geometry, material, group) {
      mesh.bindMatrixInverse.elements[3] = saved;
      afterShadow.call(this, renderer, object, camera, shadowCamera, geometry, material, group);
    };
    cleanups.push(() => {
      mesh.onBeforeRender = before;
      mesh.onBeforeShadow = beforeShadow;
      mesh.onAfterRender = after;
      mesh.onAfterShadow = afterShadow;
    });
  }
  function dispose() {
    if (!cleanups.length) return;
    for (const restore of cleanups) restore();
    cleanups.length = 0;
    for (const { skeleton, write } of rows) {
      skeleton.update = write;
      skeleton.boneMatrices = skeleton.boneMatrices.slice();
      skeleton.boneTexture = null;
      enrolled.delete(skeleton);
    }
    for (const material of materials) releaseMaterial(material);
    texture.dispose();
  }
  return { texture, dispose };
}
