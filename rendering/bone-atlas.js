import { DataTexture, FloatType, Material, RGBAFormat, ShaderChunk } from 'three';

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

/**
 * Pack the standard Three.js WebGL skins under the given cast roots into one float texture. A skeleton shared
 * by several skins occupies one slice. Pass every skin of each participating skeleton and use standard skinning
 * chunks in their colour, override and shadow materials. Existing mesh-space skeleton writers are preserved.
 *
 * @param {Iterable<import('three').Object3D>} roots Cast groups, including any mounts.
 * @param {() => number} frame A pose generation, advanced before drawing changed world matrices. All passes
 * of that pose share one upload. Native CPU calls to skeleton.update still refresh its local matrices.
 * @param {number} [maxTextureSize=2048] Renderer's maximum texture dimension. Oversize casts use ordinary textures.
 * @returns {{texture: DataTexture, dispose: () => void}|null} Release before dropping or rebinding the cast.
 * Returns null when fewer than two independent skeletons can share the texture.
 */
export function createBoneAtlas(roots, frame, maxTextureSize = 2048) {
  const meshes = new Set(),
    members = new Map(),
    materials = new Set();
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
  function prepare(material) {
    if (!materials.has(material)) {
      retainMaterial(material);
      materials.add(material);
    }
    const generation = frame();
    if (uploaded === generation) return;
    // Three collects the colour list before drawing shadows. A caster outside that list can
    // first be visited midway through the shadow pass, after the atlas has already been bound.
    for (let i = 0; i < rows.length; i++) if (rows[i].generation !== generation) rows[i].skeleton.update();
    texture.needsUpdate = true;
    uploaded = generation;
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
