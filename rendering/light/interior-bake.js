/**
 * Interior light baker and material shader patch for enclosed architectural spaces.
 * Wraps the worker-safe CPU ray-casting kernel (`math/light/interior-bake.js`) for Three.js `BufferGeometry`
 * with synchronous, time-sliced main-thread, and parallel Web Worker baking paths, plus the material
 * shader patch combining baked corner AO, window sky light, and lamp/hearth irradiance.
 *
 * ```js
 * const light = createInteriorLightUniforms();
 * const paint = patchInteriorMaterial(new THREE.MeshStandardMaterial(), light);
 * const walls = new THREE.BoxGeometry(6, 3, 6, 8, 4, 8);
 * bakeInteriorLight(walls, { bounds: { x0: -3, x1: 3, y0: -1.5, y1: 1.5, z0: -3, z1: 3 }, windows: [{ x: 0, y: 0, z: -3, w: 1, h: 1.4, nx: 0, nz: 1 }], lamps: [{ x: 1, y: 1, z: 1 }] });
 * ```
 *
 * @level matter
 * @need a room lit by its windows and lamps, with dark corners, at no cost a frame
 * @module
 */

import * as THREE from 'three';
import { letGo } from '../../math/numbers/array-room.js';
import { releaseArray } from '../../geometry/meshes/geometry-view.js';
import {
  INTERIOR_BAKE_CHUNK_VERTICES,
  INTERIOR_BAKE_SLICE_MS,
  bakeInteriorLightBuffers,
  bakeInteriorLightSliced,
} from '../../math/light/interior-bake.js';
import { nextFrameOrTurn } from '../../runtime/frames/frame-yield.js';

const DEFAULT_MIN_WORKER_VERTICES = 256;

function extractTargetBuffers(target) {
  const isGeometry = Boolean(target && target.isBufferGeometry);
  const posAttr = isGeometry ? target.getAttribute('position') : null;
  const normAttr = isGeometry ? target.getAttribute('normal') : null;
  const posArray = isGeometry ? posAttr?.array : target?.position;
  const normArray = isGeometry ? normAttr?.array : target?.normal;
  if (!posArray || !normArray) {
    throw new TypeError('bakeInteriorLight requires position and normal vertex buffers');
  }
  const posStride = isGeometry ? posAttr.itemSize : 3;
  const normStride = isGeometry ? normAttr.itemSize : Math.max(3, Math.round(normArray.length / (posArray.length / 3)) || 3);
  const vertexCount = isGeometry ? posAttr.count : Math.floor(posArray.length / posStride);
  return { isGeometry, posArray, normArray, posStride, normStride, vertexCount };
}

function attachBakedAttributes(target, isGeometry, sky, lamp, releaseOnUpload, vertexCount) {
  if (isGeometry) {
    const skyAttr = new THREE.BufferAttribute(sky, 4);
    const lampAttr = new THREE.BufferAttribute(lamp, 3);
    if (releaseOnUpload && vertexCount > 0) {
      skyAttr.onUpload(releaseArray);
      lampAttr.onUpload(releaseArray);
    }
    target.setAttribute('aInteriorSky', skyAttr);
    target.setAttribute('aInteriorLamp', lampAttr);
  } else {
    target.aInteriorSky = sky;
    target.aInteriorLamp = lamp;
  }
}

/**
 * Create uniform wrappers shared by materials patched with {@link patchInteriorMaterial}.
 *
 * @param {object} [options]
 * @param {THREE.Color} [options.windowSky] Sky irradiance tint entering window apertures.
 * @param {THREE.Color} [options.windowSun] Warm bounce tint entering sun-facing windows.
 * @param {number} [options.lampGlow] Multiplier on baked lamp and hearth irradiance.
 * @param {number} [options.lampAlone=lampGlow] The same where no window's light comes, for a room with `outdoors` ({@link patchInteriorMaterial}): by day its lamps burn on.
 * @param {number} [options.lampOpen=lampGlow] The same in the open, as in a court: 0 while its lamps are out. What stands there has -1 for its light of windows (`aInteriorSky.y`).
 * @param {THREE.Color} [options.shadowLift] Subtle ambient floor keeping deep stone/timber shadows readable.
 * @param {THREE.Vector3} [options.sunDir] Unit direction toward the sun in world coordinates.
 * @param {number} [options.sunBend] Fraction [0..1] by which level floors/tables bend toward low sun for direct light.
 */
