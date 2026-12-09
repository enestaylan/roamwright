/**
 * Paced GPU pre-upload and shadow-reveal helpers for hidden or newly arriving subtrees.
 *
 * Spreads texture uploads (`renderer.initTexture`), vertex-buffer uploads (`gl.bufferData` +
 * `onUpload` CPU-array release), optional native pipeline warm-up (1x1 scissored draw into a
 * format-matched offscreen target), and shadow-caster activation across frames so showing a
 * complex object or streamed region does not stall a frame.
 *
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from './context.js';
import { compileOnTarget, createPixelDrawer, vertexLayoutKey } from './pixel-draw.js';
import { createGpuFence, hasUploadRoom } from './gpu-fence.js';
import { createShadowReveal } from './shadow-reveal.js';
import { createMatchingRenderTarget, describeRenderTargetFormat } from './target-format.js';
import { nextFrame } from '../runtime/frame-yield.js';

const DEFAULT_BYTES_PER_FRAME = 4e6;
const DEFAULT_MESHES_PER_FRAME = 2;
const DEFAULT_TEXTURES_PER_FRAME = 1;
const DEFAULT_SHADOW_BATCH_SIZE = 2;

const MATERIAL_TEXTURE_SLOTS = (
  'map normalMap roughnessMap metalnessMap emissiveMap aoMap alphaMap bumpMap displacementMap lightMap envMap ' +
  'clearcoatMap clearcoatRoughnessMap clearcoatNormalMap sheenColorMap sheenRoughnessMap specularIntensityMap ' +
  'specularColorMap transmissionMap thicknessMap'
).split(' ');

function normalizeArray(value) {
  if (!value) return [];
  return Array.isArray(value) ? value : [value];
}

/**
 * Compute the CPU byte size currently held by a `BufferGeometry`'s attributes and index.
 *
 * @param {THREE.BufferGeometry | null | undefined} geometry Geometry to inspect.
 * @returns {number} Total byte length of live typed arrays attached to `geometry`.
 */
export function geometryByteSize(geometry) {
  if (!geometry?.attributes) return 0;
  let total = 0;
  const attributes = geometry.attributes;
  for (const name in attributes) {
    const attribute = attributes[name];
    const array = attribute?.array ?? attribute?.data?.array;
    if (array?.byteLength) total += array.byteLength;
  }
  const indexArray = geometry.index?.array;
  if (indexArray?.byteLength) total += indexArray.byteLength;
  return total;
}

/**
 * Estimate the GPU upload byte size of a Three.js texture, including mipmaps when enabled.
 *
 * @param {THREE.Texture | null | undefined} texture Texture to measure.
 * @returns {number} Estimated upload size in bytes, or `0` when dimensions are unknown.
 */
export function textureByteSize(texture) {
  const image = texture?.image;
  if (!image) return 0;
  let base = 0;
  if (image.data?.byteLength) {
    base = image.data.byteLength;
  } else if (image.width > 0 && image.height > 0) {
    base = image.width * image.height * (image.depth || 1) * 4;
  }
  return texture.generateMipmaps ? Math.round(base * 1.33) : base;
}

function textureHasData(texture) {
  if (!texture || !texture.isTexture) return false;
  if (texture.isDataTexture || texture.isData3DTexture || texture.isDataArrayTexture) {
    return Boolean(texture.image?.data);
  }
  const image = texture.image;
  if (!image) return false;
  if (image.data?.byteLength) return true;
  return image.width > 0 && image.height > 0;
}

/**
 * Collect unique `THREE.Texture` instances referenced by a subtree's materials (standard slots and
 * shader uniforms) plus any explicit extra textures (such as `onBeforeCompile` custom samplers).
 *
 * @param {THREE.Object3D | THREE.Object3D[]} roots Subtree root or roots to scan.
 * @param {THREE.Texture[]} [extraTextures=[]] Additional textures not exposed as standard material fields.
 * @returns {THREE.Texture[]} Deduplicated textures in discovery order.
 */
export function collectSubtreeTextures(roots, extraTextures = []) {
  const seen = new Set();
  const list = [];
  const add = tex => {
    if (!tex || !tex.isTexture || seen.has(tex)) return;
    seen.add(tex);
    list.push(tex);
  };
  for (let i = 0; i < extraTextures.length; i++) add(extraTextures[i]);
  const rootList = normalizeArray(roots);
  for (let i = 0; i < rootList.length; i++) {
    rootList[i]?.traverse(object => {
      const materials = normalizeArray(object.material);
      for (let m = 0; m < materials.length; m++) {
        const material = materials[m];
        if (!material) continue;
        for (let s = 0; s < MATERIAL_TEXTURE_SLOTS.length; s++) {
          add(material[MATERIAL_TEXTURE_SLOTS[s]]);
        }
        if (material.uniforms) {
          for (const key in material.uniforms) {
            const value = material.uniforms[key]?.value;
            if (value?.isTexture) add(value);
          }
        }
      }
    });
  }
  return list;
}

