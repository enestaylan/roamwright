/**
 * Reckons what a page holds in memory, on the page and on the graphics card, for a report from a phone that cannot be looked into.
 *
 * ```js
 * const { meshes, textures } = estimateMemory(scene); // bytes; a walk through the whole scene, so never inside a frame
 * console.log(`${Math.round((meshes + textures) / 1e6)} MB on the card`);
 * ```
 *
 * @level world
 * @need what a page holds in memory, on a phone that nothing can be attached to
 * @module
 */

import * as THREE from 'three';

const MIP_CHAIN = 4 / 3, // a texture with all its smaller copies
  DEPTH_BYTES = 4,
  CHANNELS = { [THREE.RedFormat]: 1, [THREE.RGFormat]: 2, [THREE.RGBFormat]: 4, [THREE.RGBAFormat]: 4, [THREE.DepthFormat]: 1 }, // a card pads three channels to four
  CHANNEL_BYTES = { [THREE.UnsignedByteType]: 1, [THREE.HalfFloatType]: 2, [THREE.FloatType]: 4, [THREE.UnsignedIntType]: 4 },
  PACKED_BYTES = { R11F_G11F_B10F: 4, RGB9_E5: 4 }; // a pixel's bytes in a packed store, whatever the type the target was asked for

// The bytes of one buffer on the card: an attribute's array, or the shared array of an interleaved one. An array let go after
// its upload left its size behind (`releaseArray` of the geometry builder).
function bufferBytes(attribute) {
  const array = attribute.isInterleavedBufferAttribute ? attribute.data.array : attribute.array;
  return array ? array.byteLength : attribute.bytes || 0;
}
// The buffer a card uploads for an attribute: one per attribute, or one per interleaved buffer its attributes share.
const bufferOf = attribute => (attribute.isInterleavedBufferAttribute ? attribute.data : attribute);

/**
 * The bytes of one geometry's vertices and indices on the card, each buffer once.
 *
 * @param {THREE.BufferGeometry} geometry The geometry.
 * @returns {number} Bytes.
 */
function geometryBytes(geometry) {
  const buffers = new Set();
  let bytes = 0;
  for (const attribute of [...Object.values(geometry.attributes), geometry.index]) {
    if (!attribute || buffers.has(bufferOf(attribute))) continue;
    buffers.add(bufferOf(attribute));
    bytes += bufferBytes(attribute);
  }
  return bytes;
}
/**
 * The bytes of one texture: its picture's size by its format, with its smaller copies if it has them.
 *
 * @param {THREE.Texture} texture The texture.
 * @param {number} [samples=0] Samples to a pixel, for a target that smooths its edges.
 * @returns {number} Bytes.
 */
function textureBytes(texture, samples = 0) {
  const image = texture.image;
  if (!image || !image.width) return 0;
  const each = PACKED_BYTES[texture.internalFormat] ?? (CHANNELS[texture.format] ?? 4) * (CHANNEL_BYTES[texture.type] ?? 1),
    pixels = image.width * image.height * (image.depth || 1);
  return pixels * each * (texture.generateMipmaps ? MIP_CHAIN : 1) * (samples > 1 ? samples + 1 : 1);
}
// Every texture a material samples: its own maps and those among its uniforms.
function texturesOf(material, into) {
  for (const key in material) {
    const value = material[key];
    if (value && value.isTexture) into.add(value);
  }
  if (material.uniforms)
    for (const key in material.uniforms) {
      const value = material.uniforms[key].value;
      if (value && value.isTexture) into.add(value);
    }
}
// What a render target holds beside the textures counted through the materials that read it: its depth, and its samples.
function targetBytes(target) {
  if (!target) return 0;
  const pixels = target.width * target.height,
    samples = target.samples > 1 ? target.samples : 1;
  return textureBytes(target.texture, target.samples) + (target.depthBuffer ? pixels * DEPTH_BYTES * samples : 0);
}