export function createInteriorLightUniforms({
  windowSky = new THREE.Color(0.55, 0.66, 0.82),
  windowSun = new THREE.Color(0.32, 0.24, 0.14),
  lampGlow = 1,
  lampAlone = lampGlow,
  lampOpen = lampGlow,
  shadowLift = new THREE.Color(0.035, 0.036, 0.042),
  sunDir = new THREE.Vector3(0.4, 0.6, 0.3).normalize(),
  sunBend = 0.38,
} = {}) {
  return {
    uWindowSky: { value: windowSky.clone() },
    uWindowSun: { value: windowSun.clone() },
    uLampGlow: { value: lampGlow },
    uLampAlone: { value: lampAlone },
    uLampOpen: { value: lampOpen },
    uShadowLift: { value: shadowLift.clone() },
    uSunDir: { value: sunDir.clone() },
    uSunBend: { value: sunBend },
  };
}

/**
 * Synchronously bake per-vertex interior ambient occlusion, cosine-weighted per-side window sky light, and
 * box-occluded RGB lamp/hearth irradiance onto a `BufferGeometry` or `{ position, normal }` buffer set.
 * Writes `aInteriorSky` (`vec4`: `ao`, `windowLight`, `winDirX`, `winDirZ`) and `aInteriorLamp` (`vec3`: RGB).
 *
 * @param {THREE.BufferGeometry | { position: Float32Array, normal: Float32Array | Int8Array, aInteriorSky?: Float32Array, aInteriorLamp?: Float32Array }} target
 * @param {object} [options]
 * @param {{ x0: number, x1: number, y0: number, y1: number, z0: number, z1: number } | null} [options.bounds] Room interior AABB in world units.
 * @param {Array<{ x: number, y: number, z: number, hx: number, hy: number, hz: number, ry?: number }>} [options.occluders] Oriented box occluders centred at `(x, y, z)`.
 * @param {Array<{ x: number, y: number, z: number, w: number, h: number, nx: number, ny?: number, nz: number, weight?: number }>} [options.windows] Window/doorway openings with inward unit normal `(nx, ny, nz)`.
 * @param {Array<{ x: number, y: number, z: number, r?: number, g?: number, b?: number, power?: number, range?: number }>} [options.lamps] Point/hearth light emitters.
 * @param {number} [options.aoRadius] Maximum corner occlusion ray reach in world units.
 * @param {number} [options.aoStrength] Corner occlusion strength in [0..1].
 * @param {number} [options.aoMin] Minimum ambient occlusion floor in [0.05..1].
 * @param {number} [options.windowBounce] Single-bounce diffuse daylight fill weight inside the room.
 * @param {number} [options.lampBounce] Single-bounce diffuse lamp/hearth fill weight inside each emitter's range.
 * @param {boolean} [options.releaseOnUpload] Release CPU typed arrays once Three.js uploads the attributes to the GPU.
 * @param {object} [options.context] Optional pre-packed context from `prepareInteriorBake`.
 * @returns {{ sky: Float32Array, lamp: Float32Array }}
 */
export function bakeInteriorLight(target, options = {}) {
  const { isGeometry, posArray, normArray, posStride, normStride, vertexCount } = extractTargetBuffers(target);
  const { sky, lamp } = bakeInteriorLightBuffers({
    ...options,
    position: posArray,
    normal: normArray,
    posStride,
    normStride,
    vertexCount,
  });
  attachBakedAttributes(target, isGeometry, sky, lamp, Boolean(options.releaseOnUpload), vertexCount);
  return { sky, lamp };
}

