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
 * Hands the driver, before an atlas over `roots` is made, the programs that atlas will draw its skins with, so its first frames
 * link none (a phone took 300 to 600 ms over each in the frame that first drew a skin). Every skin `createBoneAtlas` would take
 * is given the shadow materials it would give it (they stay: drawn unpatched they are Three's own), and while `submit(roots)`
 * runs, and only then, its colour and shadow materials are patched as the atlas patches them and it casts a shadow whatever it
 * did. `submit` must hand the programs over before it returns, as a shader warm-up's `compiled` and `warmShadowPass` do (the
 * promise it returns can wait for their links): Three keeps each material's programs by key, so the atlas finds them made.
 *
 * @param {Iterable<import('three').Object3D>} roots The cast groups the atlas will be made over.
 * @param {(roots: Iterable<import('three').Object3D>) => T} submit Compiles the roots' programs (and their shadows').
 * @param {number} [maxTextureSize=2048] As for `createBoneAtlas`: when it would make no atlas, nothing is compiled.
 * @returns {T | undefined} What `submit` returned, or undefined when no atlas would be made.
 * @template T
 */
export function compileBoneAtlasAhead(roots, submit, maxTextureSize = 2048) {
  roots = [...roots];
  const plan = atlasPlan(roots, maxTextureSize);
  if (!plan) return undefined;
  const lent = new Set(),
    casting = [];
  for (const mesh of plan.meshes) {
    giveShadows(mesh);
    casting.push([mesh, mesh.castShadow]);
    mesh.castShadow = true;
    for (const material of materialsOf(mesh)) if (!patched.has(material)) lent.add(material);
  }
  for (const material of lent) retainMaterial(material);
  try {
    return submit(roots);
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
