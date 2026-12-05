/**
 * Offscreen 3D portrait studio for rendering character and creature headshots to cached image data
 * URLs over a soft radial studio backdrop. Preserves and restores the actor's scene parent,
 * transform, visibility, LOD flags, and renderer target/clear state cleanly.
 * @module
 */
import * as THREE from 'three';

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
 * Creates a reusable offscreen 3D portrait studio.
 *
 * @param {object} options
 * @param {THREE.WebGLRenderer} options.renderer Active WebGL renderer.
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
 * @param {object} [options.host=globalThis] Host exposing `document`.
 * @returns {{ renderPixels: (actor: object) => Uint8Array, renderDataUrl: (actor: object) => string,
 *   getCached: (id: string, actor: object | null) => string, clearCache: () => void, dispose: () => void }}
 */
export function createPortraitStudio({
  renderer,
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
    const key = new THREE.DirectionalLight(0xfff0de, 2.2);
    const rim = new THREE.DirectionalLight(0xc8d8ff, 0.9);
    key.position.set(-1.3, 1.6, 2.3);
    rim.position.set(1.6, 1.3, -2);
    scene.add(new THREE.HemisphereLight(0xe4e6ee, 0x4a4038, 1.7), key, rim);
    camera.layers.enable(1);
    studio = { scene, camera, target: new THREE.WebGLRenderTarget(size, size, { samples }) };
    return studio;
  }

  function renderPixels(actor) {
    const { scene, camera, target } = ensureStudio();
    raiseActor?.(actor);
    const { group: g, hi, lo } = actor;
    const parent = g.parent;
    const visible = g.visible;
    savedPos.copy(g.position);
    savedQuat.copy(g.quaternion);
    const showHi = hi?.visible;
    const showLo = lo?.visible;
    const previousTarget = renderer.getRenderTarget();
    renderer.getClearColor(savedClear);
    const alpha = renderer.getClearAlpha();
    const pixels = new Uint8Array(size * size * 4);
    try {
      scene.add(g);
      g.visible = true;
      g.position.set(0, 0, 0);
      g.quaternion.identity();
      if (hi) hi.visible = true;
      if (lo) lo.visible = false;
      g.updateMatrixWorld(true);
      if (!frameActor?.(actor, camera)) defaultFrameActor(actor, camera, eyeScratch, lookScratch);
      renderer.setRenderTarget(target);
      renderer.setClearColor(0x000000, 0);
      renderer.clear();
      renderer.render(scene, camera);
      renderer.readRenderTargetPixels(target, 0, 0, size, size, pixels);
    } finally {
      if (parent) parent.add(g);
      else scene.remove(g);
      g.visible = visible;
      g.position.copy(savedPos);
      g.quaternion.copy(savedQuat);
      if (hi) hi.visible = showHi;
      if (lo) lo.visible = showLo;
      g.updateMatrixWorld(true);
      renderer.setRenderTarget(previousTarget);
      renderer.setClearColor(savedClear, alpha);
    }
    return pixels;
  }

  function compositeOnGround(figureCanvas) {
    const canvas = host.document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const grad = ctx.createRadialGradient(size * 0.42, size * 0.36, size * 0.06, size * 0.5, size * 0.5, size * 0.74);
    grad.addColorStop(0, ground[0]);
    grad.addColorStop(1, ground[1]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
    if (filter) ctx.filter = filter;
    ctx.drawImage(figureCanvas, 0, 0);
    return canvas.toDataURL(format, quality);
  }

  function renderDataUrl(actor) {
    const pixels = renderPixels(actor);
    const canvas = host.document.createElement('canvas');
    canvas.width = canvas.height = size;
    const ctx = canvas.getContext('2d');
    const image = ctx.createImageData(size, size);
    const lit = convertPortraitPixels(pixels, size, image.data, { exposureBoost, gamma });
    if (lit <= size * size * minLitShare) return '';
    ctx.putImageData(image, 0, 0);
    return compositeOnGround(canvas);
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

  function dispose() {
    studio?.target?.dispose();
    studio = null;
    rendered.clear();
  }

  return {
    renderPixels,
    renderDataUrl,
    getCached,
    clearCache: () => rendered.clear(),
    dispose,
  };
}