/**
 * Asynchronously bake interior light onto a `BufferGeometry` or `{ position, normal }` buffer set without
 * holding a frame. When `bakeWorker` is provided, large geometries are split into chunks of `chunkVertices`
 * and baked in parallel off the main thread (transferring chunk slices with zero copy); if no worker is
 * supplied or a worker rejects, falls back to time-sliced main-thread baking (`bakeInteriorLightSliced`).
 * Output is bit-identical to {@link bakeInteriorLight}.
 *
 * @param {THREE.BufferGeometry | { position: Float32Array, normal: Float32Array | Int8Array, aInteriorSky?: Float32Array, aInteriorLamp?: Float32Array }} target
 * @param {object} [options] Same light options as {@link bakeInteriorLight}, plus async scheduling options:
 * @param {(input: object, transfer: ArrayBuffer[]) => Promise<{ sky: Float32Array, lamp: Float32Array }>} [options.bakeWorker] Optional worker runner executing `bakeInteriorLightBuffers` off-thread.
 * @param {number} [options.chunkVertices] Maximum vertices per worker chunk (defaults to `INTERIOR_BAKE_CHUNK_VERTICES`).
 * @param {number} [options.minWorkerVertices=256] Minimum vertex count to dispatch to `bakeWorker` instead of slicing locally.
 * @param {number} [options.budgetMs] Milliseconds per main-thread slice when baking without a worker.
 * @param {number} [options.batchVertices] Vertices baked between clock checks during main-thread slicing.
 * @param {() => Promise<void>} [options.yieldFrame] Frame-yield hook between slices (defaults to `nextFrame` in browsers).
 * @param {() => number} [options.now] Monotonic clock in milliseconds (defaults to `performance.now`).
 * @returns {Promise<{ sky: Float32Array, lamp: Float32Array }>}
 */
export async function bakeInteriorLightAsync(target, options = {}) {
  const { isGeometry, posArray, normArray, posStride, normStride, vertexCount } = extractTargetBuffers(target);
  const {
    bounds = null,
    occluders = [],
    windows = [],
    lamps = [],
    aoRadius,
    aoStrength,
    aoMin,
    windowBounce,
    lampBounce,
    releaseOnUpload = false,
    context,
    bakeWorker,
    chunkVertices = INTERIOR_BAKE_CHUNK_VERTICES,
    minWorkerVertices = DEFAULT_MIN_WORKER_VERTICES,
    budgetMs = INTERIOR_BAKE_SLICE_MS,
    batchVertices,
    yieldFrame = nextFrameOrTurn,
    now,
  } = options;

  if (vertexCount === 0) {
    const sky = new Float32Array(0);
    const lamp = new Float32Array(0);
    attachBakedAttributes(target, isGeometry, sky, lamp, releaseOnUpload, 0);
    return { sky, lamp };
  }

  let result = null;
  if (typeof bakeWorker === 'function' && vertexCount >= minWorkerVertices) {
    const shared = {
      bounds,
      occluders,
      windows,
      lamps,
      aoRadius,
      aoStrength,
      aoMin,
      windowBounce,
      lampBounce,
      posStride,
      normStride,
    };
    const step = Math.max(1, Math.floor(chunkVertices));
    const chunkCount = Math.ceil(vertexCount / step);
    try {
      if (chunkCount === 1) {
        // Slice into owned transfer buffers so the target's source buffers stay intact if the worker rejects.
        const position = posArray.slice(0, vertexCount * posStride);
        const normal = normArray.slice(0, vertexCount * normStride);
        result = await bakeWorker({ ...shared, position, normal, vertexCount }, [position.buffer, normal.buffer]);
      } else {
        const jobs = [];
        for (let start = 0; start < vertexCount; start += step) {
          const end = Math.min(vertexCount, start + step);
          const position = posArray.slice(start * posStride, end * posStride);
          const normal = normArray.slice(start * normStride, end * normStride);
          jobs.push(bakeWorker({ ...shared, position, normal, vertexCount: end - start }, [position.buffer, normal.buffer]));
        }
        const chunks = await Promise.all(jobs);
        const sky = new Float32Array(vertexCount * 4);
        const lamp = new Float32Array(vertexCount * 3);
        let offset = 0;
        for (let i = 0; i < chunks.length; i++) {
          const chunk = chunks[i];
          sky.set(chunk.sky, offset * 4);
          lamp.set(chunk.lamp, offset * 3);
          offset += chunk.sky.length / 4;
          letGo(chunk.sky, chunk.lamp);
        }
        result = { sky, lamp };
      }
    } catch {
      // Fall back to main-thread time-slicing so a worker or network refusal never fails room entry.
      result = null;
    }
  }

  if (!result) {
    result = await bakeInteriorLightSliced(
      {
        bounds,
        occluders,
        windows,
        lamps,
        aoRadius,
        aoStrength,
        aoMin,
        windowBounce,
        lampBounce,
        context,
        position: posArray,
        normal: normArray,
        posStride,
        normStride,
        vertexCount,
      },
      { budgetMs, batchVertices, yieldFrame, now },
    );
  }

  attachBakedAttributes(target, isGeometry, result.sky, result.lamp, releaseOnUpload, vertexCount);
  return result;
}

