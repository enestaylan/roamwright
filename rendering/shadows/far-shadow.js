/**
 * A second, wider shadow map for the sun: hills, towns and woods far off throw shadows too, and the near map can stay sharp round the
 * visitor.
 *
 * ```js
 * const far = createFarShadow({ scene, camera, direction, ground: () => 0, config: { half: 900, depth: 3000 }, mapSize: 1024 });
 * ```
 *
 * @level world
 * @need shadows of hills and woods a kilometre off
 * @module
 */

import * as THREE from 'three';
import { clampShadowStillness, createShadowPhaseAnchor, createShadowSnap, DEFAULT_SHADOW_STILLNESS } from './shadow-alignment.js';
import { glslFloat } from '../gpu/glsl-literal.js';
import { dressCoarseCasters } from '../batches/instance-pack.js';
import { litFrom } from '../materials/lit-from.js';
import { steadyShadowFilter } from './shadow-filter.js';

/**
 * Default tuning for the far directional shadow cascade: `edgeFade` (`[start, end]` normalized near-map
 * fade bounds), `farEdgeFade` (`[start, end]` normalized outer fade bounds of the far map into full sun),
 * `reliefSteps` (terrain grid samples per axis), `spanDivisions` (sub-divisions of the shadow span),
 * `minElevationSin` (minimum sun sine before clamping), and `lowMargin` (metres below sampled terrain floor).
 */
export const FAR_SHADOW_DEFAULTS = Object.freeze({
  edgeFade: [0.8, 0.97],
  farEdgeFade: [0.75, 0.98],
  reliefSteps: 8,
  spanDivisions: 4,
  minElevationSin: 0.05,
  lowMargin: 10,
});

/**
 * Patch Three.js directional-shadow shader chunks to blend a near and far directional shadow map
 * and expose `float sunSeen` after `lights_fragment_begin`; soft edges are read without noise (`steadyShadowFilter`).
 * Call before compiling standard materials.
 *
 * @param {object} options
 * @param {number} options.nearDepth Total depth range of the near shadow camera, in metres.
 * @param {number} options.farDepth Total depth range of the far shadow camera, in metres.
 * @param {[number, number]} [options.edgeFade=FAR_SHADOW_DEFAULTS.edgeFade] Normalized near-cascade `[start, end]` fade range.
 * @param {[number, number] | null} [options.farEdgeFade=FAR_SHADOW_DEFAULTS.farEdgeFade] Normalized far-cascade `[start, end]` outer fade range (`null` disables outer fade).
 * @param {object} [options.chunks=THREE.ShaderChunk] Shader chunk table to patch.
 */
