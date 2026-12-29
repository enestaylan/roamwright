/**
 * Offscreen 3D portrait studio for rendering character and creature headshots to cached image data
 * URLs over a soft radial studio backdrop. Preserves and restores the actor's scene parent,
 * transform, visibility, LOD flags, and renderer target/clear state cleanly.
 *
 * ```js
 * const linear = new Uint8Array(4).fill(255);
 * const seen = convertPortraitPixels(linear, 1, new Uint8ClampedArray(4)); // of one read back from the card
 * ```
 *
 * @level page
 * @need a small picture of each person's face for a page
 * @module
 */
import * as THREE from 'three';
import { compileOnTarget } from '../gpu/pixel-draw.js';

/**
 * Default radial backdrop gradient `[centreColor, edgeColor]` for studio portraits.
 * @type {readonly [string, string]}
 */
export const DEFAULT_PORTRAIT_GROUND = Object.freeze(['#d6d0c6', '#8e8984']);

/**
 * Flips WebGL bottom-up linear premultiplied RGBA pixels into top-down sRGB `Uint8ClampedArray`
 * data, returning the count of visible (`alpha > 8`) pixels.
 *
 * @param {Uint8Array} pixels Raw bottom-up WebGL readback RGBA bytes (`size * size * 4`).
 * @param {number} size Square texture side in pixels.
 * @param {Uint8ClampedArray} out Target top-down sRGB RGBA buffer (`size * size * 4`).
 * @param {object} [options]
 * @param {number} [options.exposureBoost=1.45] Linear gain before gamma encoding.
 * @param {number} [options.gamma=2.2] Display gamma exponent.
 * @returns {number} Number of pixels with `alpha > 8`.
 */
export function convertPortraitPixels(pixels, size, out, { exposureBoost = 1.45, gamma = 2.2 } = {}) {
  let lit = 0;
  const invGamma = 1 / gamma;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const src = ((size - 1 - y) * size + x) * 4;
      const dst = (y * size + x) * 4;
      const alpha = pixels[src + 3];
      if (alpha > 8) lit++;
      if (alpha) {
        for (let k = 0; k < 3; k++) {
          out[dst + k] = 255 * Math.pow(Math.min(1, (pixels[src + k] / alpha) * exposureBoost), invGamma);
        }
      }
      out[dst + 3] = alpha;
    }
  }
  return lit;
}

/**
 * Default humanoid portrait framing targeting `actor.head` in local space.
 *
 * @param {object} actor
 * @param {THREE.PerspectiveCamera} camera
 * @param {THREE.Vector3} eyeScratch
 * @param {THREE.Vector3} lookScratch
 */
function defaultFrameActor(actor, camera, eyeScratch, lookScratch) {
  eyeScratch.set(0.37, 0.03, 0.74);
  lookScratch.set(0, 0.125, 0.012);
  camera.position.copy(actor.head.localToWorld(eyeScratch));
  camera.lookAt(actor.head.localToWorld(lookScratch));
}

/**
 * Counts visible lights and shadow casters in a scene so the portrait studio can mirror its
 * shader program signature (light counts, shadow counts, fog, environment) without duplicating
 * world shader programs on first portrait open.
 *
 * @param {THREE.Scene} source
 * @param {boolean} shadowsEnabled
 * @returns {{ dir: number, dirShadow: number, hemi: number, point: number, pointShadow: number, spot: number, spotShadow: number }}
 */
function countSceneLights(source, shadowsEnabled) {
  const counts = { dir: 0, dirShadow: 0, hemi: 0, point: 0, pointShadow: 0, spot: 0, spotShadow: 0 };
  const walk = object => {
    if (!object.visible) return;
    if (object.isDirectionalLight) {
      counts.dir++;
      if (shadowsEnabled && object.castShadow) counts.dirShadow++;
    } else if (object.isHemisphereLight) {
      counts.hemi++;
    } else if (object.isPointLight) {
      counts.point++;
      if (shadowsEnabled && object.castShadow) counts.pointShadow++;
    } else if (object.isSpotLight) {
      counts.spot++;
      if (shadowsEnabled && object.castShadow) counts.spotShadow++;
    }
    const children = object.children;
    for (let i = 0; i < children.length; i++) walk(children[i]);
  };
  walk(source);
  return counts;
}