const DIRECT_CALL =
    'RE_Direct( directLight, geometryPosition, geometryNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
  SPOTS_FROM = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';

// A film's spots are for its players. One that shines against the lens, the rim behind them (stage-lights.js), can only come back from a
// room as glare: a white pool in a polished floor, and white specks where the bumps of a wall it stands behind are turned to it.
// So a room takes a spot by how far it shines the way the lens looks: all of one beside the lens, none of one across from it.
function sparedFromRim(chunk) {
  const start = chunk.indexOf(SPOTS_FROM),
    end = chunk.indexOf('#pragma unroll_loop_end', start);
  if (start < 0 || !chunk.slice(start, end).includes(DIRECT_CALL)) return chunk;
  const spots = chunk
    .slice(start, end)
    .replace(
      DIRECT_CALL,
      `{ directLight.color *= smoothstep( -0.25, 0.25, dot( directLight.direction, geometryViewDir ) ); ${DIRECT_CALL} }`,
    );
  return chunk.slice(0, start) + spots + chunk.slice(end);
}

function roomLightsChunk() {
  const chunk = sparedFromRim(THREE.ShaderChunk.lights_fragment_begin);
  const dirMarker = '#if ( NUM_DIR_LIGHTS > 0 ) && defined( RE_Direct )';
  const dirStart = chunk.indexOf(dirMarker);
  if (dirStart < 0) return chunk;
  const dirEnd = chunk.indexOf('#endif', chunk.indexOf('#pragma unroll_loop_end', dirStart));
  if (dirEnd < 0) return chunk;

  const dirSection = chunk.slice(dirStart, dirEnd);
  if (!dirSection.includes(DIRECT_CALL)) return chunk;

  const bentSetup = /* glsl */ `
  vec3 interiorWorldN = inverseTransformDirection( geometryNormal, viewMatrix );
  float interiorLevelBend = smoothstep( 0.75, 0.92, interiorWorldN.y ) * clamp( uSunBend, 0.0, 0.85 ) * step( 0.005, uSunDir.y );
  vec3 interiorSunTarget = normalize( vec3( uSunDir.x, max( uSunDir.y, 0.36 ), uSunDir.z ) + vec3( 0.0, 1e-5, 0.0 ) );
  vec3 interiorDirectNormal = interiorLevelBend > 0.001
    ? transformDirection( normalize( mix( interiorWorldN, interiorSunTarget, interiorLevelBend ) ), viewMatrix )
    : geometryNormal;`;

  const patchedDirSection = dirSection
    .replace(dirMarker, dirMarker + '\n' + bentSetup)
    .replace(
      DIRECT_CALL,
      'RE_Direct( directLight, geometryPosition, interiorDirectNormal, geometryViewDir, geometryClearcoatNormal, material, reflectedLight );',
    );
  return chunk.slice(0, dirStart) + patchedDirSection + chunk.slice(dirEnd);
}

// Under a roof only a share of the open sky's own light is left, more of it by a window than in a corner none looks into, and the sun comes in through glass.
// What reaches a wall has met other walls on its way, and a ceiling has all of its day from the floor: the sky's blue is lost in both, most of all overhead.
// The light of windows, as it is baked, from which on a place has the day and its lamps are no more needed.
const WINDOW_FELT = 0.12;
const SHELTERED = `
  float intDown = max( -inverseTransformDirection( normal, viewMatrix ).y, 0.0 );
  float intTurned = 0.5 + 0.45 * intDown;
  vec3 intSky = mix( uWindowSky, vec3( dot( uWindowSky, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * vec3( 1.05, 1.0, 0.92 ), intTurned ) * ( 1.0 + 0.7 * intDown );
  float intOpen = vInteriorSky.x < 0.01 ? 1.0 : uOutdoors * ( 0.3 + 1.4 * vInteriorSky.y / ( vInteriorSky.y + 0.4 ) );
  reflectedLight.indirectDiffuse *= intOpen;
  reflectedLight.indirectDiffuse = mix( reflectedLight.indirectDiffuse, vec3( dot( reflectedLight.indirectDiffuse, vec3( 0.2126, 0.7152, 0.0722 ) ) ) * material.diffuseContribution / max( dot( material.diffuseContribution, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.004 ), vInteriorSky.x < 0.01 ? 0.0 : intTurned );
  reflectedLight.indirectSpecular *= intOpen;
  float intThrough = vInteriorSky.x < 0.01 ? 1.0 : uThrough;
  reflectedLight.directDiffuse *= intThrough;
  reflectedLight.directSpecular *= intThrough;`;

