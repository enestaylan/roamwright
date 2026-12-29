/**
 * Regional variants of a land's ground material, and patches laid into a ground after it is made (`rendering/land/land-material.js`
 * makes the ground itself).
 *
 * A world whose ground is shaded differently by region (its farmland, a plain's marks, a besieged camp) writes each region's
 * shading once, behind a define, and compiles it in only for the chunks that lie there: a GPU may run a long layer for every
 * pixel of the ground, whether or not the pixel lies in that region. A variant is the ground's own program with `defines` added,
 * known by the ground's key and its own, made the first time a chunk asks for it.
 *
 * Variants hang on their ground: each is built from the ground's layers and steps as they stand each time it compiles, and its
 * key from the ground's key, so a patch laid into the ground later ({@link patchLandMaterial}: maps baked while the land is
 * already drawn) reaches every variant made from it. A patch lets go of the programs the ground and its variants had before.
 *
 * ```js
 * patchLandMaterial(material, shader => (shader.uniforms.uScorch = { value: 1 }), '-scorched');
 * ```
 *
 * @level matter
 * @need scorched earth or snow laid over a ground that is made already
 * @module
 */

import * as THREE from 'three';

// Each ground that has variants: the materials made from it, by key. A WeakMap, so they live no longer than their ground.
const variantsOf = new WeakMap();

// A program with the lights its text counts by `counts` put in by hand as none, in both its parts.
function withNone(shader, counts) {
  const none = text => text.replace(counts, '0'),
    without = text =>
      none(
        text.replace(/#include <(\w+)>/g, (line, name) => (THREE.ShaderChunk[name]?.search(counts) >= 0 ? THREE.ShaderChunk[name] : line)),
      );
  shader.vertexShader = without(shader.vertexShader);
  shader.fragmentShader = without(shader.fragmentShader);
  return shader;
}

/**
 * A program with no point light's shadow, in both its parts. Three writes each light's count into a program's text, so a chunk
 * that reads the point lights' shadows is put in by hand with none: for a variant whose layers leave its program no room for them.
 * Every `#include` line whose chunk reads those shadows takes that chunk's text with the count as 0; all else is as it was.
 * @param {{ vertexShader: string, fragmentShader: string }} shader - The program, as `onBeforeCompile` has it.
 * @returns {{ vertexShader: string, fragmentShader: string }} The same shader.
 */
export function withoutPointLightShadows(shader) {
  return withNone(shader, /\bNUM_POINT_LIGHT_SHADOWS\b/g);
}

/**
 * A program with no point light at all, nor any one's shadow: for ground that always lies further off than any lamp or fire reaches, as
 * the plain past a land's edge does. Else every pixel of it asks each light whether it is lit, and each corner carries its shadow's place.
 * @param {{ vertexShader: string, fragmentShader: string }} shader - The program, as `onBeforeCompile` has it, its layers and lighting laid in.
 * @returns {{ vertexShader: string, fragmentShader: string }} The same shader.
 */
export function withoutPointLights(shader) {
  return withNone(shader, /\bNUM_POINT_LIGHT(?:_SHADOW)?S\b/g);
}

// A copy of the ground with the variant's defines, built from the ground's build-up as it stands whenever the program compiles.
function makeVariant(ground, key, defines, after) {
  const variant = ground.clone(); // a copy loses the ground's defines (MeshStandardMaterial.copy): they are put back under the variant's own
  variant.defines = { ...ground.defines, ...defines };
  variant.onBeforeCompile = shader => {
    ground.onBeforeCompile(shader);
    if (after) after(shader);
  };
  variant.customProgramCacheKey = () => ground.customProgramCacheKey() + key;
  return variant;
}

/**
 * A regional variant of a land's ground material: a copy of `ground`, compiled with `defines`, known by the ground's program key
 * followed by `key`, and sharing the ground's uniform objects (its maps are on the card once). Its program is the ground's own
 * build-up (its layers, its steps, and any patch laid into it since), then `after`. Made the first time its key is asked for:
 * asked for again, it is the same material.
 * @param {THREE.MeshStandardMaterial} ground - The ground, made with `createLandMaterial`.
 * @param {string} key - What tells this variant's program from the ground's: added to the ground's key.
 * @param {object} [variant]
 * @param {Record<string, string>} [variant.defines] - The macros the variant's program is compiled with, beside the ground's own.
 * @param {(shader: THREE.WebGLProgramParametersWithUniforms) => void} [variant.after] - A step run on the program last, after the
 *   ground's whole build-up.
 * @returns {THREE.MeshStandardMaterial}
 */
export function landMaterialVariant(ground, key, { defines = {}, after } = {}) {
  if (!variantsOf.has(ground)) variantsOf.set(ground, new Map());
  const variants = variantsOf.get(ground);
  if (!variants.has(key)) variants.set(key, makeVariant(ground, key, defines, after));
  return variants.get(key);
}

/**
 * Lay a patch into a land's ground after it is made: `step` runs on its program after everything the ground does, and `key` is
 * added to its program key. Every variant made from the ground reads both from it, so the patch is in their programs too.
 * The programs the ground and its variants had before are let go: their compiles may have begun while the land was still being
 * built, and would have been kept, unused, for as long as the ground is. Each is compiled anew, with the patch, when it is next
 * drawn.
 * @param {THREE.Material} ground - The ground.
 * @param {(shader: THREE.WebGLProgramParametersWithUniforms) => void} step - The patch.
 * @param {string} key - What tells the patched program from the one it replaces: added to the ground's key.
 */
export function patchLandMaterial(ground, step, key) {
  const inner = ground.onBeforeCompile,
    innerKey = ground.customProgramCacheKey;
  // Both are called on the material, as Three calls them: Three's own key reads `this.onBeforeCompile`.
  ground.onBeforeCompile = function (shader, renderer) {
    inner.call(this, shader, renderer);
    step.call(this, shader, renderer);
  };
  ground.customProgramCacheKey = function () {
    return innerKey.call(this) + key;
  };
  for (const material of [ground, ...(variantsOf.get(ground)?.values() ?? [])]) {
    material.dispose();
    material.needsUpdate = true;
  }
}
