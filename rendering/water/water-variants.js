/**
 * One water made into another without a program of its own where that can be: a sea of another tint, a stream with its ripples, and the
 * water of a second land, which shares with the first all that is the page's and has a level, a depth and a shore of its own.
 *
 * ```js
 * const { waterMat, streamMat } = createWaterMaterials({ depthRect: new THREE.Vector4(0, 0, 0.01, 0.01), level: 3, seaParameters: seaParameters({ moleCount: 0, quayCount: 0, moleReach: 1, moleWidth: 6 }), wakes: createWakes() });
 * const lake = tintedWater(waterMat, [0.8, 1.3, 0.9]); // greener
 * const brook = rippledStream(streamMat, { speed: 1.5, rapidSpeed: 3 });
 * ```
 *
 * @level part
 * @need a green lake, a brook and another land's sea from the one water I have
 * @module
 */
import * as THREE from 'three';
import { applyWaterTurbidity } from './water-turbidity.js';
import { coversBed } from '../picture/water-cover.js';

const isRenderTargetUniform = v => Boolean(v?.isRenderTargetTexture || (Array.isArray(v) && v.some(x => x?.isRenderTargetTexture)));

/**
 * Clones a water's material without feeding the pictures it reads (such as `uRefl`) into Three's `UniformsUtils.clone`, which warns and
 * nulls them: those uniforms are shared with the water it was cloned from.
 *
 * @param {THREE.ShaderMaterial} source The water it is cloned from.
 * @param {boolean} [shareAll=false] Whether every uniform is shared, so the clone follows the light, the clock and the wakes of its source.
 * @returns {THREE.ShaderMaterial} The clone, which covers the bed under it.
 */
export function cloneWaterMaterial(source, shareAll = false) {
  const saved = source.uniforms,
    shared = [];
  if (shareAll) source.uniforms = {};
  else {
    const filtered = {};
    for (const [key, entry] of Object.entries(saved)) {
      if (isRenderTargetUniform(entry?.value)) shared.push([key, entry]);
      else filtered[key] = entry;
    }
    if (shared.length) source.uniforms = filtered;
  }
  let variant;
  try {
    variant = source.clone();
  } finally {
    source.uniforms = saved;
  }
  if (shareAll) variant.uniforms = { ...saved };
  else for (const [key, entry] of shared) variant.uniforms[key] = entry;
  return coversBed(variant);
}

function trackWaterVariant(source, variant) {
  const list = source._waterMaterials;
  if (!list) return;
  variant._waterMaterials = list;
  list.push(variant);
}

// Preserve the live lighting, clock and wake uniforms when specializing a water material.
function waterVariant(material) {
  const variant = cloneWaterMaterial(material, true);
  trackWaterVariant(material, variant);
  return variant;
}

/**
 * Create a variant with its own linear RGB tint and optional inland turbidity (`applyWaterTurbidity`).
 * @param {THREE.ShaderMaterial} material The water it differs from.
 */
export function tintedWater(material, tint, turbidity = null) {
  const variant = waterVariant(material);
  variant.uniforms.uTint = { value: new THREE.Color(...tint) };
  return turbidity ? applyWaterTurbidity(variant, turbidity) : variant;
}

/**
 * Create a flowing stream variant with level and steep riffle speeds in metres per second; where a stream steepens the two patterns are
 * blended, so no seam opens across it however long the water has run.
 * @param {THREE.ShaderMaterial} material The stream's material.
 * @param {object} options
 * @param {number} options.speed How fast the ripples run where it is level, metres a second.
 * @param {number} [options.rapidSpeed] And where it is steep.
 */
export function rippledStream(material, { speed, rapidSpeed = speed }) {
  const variant = waterVariant(material);
  variant.uniforms.uStreamSpeed = { value: new THREE.Vector2(speed, rapidSpeed) };
  return variant;
}

const SHARED = [
  'uTime',
  'uSunDir',
  'uSunCol',
  'uHorizon',
  'uZenith',
  'uLum',
  'uDeep',
  'uGust',
  'uCloudField',
  'uCloudSh',
  'uWake',
  'uWakeS',
  'uRain',
];

/**
 * Clone open-water and stream materials for another land while sharing global lighting, wind and wake uniforms.
 * @param {THREE.ShaderMaterial} waterMat The first land's water.
 * @param {THREE.Texture} depth This land's map of depths.
 * @param {THREE.Vector4} rect The square it covers.
 * @param {number} level Its water's height, metres.
 * @param {object | null} [sea=null] Its sea's own uniforms, if it has a shore.
 * @returns {{ open: THREE.ShaderMaterial, stream: THREE.ShaderMaterial }} The two materials.
 */
export function landWater(waterMat, depth, rect, level, sea = null) {
  const make = (hasDepth, own) => {
    const variant = cloneWaterMaterial(waterMat);
    for (const uniformName of SHARED) {
      if (waterMat.uniforms[uniformName]) variant.uniforms[uniformName] = waterMat.uniforms[uniformName];
    }
    variant.uniforms.uDepth = { value: depth };
    variant.uniforms.uDepthR.value.copy(rect);
    variant.uniforms.uLevel.value = level;
    variant.uniforms.uReflLevel.value = level;
    variant.uniforms.uHasDepth.value = hasDepth;
    variant.uniforms.uRefl = { value: null };
    if (own) {
      variant.uniforms.uPlumeColor = { value: new THREE.Color() };
      variant.uniforms.uPlumeAt = { value: new THREE.Vector4() };
      variant.uniforms.uPlumeSize = { value: new THREE.Vector4(0, 0, 0, 0) }; // of no strength until setSeaPlume
      Object.assign(variant.uniforms, own);
      variant.defines = { SEA: '' };
    }
    trackWaterVariant(waterMat, variant);
    return variant;
  };
  return { open: make(1, sea), stream: make(0) };
}