function configureZeroShadow(light, castShadow) {
  light.castShadow = castShadow;
  if (!castShadow || !light.shadow) return;
  light.shadow.intensity = 0;
  if (light.shadow.mapSize && (light.shadow.mapSize.x !== 1 || light.shadow.mapSize.y !== 1)) {
    light.shadow.mapSize.set(1, 1);
  }
}

/**
 * Creates a reusable offscreen 3D portrait studio.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active WebGL renderer.
 * @param {THREE.Scene} [options.matchScene] Optional world scene whose fog, environment, and light/shadow counts the studio mirrors with zero-contribution fillers so opening a portrait reuses already-compiled world shader programs.
 * @param {number} [options.size=168] Portrait width and height in pixels.
 * @param {number} [options.samples=4] MSAA sample count for the offscreen render target.
 * @param {readonly [string, string]} [options.ground=DEFAULT_PORTRAIT_GROUND] Radial backdrop gradient stops.
 * @param {string} [options.filter='saturate(0.72) contrast(0.94) blur(0.35px)'] Canvas 2D compositing filter.
 * @param {string} [options.format='image/webp'] Output data URL MIME type.
 * @param {number} [options.quality=0.88] Encoder quality (`0..1`).
 * @param {number} [options.minLitShare=0.04] Minimum fraction of visible pixels required to accept a portrait.
 * @param {number} [options.exposureBoost=1.45] Linear brightness boost before gamma encoding.
 * @param {number} [options.gamma=2.2] Gamma exponent.
 * @param {(actor: object, camera: THREE.PerspectiveCamera) => boolean | void} [options.frameActor] Optional custom framing hook; return `true` if handled, else falls back to `actor.head`.
 * @param {(actor: object) => void} [options.raiseActor] Optional hook ensuring `actor`'s 3D rig is built before rendering.
 * @param {object} [options.host=globalThis] Host exposing `document` and `FileReader` for asynchronous encoding.
 * @returns {{ renderPixels: (actor: object) => Uint8Array, renderPixelsAsync: (actor: object) => Promise<Uint8Array>,
 *   renderDataUrl: (actor: object) => string, renderDataUrlAsync: (actor: object) => Promise<string>,
 *   getCached: (id: string, actor: object | null) => string,
 *   getCachedAsync: (id: string, actor: object | null) => Promise<string>,
 *   clearCache: () => void, dispose: () => void }}
 */
