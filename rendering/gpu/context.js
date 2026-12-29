/**
 * Create the Three.js renderer, scenes and camera used by a Roamwright world, and define
 * the default Three.js visibility layer numbers shared across rendering passes.
 *
 * ```js
 * const { renderer, scene, camera } = createRenderContext(document.querySelector('canvas'));
 * ```
 *
 * @level part
 * @need a renderer, a scene and a camera to begin a world with
 * @module
 */

import * as THREE from 'three';
import { setUploadContext } from '../../geometry/meshes/geometry-view.js';
import { STILL_LAYER } from '../../geometry/meshes/still-mark.js';

/**
 * Default Three.js layer numbers reserved by Roamwright's rendering passes.
 * Every pass accepts a `layer` / `maskLayer` / `extraLayer` option to override its slot.
 *
 * - `main` (`0`): default scene objects reflected in planar water mirrors.
 * - `unmirrored` (`1`): objects visible to the main camera but excluded from planar reflections unless enabled.
 * - `stillCasters` (`2`): static shadow casters cached by `createStaticPointShadow` and `still-casters.js`.
 * - `heightProbe` (`3`): temporary layer used during offscreen `createHeightProbe` depth measurements.
 * - `shadowOnly` (`4`): lighter shadow-only batches drawn exclusively by the near directional sun shadow pass
 *   (`sun.shadow.camera`), skipped by the main eye camera, planar water mirrors, sky-occlusion passes, and the far shadow cascade.
 * - `mirrorOnly` (`5`): lighter reflection-only batches drawn exclusively by the planar water mirror camera (`mirror.cam`),
 *   skipped by the main eye camera and shadow passes.
 * - `movingCasters` (`6`): what moves in the sun's shadow of a place that stands still (`still-sun-shadow.js`), drawn there by itself.
 * - `warmDraw` (`29`): lent, for the length of one draw, to an object and the scene's lights by the pipeline warm-up
 *   (`warm-pipelines.js`), so the view draws that object alone with the programs of the whole scene's light.
 * - `reflectionMask` (`30`): water-visibility stencil mask drawn only by the planar reflection camera.
 */
export const RENDER_LAYERS = Object.freeze({
  main: 0,
  unmirrored: 1,
  stillCasters: STILL_LAYER,
  heightProbe: 3,
  shadowOnly: 4,
  mirrorOnly: 5,
  movingCasters: 6,
  warmDraw: 29,
  reflectionMask: 30,
});

// Every surface that is sampled finer at a grazing angle at all is sampled as finely as the card can, whoever made its texture.
function sampleFinest(gl, most) {
  const { TEXTURE_MAX_ANISOTROPY_EXT: grazing } = gl.getExtension('EXT_texture_filter_anisotropic') ?? {},
    set = gl.texParameterf;
  if (grazing) gl.texParameterf = (target, name, value) => set.call(gl, target, name, name === grazing ? most : value);
}

// A value that is one over a whole face (`flat varying`) is read at the face's first corner. Metal and Direct3D know no other way: asked for the
// last corner, which is WebGL's own rule, the browser there writes a turned copy of the index buffer before every single draw.
function readFlatAtFirst(gl) {
  const first = gl.getExtension('WEBGL_provoking_vertex');
  first?.provokingVertexWEBGL(first.FIRST_VERTEX_CONVENTION_WEBGL);
}

/**
 * Create a shadow-enabled renderer, a perspective camera and a group for world objects.
 * What a shader varies `flat` is a face's own value: its corners carry it alike, or its first corner decides.
 * Size the renderer to the canvas and update the camera aspect ratio before rendering.
 * @param {HTMLCanvasElement} canvas - Drawing surface for the WebGL renderer.
 * @param {object} [options]
 * @param {boolean} [options.antialias=true] - Hardware antialiasing on the drawing buffer.
 * @param {number} [options.fov=68] - Vertical field of view in degrees.
 * @param {number} [options.near=0.25] - Near clipping plane in world units.
 * @param {number} [options.far=7000] - Far clipping plane in world units.
 * @param {THREE.ToneMapping} [options.toneMapping=THREE.ACESFilmicToneMapping] - Renderer tone-mapping operator.
 * @param {number} [options.toneMappingExposure=1.0] - Renderer tone-mapping exposure.
 * @param {THREE.EulerOrder} [options.rotationOrder='YXZ'] - Camera Euler rotation order.
 * @param {number[]} [options.enabledLayers=[RENDER_LAYERS.unmirrored]] - Additional camera layers enabled alongside layer 0.
 * @param {boolean} [options.finestTextures=false] Whether every texture that is sampled finer at a grazing angle at all is sampled as
 *   finely as the card can.
 * @returns The renderer, main scene, camera, world group and a separate scene for effects.
 */
export function createRenderContext(
  canvas,
  {
    antialias = true,
    fov = 68,
    near = 0.25,
    far = 7000,
    toneMapping = THREE.ACESFilmicToneMapping,
    toneMappingExposure = 1.0,
    rotationOrder = 'YXZ',
    enabledLayers = [RENDER_LAYERS.unmirrored],
    finestTextures = false,
  } = {},
) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, powerPreference: 'high-performance', stencil: false });
  setUploadContext(renderer.getContext());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = toneMapping;
  renderer.toneMappingExposure = toneMappingExposure;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.info.autoReset = false;
  // Prime Three's lazy synchronous WebGL queries while the GPU process is idle, so the first textured or batched draw
  // does not stall on a round trip behind queued shader links. Use `has` so unsupported extensions are cached silently.
  const most = renderer.capabilities.getMaxAnisotropy();
  if (finestTextures) sampleFinest(renderer.getContext(), most);
  renderer.extensions.has('WEBGL_multi_draw');
  renderer.extensions.has('KHR_parallel_shader_compile');
  renderer.extensions.has('EXT_texture_norm16');
  readFlatAtFirst(renderer.getContext());
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(fov, 1, near, far);
  camera.rotation.order = rotationOrder;
  scene.add(camera);
  for (let i = 0; i < enabledLayers.length; i++) camera.layers.enable(enabledLayers[i]);
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);
  const fxScene = new THREE.Scene();
  return { renderer, scene, camera, worldGroup, fxScene };
}
