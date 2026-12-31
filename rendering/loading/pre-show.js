/**
 * Paced GPU pre-upload and shadow-reveal helpers for hidden or newly arriving subtrees.
 *
 * Spreads texture uploads (`renderer.initTexture`), vertex-buffer uploads (`gl.bufferData` +
 * `onUpload` CPU-array release; a geometry over a frame's share by ranges, `upload-ranges.js`), optional native pipeline warm-up (1x1 scissored draw into a
 * format-matched offscreen target), and shadow-caster activation across frames so showing a
 * complex object or streamed region does not stall a frame.
 *
 * ```js
 * const preShow = createPreShow({ renderer, scene, camera });
 * ```
 *
 * @level part
 * @need a house raised while somebody walks by, with no frame lost to it
 * @module
 */

import * as THREE from 'three';
import { RENDER_LAYERS } from '../gpu/context.js';
import { compileOnTarget, createPixelDrawer, vertexLayoutKey } from '../gpu/pixel-draw.js';
import { createGpuFence, hasUploadRoom } from '../gpu/gpu-fence.js';
import { createShadowReveal } from './shadow-reveal.js';
import { createUploadRanges } from '../gpu/upload-ranges.js';
import { createMatchingRenderTarget, describeRenderTargetFormat } from '../gpu/target-format.js';
import {
  collectGeometryItems,
  collectSubtreeTextures,
  geometryByteSize,
  isDescendantOf,
  materialKey,
  normalizeArray,
  textureByteSize,
  textureHasData,
  watchWaiting,
} from './pre-show-collect.js';
import { nextFrame } from '../../runtime/frames/frame-yield.js';

const DEFAULT_BYTES_PER_FRAME = 4e6;
const DEFAULT_MESHES_PER_FRAME = 2;
const DEFAULT_TEXTURES_PER_FRAME = 1;
const DEFAULT_SHADOW_BATCH_SIZE = 2;

/**
 * Create a paced GPU pre-show coordinator bound to one renderer and scene: uploads textures and
 * vertex buffers across frames within a shared byte budget, warms native pipelines in 1x1 format-
 * matched scratch targets, and staggers `castShadow` enablement on reveal.
 *
 * @param {object} options Renderer, scene, camera, target/passTargets getters, handOver budget, and per-frame caps.
 * @param {() => Promise<void>} [options.painted] Waits until the next frame has been drawn.
 * @param {number} [options.layer] The camera layer the stand-ins are drawn on.
 * @param {number} [options.maxBytesPerFrame] Bytes sent to the card in a frame, at most.
 * @param {number} [options.maxMeshesPerFrame] Meshes made ready in a frame, at most.
 * @param {number} [options.maxTexturesPerFrame] Textures sent in a frame, at most.
 * @param {number} [options.shadowBatchSize] Meshes that begin to cast a shadow in one frame.
 * @returns {object} `prepare` (its promise is kept when all is on the card), `reveal`, `warm`, `markUploaded`, `isUploaded` and
 *   `dispose`.
 */