export function createPortraitStudio({
  renderer,
  matchScene = null,
  size = 168,
  samples = 4,
  ground = DEFAULT_PORTRAIT_GROUND,
  filter = 'saturate(0.72) contrast(0.94) blur(0.35px)',
  format = 'image/webp',
  quality = 0.88,
  minLitShare = 0.04,
  exposureBoost = 1.45,
  gamma = 2.2,
  frameActor,
  raiseActor,
  host = globalThis,
}) {
  const rendered = new Map();
  const savedPos = new THREE.Vector3();
  const savedQuat = new THREE.Quaternion();
  const savedClear = new THREE.Color();
  const eyeScratch = new THREE.Vector3();
  const lookScratch = new THREE.Vector3();
  let studio = null;

  function ensureStudio() {
    if (studio) return studio;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(20, 1, 0.05, 80);
    const hemi = new THREE.HemisphereLight(0xe4e6ee, 0x4a4038, 1.7);
    const key = new THREE.DirectionalLight(0xfff0de, 2.2);
    const rim = new THREE.DirectionalLight(0xc8d8ff, 0.9);
    key.position.set(-1.3, 1.6, 2.3);
    rim.position.set(1.6, 1.3, -2);
    scene.add(hemi, key, rim);
    camera.layers.enable(1);
    studio = {
      scene,
      camera,
      key,
      rim,
      hemi,
      expFog: new THREE.FogExp2(0x000000, 0),
      linFog: new THREE.Fog(0x000000, 1e9, 1e10),
      fillers: { dir: [], hemi: [], point: [], spot: [] },
      target: new THREE.WebGLRenderTarget(size, size, { samples }),
    };
    return studio;
  }

  function ensureFillerPool(studio, key, count, factory) {
    const pool = studio.fillers[key];
    while (pool.length < count) {
      const light = factory();
      studio.scene.add(light);
      if (light.target) studio.scene.add(light.target);
      pool.push(light);
    }
    for (let i = 0; i < pool.length; i++) pool[i].visible = i < count;
    return pool;
  }

  // Mirrors matchScene's fog, environment (at zero intensity), and light/shadow counts so Three.js
  // selects the exact same compiled shader programs already warm for the world scene.
  function syncMatchScene(studio) {
    if (!matchScene) return;
    const shadowsEnabled = !!renderer.shadowMap?.enabled;
    const counts = countSceneLights(matchScene, shadowsEnabled);
    studio.scene.fog = matchScene.fog?.isFogExp2 ? studio.expFog : matchScene.fog?.isFog ? studio.linFog : null;
    studio.scene.environment = matchScene.environment ?? null;
    studio.scene.environmentIntensity = 0;

    const extraDir = Math.max(0, counts.dir - 2);
    const dirPool = ensureFillerPool(studio, 'dir', extraDir, () => new THREE.DirectionalLight(0x000000, 0));
    ensureFillerPool(studio, 'hemi', Math.max(0, counts.hemi - 1), () => new THREE.HemisphereLight(0x000000, 0x000000, 0));
    const pointPool = ensureFillerPool(studio, 'point', counts.point, () => new THREE.PointLight(0x000000, 0, 1, 2));
    const spotPool = ensureFillerPool(studio, 'spot', counts.spot, () => new THREE.SpotLight(0x000000, 0, 1));

    let dirShadowsLeft = counts.dirShadow;
    for (let i = 0; i < dirPool.length; i++) {
      const cast = i < extraDir && dirShadowsLeft > 0;
      if (cast) dirShadowsLeft--;
      configureZeroShadow(dirPool[i], cast);
    }
    configureZeroShadow(studio.key, dirShadowsLeft > 0);
    if (dirShadowsLeft > 0) dirShadowsLeft--;
    configureZeroShadow(studio.rim, dirShadowsLeft > 0);

    for (let i = 0; i < pointPool.length; i++) configureZeroShadow(pointPool[i], i < counts.pointShadow);
    for (let i = 0; i < spotPool.length; i++) configureZeroShadow(spotPool[i], i < counts.spotShadow);

    if (!shadowsEnabled) return;
    let needsShadowInit = false;
    const shadowLights = [studio.key, studio.rim, ...dirPool, ...pointPool, ...spotPool];
    for (let i = 0; i < shadowLights.length; i++) {
      const l = shadowLights[i];
      if (l.visible && l.castShadow && l.shadow && !l.shadow.map) {
        needsShadowInit = true;
        break;
      }
    }
    if (!needsShadowInit) return;
    // Allocate 1x1 shadow depth maps once on an empty studio scene so no actor depth shader compiles.
    const prevTarget = renderer.getRenderTarget();
    const prevAuto = renderer.shadowMap.autoUpdate;
    const prevNeeds = renderer.shadowMap.needsUpdate;
    renderer.shadowMap.autoUpdate = true;
    renderer.shadowMap.needsUpdate = true;
    try {
      renderer.setRenderTarget(studio.target);
      renderer.render(studio.scene, studio.camera);
    } finally {
      renderer.setRenderTarget(prevTarget);
      renderer.shadowMap.autoUpdate = prevAuto;
      renderer.shadowMap.needsUpdate = prevNeeds;
    }
  }

  function withMountedActor(studio, actor, run) {
    raiseActor?.(actor);
    const { group: group, hi: near, lo: far } = actor;
    const parent = group.parent;
    const visible = group.visible;
    savedPos.copy(group.position);
    savedQuat.copy(group.quaternion);
    const showHi = near?.visible;
    const showLo = far?.visible;
    try {
      studio.scene.add(group);
      group.visible = true;
      group.position.set(0, 0, 0);
      group.quaternion.identity();
      if (near) near.visible = true;
      if (far) far.visible = false;
      group.updateMatrixWorld(true);
      if (!frameActor?.(actor, studio.camera)) defaultFrameActor(actor, studio.camera, eyeScratch, lookScratch);
      return run();
    } finally {
      if (parent) parent.add(group);
      else studio.scene.remove(group);
      group.visible = visible;
      group.position.copy(savedPos);
      group.quaternion.copy(savedQuat);
      if (near) near.visible = showHi;
      if (far) far.visible = showLo;
      group.updateMatrixWorld(true);
    }
  }

  function drawPortrait(actor, read) {
    const studio = ensureStudio();
    syncMatchScene(studio);
    const previousTarget = renderer.getRenderTarget();
    renderer.getClearColor(savedClear);
    const alpha = renderer.getClearAlpha();
    const hadShadowMap = !!renderer.shadowMap;
    const prevAuto = hadShadowMap ? renderer.shadowMap.autoUpdate : false;
    const prevNeeds = hadShadowMap ? renderer.shadowMap.needsUpdate : false;

    try {
      if (hadShadowMap && matchScene) {
        renderer.shadowMap.autoUpdate = false;
        renderer.shadowMap.needsUpdate = false;
      }
      return withMountedActor(studio, actor, () => {
        renderer.setRenderTarget(studio.target);
        renderer.setClearColor(0x000000, 0);
        renderer.clear();
        renderer.render(studio.scene, studio.camera);
        // Enqueue the copy while the target is bound. Restore the world before waiting on the GPU.
        return read(studio.target, new Uint8Array(size * size * 4));
      });
    } finally {
      renderer.setRenderTarget(previousTarget);
      renderer.setClearColor(savedClear, alpha);
      if (hadShadowMap && matchScene) {
        renderer.shadowMap.autoUpdate = prevAuto;
        renderer.shadowMap.needsUpdate = prevNeeds;
      }
    }
  }

  function renderPixels(actor) {
    return drawPortrait(actor, (target, pixels) => {
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
      return pixels;
    });
  }

  async function renderPixelsAsync(actor) {
    const studio = ensureStudio();
    syncMatchScene(studio);
    if (typeof renderer.compileAsync === 'function') {
      // Kick off parallel compilation synchronously while the actor is mounted, then immediately
      // restore the actor to its parent before awaiting completion so world frames stay intact.
      const pending = withMountedActor(studio, actor, () => compileOnTarget(renderer, studio.target, studio.scene, studio.camera));
      await pending;
    }
    return drawPortrait(actor, (target, pixels) => renderer.readRenderTargetPixelsAsync(target, 0, 0, size, size, pixels));
  }

  function portraitCanvas(pixels) {
    const canvas = host.document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const image = ctx.createImageData(size, size);
    const lit = convertPortraitPixels(pixels, size, image.data, { exposureBoost, gamma });
    if (lit <= size * size * minLitShare) return null;
    ctx.putImageData(image, 0, 0);
    return compositeOnGround(canvas);
  }

  function compositeOnGround(figureCanvas) {
    const canvas = host.document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const grad = ctx.createRadialGradient(size * 0.42, size * 0.36, size * 0.06, size * 0.5, size * 0.5, size * 0.74);
    grad.addColorStop(0, ground[0]);
    grad.addColorStop(1, ground[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    if (filter) ctx.filter = filter;
    ctx.drawImage(figureCanvas, 0, 0);
    return canvas;
  }

  function renderDataUrl(actor) {
    return portraitCanvas(renderPixels(actor))?.toDataURL(format, quality) ?? '';
  }

  async function renderDataUrlAsync(actor) {
    const canvas = portraitCanvas(await renderPixelsAsync(actor));
    if (!canvas) return '';
    // Keep the cache self-contained without a synchronous canvas readback or a live object URL.
    const blob = await new Promise(resolve => canvas.toBlob(resolve, format, quality));
    if (!blob) return '';
    return new Promise((resolve, reject) => {
      const reader = new host.FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  function getCached(id, actor) {
    if (rendered.has(id)) return rendered.get(id);
    if (!actor) return '';
    try {
      const url = renderDataUrl(actor);
      if (url) rendered.set(id, url);
      return url;
    } catch {
      return '';
    }
  }

  async function getCachedAsync(id, actor) {
    if (rendered.has(id)) return rendered.get(id);
    if (!actor) return '';
    try {
      const url = await renderDataUrlAsync(actor);
      if (url) rendered.set(id, url);
      return url;
    } catch {
      return '';
    }
  }

  function dispose() {
    if (studio) {
      studio.key.shadow?.dispose();
      studio.rim.shadow?.dispose();
      for (const pool of Object.values(studio.fillers)) {
        for (let i = 0; i < pool.length; i++) pool[i].shadow?.dispose();
      }
      studio.target?.dispose();
    }
    studio = null;
    rendered.clear();
  }

  return {
    renderPixels,
    renderPixelsAsync,
    renderDataUrl,
    renderDataUrlAsync,
    getCached,
    getCachedAsync,
    clearCache: () => rendered.clear(),
    dispose,
  };
}