/**
 * Reckons what a page holds in memory, in bytes: `script` is Chrome's `performance.memory.usedJSHeapSize` (a coarse,
 * uncollected snapshot of the JS heap and array buffers that browsers bucket rather than update live; 0 elsewhere), and
 * what stands on the graphics card, which no browser reports: every mesh's vertices, every texture a material samples, and the
 * pictures the frame is drawn into. The card's share is an estimate from sizes and formats: each vertex, index and instance
 * buffer once, however many geometries share it. It walks the whole scene, so ask for
 * it every few seconds in idle time, never inside a frame.
 *
 * @param {THREE.Object3D} scene The scene whose meshes and materials are counted.
 * @param {object} [options]
 * @param {Iterable<THREE.WebGLRenderTarget | null | undefined>} [options.targets] The render targets the frame is drawn into
 *   (the scene before post-processing, bloom steps, shadow maps, a mirror); empty entries are passed over.
 * @param {Iterable<THREE.Material>} [options.materials] Materials outside the scene whose textures count too (the passes of a
 *   post-processing chain).
 * @returns {{ script: number, meshes: number, textures: number, targets: number }}
 */
export function estimateMemory(scene, { targets = [], materials = [] } = {}) {
  // Each buffer is counted once: many geometries may share one (a view of a shared model for each grove or patch draws the
  // model's own attributes, which the card holds once), and an instanced mesh's copies are buffers of their own.
  const buffers = new Map(),
    textures = new Set();
  const hold = attribute => {
    if (attribute && !buffers.has(bufferOf(attribute))) buffers.set(bufferOf(attribute), bufferBytes(attribute));
  };
  scene.traverse(object => {
    if (object.geometry) {
      for (const name in object.geometry.attributes) hold(object.geometry.attributes[name]);
      hold(object.geometry.index);
    }
    if (object.isInstancedMesh) {
      hold(object.instanceMatrix);
      hold(object.instanceColor);
    }
    const material = object.material;
    if (Array.isArray(material)) for (const one of material) texturesOf(one, textures);
    else if (material) texturesOf(material, textures);
  });
  for (const material of materials) texturesOf(material, textures);
  let meshes = 0,
    sampled = 0,
    drawnInto = 0;
  for (const bytes of buffers.values()) meshes += bytes;
  for (const texture of textures)
    if (texture.isRenderTargetTexture) drawnInto += textureBytes(texture);
    else sampled += textureBytes(texture);
  for (const target of new Set(targets))
    if (target) drawnInto += targetBytes(target) - (textures.has(target.texture) ? textureBytes(target.texture) : 0);
  return { script: globalThis.performance?.memory?.usedJSHeapSize ?? 0, meshes, textures: sampled, targets: drawnInto };
}

/**
 * What the passes over a picture hold, for `estimateMemory`.
 * @param {object} post The `post` of `createPostProcessing`; any of these may be missing.
 * @param {import('three/addons/postprocessing/EffectComposer.js').EffectComposer} [post.composer] What runs the passes, with its two pictures.
 * @param {THREE.WebGLRenderTarget} [post.sceneRT] The world as first drawn.
 * @param {THREE.WebGLRenderTarget} [post.rayRT] The rays of the sun.
 * @param {THREE.WebGLRenderTarget} [post.maskRT] What stands before the sun.
 * @param {THREE.WebGLRenderTarget} [post.aoRT] The shade in corners.
 * @param {THREE.WebGLRenderTarget} [post.aoBlurRT] That shade made soft.
 * @returns {{ targets: THREE.WebGLRenderTarget[], materials: THREE.Material[] }} The pictures they draw into, and what they draw with.
 */
export function heldByPasses(post) {
  const { composer, sceneRT, rayRT, maskRT, aoRT, aoBlurRT } = post;
  const targets = [sceneRT, rayRT, maskRT, aoRT, aoBlurRT, composer?.renderTarget1, composer?.renderTarget2];
  return { targets: targets.filter(Boolean), materials: (composer?.passes ?? []).map(pass => pass.material).filter(Boolean) };
}

export { geometryBytes, textureBytes };
