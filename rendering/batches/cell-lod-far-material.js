/**
 * The materials of batched far copies. A far batch holds every cell's copy in its run of slots, and hides in the vertex shader
 * the slots whose cell is not showing its far copy (a table on the card, one entry a cell or a copy), so that one mesh draws
 * what is shown with no packing; a compact batch packs its visible copies instead and needs no patch. A casting batch's shadow
 * body is patched the same way, so a cell casts what it shows.
 *
 * @level matter
 * @module
 */
import * as THREE from 'three';

/**
 * Make the materials of the far batches of one level of detail.
 * @param {object} parts
 * @param {boolean} parts.compact - Whether the far batches pack their visible copies (then nothing is hidden in the shader).
 * @param {number} parts.tableWidth - Texels across the table of what is shown.
 * @param {{ value: THREE.Texture | null }} parts.shown - The table, as the uniform the far materials and the far shadow body share.
 * @returns {{ far: (base: THREE.Material, cache: Map<THREE.Material, THREE.Material>) => THREE.Material, shadow: () => THREE.MeshDepthMaterial, distance: () => THREE.MeshDistanceMaterial }}
 */
export function createFarMaterials({ compact, tableWidth, shown }) {
  let depth = null,
    distance = null;

  // Hides, in the vertex shader, a copy whose cell is not showing its far copy or that lies past the cell's `count`.
  function hideUnshown(shader) {
    shader.uniforms.uFarShown = shown;
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute vec2 aFar; uniform sampler2D uFarShown;')
      .replace(
        /void\s+main\s*\(\s*(?:void)?\s*\)\s*\{/,
        match => `${match}
        if (aFar.y >= texelFetch(uFarShown, ivec2(int(aFar.x) % ${tableWidth}, int(aFar.x) / ${tableWidth}), 0).r) {
          gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
          return;
        }`,
      );
  }

  // A far copy's material: the cell's own, cloned once per material, with its own patch kept and the hiding added.
  function farMaterial(base, cache) {
    if (cache.has(base)) return cache.get(base);
    const material = base.clone(),
      inner = base.onBeforeCompile,
      key = base.customProgramCacheKey();
    material.onBeforeCompile = (shader, r) => {
      inner.call(base, shader, r);
      hideUnshown(shader);
    };
    material.customProgramCacheKey = () => key + ':far-batch';
    cache.set(base, material);
    return material;
  }

  // The shadow body of far copies that cast: the far shape itself, hidden as in the picture, so a cell casts what it shows.
  function shadow() {
    if (depth) return depth;
    depth = new THREE.MeshDepthMaterial();
    if (!compact) {
      depth.onBeforeCompile = hideUnshown;
      depth.customProgramCacheKey = () => 'far-batch-depth';
    }
    return depth;
  }

  // The same body for the shadow maps of point and spot lights, which are drawn by each thing's distance from the light.
  function shadowDistance() {
    if (distance) return distance;
    distance = new THREE.MeshDistanceMaterial();
    if (!compact) {
      distance.onBeforeCompile = hideUnshown;
      distance.customProgramCacheKey = () => 'far-batch-distance';
    }
    return distance;
  }
  return { far: farMaterial, shadow, distance: shadowDistance };
}