function materialKey(material) {
  if (Array.isArray(material)) return material.map(m => m?.uuid ?? '').join(',');
  return material?.uuid ?? '';
}

function isDescendantOf(object, ancestor) {
  for (let cur = object; cur; cur = cur.parent) {
    if (cur === ancestor) return true;
  }
  return false;
}

/**
 * Create a paced GPU pre-show coordinator bound to one renderer and scene.
 *
 * Uploads hidden subtrees' textures and vertex buffers across frames within a shared byte budget,
 * optionally warms native render pipelines in a 1x1 format-matched offscreen target so no live
 * pixel is touched, and staggers `castShadow` enablement when a subtree is revealed.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active WebGL renderer.
 * @param {THREE.Scene} options.scene Main scene whose lights are used when warming live materials.
 * @param {THREE.Camera} options.camera Camera used for scene-attached pre-upload draws.
 * @param {() => THREE.WebGLRenderTarget | null} [options.target] Getter for the live scene render target
 *   (`null` when drawing straight to the default framebuffer). Used to format-match the 1x1 pipeline
 *   warm-up target so drivers reuse the compiled native pipeline state.
 * @param {object} [options.handOver] Optional shared frame byte-budget coordinator (`createHandOver`):
 *   `countHanded`, `frameFull`, `shareLeft`.
 * @param {() => Promise<void>} [options.painted] Resolves after the next painted frame (defaults to `nextFrame`).
 * @param {number} [options.layer=RENDER_LAYERS.warmDraw] Layer temporarily lent to one mesh and scene lights during upload.
 * @param {number} [options.maxBytesPerFrame=4e6] Fallback per-frame upload byte budget when `handOver` is omitted.
 * @param {number} [options.maxMeshesPerFrame=2] Default maximum meshes uploaded per frame.
 * @param {number} [options.maxTexturesPerFrame=1] Default maximum textures initialized per frame.
 * @param {number} [options.shadowBatchSize=2] Default shadow-casting meshes enabled per frame in `reveal`.
 * @returns {{
 *   prepare: (roots: THREE.Object3D | THREE.Object3D[], options?: object) => Promise<{ textures: number, geometries: number, bytes: number }>,
 *   reveal: (roots: THREE.Object3D | THREE.Object3D[], options?: object) => { done: Promise<void>, cancel: () => void, finish: () => void },
 *   markUploaded: (resource: THREE.BufferGeometry | THREE.Texture) => void,
 *   isUploaded: (resource: THREE.BufferGeometry | THREE.Texture) => boolean,
 *   dispose: () => void,
 * }}
 */