export function createPreShow({
  renderer,
  scene,
  camera,
  target = () => null,
  passTargets = () => [],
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
  let warmedStandalone = false;

  // Scratch resources reused across uploads to keep steady-state allocations at zero.
  const hiddenAncestors = [];
  const sceneLights = [];
  const lightMasks = [];
  const drawIntoPixel = createPixelDrawer(renderer);
  let scratchTarget = null;
  let scratchFormatKey = '';
  const passScratch = new Map(); // format key -> 1x1 target matching one of passTargets()
  const warmInto = [];
  let scratchScene = null;
  let scratchCamera = null;
  let scratchMaterial = null;
  let scratchMesh = null;

  const shadows = createShadowReveal({ painted, batchSize: shadowBatchSize });
  const fence = createGpuFence(renderer);
  const ranges = createUploadRanges(typeof renderer.getContext === 'function' ? renderer.getContext() : null);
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

  const formatKeyOf = live => {
    const desc = describeRenderTargetFormat(live);
    return { desc, samples: live.samples ?? 0, key: `${desc.key}:s${live.samples ?? 0}` };
  };

  // The 1x1 targets, each with its format key, that a mesh's pipelines are warmed into: the scene target's (only when the
  // scene draws into a target: a straight-to-screen draw has its own program variant) and one per other pass target format.
  function warmTargets() {
    warmInto.length = 0;
    if (target?.()) warmInto.push({ rt: ensureScratchTarget(), key: scratchFormatKey });
    const others = passTargets?.() ?? [];
    for (let i = 0; i < others.length; i++) {
      const live = others[i];
      if (!live) continue;
      const { desc, samples, key } = formatKeyOf(live);
      if (warmInto.some(t => t.key === key)) continue;
      let rt = passScratch.get(key);
      if (!rt) passScratch.set(key, (rt = createMatchingRenderTarget(1, 1, desc, { samples })));
      warmInto.push({ rt, key });
    }
    return warmInto;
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
    const dummyGeo = new THREE.BufferGeometry();
    dummyGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(9), 3));
    scratchMesh = new THREE.Mesh(dummyGeo, scratchMaterial);
    scratchMesh.frustumCulled = false;
    scratchScene.add(scratchMesh);
  }

  // Compiles and warms the standalone VBO-upload RawShaderMaterial into the 1x1 scratch target behind the loading bar,
  // so the first streamed geometry upload in flight never triggers a late shader compile or pipeline build.
  // Pass `compileOnly: true` during early loading steps to compile asynchronously without issuing a mid-compile draw,
  // then call `warm()` again once scene compiles finish to execute the 1x1 scratch draw once.
  async function warm(signal, { beforeDraw = null, compileOnly = false } = {}) {
    ensureStandaloneRig();
    const uploadTarget = ensureScratchTarget();
    if (!compiledStandalone.has(scratchMaterial)) {
      compiledStandalone.add(scratchMaterial);
      await compileOnTarget(renderer, uploadTarget, scratchScene, scratchCamera);
      signal?.throwIfAborted();
    }
    if (compileOnly || warmedStandalone) return;
    if (beforeDraw) {
      await beforeDraw;
      signal?.throwIfAborted();
    }
    warmedStandalone = true;
    drawIntoPixel(uploadTarget, () => renderer.render(scratchScene, scratchCamera));
  }

  function uploadAttachedMesh(mesh, drawCount, into, send) {
    const geometry = mesh.geometry;
    const prevStart = geometry.drawRange.start;
    const prevCount = geometry.drawRange.count;
    const prevVisible = mesh.visible;
    const prevInstCount = mesh.isInstancedMesh ? mesh.count : 0;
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

    const prevMatrixAuto = scene.matrixWorldAutoUpdate;
    try {
      for (let i = 0; i < sceneLights.length; i++) sceneLights[i].layers.mask |= warmMask;
      camera.layers.mask = warmMask;
      mesh.layers.mask |= warmMask;
      mesh.visible = true;
      if (mesh.isInstancedMesh && mesh.count === 0 && mesh.userData?.warmWhenEmpty) mesh.count = 1;
      mesh.frustumCulled = false;
      mesh.castShadow = false;
      mesh.updateWorldMatrix(true, false);
      scene.matrixWorldAutoUpdate = false;
      geometry.setDrawRange(0, drawCount);
      send(() => drawIntoPixel(into, () => renderer.render(scene, camera)));
    } finally {
      scene.matrixWorldAutoUpdate = prevMatrixAuto;
      geometry.setDrawRange(prevStart, prevCount);
      mesh.visible = prevVisible;
      if (mesh.isInstancedMesh) mesh.count = prevInstCount;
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

  async function uploadStandaloneGeometry(geometry, material, signal, send) {
    ensureStandaloneRig();
    const prevStart = geometry.drawRange.start;
    const prevCount = geometry.drawRange.count;
    const uploadTarget = ensureScratchTarget();
    const prevGeometry = scratchMesh.geometry;
    const prevMaterial = scratchMesh.material;
    const activeMaterial = material || scratchMaterial;
    try {
      scratchMesh.geometry = geometry;
      scratchMesh.updateMorphTargets(); // a geometry with shapes to change between is sent with a weight for each, or not at all
      scratchMesh.material = activeMaterial;
      // Compile the throwaway scratch material asynchronously off the main thread once so its first VBO upload
      // never blocks in synchronous gl.getProgramInfoLog() behind other parallel shader compiles.
      if (!compiledStandalone.has(activeMaterial)) {
        compiledStandalone.add(activeMaterial);
        await compileOnTarget(renderer, uploadTarget, scratchScene, scratchCamera);
        signal?.throwIfAborted();
        scratchMesh.geometry = geometry;
        scratchMesh.updateMorphTargets();
        scratchMesh.material = activeMaterial;
      }
      geometry.setDrawRange(0, 0);
      send(() => drawIntoPixel(uploadTarget, () => renderer.render(scratchScene, scratchCamera)));
    } finally {
      geometry.setDrawRange(prevStart, prevCount);
      scratchMesh.geometry = prevGeometry;
      scratchMesh.material = prevMaterial;
    }
  }

  /**
   * Upload a hidden or newly built subtree's textures and vertex buffers to the GPU across frames.
   *
   * @param {THREE.Object3D | THREE.Object3D[]} roots Subtree root or roots to pre-upload.
   * @param {object} [options]
   * @param {THREE.Texture[]} [options.textures=[]] Extra textures (e.g. `onBeforeCompile` uniforms) to initialize via `renderer.initTexture`.
   * @param {THREE.BufferGeometry[]} [options.geometries=[]] Standalone geometries not currently mounted on a mesh in `roots`.
   * @param {Array<{ step: (maxBytes: number) => number, done: () => boolean, onDone?: () => void }>} [options.uploads=[]]
   *   Custom incremental GPU buffer upload tasks (such as streamed batch pieces) paced through the shared byte budget and GPU fence.
   * @param {THREE.Material} [options.material] Optional material for standalone `geometries`.
   * @param {number} [options.bytesPerFrame] Per-frame upload byte budget override.
   * @param {number} [options.meshesPerFrame] Per-frame mesh upload count override.
   * @param {number} [options.texturesPerFrame] Per-frame texture upload count override.
   * @param {boolean} [options.warmPipelines=true] Draw one triangle of the first representative per `(format, material, layout)` into the 1x1 scratch target to materialize its native pipeline state.
   * @param {THREE.Object3D} [options.lendTo] An object in the scene the roots will join once shown. A root not yet in the scene is
   *   lent to it, hidden, while it is prepared, so its meshes' native pipelines are warmed under the scene's own lights as an
   *   attached mesh's are; it is taken out again, its visibility as it was, before this returns. Without it a detached root's
   *   meshes only upload their buffers, and the frame that first shows them builds every one of their pipelines at once.
   * @param {AbortSignal} [options.signal] Optional abort signal cancelling remaining work between frames.
   * @returns {Promise<{ textures: number, geometries: number, bytes: number }>} Counts of resources uploaded in this call.
   */
  async function prepare(
    roots,
    {
      textures: extraTextures = [],
      geometries: extraGeometries = [],
      uploads = [],
      material: fallbackMaterial = null,
      bytesPerFrame,
      meshesPerFrame = maxMeshesPerFrame,
      texturesPerFrame = maxTexturesPerFrame,
      warmPipelines = true,
      lendTo = null,
      signal,
    } = {},
  ) {
    signal?.throwIfAborted();
    const lent = [];
    if (lendTo && isDescendantOf(lendTo, scene)) {
      const rootList = normalizeArray(roots);
      for (let i = 0; i < rootList.length; i++) {
        const root = rootList[i];
        if (!root || root.parent || isDescendantOf(root, scene)) continue;
        lent.push({ root, visible: root.visible });
        root.visible = false;
        lendTo.add(root);
      }
    }
    const waiting = watchWaiting(roots, extraGeometries);
    const byteBudget = bytesPerFrame > 0 ? bytesPerFrame : maxBytesPerFrame;
    let uploadedTexCount = 0,
      uploadedGeoCount = 0,
      uploadedBytes = 0,
      bytesThisFrame = 0,
      texturesThisFrame = 0,
      meshesThisFrame = 0;

    const resetFrame = () => (bytesThisFrame = texturesThisFrame = meshesThisFrame = 0);
    // Before the render loop runs frameDrawn, nextShare(painted) resets handed only when no render ran during the paint.
    const waitPaint = handOver?.nextShare ? () => handOver.nextShare(painted) : painted;
    const yieldFrame = () => fence.drain(waitPaint, signal, resetFrame);
    const waitForSharedRoom = () => fence.waitSharedRoom(handOver, yieldFrame);
    const frameAtLimit = () => (handOver?.frameFull ? handOver.frameFull() : bytesThisFrame >= byteBudget);
    const fenceThreshold = Math.max(1, byteBudget * 0.25);
    const splitAbove = handOver?.frameShare ? Math.min(byteBudget, handOver.frameShare()) : byteBudget;
    const roomNow = () => (handOver?.shareLeft ? Math.min(byteBudget - bytesThisFrame, handOver.shareLeft()) : byteBudget - bytesThisFrame);
    // Writes an incremental upload task's bytes a frame's room at a time; false when a step could write nothing.
    const runUpload = async task => {
      while (!task.done()) {
        signal?.throwIfAborted();
        const didWork = texturesThisFrame > 0 || meshesThisFrame > 0 || bytesThisFrame > 0;
        if (!didWork) await waitForSharedRoom();
        if (didWork && (roomNow() <= 0 || frameAtLimit())) await yieldFrame();
        // Fall back to byteBudget if a custom handOver without nextShare stayed full across waitForSharedRoom.
        const available = roomNow();
        const slice = available > 0 ? available : !handOver?.nextShare && bytesThisFrame === 0 ? byteBudget : 1;
        const wrote = task.step(slice);
        if (wrote > 0) {
          uploadedBytes += wrote;
          bytesThisFrame += wrote;
          handOver?.countHanded?.(wrote);
          if (wrote >= fenceThreshold) fence.mark();
        }
        if (!task.done()) {
          if (wrote <= 0) return false;
          await yieldFrame();
        } else if (bytesThisFrame >= byteBudget || frameAtLimit()) await yieldFrame();
      }
      return true;
    };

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
      const items = collectGeometryItems(roots, extraGeometries, fallbackMaterial, scene, uploadedGeometries);
      for (let i = 0; i < items.length; i++) {
        signal?.throwIfAborted();
        const item = items[i];
        if (uploadedGeometries.has(item.geometry) || waiting.isGone(item.geometry)) continue;
        const size = geometryByteSize(item.geometry);
        const ranged = ranges.available && size > splitAbove && !item.shown;
        const bytes = ranged ? 0 : size; // a ranged geometry's draw allocates its buffers; its bytes are counted as written
        const didWork = meshesThisFrame > 0 || texturesThisFrame > 0;
        if (!didWork) await waitForSharedRoom();
        if ((didWork && meshesThisFrame >= meshesPerFrame) || !hasRoomFor(bytes, didWork, byteBudget, bytesThisFrame)) {
          await yieldFrame();
        }
        if (!item.geometry.attributes.position || waiting.isGone(item.geometry)) continue; // let go by its owner while this waited
        // Compute the bounding sphere before VBO upload triggers any onUpload(releaseArray) callback,
        // because Three.js may call computeBoundingSphere() after objects.update() frees position.array.
        if (!item.geometry.boundingSphere && item.geometry.attributes.position?.array) {
          item.geometry.computeBoundingSphere();
        }
        let drawCount = 0;
        let task = null;
        const send = draw => {
          if (waiting.isGone(item.geometry)) return;
          if (ranged && !task) task = ranges.begin(item.geometry, draw);
          else draw();
        };
        // Only warm a mesh's live pipeline into the offscreen 1x1 scratch target when the live scene also renders
        // into a WebGLRenderTarget. When target() is null (direct-to-screen rendering), drawing into an offscreen RT
        // misses the default-framebuffer shader variant (tone mapping / color space) and compiles a wasted program.
        const into = [];
        if (warmPipelines && item.attached && item.mesh) {
          const pipeline = `${materialKey(item.material)}|${vertexLayoutKey(item.geometry, item.mesh)}`;
          for (const { rt: target, key } of warmTargets()) {
            if (warmedPipelines.has(`${key}|${pipeline}`)) continue;
            warmedPipelines.add(`${key}|${pipeline}`);
            into.push(target);
          }
          if (into.length) {
            const vertexCount = item.geometry.index ? item.geometry.index.count : item.geometry.attributes.position.count;
            drawCount = Math.min(3, vertexCount);
          }
        }
        if (drawCount > 0) {
          // Warm at most one render-target pipeline per frame so multi-target builds (main + mirror) never stack in one frame.
          for (let t = 0; t < into.length; t++) {
            if (t > 0) {
              fence.mark();
              await yieldFrame();
            }
            uploadAttachedMesh(item.mesh, drawCount, into[t], send);
          }
        } else {
          // Pure VBO uploads run in the single-object scratch scene to avoid traversing the live scene graph;
          // Three's geometries.update still uploads every attribute on the geometry and runs onUpload callbacks.
          // Always use the shared RawShaderMaterial for meshes (even unattached scene-only subtrees) so we never
          // compile a zero-light offscreen variant of a real PBR/custom material inside the scratch scene.
          await uploadStandaloneGeometry(item.geometry, item.mesh ? null : item.material, signal, send);
        }
        if (task) {
          // Its buffers hold zeros until every range is written: an abort still writes the rest, at once.
          try {
            await runUpload(task);
          } finally {
            if (!task.done()) task.step(Infinity);
          }
        }
        if (waiting.isGone(item.geometry)) continue;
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

      // Phase 3: pace custom incremental GPU buffer uploads (e.g. staged PieceBatch pieces) through the
      // shared frame byte budget and WebGL2 GPU fence so all buffers are resident before the veil lifts.
      const sentBefore = uploadedBytes;
      for (let i = 0; i < uploads.length; i++) {
        const task = uploads[i];
        if (!task || typeof task.step !== 'function' || typeof task.done !== 'function') continue;
        await runUpload(task);
        task.onDone?.();
      }
      if (uploadedBytes > sentBefore && bytesThisFrame > 0) {
        fence.mark();
        await yieldFrame();
      }

      return { textures: uploadedTexCount, geometries: uploadedGeoCount, bytes: uploadedBytes };
    } finally {
      waiting.end();
      fence.drop();
      for (const { root, visible } of lent) {
        root.removeFromParent();
        root.visible = visible;
      }
    }
  }

  const reveal = shadows.reveal;
  const markUploaded = r => (r?.isBufferGeometry ? uploadedGeometries.add(r) : r?.isTexture ? uploadedTextures.add(r) : null);
  const isUploaded = r => (r?.isBufferGeometry ? uploadedGeometries.has(r) : r?.isTexture ? uploadedTextures.has(r) : false);

  function dispose() {
    fence.drop();
    shadows.finishAll();
    scratchTarget?.dispose();
    scratchTarget = null;
    scratchFormatKey = '';
    for (const rt of passScratch.values()) rt.dispose();
    passScratch.clear();
    scratchMesh?.geometry?.dispose();
    scratchMaterial?.dispose();
    scratchScene = scratchCamera = scratchMaterial = scratchMesh = null;
    warmedStandalone = false;
    warmedPipelines.clear();
  }

  return { prepare, reveal, warm, markUploaded, isUploaded, dispose };
}