export function installFarShadowShader({
  nearDepth: NEAR_DEPTH,
  farDepth: FAR_DEPTH,
  edgeFade = FAR_SHADOW_DEFAULTS.edgeFade,
  farEdgeFade = FAR_SHADOW_DEFAULTS.farEdgeFade,
  chunks = THREE.ShaderChunk,
}) {
  if (chunks.shadowmap_pars_fragment.includes('float sunShadow()')) throw Error('Far shadow shader already installed');
  const fadeFar = farEdgeFade && farEdgeFade[1] > farEdgeFade[0];
  const FAR_VISIBILITY = fadeFar
    ? /* glsl */ `
    float farVisibility(vec4 coord) {
      vec3 fc = coord.xyz / coord.w;
      vec2 fEdge = abs(fc.xy - 0.5) * 2.0;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        float zEdge = 1.0 - fc.z;
      #else
        float zEdge = fc.z;
      #endif
      float fFade = 1.0 - smoothstep(${glslFloat(farEdgeFade[0])}, ${glslFloat(farEdgeFade[1])}, max(max(fEdge.x, fEdge.y), zEdge));
      if (fFade <= 0.0) return 1.0;
      DirectionalLightShadow farLight = directionalLightShadows[1];
      float vis = getShadow(directionalShadowMap[1], farLight.shadowMapSize, farLight.shadowIntensity,
        farLight.shadowBias, farLight.shadowRadius, coord);
      return mix(1.0, vis, fFade);
    }`
    : /* glsl */ `
    float farVisibility(vec4 coord) {
      DirectionalLightShadow farLight = directionalLightShadows[1];
      return getShadow(directionalShadowMap[1], farLight.shadowMapSize, farLight.shadowIntensity,
        farLight.shadowBias, farLight.shadowRadius, coord);
    }`;
  const SUN_SHADOW = /* glsl */ `
  #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 1${FAR_VISIBILITY}
    float sunShadow() {
      vec4 nearCoord = vDirectionalShadowCoord[0], farCoord = vDirectionalShadowCoord[1];
      vec3 nd = nearCoord.xyz / nearCoord.w;
      vec2 edge = abs(nd.xy - 0.5) * 2.0;
      float inside = (1.0 - smoothstep(${glslFloat(edgeFade[0])}, ${glslFloat(edgeFade[1])}, max(edge.x, edge.y))) * step(0.0,nd.z) * step(nd.z,1.0);
      if (inside <= 0.0) return farVisibility(farCoord);
      DirectionalLightShadow ns = directionalLightShadows[0];
      float close = getShadow(directionalShadowMap[0], ns.shadowMapSize, ns.shadowIntensity, ns.shadowBias, ns.shadowRadius, nearCoord);
      // A second depth comparison sees only blockers beyond the near camera's first plane. Native
      // comparison samplers support this test without exposing the stored depth.
      vec4 blockerCoord = farCoord;
      #ifdef USE_REVERSED_DEPTH_BUFFER
        blockerCoord.z += farCoord.w * (1.0 - nd.z) * ${NEAR_DEPTH.toFixed(1)} / ${FAR_DEPTH.toFixed(1)};
      #else
        blockerCoord.z -= farCoord.w * nd.z * ${NEAR_DEPTH.toFixed(1)} / ${FAR_DEPTH.toFixed(1)};
      #endif
      float nearVisibility = min(close, farVisibility(blockerCoord));
      if (inside >= 1.0) return nearVisibility;
      return mix(farVisibility(farCoord), nearVisibility, inside);
    }
  #elif defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
    float sunShadow() {
      DirectionalLightShadow ns = directionalLightShadows[0];
      return getShadow(directionalShadowMap[0], ns.shadowMapSize, ns.shadowIntensity, ns.shadowBias, ns.shadowRadius, vDirectionalShadowCoord[0]);
    }
  #endif
  `;
  const OWN_LOOP = /* glsl */ `float sunSeen = 1.0;
  #if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )
    DirectionalLight directionalLight;
    #pragma unroll_loop_start
    for ( int i = 0; i < NUM_DIR_LIGHTS; i ++ ) {
      #if NUM_DIR_LIGHT_SHADOWS < 2 || UNROLLED_LOOP_INDEX != 1
      directionalLight = directionalLights[ i ];
      getDirectionalLightInfo( directionalLight, directLight );
      #if defined( USE_SHADOWMAP ) && UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 0
      sunSeen = ( directLight.visible && receiveShadow && dot( geometryNormal, directLight.direction ) > LIT_FROM ) ? sunShadow() : 1.0;
      #ifdef HAS_HORIZON_SUN
      sunSeen *= vHorizonSun;
      #endif
      directLight.color *= sunSeen;
      #elif defined( HAS_HORIZON_SUN ) && UNROLLED_LOOP_INDEX == 0
      sunSeen = vHorizonSun;
      directLight.color *= sunSeen;
      #endif
      #if UNROLLED_LOOP_INDEX == 0
      RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #else
      // A further directional light dimmed to nothing (a moon by day) adds nothing: its uniform colour spares every pixel its shading.
      if ( directionalLight.color != vec3( 0.0 ) ) RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );
      #endif
      #endif
    }
    #pragma unroll_loop_end
  #endif
  #if ( NUM_RECT_AREA_LIGHTS > 0 )`;
  const dirLoop = /#if \( NUM_DIR_LIGHTS > 0 \) && defined\( RE_Direct \)[\s\S]*?#if \( NUM_RECT_AREA_LIGHTS > 0 \)/;
  if (!dirLoop.test(chunks.lights_fragment_begin)) throw new Error('far-shadow: Three.js lighting chunk not as expected');
  chunks.lights_fragment_begin = litFrom(chunks.lights_fragment_begin.replace(dirLoop, OWN_LOOP));
  chunks.shadowmap_pars_fragment = steadyShadowFilter(chunks.shadowmap_pars_fragment) + '\n#define HAS_SUN_SHADOW 1\n' + SUN_SHADOW;
}