export function createPreShow({
  renderer,
  scene,
  camera,
  target = () => null,
  handOver = null,
  painted = nextFrame,
  layer = RENDER_LAYERS.warmDraw,
  maxBytesPerFrame = DEFAULT_BYTES_PER_FRAME,
  maxMeshesPerFrame = DEFAULT_MESHES_PER_FRAME,
  maxTexturesPerFrame = DEFAULT_TEXTURES_PER_FRAME,
  shadowBatchSize = DEFAULT_SHADOW_BATCH_SIZE,
}) {
  const warmMask = 1 << layer;
  const uploadedGeometries = new WeakSet();
  const uploadedTextures = new WeakSet();
  const warmedPipelines = new Set();
  const compiledStandalone = new WeakSet();

  // Scratch resources reused across uploads to keep steady-state allocations at zero.
  const hiddenAncestors = [];
  const sceneLights = [];
  const lightMasks = [];
  const drawIntoPixel = createPixelDrawer(renderer);
  let scratchTarget = null;
  let scratchFormatKey = '';
  let scratchScene = null;
  let scratchCamera = null;
  let scratchMaterial = null;
  let scratchMesh = null;

  const shadows = createShadowReveal({ painted, batchSize: shadowBatchSize });
  const fence = createGpuFence(renderer);
  const hasRoomFor = (bytes, didWork, byteBudget, bytesThisFrame) => hasUploadRoom(handOver, bytes, didWork, byteBudget, bytesThisFrame);

  function ensureScratchTarget() {
    const live = target?.() ?? null;
    const desc = live
      ? describeRenderTargetFormat(live)
      : describeRenderTargetFormat(null, { type: THREE.UnsignedByteType, format: THREE.RGBAFormat, depthBuffer: true });
    const samples = live?.samples ?? 0;
    const key = `${desc.key}:s${samples}`;
    if (scratchTarget && scratchFormatKey === key) return scratchTarget;
    scratchTarget?.dispose();
    scratchTarget = createMatchingRenderTarget(1, 1, desc, { samples });
    scratchFormatKey = key;
    return scratchTarget;
  }

  function ensureStandaloneRig() {
    if (scratchScene) return;
    scratchScene = new THREE.Scene();
    scratchCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    // RawShaderMaterial shares one fixed program key across every geometry attribute layout (colors, UVs, normals,
    // tangents) and render target, so pure VBO uploads never trigger per-layout shader compiles or getProgramInfoLog().
    scratchMaterial = new THREE.RawShaderMaterial({
      vertexShader: 'void main(){gl_Position=vec4(0.0);}',
      fragmentShader: 'precision lowp float;void main(){gl_FragColor=vec4(0.0);}',
    });
    scratchMesh = new THREE.Mesh(new THREE.BufferGeometry(), scratchMaterial);
    scratchMesh.frustumCulled = false;
    scratchScene.add(scratchMesh);
  }

  function uploadAttachedMesh(mesh, drawCount) {
    const geometry = mesh.geometry;
    const prevStart = geometry.drawRange.start;
    const prevCount = geometry.drawRange.count;
    const prevVisible = mesh.visible;
    const prevCulled = mesh.frustumCulled;
    const prevCast = mesh.castShadow;
    const prevMask = mesh.layers.mask;
    const prevCameraMask = camera.layers.mask;

    hiddenAncestors.length = 0;
    for (let parent = mesh.parent; parent; parent = parent.parent) {
      if (parent.visible === false) {
        hiddenAncestors.push(parent);
        parent.visible = true;
      }
      if (parent === scene) break;
    }

    sceneLights.length = 0;
    lightMasks.length = 0;
    scene.traverseVisible(object => {
      if (object.isLight && object.layers.test(camera.layers)) {
        sceneLights.push(object);
        lightMasks.push(object.layers.mask);
      }
    });

    const uploadTarget = ensureScratchTarget();
    const prevMatrixAuto = scene.matrixWorldAutoUpdate;
    try {
      for (let i = 0; i < sceneLights.length; i++) sceneLights[i].layers.mask |= warmMask;
      camera.layers.mask = warmMask;
      mesh.layers.mask |= warmMask;
      mesh.visible = true;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.updateWorldMatrix(true, false);
      scene.matrixWorldAutoUpdate = false;
      geometry.setDrawRange(0, drawCount);
      drawIntoPixel(uploadTarget, () => renderer.render(scene, camera));
    } finally {
      scene.matrixWorldAutoUpdate = prevMatrixAuto;
      geometry.setDrawRange(prevStart, prevCount);
      mesh.visible = prevVisible;
      mesh.frustumCulled = prevCulled;
      mesh.castShadow = prevCast;
      mesh.layers.mask = prevMask;
      camera.layers.mask = prevCameraMask;
      for (let i = 0; i < sceneLights.length; i++) sceneLights[i].layers.mask = lightMasks[i];
      for (let i = 0; i < hiddenAncestors.length; i++) hiddenAncestors[i].visible = false;
      hiddenAncestors.length = 0;
      sceneLights.length = 0;
      lightMasks.length = 0;
    }
  }

  async function uploadStandaloneGeometry(geometry, material, signal) {
    ensureStandaloneRig();
    const prevStart = geometry.drawRange.start;
    const prevCount = geometry.drawRange.count;
    const uploadTarget = ensureScratchTarget();
    const prevGeometry = scratchMesh.geometry;
    const prevMaterial = scratchMesh.material;
    const activeMaterial = material || scratchMaterial;
    try {
      scratchMesh.geometry = geometry;
      scratchMesh.material = activeMaterial;
      // Compile the throwaway scratch material asynchronously off the main thread once so its first VBO upload
      // never blocks in synchronous gl.getProgramInfoLog() behind other parallel shader compiles.
      if (!compiledStandalone.has(activeMaterial)) {
        compiledStandalone.add(activeMaterial);
        await compileOnTarget(renderer, uploadTarget, scratchScene, scratchCamera);
        signal?.throwIfAborted();
        scratchMesh.geometry = geometry;
        scratchMesh.material = activeMaterial;
      }
      geometry.setDrawRange(0, 0);
      drawIntoPixel(uploadTarget, () => renderer.render(scratchScene, scratchCamera));
    } finally {
      geometry.setDrawRange(prevStart, prevCount);
      scratchMesh.geometry = prevGeometry;
      scratchMesh.material = prevMaterial;
    }
  }

  function collectGeometryItems(roots, extraGeometries, fallbackMaterial) {
    const items = [];
    const seen = new Set();
    const rootList = normalizeArray(roots);
    for (let i = 0; i < rootList.length; i++) {
      rootList[i]?.traverse(object => {
        if (!(object.isMesh || object.isPoints || object.isLine)) return;
        const geometry = object.geometry;
        if (!geometry?.attributes?.position?.count || seen.has(geometry) || uploadedGeometries.has(geometry)) return;
        if (!object.material || object.material.visible === false) return;
        seen.add(geometry);
        items.push({
          geometry,
          mesh: object,
          attached: isDescendantOf(object, scene),
          material: object.material,
        });
      });
    }
    for (let i = 0; i < extraGeometries.length; i++) {
      const geometry = extraGeometries[i];
      if (!geometry?.attributes?.position?.count || seen.has(geometry) || uploadedGeometries.has(geometry)) continue;
      seen.add(geometry);
      items.push({ geometry, mesh: null, attached: false, material: fallbackMaterial });
    }
    return items;
  }

  /**
   * Upload a hidden or newly built subtree's textures and vertex buffers to the GPU across frames.
   *
   * @param {THREE.Object3D | THREE.Object3D[]} roots Subtree root or roots to pre-upload.
   * @param {object} [options]
   * @param {THREE.Texture[]} [options.textures=[]] Extra textures (e.g. `onBeforeCompile` uniforms) to initialize via `renderer.initTexture`.
   * @param {THREE.BufferGeometry[]} [options.geometries=[]] Standalone geometries not currently mounted on a mesh in `roots`.
   * @param {THREE.Material} [options.material] Optional material for standalone `geometries`.
   * @param {number} [options.bytesPerFrame] Per-frame upload byte budget override.
   * @param {number} [options.meshesPerFrame] Per-frame mesh upload count override.
   * @param {number} [options.texturesPerFrame] Per-frame texture upload count override.
   * @param {boolean} [options.warmPipelines=true] Draw one triangle of the first representative per `(format, material, layout)` into the 1x1 scratch target to materialize its native pipeline state.
   * @param {AbortSignal} [options.signal] Optional abort signal cancelling remaining work between frames.
   * @returns {Promise<{ textures: number, geometries: number, bytes: number }>} Counts of resources uploaded in this call.
   */
  async function prepare(
    roots,
    {
      textures: extraTextures = [],
      geometries: extraGeometries = [],
      material: fallbackMaterial = null,
      bytesPerFrame,
      meshesPerFrame = maxMeshesPerFrame,
      texturesPerFrame = maxTexturesPerFrame,
      warmPipelines = true,
      signal,
    } = {},
  ) {
    signal?.throwIfAborted();
    const byteBudget = bytesPerFrame > 0 ? bytesPerFrame : maxBytesPerFrame;
    let uploadedTexCount = 0;
    let uploadedGeoCount = 0;
    let uploadedBytes = 0;
    let bytesThisFrame = 0;
    let texturesThisFrame = 0;
    let meshesThisFrame = 0;

    const resetFrame = () => {
      bytesThisFrame = texturesThisFrame = meshesThisFrame = 0;
    };
    const yieldFrame = () => fence.drain(painted, signal, resetFrame);
    const waitForSharedRoom = () => fence.waitSharedRoom(handOver, yieldFrame);
    const frameAtLimit = () => (handOver?.frameFull ? handOver.frameFull() : bytesThisFrame >= byteBudget);
    const fenceThreshold = Math.max(1, byteBudget * 0.25);

    try {
      // Phase 1: initialize textures (including mipmaps) before meshes bind them.
      const textures = collectSubtreeTextures(roots, extraTextures);
      for (let i = 0; i < textures.length; i++) {
        signal?.throwIfAborted();
        const tex = textures[i];
        if (uploadedTextures.has(tex) || !textureHasData(tex)) continue;
        const bytes = textureByteSize(tex);
        const didWork = texturesThisFrame > 0 || meshesThisFrame > 0;
        if (!didWork) await waitForSharedRoom();
        if (texturesThisFrame >= texturesPerFrame || !hasRoomFor(bytes, didWork, byteBudget, bytesThisFrame)) await yieldFrame();
        renderer.initTexture(tex);
        uploadedTextures.add(tex);
        uploadedTexCount++;
        uploadedBytes += bytes;
        bytesThisFrame += bytes;
        texturesThisFrame++;
        handOver?.countHanded?.(bytes);
        if (bytes >= fenceThreshold) fence.mark();
        if (texturesThisFrame >= texturesPerFrame || frameAtLimit()) await yieldFrame();
      }

      // Phase 2: upload each geometry's VBOs (and trigger any onUpload release callbacks) in paced frames.
      const items = collectGeometryItems(roots, extraGeometries, fallbackMaterial);
      for (let i = 0; i < items.length; i++) {
        signal?.throwIfAborted();
        const item = items[i];
        if (uploadedGeometries.has(item.geometry)) continue;
        const bytes = geometryByteSize(item.geometry);
        const didWork = meshesThisFrame > 0 || texturesThisFrame > 0;
        if (!didWork) await waitForSharedRoom();
        if ((didWork && meshesThisFrame >= meshesPerFrame) || !hasRoomFor(bytes, didWork, byteBudget, bytesThisFrame)) {
          await yieldFrame();
        }
        // Compute the bounding sphere before VBO upload triggers any onUpload(releaseArray) callback,
        // because Three.js may call computeBoundingSphere() after objects.update() frees position.array.
        if (!item.geometry.boundingSphere && item.geometry.attributes.position?.array) {
          item.geometry.computeBoundingSphere();
        }
        let drawCount = 0;
        // Only warm a mesh's live pipeline into the offscreen 1x1 scratch target when the live scene also renders
        // into a WebGLRenderTarget. When target() is null (direct-to-screen rendering), drawing into an offscreen RT
        // misses the default-framebuffer shader variant (tone mapping / color space) and compiles a wasted program.
        if (warmPipelines && item.attached && item.mesh && target?.()) {
          ensureScratchTarget();
          const key = `${scratchFormatKey}|${materialKey(item.material)}|${vertexLayoutKey(item.geometry, item.mesh)}`;
          if (!warmedPipelines.has(key)) {
            warmedPipelines.add(key);
            const vertexCount = item.geometry.index ? item.geometry.index.count : item.geometry.attributes.position.count;
            drawCount = Math.min(3, vertexCount);
          }
        }
        if (drawCount > 0) {
          uploadAttachedMesh(item.mesh, drawCount);
        } else {
          // Pure VBO uploads run in the single-object scratch scene to avoid traversing the live scene graph;
          // Three's geometries.update still uploads every attribute on the geometry and runs onUpload callbacks.
          // Always use the shared RawShaderMaterial for meshes (even unattached scene-only subtrees) so we never
          // compile a zero-light offscreen variant of a real PBR/custom material inside the scratch scene.
          await uploadStandaloneGeometry(item.geometry, item.mesh ? null : item.material, signal);
        }
        uploadedGeometries.add(item.geometry);
        uploadedGeoCount++;
        uploadedBytes += bytes;
        bytesThisFrame += bytes;
        meshesThisFrame++;
        handOver?.countHanded?.(bytes);
        if (drawCount > 0 || bytes >= fenceThreshold) fence.mark();
        const morePending = i + 1 < items.length;
        if (morePending && (drawCount > 0 || meshesThisFrame >= meshesPerFrame || frameAtLimit())) {
          await yieldFrame();
        }
      }

      return { textures: uploadedTexCount, geometries: uploadedGeoCount, bytes: uploadedBytes };
    } finally {
      fence.drop();
    }
  }

  const reveal = shadows.reveal;

  function markUploaded(resource) {
    if (!resource) return;
    if (resource.isBufferGeometry) uploadedGeometries.add(resource);
    else if (resource.isTexture) uploadedTextures.add(resource);
  }

  function isUploaded(resource) {
    if (!resource) return false;
    if (resource.isBufferGeometry) return uploadedGeometries.has(resource);
    if (resource.isTexture) return uploadedTextures.has(resource);
    return false;
  }

  function dispose() {
    fence.drop();
    shadows.finishAll();
    scratchTarget?.dispose();
    scratchTarget = null;
    scratchFormatKey = '';
    scratchMesh?.geometry?.dispose();
    scratchMaterial?.dispose();
    scratchScene = scratchCamera = scratchMaterial = scratchMesh = null;
    warmedPipelines.clear();
  }

  return { prepare, reveal, markUploaded, isUploaded, dispose };
}