// A polished floor gives back the windows it lies towards, drawn out over it, the more the flatter one looks along it.
const GIVEN = { straight: 0.05, flat: 1.5 }; // the share of a window's light a wholly smooth floor gives back, looked at from above and along it
const SHEEN = `
  float intSmooth = clamp( 1.0 - roughnessFactor, 0.0, 1.0 );
  vec3 intUpward = inverseTransformDirection( normal, viewMatrix );
  if ( intUpward.y > 0.9 && intSmooth > 0.3 && intSideLen > 0.01 ) {
    vec3 intSees = inverseTransformDirection( - normalize( vViewPosition ), viewMatrix );
    vec3 intGives = reflect( intSees, intUpward );
    float intTowards = max( dot( normalize( intGives.xz + 1e-5 ), - vInteriorSky.zw / intSideLen ), 0.0 );
    float intFlat = pow( 1.0 - clamp( - intSees.y, 0.0, 1.0 ), 3.0 );
    reflectedLight.indirectSpecular += intWinIrradiance * intSmooth * intSmooth * ( ${GIVEN.straight.toFixed(2)} + ${GIVEN.flat.toFixed(2)} * intFlat ) * intTowards * intTowards * intTowards;
  }`;

let cachedRoomLights = null;

/**
 * Patch a `MeshStandardMaterial` (or clone it first when `options.clone` is true) so shaders combine
 * CPU-baked corner AO, compass-weighted window sky/sun bounce, box-occluded lamp/hearth glow,
 * a subtle unlit shadow lift, and a level-surface (`N.y > 0.75`) direct-sun normal bend. A spot that shines against the lens, a film's
 * rim, is left to the players.
 *
 * @param {THREE.MeshStandardMaterial} material
 * @param {ReturnType<typeof createInteriorLightUniforms>} uniforms
 * @param {object} [options]
 * @param {boolean} [options.clone] Clone `material` before attaching the interior shader hook so shared outdoor materials stay
 *   untouched.
 * @param {string} [options.cacheKey] Optional suffix distinguishing shader variants.
 * @param {{ value: number } | null} [options.outdoors] For a room that stands in an open place: a uniform, how much of the open sky's own light (the scene's
 *   hemisphere and its mirrored sky) reaches what is baked, 0 to 1. What is not baked, as the outer side of a door, has all of it.
 * @param {{ value: number }} [options.through] Beside `outdoors`, a uniform: how much of the sun's own light the panes let through, all of it if not given.
 * @returns {THREE.MeshStandardMaterial} The material, or its clone.
 */