/**
 * Fit a coarse, texel-aligned directional far shadow volume over sampled terrain ahead of the camera.
 *
 * @param {object} options
 * @param {THREE.Scene} options.scene Scene receiving the far shadow directional light and its target.
 * @param {THREE.Camera} options.camera Viewer camera used to place the shadow frustum ahead of the eye.
 * @param {THREE.Vector3} options.direction Unit vector toward the light source.
 * @param {(x: number, z: number) => number} options.ground Terrain height sampler in metres.
 * @param {object} options.config Cascade bounds (`lift`, `back`, `span`, `lead`, `bias`, `normalBias`, `step`, `turn`, `turnAt`, `minDot`).
 * @param {number} options.mapSize Shadow map resolution per side, in texels.
 * @param {() => boolean} [options.active] Predicate returning whether the far shadow pass should update.
 * @param {number} [options.reliefSteps=FAR_SHADOW_DEFAULTS.reliefSteps] Terrain grid samples per axis for vertical fit.
 * @param {number} [options.spanDivisions=FAR_SHADOW_DEFAULTS.spanDivisions] Sub-divisions of the shadow span when sampling relief.
 * @param {number} [options.minElevationSin=FAR_SHADOW_DEFAULTS.minElevationSin] Minimum light elevation sine before clamping depth.
 * @param {number} [options.lowMargin=FAR_SHADOW_DEFAULTS.lowMargin] Extra margin below sampled terrain floor, in metres.
 * @param {number | null} [options.layers=null] Optional single layer index for the far shadow pass (e.g. `0` to exclude unmirrored fine detail on layer 1); `null` inherits the main camera's layer mask.
 * @param {((object: THREE.Object3D) => boolean) | null} [options.exclude=null] Optional predicate returning true for visible meshes omitted from the coarse far shadow pass (e.g. skinned figures or crowds smaller than a far-map texel).
 * @param {number} [options.stillness=DEFAULT_SHADOW_STILLNESS] Shadow stabilization strength in `[0, 1]` (`0 = as now`, `1 = still`).
 */