export function patchInteriorMaterial(
  material,
  uniforms,
  { clone = false, cacheKey = 'interior-bake', outdoors = null, through = { value: 1 } } = {},
) {
  // The material's own hook and cache key, taken as they are now, the key bound to the material. A material patched in place
  // (no clone) has both replaced on it below: read through the material's property after that, the new key would call itself
  // and never return.
  const baseOnBeforeCompile = material.onBeforeCompile;
  const baseCacheKey = material.customProgramCacheKey ? material.customProgramCacheKey.bind(material) : () => 'meshstandard';

  const target = clone ? material.clone() : material;
  cachedRoomLights ??= roomLightsChunk();

  target.onBeforeCompile = (shader, renderer) => {
    if (baseOnBeforeCompile) baseOnBeforeCompile.call(target, shader, renderer);
    shader.uniforms.uWindowSky = uniforms.uWindowSky;
    shader.uniforms.uWindowSun = uniforms.uWindowSun;
    shader.uniforms.uLampGlow = uniforms.uLampGlow;
    shader.uniforms.uShadowLift = uniforms.uShadowLift;
    shader.uniforms.uSunDir = uniforms.uSunDir;
    shader.uniforms.uSunBend = uniforms.uSunBend;
    if (outdoors)
      Object.assign(shader.uniforms, {
        uOutdoors: outdoors,
        uThrough: through,
        uLampAlone: uniforms.uLampAlone,
        uLampOpen: uniforms.uLampOpen ?? uniforms.uLampGlow,
      });

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
attribute vec4 aInteriorSky;
attribute vec3 aInteriorLamp;
varying vec4 vInteriorSky;
varying vec3 vInteriorLamp;`,
      )
      .replace(
        '#include <begin_vertex>',
        /* glsl */ `#include <begin_vertex>
vInteriorSky = aInteriorSky;
vInteriorLamp = aInteriorLamp;`,
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        /* glsl */ `#include <common>
uniform vec3 uWindowSky;
uniform vec3 uWindowSun;
uniform float uLampGlow;
uniform vec3 uShadowLift;
uniform vec3 uSunDir;
uniform float uSunBend;
varying vec4 vInteriorSky;
varying vec3 vInteriorLamp;${outdoors ? '\nuniform float uOutdoors, uThrough, uLampAlone, uLampOpen;' : ''}`,
      )
      .replace('#include <lights_fragment_begin>', cachedRoomLights)
      .replace(
        '#include <aomap_fragment>',
        /* glsl */ `#include <aomap_fragment>
{
  // Unbaked meshes have default attribute aInteriorSky.x == 0.0 and fall back cleanly to ao = 1.0.
  float intAo = vInteriorSky.x < 0.01 ? 1.0 : vInteriorSky.x;
  reflectedLight.indirectDiffuse *= intAo;
${outdoors ? SHELTERED : ''}
  // Outward horizontal direction of the window(s) lighting this vertex (-inwardNormal.xz).
  float intSideLen = length( vInteriorSky.zw );
  vec2 intSunHoriz = length( uSunDir.xz ) > 1e-4 ? normalize( uSunDir.xz ) : vec2( 1.0, 0.0 );
  // Light from two sides at once has none: eased, or the sun's share would end in a hard line where they meet.
  float intSunSide = dot( -vInteriorSky.zw, intSunHoriz ) / max( intSideLen, 1e-4 ) * smoothstep( 0.05, 0.3, intSideLen );
  float intSunUp = smoothstep( -0.05, 0.25, uSunDir.y );
  vec3 intWinIrradiance = (
    ${outdoors ? 'intSky' : 'uWindowSky'} * ( 0.80 + 0.30 * ( 0.5 + 0.5 * intSunSide ) ) +
    uWindowSun * ( max( intSunSide, 0.0 ) * intSunUp )
  ) * max( vInteriorSky.y, 0.0 );

  vec3 intLampIrradiance = vInteriorLamp * max( ${outdoors ? `vInteriorSky.y < -0.5 ? uLampOpen : mix( uLampAlone, uLampGlow, smoothstep( 0.0, ${WINDOW_FELT}, vInteriorSky.y ) )` : 'uLampGlow'}, 0.0 );

${outdoors ? SHEEN : ''}
  // Micro-surface neutral scatter keeps dark timber and rough stone readable in dim rooms without flattening contrast.
  float intLuma = max( dot( material.diffuseContribution, vec3( 0.2126, 0.7152, 0.0722 ) ), 0.008 );
  vec3 intSoftAlbedo = mix( material.diffuseContribution, vec3( sqrt( intLuma ) ), 0.14 );
  vec3 intLiftAlbedo = mix( material.diffuseContribution, vec3( sqrt( intLuma ) ), 0.34 );

  reflectedLight.indirectDiffuse += intSoftAlbedo * ( intWinIrradiance + intLampIrradiance );
  reflectedLight.indirectDiffuse += intLiftAlbedo * uShadowLift * ( 0.42 + 0.58 * intAo );
}`,
      );
  };

  target.customProgramCacheKey = () => `${baseCacheKey()}:${cacheKey}${outdoors ? ':sheltered' : ''}`;
  return target;
}