export function createFarShadow({
  scene,
  camera,
  direction,
  ground,
  config: FAR,
  mapSize,
  active = () => true,
  reliefSteps = FAR_SHADOW_DEFAULTS.reliefSteps,
  spanDivisions = FAR_SHADOW_DEFAULTS.spanDivisions,
  minElevationSin = FAR_SHADOW_DEFAULTS.minElevationSin,
  lowMargin = FAR_SHADOW_DEFAULTS.lowMargin,
  layers = null,
  exclude = null,
  stillness = DEFAULT_SHADOW_STILLNESS,
}) {
  const FAR_DEPTH = FAR.lift + FAR.back - 1;
  const farSun = new THREE.DirectionalLight(0x000000, 0);
  farSun.castShadow = true;
  farSun.shadow.mapSize.set(mapSize, mapSize);
  farSun.shadow.autoUpdate = false;
  farSun.shadow.bias = -FAR.bias / FAR_DEPTH;
  farSun.shadow.normalBias = FAR.normalBias;
  farSun.shadow.camera.near = 1;
  farSun.shadow.camera.far = FAR_DEPTH + 1;
  farSun.shadow.camera.userData.farShadow = true;
  scene.add(farSun);
  scene.add(farSun.target);

  const drawn = { x: NaN, z: NaN, dir: new THREE.Vector3(), age: 0 };
  const activeDir = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const effectiveAnchor = new THREE.Vector3();
  const strength = clampShadowStillness(stillness);
  let anchored = false;
  function setFarShadow(size) {
    const on = size > 0;
    if (farSun.castShadow !== on) farSun.castShadow = on;
    if (on && farSun.shadow.mapSize.x !== size) {
      farSun.shadow.mapSize.set(size, size);
      if (farSun.shadow.map) {
        farSun.shadow.map.dispose();
        farSun.shadow.map = null;
      }
    }
    drawn.x = NaN;
    anchored = false;
  }
  const spanStep = FAR.range / spanDivisions;
  const snapToTexels = createShadowSnap();
  const phaseAnchor = createShadowPhaseAnchor();
  function fitFar(x, z, lightDir, reanchor) {
    const sinE = Math.max(minElevationSin, lightDir.y),
      cosE = Math.sqrt(1 - sinE * sinE),
      range = FAR.range,
      baseHeight = ground(x, z),
      y0 = Number.isFinite(baseHeight) ? baseHeight : 0;
    let low = y0,
      high = y0;
    for (let i = 0; i <= reliefSteps; i++)
      for (let j = 0; j <= reliefSteps; j++) {
        const height = ground(x + range * ((2 * i) / reliefSteps - 1), z + range * ((2 * j) / reliefSteps - 1));
        if (!Number.isFinite(height)) continue;
        if (height < low) low = height;
        else if (height > high) high = height;
      }
    const bottom = Math.max(-range, -range * sinE + (low - y0) * cosE - lowMargin),
      top = Math.min(range, range * sinE + (high + FAR.above - y0) * cosE),
      span = Math.min(2 * range, Math.ceil((top - bottom) / spanStep) * spanStep),
      size = farSun.shadow.mapSize.x,
      across = (2 * range) / size,
      upward = span / size;
    const shadowCamera = farSun.shadow.camera;
    shadowCamera.left = -range;
    shadowCamera.right = range;
    shadowCamera.bottom = Math.round((top + bottom - span) / 2 / upward) * upward;
    shadowCamera.top = shadowCamera.bottom + span;
    shadowCamera.updateProjectionMatrix();
    if (!anchored || reanchor || Math.hypot(x - anchor.x, z - anchor.z) > range) {
      anchor.set(x, y0, z);
      anchored = true;
    }
    const shifted = phaseAnchor(effectiveAnchor, anchor, direction, lightDir, across, upward, strength);
    snapToTexels(farSun.target.position, x, y0, z, lightDir, across, upward, shifted);
    farSun.position.copy(farSun.target.position).addScaledVector(lightDir, FAR.lift);
  }
  function updateFarShadow(deltaSeconds, { defer = false } = {}) {
    if (!farSun.castShadow || !active()) return false;
    drawn.age += deltaSeconds;
    const yaw = camera.rotation.y,
      x = camera.position.x - Math.sin(yaw) * FAR.range * FAR.lead,
      z = camera.position.z - Math.cos(yaw) * FAR.range * FAR.lead;
    const first = Number.isNaN(drawn.x);
    const moved = !(Math.hypot(x - drawn.x, z - drawn.z) < FAR.step),
      turned = first || direction.dot(drawn.dir) < FAR.turn;
    if (!moved && !turned && drawn.age < FAR.every) return false;
    if (defer && !first) return false;
    // Keep the held direction and local anchor across periodic/movement refreshes until the sun turns past FAR.turn.
    if (turned || strength <= 0) drawn.dir.copy(direction);
    if (strength >= 1 || strength <= 0) activeDir.copy(drawn.dir);
    else {
      const live = 1 - strength;
      activeDir
        .copy(drawn.dir)
        .lerp(direction, live * live)
        .normalize();
    }
    fitFar(x, z, activeDir, turned);
    drawn.x = x;
    drawn.z = z;
    drawn.age = 0;
    farSun.shadow.needsUpdate = true;
    return true;
  }

  const emptyCamera = new THREE.PerspectiveCamera(1, 1, 0.01, 0.02);
  emptyCamera.position.set(0, -1e7, 0);
  emptyCamera.updateProjectionMatrix();
  emptyCamera.updateMatrixWorld();
  const prevViewport = new THREE.Vector4();
  const excluded = [];

  /**
   * Renders only `targetLight`'s shadow map into its shadow target (without drawing the main scene or post passes).
   * Uses `emptyCamera` at a 1x1 viewport on the caller's existing scene render target so no new render target or
   * shader variant is compiled during the pass.
   *
   * @param {THREE.WebGLRenderer} renderer Active renderer.
   * @param {THREE.Light} targetLight Shadow-casting light to render now.
   * @param {THREE.Light[]} [otherShadowLights=[]] Other shadow-casting lights whose maps should not update in this pass.
   * @param {THREE.WebGLRenderTarget | null} [target=null] Existing scene render target whose programs are already compiled.
   * @param {boolean} [force=false] When true, renders even if `targetLight.shadow.needsUpdate` is false.
   * @param {{ layers?: number | null, exclude?: ((object: THREE.Object3D) => boolean) | null }} [filter] Optional layer and object filter for the pass.
   * @returns {boolean} True when `targetLight`'s shadow map was rendered.
   */
  function renderLightShadow(renderer, targetLight, otherShadowLights = [], target = null, force = false, filter = null) {
    if (
      renderer?.shadowMap?.enabled === false ||
      !targetLight?.castShadow ||
      !targetLight.shadow ||
      (!force && !targetLight.shadow.needsUpdate)
    )
      return false;
    const passLayer = filter?.layers ?? null;
    if (passLayer !== null) emptyCamera.layers.set(passLayer);
    else emptyCamera.layers.mask = camera.layers.mask;
    const previousTarget = renderer.getRenderTarget(),
      face = renderer.getActiveCubeFace(),
      level = renderer.getActiveMipmapLevel(),
      previousAutoClear = renderer.autoClear,
      targetAuto = targetLight.shadow.autoUpdate;
    renderer.getViewport(prevViewport);
    const saved = [];
    for (let i = 0; i < otherShadowLights.length; i++) {
      const light = otherShadowLights[i];
      if (!light?.shadow || light === targetLight) continue;
      saved.push(light, light.shadow.autoUpdate, light.shadow.needsUpdate);
      light.shadow.autoUpdate = false;
      light.shadow.needsUpdate = false;
    }
    const skip = filter?.exclude ?? null;
    excluded.length = 0;
    if (skip) {
      scene.traverseVisible(object => {
        if (object.castShadow && skip(object)) {
          object.castShadow = false;
          excluded.push(object);
        }
      });
    }
    const undress = targetLight === farSun ? dressCoarseCasters(renderer, scene) : null;
    try {
      targetLight.shadow.autoUpdate = false;
      targetLight.shadow.needsUpdate = true;
      renderer.autoClear = false;
      renderer.setRenderTarget(target);
      renderer.setViewport(0, 0, 1, 1);
      renderer.render(scene, emptyCamera);
      targetLight.shadow.needsUpdate = false;
    } finally {
      undress?.();
      for (let i = 0; i < excluded.length; i++) excluded[i].castShadow = true;
      excluded.length = 0;
      targetLight.shadow.autoUpdate = targetAuto;
      for (let i = 0; i < saved.length; i += 3) {
        saved[i].shadow.autoUpdate = saved[i + 1];
        saved[i].shadow.needsUpdate = saved[i + 2];
      }
      renderer.autoClear = previousAutoClear;
      renderer.setRenderTarget(previousTarget, face, level);
      renderer.setViewport(prevViewport);
    }
    return true;
  }

  const farFilter = layers !== null || exclude ? { layers, exclude } : null;

  /**
   * Renders only the far shadow map into its shadow target (without drawing the main scene or post passes).
   *
   * @param {THREE.WebGLRenderer} renderer Active renderer.
   * @param {THREE.Light[]} [otherShadowLights=[]] Other shadow-casting lights whose maps should not update in this pass.
   * @param {THREE.WebGLRenderTarget | null} [target=null] Existing scene render target whose programs are already compiled.
   * @returns {boolean} True when the far shadow map was rendered.
   */
  function renderShadow(renderer, otherShadowLights = [], target = null) {
    return renderLightShadow(renderer, farSun, otherShadowLights, target, false, farFilter);
  }

  function dispose() {
    farSun.removeFromParent();
    farSun.target.removeFromParent();
    farSun.shadow.dispose();
  }
  return { light: farSun, renderLightShadow, renderShadow, setSize: setFarShadow, update: updateFarShadow, dispose };
}
